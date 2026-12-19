import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';

/*
 * The browser check of US4.6 (#209): `market-chart` and `sky-feed`. Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/live-widgets.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/` and answers the three origins of the two widgets from fixtures
 * (N09), so no request leaves the machine. Per engine it checks, on `/ecmact/hosts/newsroom.html`: the request list
 * before the widgets are scrolled to (the chart is near the window at the top of the page, so it asks at once; the
 * feed is far below and asks nothing until it is scrolled to), the requests after (one for each service, no cookie, no referrer), the
 * three states (sample while the answer is awaited, live, unavailable after a 429 with "Try again" asking once more),
 * and that no `pageerror` is raised. In Chromium it takes the captures of the three states at 1280 and 360 px, and of
 * the gallery page in both themes. The numbers go to `live-widgets.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us4.6';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

/**
 * Makes a small picture for a fixture.
 *
 * @param w - Width.
 * @param h - Height.
 * @param seed - Shifts the colours, so that the posts differ.
 * @returns The PNG bytes.
 */
const picture = (w, h, seed) => {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      png.data[i] = (40 + x * 2 + seed * 60) % 256;
      png.data[i + 1] = (90 + y * 2) % 256;
      png.data[i + 2] = 200 - ((x + y) % 120);
      png.data[i + 3] = 255;
    }
  return PNG.sync.write(png);
};

const candles = Array.from({ length: 300 }, (_, i) => {
  const close = 97210 + Math.sin(i / 9) * 600 - i * 6;
  return [1_766_000_000 - i * 900, close - 20, close + 30, close - 10, close, 12];
});

const feed = {
  feed: Array.from({ length: 4 }, (_, n) => ({
    post: {
      author: {
        handle: 'esa.int',
        displayName: 'European Space Agency',
        avatar: 'https://cdn.bsky.app/img/avatar/plain/a/b@jpeg',
      },
      record: {
        text: `A sunrise over the Atlantic, seen from orbit. Picture ${n + 1} of the set that the crew sent down this week.`,
        createdAt: '2026-12-15T09:30:00.000Z',
      },
      embed: {
        images: [
          {
            thumb: `https://cdn.bsky.app/img/feed_thumbnail/plain/p/${n}@jpeg`,
            alt: 'A sunrise over the Atlantic',
          },
        ],
      },
    },
  })),
};

