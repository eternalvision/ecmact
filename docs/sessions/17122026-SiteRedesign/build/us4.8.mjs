/* US4.8: captures of the gallery page and of the seven host pages in both themes at 1280 and 360, the sideways
 * scroll of each (V09, AC-05), and the host policy test (AC-04): the same pages under a Content Security Policy
 * that forbids the four origins. Run from the repository root after
 *   npm run build -w packages/site && npm run build:widgets -w packages/site
 * with: node docs/sessions/17122026-SiteRedesign/build/us4.8.mjs docs/sessions/17122026-SiteRedesign/captures/us4.8
 * It serves packages/site/dist at http://localhost:4803/ecmact/ itself; `?csp=1` adds the policy header. */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const out = process.argv[2];
const root = join(process.cwd(), 'packages/site/dist');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};
const policy =
  "default-src 'self' 'unsafe-inline' data:; connect-src 'self'; img-src 'self' data:; frame-src 'self'; media-src 'self'; font-src 'self' data:";
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^\/ecmact\/?/, '');
  if (path === '' || path.endsWith('/')) path += 'index.html';
  try {
    let file = join(root, path);
    let body;
    try {
      body = await readFile(file);
    } catch {
      if (extname(path) !== '') throw new Error('missing');
      file = join(root, 'index.html');
      body = await readFile(file);
    }
    const headers = { 'content-type': types[extname(file)] ?? 'application/octet-stream' };
    if (url.searchParams.has('csp') && extname(file) === '.html')
      headers['content-security-policy'] = policy;
    response.writeHead(200, headers);
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(4803);
const base = 'http://localhost:4803/ecmact';
const hosts = ['cafe', 'terminal', 'zine', 'kids', 'newsroom', 'portfolio', 'travel'];
const network = ['market-chart', 'sky-feed', 'now-playing', 'film-strip'];
const browser = await chromium.launch();
const results = { hscroll: {}, policy: {}, origins: {}, errors: {} };
for (const scheme of ['light', 'dark']) {
  for (const width of [1280, 360]) {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 } });
    const requests = [];
    const page = await ctx.newPage();
    const errors = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${base}/widgets`);
    await page.addStyleTag({ content: '.site-header { position: static !important; }' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/gallery-top-${scheme}-${width}.png` });
    results.hscroll[`gallery-${scheme}-${width}`] = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    await page.locator('#market-chart').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page
      .locator('.widget-reference:has(#sky-feed)')
      .screenshot({ path: `${out}/reference-sky-feed-${scheme}-${width}.png` });
    for (const host of hosts) {
      await page.goto(`${base}/hosts/${host}.html`);
      await page.waitForTimeout(600);
      for (const tag of network)
        if (await page.locator(tag).count()) await page.locator(tag).scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      await page.evaluate(() => window.scrollTo(0, 0));
      results.hscroll[`${host}-${scheme}-${width}`] = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      await page.screenshot({ path: `${out}/host-${host}-${scheme}-${width}.png`, fullPage: true });
    }
    results.origins[`${scheme}-${width}`] = [
      ...new Set(requests.map((u) => new URL(u).origin)),
    ].sort();
    results.errors[`${scheme}-${width}`] = errors;
    await ctx.close();
  }
}
// AC-04: the policy forbids the four origins; each network widget shows its sample and the unavailable line, the rest work.
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
for (const host of ['newsroom', 'portfolio', 'travel']) {
  const page = await ctx.newPage();
  const seen = [];
  page.on('request', (r) => seen.push(r.url()));
  await page.goto(`${base}/hosts/${host}.html?csp=1`);
  await page.waitForTimeout(500);
  for (const tag of network)
    if (await page.locator(tag).count()) await page.locator(tag).scrollIntoViewIfNeeded();
  if (host === 'travel') await page.locator('film-strip .big').click();
  await page.waitForTimeout(9500);
  results.policy[host] = await page.evaluate((names) => {
    const text = (el) => el.shadowRoot?.textContent ?? '';
    const state = {};
    for (const el of document.querySelectorAll('*')) {
      if (!el.localName.includes('-') || !el.shadowRoot) continue;
      state[el.localName] = {
        network: names.includes(el.localName),
        unavailable: /unavailable/i.test(text(el)),
        rendered: text(el).trim().length > 0,
        text: text(el).replace(/\s+/g, ' ').trim().slice(-90),
      };
    }
    return state;
  }, network);
  await page.screenshot({ path: `${out}/policy-${host}-1280.png`, fullPage: true });
  results.policy[`${host}-other-origins`] = [...new Set(seen.map((u) => new URL(u).origin))]
    .filter((o) => o !== 'http://localhost:4803')
    .sort();
  await page.close();
}
await browser.close();
server.close();
await writeFile(`${out}/results.json`, JSON.stringify(results, null, 1));
console.log(JSON.stringify(results, null, 1));
