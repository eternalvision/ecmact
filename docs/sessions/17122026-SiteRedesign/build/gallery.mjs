import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US2.5 (V02, V04, M06 for the widget gallery page). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/gallery.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In Chromium it takes the captures of `/widgets` against W10 at
 * 1280 and 360 px in both themes. In the three engines it checks that an address with a hash lands on its section
 * and stays there while the frames grow, that a hash which names nothing leaves the page at its top, and that the
 * page does not scroll sideways at 360 px. The numbers go to `gallery.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us2.5';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/ecmact/, '');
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
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  for (const theme of ['dark', 'light']) {
    for (const lang of ['en', 'ru']) {
      for (const [width, viewport] of Object.entries(sizes)) {
        const tag = `${theme}-${width}${lang === 'ru' ? '-ru' : ''}`;
        const context = await browser.newContext({
          viewport,
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        await context.addInitScript((mode) => {
          window.localStorage.setItem(
            'ecmact-site-theme',
            JSON.stringify({ state: { mode }, version: 0 }),
          );
        }, theme);
        const page = await context.newPage();
        await page.goto(`${base}/widgets${lang === 'ru' ? '?lang=ru' : ''}`);
        await page.waitForSelector('.host-frame');
        await page.evaluate(() => document.fonts.ready);
        if (name === 'chromium') {
          await page.screenshot({ path: join(out, `page-${tag}.png`) });
          await page.locator('.embed').scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(out, `embed-${tag}.png`) });
          await page.locator('.widget-reference').first().scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(out, `reference-${tag}.png`) });
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        report[`${name}-${tag}-overflow`] = overflow;
        check(`${name} ${tag} no sideways overflow`, overflow <= 0, String(overflow));
        await context.close();
      }
    }
  }
  for (const hash of ['price-calculator', 'print-quote']) {
    const context = await browser.newContext({ viewport: sizes[1280], reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(`${base}/widgets#${hash}`);
    await page.waitForSelector('.host-frame');
    await page.waitForTimeout(3500);
    const heights = await page.evaluate(() =>
      [...document.querySelectorAll('.host-frame')].map((frame) => frame.offsetHeight),
    );
    report[`${name}-frames-${hash}`] = heights;
    check(
      `${name} #${hash} the frames grew`,
      heights.some((height) => height !== 704),
      heights.join(','),
    );
    const top = await page.evaluate((id) => {
      const target = document.getElementById(id);
      return target ? Math.round(target.getBoundingClientRect().top) : null;
    }, hash);
    report[`${name}-hash-${hash}`] = top;
    check(
      `${name} #${hash} stays in view after the frames grew`,
      top !== null && top >= 0 && top < 400,
      String(top),
    );
    await context.close();
  }
  {
    const context = await browser.newContext({ viewport: sizes[1280], reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${base}/widgets#no-such-section`);
    await page.waitForSelector('.host-frame');
    await page.waitForTimeout(1500);
    const scrollY = await page.evaluate(() => Math.round(window.scrollY));
    report[`${name}-hash-none`] = { scrollY, errors };
    check(
      `${name} a hash that names nothing leaves the top and throws nothing`,
      scrollY === 0 && errors.length === 0,
      JSON.stringify({ scrollY, errors }),
    );
    await context.close();
  }
  await browser.close();
}

await writeFile(join(out, 'gallery.json'), `${JSON.stringify(report, null, 2)}\n`);
server.close();
if (failed) process.exit(1);
