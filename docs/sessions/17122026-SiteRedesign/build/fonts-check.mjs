import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US1.2 (AC-02 to AC-05). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/fonts-check.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/` only (any other path answers 404, so a lost base path
 * fails) and, in Chromium, Firefox and WebKit, checks that
 *  - the four font files and OFL.txt answer under `/ecmact/fonts/`;
 *  - every other origin is refused: the badges of the readme are images, and only images ask;
 *  - the Russian home page is in Russian, asks for the Cyrillic files by itself (counted before the script
 *    loads anything), sets its heading in Geist and draws Cyrillic in Geist and Geist Mono;
 *  - the English one asks for no Cyrillic file;
 *  - with the font requests blocked, and with them delayed by 4 s, the heading and the main action are
 *    visible with text at 0.8 s, with no font face loaded yet in the delayed case; the layout shift is recorded
 *    (Chromium only: the other two engines do not report it) in `captures/us1.2/layout-shift.json`;
 *  - the arrows of the real pager (`.pager-link`, weight 650) are drawn by the fallback stack, not by Geist.
 * Chromium also writes the captures into `captures/us1.2`; the delayed one goes through the protocol,
 * which does not wait for fonts.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us1.2';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
const fontFiles = ['geist-latin', 'geist-cyrillic', 'geist-mono-latin', 'geist-mono-cyrillic'];

const server = createServer(async (request, response) => {
  const requested = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (!requested.startsWith('/ecmact/')) {
    response.writeHead(404);
    response.end();
    return;
  }
  let path = requested.replace(/^\/ecmact/, '');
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
const origin = `http://localhost:${port}`;
const home = `${origin}/ecmact/`;

let failed = false;
const check = (engine, name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(engine, ok ? 'ok    ' : 'FAILED', name, detail);
};

/**
 * Opens a page in a fresh context, refusing every other origin and recording the font requests.
 */
const open = async (browser, { url, fonts = 'allow', delay = 0 }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const seen = { files: [], paths: [], foreign: [] };
  await page.route('**/*', async (route) => {
    const address = new URL(route.request().url());
    if (address.origin !== origin) {
      seen.foreign.push(`${route.request().resourceType()} ${address.href}`);
      return route.abort();
    }
    if (address.pathname.endsWith('.woff2')) {
      seen.files.push(address.pathname.split('/').pop());
      seen.paths.push(address.pathname);
      if (fonts === 'block') return route.abort();
      if (fonts === 'delay') await new Promise((resolve) => setTimeout(resolve, delay));
    }
    return route.continue();
  });
  await page.addInitScript(() => {
    window.__shift = 0;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.__shift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      // an engine without the layout-shift entry type reports no shift
    }
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return { context, page, seen };
};

/** Reads whether the heading and the main action are visible with text. */
const readable = (page) =>
  page.evaluate(() => {
    const look = (element) => {
      if (!element) return null;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        box.width > 0 &&
        box.height > 0 &&
        style.visibility === 'visible' &&
        Number(style.opacity) > 0 &&
        element.textContent.trim().length > 0
      );
    };
    return {
      heading: look(document.querySelector('h1')),
      action: look(document.querySelector('.pill.solid')),
    };
  });

const shifts = {};

