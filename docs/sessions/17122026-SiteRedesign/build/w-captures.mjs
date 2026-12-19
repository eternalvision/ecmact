import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

/*
 * The captures of US6.1 (AC-07): one capture of every screen W01 to W17 from the built site, in both themes and at
 * 1280 and 360 px (W06 is the pair of themes, W12 the brand marks, W14 the dialog and the preview route). Run from the
 * repository root after `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/w-captures.mjs
 *
 * The files are `captures/us6.1/Wnn-<what>-<theme>-<width>.png`; `w-index.json` lists them. W11, the generated starter, is not a page of
 * the site: its captures are those of US5.2 (`captures/us5.2/`), taken from the template, which this story does not
 * change; the index names them.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us6.1';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.json': 'application/json',
};
const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/ecmact/, '');
  if (path.endsWith('/')) path += 'index.html';
  else if (!extname(path)) path = '/index.html';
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

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
const index = {};
const browser = await chromium.launch();

const open = async (theme, width, path, lang = 'en') => {
  const context = await browser.newContext({
    viewport: sizes[width],
    colorScheme: theme,
    reducedMotion: 'reduce',
  });
  await context.route('https://img.shields.io/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="20"><rect width="90" height="20" fill="#555"/></svg>',
    }),
  );
  await context.addInitScript((mode) => {
    window.localStorage.setItem(
      'ecmact-site-theme',
      JSON.stringify({ state: { mode }, version: 0 }),
    );
  }, theme);
  const page = await context.newPage();
  await page.goto(`${base}${path}${path.includes('?') ? '&' : '?'}lang=${lang}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return { page, context };
};

const shot = async (id, what, theme, width, target) => {
  const file = `${id}-${what}-${theme}-${width}.png`;
  await target.screenshot({ path: join(out, file) });
  (index[id] ??= []).push(file);
};

for (const theme of ['light', 'dark'])
  for (const width of ['1280', '360']) {
    const tag = `${theme}-${width}`;
    // the home page, in English and in Russian
    for (const lang of ['en', 'ru']) {
      const { page, context } = await open(theme, width, '/', lang);
      const sections = page.locator('main > section');
      if (lang === 'en') {
        await shot(width === '1280' ? 'W01' : 'W13', 'first-screen', theme, width, page);
        await sections.nth(1).scrollIntoViewIfNeeded();
        await shot('W02', 'reveal', theme, width, sections.nth(1));
        await sections.nth(2).scrollIntoViewIfNeeded();
        await shot('W03', 'fan', theme, width, sections.nth(2));
        await page.locator('.closing').scrollIntoViewIfNeeded();
        await shot('W15', 'closing', theme, width, page.locator('.closing'));
        await page.screenshot({ path: join(out, `W13-home-full-${tag}.png`), fullPage: true });
        (index.W13 ??= []).push(`W13-home-full-${tag}.png`);
        if (width === '1280') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.waitForTimeout(300);
          await shot('W05', 'controls-first-screen', theme, width, page.locator('.cast'));
          await shot('W12', 'header-mark', theme, width, page.locator('.site-header'));
        } else {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.locator('.site-header .menu').click();
          await shot('W07', 'home-menu-open', theme, width, page);
        }
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot('W16', 'home-ru-first-screen', theme, width, page);
        await page.screenshot({ path: join(out, `W16-home-ru-full-${tag}.png`), fullPage: true });
        (index.W16 ??= []).push(`W16-home-ru-full-${tag}.png`);
      }
      await context.close();
    }

    // a guide: W04, the code card of W05, the footer of W08
    {
      const { page, context } = await open(theme, width, '/docs/routing');
      await shot('W04', 'guide', theme, width, page);
      await page.locator('.code').first().scrollIntoViewIfNeeded();
      await shot('W05', 'code-card', theme, width, page.locator('.code').first());
      await page.locator('.site-footer').scrollIntoViewIfNeeded();
      await shot('W08', 'footer', theme, width, page.locator('.site-footer'));
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot('W07', 'guide-header', theme, width, page.locator('.site-header'));
      await context.close();
    }

    // the examples gallery and one example
    {
      const { page, context } = await open(theme, width, '/examples');
      await shot('W09', 'gallery', theme, width, page);
      const frame = page.locator('.demo').nth(1);
      await frame.scrollIntoViewIfNeeded();
      await shot('W09', 'frame', theme, width, frame);
      await context.close();
    }

    // the widgets gallery
    {
      const { page, context } = await open(theme, width, '/widgets');
      await shot('W10', 'gallery', theme, width, page);
      await page.locator('.embed').scrollIntoViewIfNeeded();
      await shot('W10', 'embed', theme, width, page);
      await page.locator('.widget-reference').first().scrollIntoViewIfNeeded();
      await shot('W10', 'reference', theme, width, page);
      await context.close();
    }

    // the not-found page
    {
      const { page, context } = await open(theme, width, '/no-such-page');
      await shot('W07', 'not-found', theme, width, page);
      await context.close();
    }

    // the starter dialog and the route
    {
      const { page, context } = await open(theme, width, '/docs/routing');
      if (width === '360') await page.locator('.site-header .menu').click();
      await page.locator('.nav a[aria-haspopup="dialog"]').click();
      await page.locator('dialog.starter-dialog').waitFor({ state: 'visible' });
      await page.waitForTimeout(1800);
      await shot('W14', 'dialog', theme, width, page);
      await context.close();
      const route = await open(theme, width, '/starter-preview');
      await shot('W14', 'route', theme, width, route.page);
      await route.context.close();
    }

    // W17: the focus mark, and a callout in the patina
    {
      const { page, context } = await open(theme, width, '/docs/routing');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await shot('W17', 'focus', theme, width, page);
      await context.close();
    }
  }

index.W06 = [
  'the theme pairs: every capture above exists in light and dark (W01, W04, W09, W10, W14)',
];
index.W11 = ['captures/us5.2/ (the generated starter, taken from the template in US5.2)'];
await browser.close();
server.close();
await writeFile(join(out, 'w-index.json'), JSON.stringify(index, null, 1));
console.log(
  Object.entries(index)
    .map(([k, v]) => `${k}: ${v.length}`)
    .join('\n'),
);
