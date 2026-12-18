import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { PNG } from 'pngjs';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US2.3 (AC-04, AC-05, X03, X05). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/examples-check.mjs
 *
 * In Chromium, Firefox and WebKit it opens `/examples` in the light and the dark theme, at 1280 and 360 px, and checks
 * that
 *  - the pixels of every stage are equal in the two themes (a capture of each `.stage`, compared pixel by pixel);
 *  - at 360 px the page does not scroll sideways and no frame is wider than the page;
 *  - Tab from the Run tab of the first frame reaches the next tab with a focus ring, and Enter shows its source;
 *  - the stage of the page of the atlas is equal in both themes too.
 * Each page waits 6.5 s before it is captured: the print of the darkroom develops by a timer and is done after 5 s, so
 * that example is in the same state in every capture. Chromium also writes the captures into `captures/us2.3`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us2.3';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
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
await mkdir(out, { recursive: true });

/**
 * Counts the pixels that differ between two captures of a stage, leaving out a square of 24 px at each bottom corner
 * (the frame clips them with its radius) and a margin of 2 px (the box of the stage is a fraction of a pixel wide, so
 * its last row and column blend with the border of the frame): both belong to the site and change with the theme.
 *
 * @param {string} a - The first capture, as base64.
 * @param {string} b - The second one.
 * @returns {number} The number of differing pixels.
 */
const differ = (a, b) => {
  const [x, y] = [a, b].map((png) => PNG.sync.read(Buffer.from(png, 'base64')));
  if (x.width !== y.width || x.height !== y.height) return Infinity;
  let count = 0;
  for (let row = 0; row < x.height; row++) {
    for (let column = 0; column < x.width; column++) {
      const corner = row >= x.height - 24 && (column < 24 || column >= x.width - 24);
      const at = (row * x.width + column) * 4;
      const edge = row < 2 || row >= x.height - 2 || column < 2 || column >= x.width - 2;
      if (!corner && !edge && [0, 1, 2, 3].some((k) => x.data[at + k] !== y.data[at + k])) count++;
    }
  }
  return count;
};

let failed = false;
const check = (ok, message) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
  if (!ok) failed = true;
};

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  const stages = {};
  for (const theme of ['light', 'dark']) {
    for (const width of [1280, 360]) {
      const context = await browser.newContext({
        colorScheme: theme === 'light' ? 'dark' : 'light',
        reducedMotion: 'reduce',
        viewport: { width, height: 900 },
      });
      await context.addInitScript((mode) => {
        window.localStorage.setItem(
          'ecmact-site-theme',
          JSON.stringify({ state: { mode }, version: 0 }),
        );
      }, theme);
      const page = await context.newPage();
      await page.goto(`http://localhost:${port}/ecmact/examples`);
      await page.waitForSelector('.demo .stage');
      await page.waitForTimeout(6500);
      const tag = `${name} ${theme} ${width}`;
      check(
        (await page.evaluate(() => document.documentElement.dataset.theme)) === theme,
        `${tag}: theme applied`,
      );
      const overflow = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        frames: [...document.querySelectorAll('.demo')].filter(
          (frame) =>
            frame.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5,
        ).length,
      }));
      check(
        overflow.page <= 0 && overflow.frames === 0,
        `${tag}: no sideways scroll ${JSON.stringify(overflow)}`,
      );
      if (width === 1280) {
        const handles = await page.$$('.demo .stage');
        check(handles.length === 12, `${tag}: twelve stages (${handles.length})`);
        for (const [index, handle] of handles.entries()) {
          await handle.scrollIntoViewIfNeeded();
          await page.waitForTimeout(60);
          (stages[index] ??= {})[theme] = (
            await handle.screenshot({ animations: 'disabled' })
          ).toString('base64');
        }
        await page.goto(`http://localhost:${port}/ecmact/examples/atlas`);
        await page.waitForSelector('.stage');
        await page.waitForTimeout(800);
        (stages.atlas ??= {})[theme] = (
          await (await page.$('.stage')).screenshot({ animations: 'disabled' })
        ).toString('base64');
        await page.goto(`http://localhost:${port}/ecmact/examples`);
        await page.waitForSelector('.demo .stage');
      }
      if (width === 360) {
        await page.evaluate(() => document.querySelector('.demo .tab').focus());
        // WebKit moves focus to a button only with Alt, as Safari does with its default setting.
        const alt = name === 'webkit' ? 'Alt+' : '';
        await page.keyboard.press(`${alt}Tab`);
        const keyboard = await page.evaluate(() => {
          const tab = document.querySelectorAll('.demo .tab')[1];
          return {
            focused: document.activeElement === tab,
            visible: tab.matches(':focus-visible'),
            ring: getComputedStyle(tab).outlineStyle,
          };
        });
        await page.keyboard.press('Enter');
        const shown = await page.evaluate(() => !document.querySelector('.demo-source').hidden);
        check(
          keyboard.focused && keyboard.visible && keyboard.ring !== 'none' && shown,
          `${tag}: tab by keyboard ${JSON.stringify(keyboard)} source ${shown}`,
        );
        await page.keyboard.press(`${alt}Shift+Tab`);
        await page.keyboard.press('Enter');
      }
      if (name === 'chromium') {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: join(out, `examples-${theme}-${width}.png`) });
        const frame = await page.$('.demo');
        await frame.scrollIntoViewIfNeeded();
        await frame.screenshot({ path: join(out, `frame-${theme}-${width}.png`) });
        await page.evaluate(() => document.querySelectorAll('.demo .tab')[1].click());
        await page.waitForTimeout(100);
        await frame.screenshot({ path: join(out, `frame-source-${theme}-${width}.png`) });
      }
      await context.close();
    }
  }
  const differing = Object.entries(stages)
    .filter(([, pair]) => differ(pair.light, pair.dark) > 0)
    .map(([i]) => i);
  check(
    differing.length === 0,
    `${name}: stage pixels equal in both themes (${Object.keys(stages).length} stages, differing: ${differing})`,
  );
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
