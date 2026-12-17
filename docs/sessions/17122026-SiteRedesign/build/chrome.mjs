import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US1.3 (C01 to C05, A02, A03). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/chrome.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In Chromium it takes the captures of W07 and W08 (a guide page
 * with the bar, the menu open at 360 px, the not-found page, the footer) at 1280 and 360 px in both themes. In the
 * three engines it checks with real keys that the menu button opens the links and Escape closes them, measures
 * the targets of the bar, and reports sideways overflow. The numbers go to `chrome.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us1.3';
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
    for (const [width, viewport] of Object.entries(sizes)) {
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
      await page.goto(`${base}/docs/signals`);
      await page.waitForSelector('.site-header .bar');
      await page.evaluate(() => document.fonts.ready);
      const tag = `${theme}-${width}`;
      const snap = async (file, full = false) => {
        if (name === 'chromium')
          await page.screenshot({ path: join(out, `${file}-${tag}.png`), fullPage: full });
      };
      await snap('guide-header');
      const metrics = await page.evaluate(() => {
        const small = [...document.querySelectorAll('.site-header a, .site-header button')]
          .filter((el) => el.getClientRects().length)
          .map((el) => ({
            el: el.className || el.textContent,
            w: el.offsetWidth,
            h: el.offsetHeight,
          }))
          .filter((m) => m.w < 24 || m.h < 24);
        return {
          small,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      check(
        `${name} ${tag} targets >= 24px`,
        metrics.small.length === 0,
        JSON.stringify(metrics.small),
      );
      check(`${name} ${tag} no sideways overflow`, metrics.overflow <= 0, String(metrics.overflow));
      if (width === '360') {
        const menu = page.locator('.site-header .menu');
        check(
          `${name} ${tag} menu closed hides links`,
          !(await page.locator('#site-nav').isVisible()),
        );
        await menu.focus();
        await page.keyboard.press('Enter');
        check(
          `${name} ${tag} Enter opens the menu`,
          (await menu.getAttribute('aria-expanded')) === 'true' &&
            (await page.locator('#site-nav').isVisible()),
        );
        await snap('menu-open');
        // macOS WebKit skips links with a plain Tab (a Safari setting); Option+Tab visits them.
        const tab = () => page.keyboard.press(name === 'webkit' ? 'Alt+Tab' : 'Tab');
        const walked = [];
        for (let i = 0; i < 7; i++) {
          await tab();
          walked.push(
            await page.evaluate(() =>
              (
                document.activeElement?.getAttribute('aria-label') ||
                document.activeElement?.textContent ||
                ''
              ).slice(0, 30),
            ),
          );
        }
        const expected = [
          'Docs',
          'Widgets',
          'Examples',
          'Starter',
          'GitHub',
          'Switch the language: RU',
        ];
        check(
          `${name} ${tag} Tab walks the links and the controls`,
          JSON.stringify(walked.slice(0, 6)) === JSON.stringify(expected) &&
            walked[6].startsWith('Change the color theme'),
          JSON.stringify(walked),
        );
        const inMenu = await page.evaluate(() =>
          [...document.querySelectorAll('#site-nav a, #site-nav button')]
            .map((el) => [el.offsetWidth, el.offsetHeight])
            .filter(([w, h]) => w < 24 || h < 24),
        );
        check(
          `${name} ${tag} targets of the open menu >= 24px`,
          inMenu.length === 0,
          JSON.stringify(inMenu),
        );
        await tab();
        check(
          `${name} ${tag} Tab out of the menu closes it`,
          (await menu.getAttribute('aria-expanded')) === 'false',
        );
        await menu.focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Escape');
        check(
          `${name} ${tag} Escape closes and refocuses the button`,
          (await menu.getAttribute('aria-expanded')) === 'false' &&
            (await page.evaluate(() => document.activeElement?.classList.contains('menu'))),
        );
      } else {
        const order = [];
        for (let i = 0; i < 8; i++) {
          await page.keyboard.press(name === 'webkit' ? 'Alt+Tab' : 'Tab');
          order.push(
            await page.evaluate(() =>
              (
                document.activeElement?.getAttribute('aria-label') ||
                document.activeElement?.textContent ||
                ''
              ).slice(0, 40),
            ),
          );
        }
        report[`${name}-${tag}-tab-order`] = order;
        await page.locator('.nav > a').nth(1).focus();
        await page.keyboard.press('Tab');
        await page.locator('.nav > a').nth(1).focus();
        await snap('focus');
      }
      await page.goto(`${base}/nope`);
      await page.waitForSelector('.nf');
      await snap('not-found');
      await page.goto(`${base}/docs/nope`);
      check(
        `${name} ${tag} /docs/nope shows not found`,
        (await page.locator('h1').textContent()) === 'Page not found',
      );
      const tiny = await page.evaluate(() =>
        [...document.querySelectorAll('.site-footer a, .nf a')]
          .map((el) => [el.className || el.textContent, el.offsetWidth, el.offsetHeight])
          .filter(([, w, h]) => w < 24 || h < 24),
      );
      check(
        `${name} ${tag} targets of the footer and the not-found page >= 24px`,
        tiny.length === 0,
        JSON.stringify(tiny),
      );
      await page.locator('.site-footer').scrollIntoViewIfNeeded();
      if (name === 'chromium')
        await page.locator('.site-footer').screenshot({ path: join(out, `footer-${tag}.png`) });
      await context.close();
    }
  }
  await browser.close();
}
await writeFile(join(out, 'chrome.json'), JSON.stringify(report, null, 2));
server.close();
if (failed) process.exit(1);
