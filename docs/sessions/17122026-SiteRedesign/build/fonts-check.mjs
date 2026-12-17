import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US1.2 (AC-03 to AC-05). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/fonts-check.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/` and, in Chromium, Firefox and WebKit, checks that
 *  - every other origin is refused (the badges of the readme are images, and only they ask);
 *  - the Russian home page draws Cyrillic in Geist (`document.fonts.check`) and asks for the Cyrillic file,
 *    the English one asks for none, and every request goes to the one local origin, with all others refused;
 *  - with the font requests blocked, and with them delayed by 4 s, the heading and the main action are
 *    visible with text at once (the fallback stack), and the layout shift of the page is recorded;
 *  - the pager arrows `←` and `→` have a width and are drawn by the fallback stack, not by Geist.
 * Chromium also writes the captures into `captures/us1.2`.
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
const origin = `http://localhost:${port}`;
const home = `${origin}/ecmact/`;

let failed = false;
const check = (engine, name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(engine, ok ? 'ok    ' : 'FAILED', name, detail);
};

/**
 * Opens the home page in a fresh context and waits for it to settle.
 */
const open = async (browser, { url, fonts = 'allow', delay = 0 }) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const seen = { local: [], foreign: [] };
  await page.route('**/*', async (route) => {
    const address = new URL(route.request().url());
    if (address.origin !== origin) {
      seen.foreign.push(`${route.request().resourceType()} ${address.href}`);
      return route.abort();
    }
    if (address.pathname.endsWith('.woff2')) {
      seen.local.push(address.pathname.split('/').pop());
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
      action: look(document.querySelector('.button')),
    };
  });

for (const engine of [chromium, firefox, webkit]) {
  const name = engine.name();
  const browser = await engine.launch();

  // AC-03: Cyrillic in Geist on the Russian page, none on the English page, one origin.
  {
    const { context, page, seen } = await open(browser, { url: `${home}?lang=ru` });
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    const result = await page.evaluate(async () => {
      await document.fonts.load('400 16px Geist', 'Привет');
      return {
        cyrillic: document.fonts.check('400 16px Geist', 'Привет'),
        mono:
          (await document.fonts.load('400 16px "Geist Mono"', 'Привет'),
          document.fonts.check('400 16px "Geist Mono"', 'Привет')),
        lang: document.documentElement.lang,
      };
    });
    check(
      name,
      'ru: Cyrillic is drawn in Geist',
      result.cyrillic && result.mono,
      JSON.stringify(result),
    );
    check(
      name,
      'ru: the Cyrillic file is requested',
      seen.local.includes('geist-cyrillic.woff2'),
      seen.local.join(','),
    );
    check(
      name,
      'ru: no font, stylesheet or script of another origin is asked',
      !seen.foreign.some((entry) => /^(font|stylesheet|script) /.test(entry)),
      `${seen.foreign.length} requests of other origins refused, all images`,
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
      !seen.local.some((file) => file.includes('cyrillic')),
      seen.local.join(','),
    );
    check(
      name,
      'en: the Latin file is requested',
      seen.local.includes('geist-latin.woff2'),
      seen.local.join(','),
    );
    check(
      name,
      'en: no font, stylesheet or script of another origin is asked',
      !seen.foreign.some((entry) => /^(font|stylesheet|script) /.test(entry)),
      `${seen.foreign.length} requests of other origins refused, all images`,
    );
    if (name === 'chromium') await page.screenshot({ path: `${out}/home-en-1280.png` });

    // AC-05: the pager arrows are drawn by the fallback stack.
    const arrows = await page.evaluate(() => {
      const width = (family) => {
        const span = document.createElement('span');
        span.textContent = '←→';
        span.style.cssText = `position:absolute;font:400 32px ${family};white-space:nowrap`;
        document.body.append(span);
        const value = span.getBoundingClientRect().width;
        span.remove();
        return value;
      };
      return {
        site: width('Geist, ui-sans-serif, system-ui, sans-serif'),
        fallback: width('ui-sans-serif, system-ui, sans-serif'),
        geistCovers: document.fonts.check('400 32px Geist', '←→'),
      };
    });
    check(
      name,
      'arrows: drawn by the fallback stack, with a width',
      arrows.site > 0 && arrows.site === arrows.fallback,
      JSON.stringify(arrows),
    );
    if (name === 'chromium') {
      await page.evaluate(() => {
        const span = document.createElement('div');
        span.id = 'arrows';
        span.textContent = '← Previous    Next →';
        span.style.cssText =
          'position:fixed;left:24px;top:24px;font:400 32px Geist, ui-sans-serif, system-ui, sans-serif;color:#fff;background:#222;padding:12px';
        document.body.append(span);
      });
      await page.locator('#arrows').screenshot({ path: `${out}/pager-arrows.png` });
    }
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
      if (name === 'chromium') await page.screenshot({ path: `${out}/home-en-fonts-delayed.png` });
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
    console.log(
      name,
      'info   ',
      `${mode}: layout shift ${name === 'chromium' ? shift.toFixed(4) : 'not reported by this engine'}`,
      `requested ${seen.local.join(',')}`,
    );
    await context.close();
  }
  await browser.close();
}
server.close();
if (failed) process.exitCode = 1;
