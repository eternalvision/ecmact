import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US1.1 (T05, AC-02): a visitor who chose light on a dark system never sees a dark frame.
 * Run from the repository root after `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/theme.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`, stores the light choice before the page starts, logs the page
 * and button colours on every animation frame from the first one, and fails on any dark value. In Chromium it
 * also takes `chosen-light-on-dark-system.png` once the page is settled.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us1.1';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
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
const port = server.address().port;

let failed = false;
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  const context = await browser.newContext({
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
  });
  await context.addInitScript(() => {
    window.localStorage.setItem(
      'ecmact-site-theme',
      JSON.stringify({ state: { mode: 'light' }, version: 0 }),
    );
    window.__log = [];
    const tick = () => {
      const button = document.querySelector('.button');
      window.__log.push({
        theme: document.documentElement.dataset.theme ?? null,
        page: document.body ? getComputedStyle(document.body).backgroundColor : null,
        button: button ? getComputedStyle(button).backgroundColor : null,
      });
      if (window.__log.length < 60) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const page = await context.newPage();
  await page.goto(`http://localhost:${port}/ecmact/`);
  await page.waitForTimeout(1000);
  const log = await page.evaluate(() => window.__log);
  const state = await page.evaluate(() => ({
    metas: [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.content),
    scheme: getComputedStyle(document.documentElement).colorScheme,
  }));
  const dark = log.filter(
    (row) =>
      row.theme !== 'light' ||
      (row.page && row.page !== 'rgb(243, 241, 238)') ||
      (row.button && row.button !== 'rgb(116, 95, 68)'),
  );
  const ok =
    dark.length === 0 &&
    state.metas.every((color) => color === '#f3f1ee') &&
    state.scheme === 'light';
  if (!ok) failed = true;
  console.log(
    engine.name(),
    ok ? 'ok' : 'FAILED',
    `${log.length} frames`,
    JSON.stringify(dark.slice(0, 3)),
    state.metas,
    state.scheme,
  );
  if (engine === chromium)
    await page.screenshot({ path: `${out}/chosen-light-on-dark-system.png` });
  await browser.close();
}
server.close();
if (failed) process.exitCode = 1;
