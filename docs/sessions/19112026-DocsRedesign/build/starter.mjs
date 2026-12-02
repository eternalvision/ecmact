import fs from 'node:fs';
import path from 'node:path';
import pw from 'playwright';

/*
 * Captures and measures the pages of a scaffolded starter. Run from the repository root with the dev servers of
 * the scaffolds running:
 *
 *   PAGES=plain=http://localhost:5391/,tailwind=http://localhost:5392/ OUT=./out node docs/sessions/19112026-DocsRedesign/build/starter.mjs
 *
 * Environment: PAGES (comma separated `name=address` pairs; the arguments of the command are read the same way
 * when PAGES is not set), OUT (folder for the captures and `starter-report.json`, default `./out`), ENGINE
 * (chromium, firefox or webkit, default chromium).
 *
 * Every page is opened at 360 and 1280 px in the light and in the dark color scheme and saved as
 * `<name>-<width>-<scheme>.png`. The report lists, for each of the four runs: requests to other origins than the
 * page, whether the page scrolls sideways, the computed font-family and line-height of the first h1 and the first button (also inside shadow roots), and the
 * computed outline of every element that Tab reaches (through shadow roots).
 */
const spec = process.env.PAGES ?? process.argv.slice(2).join(',');
const OUT = process.env.OUT ?? './out';
const engine = process.env.ENGINE ?? 'chromium';
const pages = spec
  .split(',')
  .filter(Boolean)
  .map((pair) => {
    const at = pair.indexOf('=');
    return { name: pair.slice(0, at), url: pair.slice(at + 1) };
  });
if (pages.length === 0) {
  console.error('Give PAGES=name=address,... or the pairs as arguments.');
  process.exit(1);
}
const WIDTHS = [360, 1280];
const SCHEMES = ['light', 'dark'];

/**
 * Describes the element that has the focus, through the shadow roots.
 *
 * @returns The tag path, the label and the computed outline, or null when the body has the focus.
 */
const readFocus = () => {
  let element = document.activeElement;
  const path = [];
  while (element && element.shadowRoot && element.shadowRoot.activeElement) {
    path.push(element.localName);
    element = element.shadowRoot.activeElement;
  }
  if (!element || element === document.body) return null;
  const style = getComputedStyle(element);
  path.push(element.localName);
  return {
    path: path.join(' > '),
    label: (element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 40),
    outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
    offset: style.outlineOffset,
  };
};

/**
 * Measures the page after it settled.
 *
 * @returns The overflow flag and the type of the first h1 and button.
 */
const readPage = () => {
  const find = (root, selector) => {
    const found = root.querySelector(selector);
    if (found) return found;
    for (const host of root.querySelectorAll('*')) {
      const inner = host.shadowRoot ? find(host.shadowRoot, selector) : null;
      if (inner) return inner;
    }
    return null;
  };
  const h1 = find(document, 'h1');
  const button = find(document, 'button');
  const buttonStyle = button ? getComputedStyle(button) : null;
  const style = h1 ? getComputedStyle(h1) : null;
  const root = document.documentElement;
  return {
    overflowX: root.scrollWidth > root.clientWidth,
    scrollWidth: root.scrollWidth,
    clientWidth: root.clientWidth,
    h1FontFamily: style ? style.fontFamily : null,
    h1LineHeight: style ? style.lineHeight : null,
    buttonFontFamily: buttonStyle ? buttonStyle.fontFamily : null,
    buttonFontSize: buttonStyle ? buttonStyle.fontSize : null,
    buttonLineHeight: buttonStyle ? buttonStyle.lineHeight : null,
  };
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await pw[engine].launch();
const report = [];
for (const { name, url } of pages) {
  const origin = new URL(url).origin;
  for (const width of WIDTHS) {
    for (const scheme of SCHEMES) {
      const context = await browser.newContext({
        viewport: { width, height: 800 },
        colorScheme: scheme,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const foreign = [];
      page.on('request', (request) => {
        const target = request.url();
        if (/^(data|blob):/.test(target)) return;
        if (new URL(target).origin !== origin) foreign.push(target);
      });
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const measured = await page.evaluate(readPage);
      const stops = [];
      for (let step = 0; step < 30; step++) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(readFocus);
        if (!stop) break;
        stops.push(stop);
      }
      const file = `${name}-${width}-${scheme}.png`;
      await page.screenshot({ path: path.join(OUT, file), fullPage: true });
      report.push({
        name,
        width,
        scheme,
        file,
        foreignRequests: foreign,
        ...measured,
        tabStops: stops,
      });
      await context.close();
    }
  }
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'starter-report.json'), JSON.stringify(report, null, 2));
report.forEach((row) =>
  console.log(
    `${row.file}: foreign=${row.foreignRequests.length} overflowX=${row.overflowX} stops=${row.tabStops.length} h1=${row.h1FontFamily} lh=${row.h1LineHeight}`,
  ),
);