const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/ecmact/, '');
  if (path === '' || path === '/') path = '/index.html';
  if (!extname(path)) path = '/index.html';
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/ecmact`;
await mkdir(out, { recursive: true });

/**
 * Opens a page in a fresh context with the three origins answered by `mode`.
 *
 * @param browser - The browser.
 * @param mode - `live`, `unavailable` (429), `sample` (never answers) or `retry` (429 once, then live).
 * @param viewport - The viewport.
 * @returns The context, the page, the log of requests and the errors.
 */
const open = async (browser, mode, viewport) => {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const log = [];
  const errors = [];
  let asked = 0;
  await context.route(
    /^https:\/\/(api\.exchange\.coinbase\.com|public\.api\.bsky\.app|cdn\.bsky\.app)\//,
    async (route) => {
      const request = route.request();
      const headers = await request.allHeaders();
      const url = new URL(request.url());
      log.push({
        host: url.host,
        url: request.url(),
        referer: headers.referer ?? null,
        cookie: headers.cookie ?? null,
      });
      const cors = { 'access-control-allow-origin': '*' };
      if (url.host === 'cdn.bsky.app')
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: picture(320, 200, log.length),
        });
      if (mode === 'sample') return; // never answers
      asked += 1;
      if (mode === 'unavailable' || (mode === 'retry' && asked <= 2))
        return route.fulfill({ status: 429, headers: cors, body: '{}' });
      return route.fulfill({
        status: 200,
        headers: cors,
        contentType: 'application/json',
        body: JSON.stringify(url.host === 'api.exchange.coinbase.com' ? candles : feed),
      });
    },
  );
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  return { context, page, log, errors };
};

const results = {};
for (const [name, type] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await type.launch();
  const row = (results[name] = {});

  // 1. nothing is asked before the widgets are near the window
  {
    const { context, page, log, errors } = await open(browser, 'live', {
      width: 1280,
      height: 260,
    });
    await page.goto(`${base}/hosts/newsroom.html`);
    await page.waitForTimeout(600);
    row.requestsBeforeScroll = log.map((r) => r.host);
    await page.locator('sky-feed').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    row.requestsAfterScroll = log.map((r) => r.host);
    row.referers = [...new Set(log.map((r) => r.referer))];
    row.cookies = [...new Set(log.map((r) => r.cookie))];
    row.liveText = await page.evaluate(() => ({
      market: document.querySelector('market-chart').shadowRoot.querySelector('.px').textContent,
      post: document
        .querySelector('sky-feed')
        .shadowRoot.querySelector('.txt')
        .textContent.slice(0, 40),
      flags: [...document.querySelectorAll('market-chart, sky-feed')].map(
        (w) => w.shadowRoot.querySelector('.flag').textContent,
      ),
      imageHost: [...document.querySelector('sky-feed').shadowRoot.querySelectorAll('img')].map(
        (i) => new URL(i.src).host,
      ),
      referrerPolicy: [
        ...document.querySelector('sky-feed').shadowRoot.querySelectorAll('img'),
      ].map((i) => i.referrerPolicy),
    }));
    row.pageErrorsLive = errors.length;
    await context.close();
  }

  // 2. unavailable after a 429, and Try again asks once more
  {
    const { context, page, log, errors } = await open(browser, 'retry', {
      width: 1280,
      height: 900,
    });
    await page.goto(`${base}/hosts/newsroom.html`);
    await page.waitForTimeout(800);
    row.unavailable = await page.evaluate(() =>
      [...document.querySelectorAll('market-chart, sky-feed')].map(
        (w) => w.shadowRoot.querySelector('.flag').textContent,
      ),
    );
    row.requestsBeforeRetry = log.filter((r) => r.host !== 'cdn.bsky.app').length;
    await page.waitForTimeout(1500);
    row.requestsStillBeforeRetry = log.filter((r) => r.host !== 'cdn.bsky.app').length;
    for (const tag of ['market-chart', 'sky-feed']) await page.locator(`${tag} >> .retry`).click();
    await page.waitForTimeout(800);
    row.requestsAfterRetry = log.filter((r) => r.host !== 'cdn.bsky.app').length;
    row.afterRetry = await page.evaluate(() =>
      [...document.querySelectorAll('market-chart, sky-feed')].map(
        (w) => w.shadowRoot.querySelector('.flag').textContent,
      ),
    );
    row.pageErrorsRetry = errors.length;
    await context.close();
  }

  // 3. the services refuse the connection altogether: the sample stays and nothing is thrown
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    await context.route(
      /^https:\/\/(api\.exchange\.coinbase\.com|public\.api\.bsky\.app|cdn\.bsky\.app)\//,
      (route) => route.abort(),
    );
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto(`${base}/hosts/newsroom.html`);
    await page.waitForTimeout(800);
    row.refused = await page.evaluate(() =>
      [...document.querySelectorAll('market-chart, sky-feed')].map(
        (w) => w.shadowRoot.querySelector('.flag').textContent,
      ),
    );
    row.pageErrorsRefused = errors.length;
    await context.close();
  }

  // 4. captures, in Chromium only
  if (name === 'chromium') {
    for (const [width, height] of [
      [1280, 900],
      [360, 900],
    ]) {
      for (const mode of ['sample', 'live', 'unavailable']) {
        const { context, page } = await open(browser, mode, { width, height });
        await page.goto(`${base}/hosts/newsroom.html`);
        await page.locator('sky-feed').scrollIntoViewIfNeeded();
        await page.waitForTimeout(1000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: `${out}/newsroom-${mode}-${width}.png`, fullPage: true });
        await context.close();
      }
    }
    for (const theme of ['dark', 'light']) {
      const { context, page } = await open(browser, 'live', { width: 1280, height: 900 });
      await page.addInitScript(
        (value) => window.localStorage.setItem('ecmact-theme', JSON.stringify(value)),
        theme,
      );
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`${base}/widgets`);
      await page.waitForTimeout(800);
      const frame = page.locator('iframe[src*="newsroom"]').first();
      await frame.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${out}/gallery-${theme}.png` });
      await context.close();
    }
  }
  await browser.close();
}
server.close();
await writeFile(
  'docs/sessions/17122026-SiteRedesign/captures/us4.6/live-widgets.json',
  `${JSON.stringify(results, null, 2)}\n`,
);
console.log(JSON.stringify(results, null, 2));
