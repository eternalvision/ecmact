import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';

/*
 * The browser check of US3.1 (the four blocks on the still cast panel). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/home.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/` and answers `img.shields.io` from a fixture, so that nothing
 * leaves the machine. In Chromium it takes the captures of W01, W13, W15 and W16 at 1280 and 360 px in both themes
 * (English and Russian), and measures the worst-case contrast of every text that stands over the lights of the cast
 * panel (A01, section 7.7: the text is made transparent, and the brightest pixel behind each text is read from the
 * composited page). In the three engines it checks the order of the document and the place of the bar (C01, AC-08),
 * the dark set inside the bar in the light theme (A07), sideways overflow at 360 and 375 px (H09), the requests of
 * the page (P04), the badges with their service refused (H13), and that the example runs. The numbers go to
 * `captures/us3.1/home.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us3.1';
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

const badge = (width) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20"><rect width="${width}" height="20" fill="#555"/></svg>`;
const badgeWidths = [97, 161, 91, 78];

await mkdir(out, { recursive: true });
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

/**
 * Computes the relative luminance of a colour by the sRGB curve.
 *
 * @param {number[]} rgb - The three channels, 0 to 255.
 * @returns {number} The luminance.
 */
const luminance = ([r, g, b]) => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
const measured = [
  '.site-header .nav > a',
  '.site-header .ib',
  '.cast h1',
  '.cast .lead',
  '.cast .acts .pill.solid',
  '.cast .install code',
];

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  for (const theme of ['dark', 'light']) {
    for (const lang of ['en', 'ru']) {
      for (const [width, viewport] of Object.entries(sizes)) {
        const tag = `${lang}-${theme}-${width}`;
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
        const requests = [];
        await context.route('**/*', (route) => {
          const url = new URL(route.request().url());
          requests.push(url.origin + url.pathname);
          if (url.hostname === 'img.shields.io') {
            const index = Math.max(
              0,
              ['/npm/v/', '/npm/dm/', '/github/', '/npm/l/'].findIndex((part) =>
                url.pathname.includes(part),
              ),
            );
            return route.fulfill({
              contentType: 'image/svg+xml',
              body: badge(badgeWidths[index]),
            });
          }
          return route.continue();
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(String(error)));
        await page.goto(`${base}/${lang === 'ru' ? '?lang=ru' : ''}`);
        await page.waitForSelector('.cast .code-card');
        await page.evaluate(() => document.fonts.ready);
        const here = `${name} ${tag}`;

        // C01 and AC-08: the bar lies inside the cast panel, the document order is the same as on every page.
        const layout = await page.evaluate(() => {
          const header = document.querySelector('.site-header');
          const cast = document.querySelector('.cast');
          const bar = header.querySelector('.bar').getBoundingClientRect();
          const panel = cast.getBoundingClientRect();
          const follows = (first, second) => Boolean(first.compareDocumentPosition(second) & 4);
          const main = document.querySelector('main');
          const footer = document.querySelector('footer');
          const style = getComputedStyle(header);
          return {
            inside:
              bar.top >= panel.top &&
              bar.bottom <= panel.bottom &&
              bar.left >= panel.left &&
              bar.right <= panel.right,
            barTop: Math.round(bar.top - panel.top),
            // The skip links belong to the guide pages alone, so on the home page the header is first.
            order: follows(header, main) && follows(main, footer) && !header.contains(main),
            text: style.getPropertyValue('--text').trim(),
            panel: style.getPropertyValue('--panel').trim(),
            scheme: style.colorScheme,
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        check(`${here} the bar is inside the cast panel`, layout.inside, `top ${layout.barTop}`);
        check(`${here} header, content, footer in this order`, layout.order);
        check(
          `${here} the bar has the dark set (A07)`,
          layout.text === '#efe6d8' && layout.panel === '#18140f' && layout.scheme === 'dark',
          JSON.stringify(layout),
        );
        check(`${here} no sideways overflow`, layout.overflow <= 0, String(layout.overflow));

        // The example runs.
        const output = page.locator('.code-card output');
        const before = await output.textContent();
        await page.locator('.code-card .estimate button').click();
        check(
          `${here} "Add an hour" changes the output`,
          before === '$49' && (await output.textContent()) === '$98',
        );

        // P04: no bundle, no host frame, no origin of area N; the badges come from the fixture.
        const outside = requests.filter(
          (url) => !url.startsWith(base) && !url.startsWith('https://img.shields.io/'),
        );
        const bundle = requests.filter((url) =>
          /ecmact-widgets|\/hosts\/|\/widget\/|\/starter\//.test(url),
        );
        check(
          `${here} asks no outside origin but the badges`,
          outside.length === 0,
          outside.join(' '),
        );
        check(
          `${here} asks no widget bundle, host frame or starter`,
          bundle.length === 0,
          bundle.join(' '),
        );
        check(`${here} no page error`, errors.length === 0, errors.join(' '));
        if (width === '360') {
          await page.setViewportSize({ width: 375, height: 760 });
          const wide = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          check(`${here} no sideways overflow at 375`, wide <= 0, String(wide));
          for (const mid of [861, 880, 900, 920, 960]) {
            await page.setViewportSize({ width: mid, height: 760 });
            const over = await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            check(`${here} no sideways overflow at ${mid}`, over <= 0, String(over));
          }
          await page.setViewportSize({ width: 375, height: 760 });
          const card = await page.evaluate(() => {
            const el = document.querySelector('.float');
            return getComputedStyle(el).transform;
          });
          check(`${here} the code card is flat`, card === 'none', card);
          const install = await page.locator('.cast .install').boundingBox();
          check(`${here} the install line is visible`, Boolean(install) && install.width > 100);
          await page.setViewportSize(viewport);
        }

        if (name === 'chromium') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, `home-${tag}-first.png`) });
          await page.screenshot({ path: join(out, `home-${tag}-full.png`), fullPage: true });
          await page.locator('.closing').screenshot({ path: join(out, `closing-${tag}.png`) });

          // A01: the worst case behind every text over the lights (section 7.7), the page still.
          const texts = await page.evaluate((selectors) => {
            const parse = (value) =>
              value
                .match(/[\d.]+/g)
                .slice(0, 3)
                .map(Number);
            return selectors.flatMap((selector) =>
              [...document.querySelectorAll(selector)]
                .filter((el) => el.getClientRects().length)
                .map((el) => {
                  const r = el.getBoundingClientRect();
                  // A pill is round at its ends: the box of the text leaves out the corners.
                  const inset = el.classList.contains('pill') ? Math.ceil(r.height / 2) : 0;
                  const edge = inset ? 2 : 0;
                  return {
                    selector,
                    color: parse(getComputedStyle(el).color),
                    x: Math.floor(r.left + window.scrollX) + inset,
                    y: Math.floor(r.top + window.scrollY) + edge,
                    w: Math.ceil(r.width) - 2 * inset,
                    h: Math.ceil(r.height) - 2 * edge,
                  };
                }),
            );
          }, measured);
          await page.addStyleTag({
            content:
              '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.logo svg,.ib svg{visibility:hidden}',
          });
          const shot = PNG.sync.read(await page.screenshot({ fullPage: true }));
          let lowest = { ratio: 99 };
          for (const text of texts) {
            let min = 1;
            let max = 0;
            for (let y = text.y; y < text.y + text.h && y < shot.height; y++) {
              for (let x = text.x; x < text.x + text.w && x < shot.width; x++) {
                const i = (y * shot.width + x) * 4;
                const l = luminance([shot.data[i], shot.data[i + 1], shot.data[i + 2]]);
                min = Math.min(min, l);
                max = Math.max(max, l);
              }
            }
            const own = luminance(text.color);
            const worst = Math.min(ratio(own, min), ratio(own, max));
            if (worst < lowest.ratio) lowest = { ratio: worst, selector: text.selector };
          }
          report[`contrast ${tag}`] = lowest;
          check(
            `${here} the worst text on the lights has 4.5:1`,
            lowest.ratio >= 4.5,
            `${lowest.ratio.toFixed(2)} (${lowest.selector})`,
          );
        }

        // H13: the badges with their service refused: nothing moves, no error.
        const boxes = await page.evaluate(() =>
          [...document.querySelectorAll('.closing > *')].map((el) => {
            const r = el.getBoundingClientRect();
            return [Math.round(r.width), Math.round(r.height)];
          }),
        );
        const refused = await context.newPage();
        await refused.route('https://img.shields.io/**', (route) => route.abort());
        const refusedErrors = [];
        refused.on('pageerror', (error) => refusedErrors.push(String(error)));
        await refused.goto(`${base}/${lang === 'ru' ? '?lang=ru' : ''}`);
        await refused.waitForSelector('.closing .badges');
        await refused.locator('.closing .badges').scrollIntoViewIfNeeded();
        await refused.waitForTimeout(400);
        const after = await refused.evaluate(() =>
          [...document.querySelectorAll('.closing > *')].map((el) => {
            const r = el.getBoundingClientRect();
            return [Math.round(r.width), Math.round(r.height)];
          }),
        );
        check(
          `${here} the badges with the service refused move nothing`,
          JSON.stringify(boxes) === JSON.stringify(after),
          `${JSON.stringify(boxes)} ${JSON.stringify(after)}`,
        );
        check(`${here} no page error with the service refused`, refusedErrors.length === 0);
        const texts = await refused.evaluate(() =>
          [...document.querySelectorAll('.badges a')].map((link) => {
            const t = link.querySelector('.badge-text');
            const r = t.getBoundingClientRect();
            const ok =
              !t.hidden && r.width > 20 && r.height >= 14 && t.scrollHeight <= t.clientHeight + 1;
            return [t.textContent, ok, link.querySelector('img').hidden];
          }),
        );
        check(
          `${here} each refused badge shows its text on one line`,
          texts.length === 4 && texts.every(([, ok, hidden]) => ok && hidden),
          JSON.stringify(texts),
        );
        await refused.close();

        // The menu at 360 px lies over the panel and has the dark set (A07).
        if (width === '360') {
          await page.locator('.site-header .menu').click();
          const menu = await page.evaluate(() => {
            const nav = document.querySelector('#site-nav');
            return {
              visible: nav.getClientRects().length > 0,
              background: getComputedStyle(nav).backgroundColor,
              color: getComputedStyle(nav.querySelector('a')).color,
            };
          });
          check(
            `${here} the open menu takes the dark set`,
            menu.visible && menu.background === 'rgb(24, 20, 15)',
            JSON.stringify(menu),
          );
          if (name === 'chromium') await page.screenshot({ path: join(out, `menu-${tag}.png`) });
          await page.keyboard.press('Escape');
        }

        // The focus ring on the panel (A02).
        if (name === 'chromium' && width === '1280' && lang === 'en') {
          await page.locator('.cast .acts .pill.solid').focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          await page.screenshot({
            path: join(out, `focus-${theme}.png`),
            clip: { x: 340, y: 380, width: 600, height: 200 },
          });
          const ring = await page.evaluate(() => {
            const style = getComputedStyle(document.activeElement);
            return { outline: style.outlineColor, shadow: style.boxShadow };
          });
          check(
            `${here} the focus ring has its two tones`,
            ring.outline === 'rgb(255, 246, 230)' && ring.shadow.includes('rgb(11, 8, 6)'),
            JSON.stringify(ring),
          );
        }
        await context.close();
      }
    }
  }
  await browser.close();
}

await writeFile(join(out, 'home.json'), `${JSON.stringify(report, null, 2)}\n`);
server.close();
process.exit(failed ? 1 : 0);
