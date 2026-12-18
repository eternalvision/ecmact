import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

/*
 * The browser check of US4.2 (V03, V08, V09 for the eight widget looks). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/looks.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. For each of the eight widgets it takes a capture inside the host
 * page that shows it (`public/hosts/*.html`, a page with its own fonts and colours), at 1280 and 360 px, in the
 * light and the dark scheme of the visitor, and with reduced motion so the capture is still. It checks that no host
 * page scrolls sideways at 360 px, that a widget is not wider than its host, and measures the contrast of every
 * text element inside each look where the background is one flat colour (a text over a gradient or an image is
 * listed as `mixed` for the eye). The numbers go to `looks.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us4.2';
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

/** The host page that each widget is captured in. */
const where = {
  'print-quote': 'zine',
  'moon-dial': 'cafe',
  'proof-clock': 'cafe',
  'row-counter': 'kids',
  'feed-lamp': 'terminal',
  'morse-key': 'terminal',
  'fret-map': 'kids',
  'clue-box': 'cafe',
};

await mkdir(out, { recursive: true });
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

/** Runs inside the page: the contrast of every text element in a widget. */
const measure = (tag) => {
  const parse = (colour) => {
    const m = colour.match(/rgba?\(([^)]+)\)/) ?? colour.match(/color\(srgb ([^)]+)\)/);
    if (!m) return null;
    const parts = m[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    const scale = colour.startsWith('color(') ? 255 : 1;
    return { r: parts[0] * scale, g: parts[1] * scale, b: parts[2] * scale, a: parts[3] ?? 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const element = document.querySelector(tag);
  const shadow = element.shadowRoot;
  const rows = [];
  const walker = document.createTreeWalker(shadow, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim();
    const holder = node.parentElement;
    if (!text || !holder || holder.localName === 'style' || seen.has(holder)) continue;
    seen.add(holder);
    const style = getComputedStyle(holder);
    if (style.visibility === 'hidden' || holder.closest('[aria-hidden="true"]')) continue;
    if (holder.getBoundingClientRect().width < 2) continue;
    let colour = parse(style.color);
    let under = null;
    let mixed = false;
    for (let at = holder; at; at = at.parentElement ?? at.getRootNode().host ?? null) {
      const s = getComputedStyle(at);
      if (s.backgroundImage !== 'none') {
        mixed = true;
        break;
      }
      const cap = getComputedStyle(at, '::before');
      const bg =
        cap.content !== 'none' &&
        cap.backgroundImage === 'none' &&
        parse(cap.backgroundColor)?.a > 0
          ? parse(cap.backgroundColor)
          : parse(s.backgroundColor);
      if (bg && bg.a > 0) {
        under = under ? over(under, bg) : bg;
        if (bg.a >= 1) break;
      }
      if (at === element) break;
    }
    if (mixed || !colour || !under) {
      rows.push({ text: text.slice(0, 24), ratio: 'mixed' });
      continue;
    }
    if (colour.a < 1) colour = over(colour, under);
    const a = lum(colour);
    const b = lum(under);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    rows.push({
      text: text.slice(0, 24),
      ratio: Number(ratio.toFixed(2)),
      size: style.fontSize,
      weight: style.fontWeight,
    });
  }
  return rows;
};

const browser = await chromium.launch();
for (const scheme of ['light', 'dark']) {
  for (const [width, height] of [
    [1280, 800],
    [360, 760],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      colorScheme: scheme,
      reducedMotion: 'reduce',
    });
    for (const host of new Set(Object.values(where))) {
      const page = await context.newPage();
      const failedFonts = [];
      page.on('requestfailed', (request) => failedFonts.push(request.url()));
      await page.goto(`${base}/hosts/${host}.html`);
      await page.waitForTimeout(600);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      report[`${host}-${scheme}-${width}-overflow`] = overflow;
      check(`${host} ${scheme} ${width} no sideways overflow`, overflow <= 0, String(overflow));
      for (const [tag, at] of Object.entries(where)) {
        if (at !== host) continue;
        const locator = page.locator(tag).first();
        await locator.scrollIntoViewIfNeeded();
        await locator.screenshot({ path: join(out, `${tag}-${scheme}-${width}.png`) });
        const wide = await page.evaluate((name) => {
          const el = document.querySelector(name);
          const box = el.getBoundingClientRect();
          const parent = el.parentElement.getBoundingClientRect();
          return {
            widget: Math.round(box.width),
            host: Math.round(parent.width),
            scroll: el.scrollWidth - el.clientWidth,
          };
        }, tag);
        report[`${tag}-${scheme}-${width}-box`] = wide;
        check(
          `${tag} ${scheme} ${width} fits its host`,
          wide.widget <= wide.host + 1 && wide.scroll <= 0,
          JSON.stringify(wide),
        );
        if (width === 1280) {
          const rows = await page.evaluate(measure, tag);
          report[`${tag}-${scheme}-contrast`] = rows;
          const low = rows.filter((row) => typeof row.ratio === 'number' && row.ratio < 4.5);
          check(`${tag} ${scheme} text keeps 4.5:1`, low.length === 0, JSON.stringify(low));
        }
      }
      await page.close();
    }
    await context.close();
  }
}
await browser.close();
server.close();
await writeFile(join(out, 'looks.json'), `${JSON.stringify(report, null, 2)}\n`);
if (failed) process.exitCode = 1;
