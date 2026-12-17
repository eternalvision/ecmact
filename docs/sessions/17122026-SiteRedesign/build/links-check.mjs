import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US2.2 (AC-01, AC-02, AC-03, AC-05). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/links-check.mjs
 *
 * In Chromium, Firefox and WebKit, in the light theme and in the dark one, in English and in Russian, it checks that
 *  - a code card of a guide has linked names, each with a dotted underline in the bronze of the dark set, the colour
 *    of its token, and a focus ring of the dark set (A07: the light theme does not reach into the card);
 *  - the card and its `pre` declare `color-scheme: dark` in the light theme, so a scrollbar is dark too;
 *  - a click on a name goes to its guide through the router, with no reload (a marker on `window` survives);
 *  - at 360 px no page of the guides scrolls sideways, and a long line scrolls inside its `pre`, which takes the focus.
 * Chromium also writes the captures into `captures/us2.2`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us2.2';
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

const open = async (browser, { path, scheme, width, lang }) => {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    colorScheme: scheme,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.addInitScript((value) => localStorage.setItem('ecmact-site-locale', value), lang);
  await page.goto(`${origin}/ecmact${path}`, { waitUntil: 'load' });
  await page.waitForSelector('.code a.code-link');
  return { context, page };
};

const measure = (page) =>
  page.evaluate(() => {
    const link = document.querySelector('.code a.code-link');
    const card = link.closest('.code');
    const pre = link.closest('pre');
    const style = getComputedStyle(link);
    const token = getComputedStyle(link.parentElement);
    link.focus();
    link.scrollIntoView({ block: 'center' });
    const ring = getComputedStyle(link);
    const result = {
      text: link.textContent,
      href: link.getAttribute('href'),
      decoration: style.textDecorationLine + ' ' + style.textDecorationStyle,
      decorationColor: style.textDecorationColor,
      color: style.color,
      parentColor: token.color,
      cardScheme: getComputedStyle(card).colorScheme,
      preScheme: getComputedStyle(pre).colorScheme,
      outline: ring.outlineColor,
      outlineStyle: ring.outlineStyle,
      radius: getComputedStyle(card).borderTopLeftRadius,
      preTab: pre.getAttribute('tabindex'),
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
    link.blur();
    return result;
  });

for (const [name, type] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await type.launch();
  for (const scheme of ['light', 'dark']) {
    for (const lang of ['en', 'ru']) {
      const { context, page } = await open(browser, {
        path: '/docs/components',
        scheme,
        width: 1280,
        lang,
      });
      const label = `${scheme} ${lang}`;
      const m = await measure(page);
      check(
        name,
        `${label}: a linked name has a dotted underline`,
        m.decoration === 'underline dotted',
        m.decoration,
      );
      check(
        name,
        `${label}: the underline is the bronze of the dark set`,
        m.decorationColor === 'rgb(169, 143, 108)',
        m.decorationColor,
      );
      check(
        name,
        `${label}: the name keeps its token colour`,
        m.color === m.parentColor,
        `${m.color} vs ${m.parentColor}`,
      );
      check(
        name,
        `${label}: the card and its pre are dark`,
        m.cardScheme === 'dark' && m.preScheme === 'dark',
        `${m.cardScheme} ${m.preScheme}`,
      );
      check(
        name,
        `${label}: the focus ring is the bronze of the dark set`,
        m.outline === 'rgb(198, 173, 136)' && m.outlineStyle !== 'none',
        `${m.outline} ${m.outlineStyle}`,
      );
      check(
        name,
        `${label}: radius 16px, pre in the tab order`,
        m.radius === '16px' && m.preTab === '0',
        `${m.radius} ${m.preTab}`,
      );
      if (lang === 'en') {
        await page.evaluate(() => (window.__alive = true));
        const target = await page.locator('.code a.code-link').first().getAttribute('href');
        await page.locator('.code a.code-link').first().click();
        await page.waitForURL(`**${target}*`);
        const alive = await page.evaluate(() => window.__alive === true);
        check(name, `${label}: a click goes to ${target} with no reload`, alive);
      }
      if (name === 'chromium') {
        const { page: shot } = await open(browser, {
          path: '/docs/components',
          scheme,
          width: 1280,
          lang,
        });
        await shot.locator('.code').nth(2).scrollIntoViewIfNeeded();
        await shot
          .locator('.code')
          .nth(2)
          .screenshot({ path: `${out}/code-card-${scheme}-${lang}.png` });
        await shot.locator('.code a.code-link').nth(1).hover();
        await shot
          .locator('.code')
          .nth(2)
          .screenshot({ path: `${out}/code-card-${scheme}-${lang}-hover.png` });
        await shot.close();
      }
      await context.close();
    }
  }
  const { context, page } = await open(browser, {
    path: '/docs/components',
    scheme: 'light',
    width: 360,
    lang: 'en',
  });
  const narrow = await page.evaluate(() => {
    const wide = [...document.querySelectorAll('.code pre')].find(
      (pre) => pre.scrollWidth > pre.clientWidth,
    );
    return {
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      scrolls: wide !== undefined,
    };
  });
  check(
    name,
    '360 px: the page does not scroll sideways and a long line scrolls inside its card',
    !narrow.sideways && narrow.scrolls,
    JSON.stringify(narrow),
  );
  if (name === 'chromium') await page.screenshot({ path: `${out}/components-360-light.png` });
  await context.close();
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