for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch();

  // AC-01, AC-02: the files answer under the base path, with the licence.
  for (const file of [...fontFiles.map((font) => `${font}.woff2`), 'OFL.txt']) {
    const answer = await fetch(`${home}fonts/${file}`);
    const body = await answer.text();
    check(
      name,
      `built site answers /ecmact/fonts/${file}`,
      answer.status === 200 && (file !== 'OFL.txt' || body.includes('SIL OPEN FONT LICENSE')),
      String(answer.status),
    );
  }
  check(
    name,
    'a path without the base answers 404',
    (await fetch(`${origin}/fonts/geist-latin.woff2`)).status === 404,
  );

  // AC-03: Cyrillic in Geist on the Russian page, none on the English page.
  {
    const { context, page, seen } = await open(browser, { url: `${home}?lang=ru` });
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    const own = [...seen.files];
    const result = await page.evaluate(async () => {
      await document.fonts.load('400 16px Geist', 'Привет');
      await document.fonts.load('400 16px "Geist Mono"', 'Привет');
      return {
        lang: document.documentElement.lang,
        heading: getComputedStyle(document.querySelector('h1')).fontFamily,
        cyrillic: document.fonts.check('400 16px Geist', 'Привет'),
        mono: document.fonts.check('400 16px "Geist Mono"', 'Привет'),
      };
    });
    check(name, 'ru: the page is in Russian', result.lang === 'ru', result.lang);
    check(
      name,
      'ru: the heading is set in Geist',
      /^"?Geist"?,/.test(result.heading),
      result.heading,
    );
    check(name, 'ru: Cyrillic is drawn in Geist and Geist Mono', result.cyrillic && result.mono);
    check(
      name,
      'ru: the page asks for the Cyrillic file by itself',
      own.includes('geist-cyrillic.woff2'),
      own.join(','),
    );
    check(
      name,
      'ru: every font request is under /ecmact/fonts/',
      seen.paths.every((path) => path.startsWith('/ecmact/fonts/')),
      seen.paths.join(','),
    );
    check(
      name,
      'ru: only images ask other origins',
      seen.foreign.every((entry) => entry.startsWith('image ')),
      `${seen.foreign.length} refused`,
    );
    if (name === 'chromium') await page.screenshot({ path: `${out}/home-ru-1280.png` });
    await context.close();
  }
  {
    const { context, page, seen } = await open(browser, { url: home });
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    check(
      name,
      'en: no Cyrillic file is requested',
      !seen.files.some((file) => file.includes('cyrillic')),
      seen.files.join(','),
    );
    check(
      name,
      'en: the Latin files are requested',
      seen.files.includes('geist-latin.woff2') && seen.files.includes('geist-mono-latin.woff2'),
      seen.files.join(','),
    );
    check(
      name,
      'en: every font request is under /ecmact/fonts/',
      seen.paths.every((path) => path.startsWith('/ecmact/fonts/')),
      seen.paths.join(','),
    );
    check(
      name,
      'en: only images ask other origins',
      seen.foreign.every((entry) => entry.startsWith('image ')),
      `${seen.foreign.length} refused`,
    );
    if (name === 'chromium') await page.screenshot({ path: `${out}/home-en-1280.png` });
    await context.close();
  }

  // AC-05: the arrows of the real pager are drawn by the fallback stack.
  {
    const { context, page } = await open(browser, { url: `${home}docs/components` });
    await page.waitForSelector('.pager-link');
    await page.evaluate(() => document.fonts.ready);
    const arrows = await page.evaluate(() => {
      const link = document.querySelector('.pager-link');
      const style = getComputedStyle(link);
      const width = (family) => {
        const span = document.createElement('span');
        span.textContent = '←→';
        span.style.cssText = `position:absolute;white-space:nowrap;font:${style.fontWeight} 32px ${family}`;
        document.body.append(span);
        const value = span.getBoundingClientRect().width;
        span.remove();
        return value;
      };
      return {
        weight: style.fontWeight,
        family: style.fontFamily,
        site: width(style.fontFamily),
        fallback: width('ui-sans-serif, system-ui, sans-serif'),
      };
    });
    check(
      name,
      'pager: the arrows have a width and are drawn by the fallback stack',
      arrows.site > 0 && arrows.site === arrows.fallback,
      JSON.stringify(arrows),
    );
    if (name === 'chromium')
      await page.locator('.pager').screenshot({ path: `${out}/pager-arrows.png` });
    await context.close();
  }

  // AC-04: blocked and delayed font requests leave the first screen readable.
  for (const mode of ['block', 'delay']) {
    const { context, page, seen } = await open(browser, { url: home, fonts: mode, delay: 4000 });
    await page.waitForTimeout(800);
    const early = await readable(page);
    check(
      name,
      `${mode}: heading and action readable at 0.8 s`,
      early.heading === true && early.action === true,
      JSON.stringify(early),
    );
    if (mode === 'delay') {
      const loaded = await page.evaluate(() =>
        [...document.fonts].some((face) => face.status === 'loaded'),
      );
      check(name, 'delay: no font face is loaded at 0.8 s', !loaded);
      if (name === 'chromium') {
        const session = await context.newCDPSession(page);
        const shot = await session.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(`${out}/home-en-fonts-delayed.png`, Buffer.from(shot.data, 'base64'));
      }
      await page.waitForLoadState('load');
      await page.waitForTimeout(5000);
    } else {
      await page.waitForLoadState('load');
      if (name === 'chromium') await page.screenshot({ path: `${out}/home-en-fonts-blocked.png` });
    }
    const shift = await page.evaluate(() => window.__shift);
    const late = await readable(page);
    check(
      name,
      `${mode}: still readable at the end`,
      late.heading === true && late.action === true,
      JSON.stringify(late),
    );
    if (name === 'chromium') shifts[mode] = Number(shift.toFixed(4));
    await context.close();
  }
  await browser.close();
}
await writeFile(
  `${out}/layout-shift.json`,
  `${JSON.stringify({ engine: 'chromium', method: 'PerformanceObserver layout-shift without recent input, home page at 1280x800, fonts blocked, or each font request delayed 4 s; firefox and webkit do not report layout-shift', shifts }, null, 2)}\n`,
);
console.log('layout shift (chromium)', JSON.stringify(shifts));
server.close();
if (failed) process.exitCode = 1;
