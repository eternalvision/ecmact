import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';

/*
 * The browser check of US4.4 (V06, V08, V09, AC-05 for `weather-strip`, `code-sheet` and `mail-slip`). Run from the
 * repository root after `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/widgets-us44.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In Chromium it takes the captures of the three host pages and of
 * the gallery frames at 1280 and 360 px (the gallery in both themes), and a close-up of each look in its states. In
 * the three engines it checks that the pages throw nothing and ask for no other origin, that nothing scrolls
 * sideways at 360 px, that the tabs of `code-sheet` move by the arrow keys, that a long line scrolls inside the
 * widget, and that with reduced motion nothing moves. In Chromium it measures the contrast of every text inside the
 * three looks against the pixels behind it. The numbers go to `us4.4.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us4.4';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};
const hosts = { travel: 'weather-strip', portfolio: 'code-sheet', newsroom: 'mail-slip' };

const foreign = [];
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
const base = `http://localhost:${port}/ecmact`;

await mkdir(out, { recursive: true });
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

/** Opens a host page with a recorder of errors and of every request that leaves the server. */
const open = async (browser, id, options = {}) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('request', (request) => {
    if (
      !request.url().startsWith(`http://localhost:${port}/`) &&
      !request.url().startsWith('data:')
    )
      foreign.push(request.url());
  });
  await page.goto(`${base}/hosts/${id}.html`);
  await page.waitForFunction((tag) => globalThis.customElements.get(tag) !== undefined, hosts[id]);
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
};

const luminance = ([r, g, b]) => {
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Reads every visible text of a widget: its rectangle and its colour. */
const texts = (page, tag) =>
  page.evaluate((name) => {
    const root = document.querySelector(name).shadowRoot;
    const found = [];
    root.querySelectorAll('*').forEach((element) => {
      const own = [...element.childNodes]
        .filter((node) => node.nodeType === 3 && node.textContent.trim() !== '')
        .map((node) => node.textContent.trim())
        .join(' ');
      if (own === '' || element.localName === 'style') return;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (box.width < 2 || box.height < 2 || style.visibility === 'hidden') return;
      if (element.closest('.sr')) return;
      const match = style.color.match(/[\d.]+/g).map(Number);
      found.push({
        text: own.slice(0, 40),
        rect: { x: box.x, y: box.y, width: box.width, height: box.height },
        color: match.slice(0, 3),
        alpha: match[3] ?? 1,
        size: parseFloat(style.fontSize),
      });
    });
    return found;
  }, tag);

/** The contrast of each text against the median pixel behind it. */
const contrast = async (page, tag) => {
  const list = await texts(page, tag);
  const shot = PNG.sync.read(await page.screenshot({ fullPage: true }));
  const scroll = await page.evaluate(() => [window.scrollX, window.scrollY]);
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  return list.map((item) => {
    const x0 = Math.max(0, Math.floor((item.rect.x + scroll[0]) * dpr));
    const y0 = Math.max(0, Math.floor((item.rect.y + scroll[1]) * dpr));
    const pixels = [];
    for (let y = y0; y < Math.min(shot.height, y0 + Math.ceil(item.rect.height * dpr)); y++)
      for (let x = x0; x < Math.min(shot.width, x0 + Math.ceil(item.rect.width * dpr)); x++) {
        const at = (y * shot.width + x) * 4;
        pixels.push([shot.data[at], shot.data[at + 1], shot.data[at + 2]]);
      }
    pixels.sort((a, b) => luminance(a) - luminance(b));
    const background = pixels[Math.floor(pixels.length / 2)] ?? [0, 0, 0];
    const color = item.color.map(
      (value, i) => value * item.alpha + background[i] * (1 - item.alpha),
    );
    return {
      text: item.text,
      size: item.size,
      ratio: Math.round(ratio(color, background) * 100) / 100,
    };
  });
};

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  let browser;
  try {
    browser = await engine.launch();
  } catch {
    check(`${name} is installed`, false, 'run npm run browsers:install');
    continue;
  }
  for (const [id, tag] of Object.entries(hosts)) {
    for (const [width, viewport] of Object.entries(sizes)) {
      const { context, page, errors } = await open(browser, id, { viewport, deviceScaleFactor: 1 });
      if (name === 'chromium')
        await page.screenshot({ path: join(out, `host-${id}-${width}.png`), fullPage: true });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      const inner = await page.evaluate((t) => {
        const el = document.querySelector(t);
        return Math.round(el.getBoundingClientRect().right - document.documentElement.clientWidth);
      }, tag);
      report[`${name}-${id}-${width}`] = { overflow, widgetRightEdgeOver: inner, errors };
      check(
        `${name} ${id} ${width} no sideways overflow, no error`,
        overflow <= 0 && inner <= 0 && errors.length === 0,
        JSON.stringify({ overflow, inner, errors }),
      );
      await context.close();
    }
    {
      const { context, page } = await open(browser, id, {
        viewport: sizes[1280],
        reducedMotion: 'reduce',
      });
      const moving = await page.evaluate(
        (t) =>
          document
            .querySelector(t)
            .shadowRoot.getAnimations({ subtree: true })
            .filter((a) => a.playState === 'running').length,
        tag,
      );
      report[`${name}-${id}-reduced-motion-animations`] = moving;
      check(`${name} ${tag} with reduced motion nothing runs`, moving === 0, String(moving));
      await context.close();
    }
  }

  // code-sheet: the arrow keys, and a long line that scrolls inside the widget
  {
    const { context, page } = await open(browser, 'portfolio', { viewport: sizes[360] });
    const tab = (n) => page.locator('code-sheet').locator(`[role="tab"]`).nth(n);
    await tab(0).focus();
    await page.keyboard.press('ArrowRight');
    const second = await tab(1).getAttribute('aria-selected');
    await page.keyboard.press('End');
    const last = await tab(2).getAttribute('aria-selected');
    await page.keyboard.press('Home');
    await tab(0).focus();
    const first = await tab(0).getAttribute('aria-selected');
    check(
      `${name} code-sheet tabs move by the arrow keys, End and Home`,
      second === 'true' && last === 'true' && first === 'true',
      `${second} ${last} ${first}`,
    );
    const scrolls = await page.evaluate(() => {
      const pre = document.querySelector('code-sheet').shadowRoot.querySelector('pre');
      return { scroll: pre.scrollWidth, client: pre.clientWidth };
    });
    report[`${name}-code-sheet-scroll`] = scrolls;
    check(
      `${name} code-sheet long line scrolls inside the widget`,
      scrolls.scroll > scrolls.client,
      JSON.stringify(scrolls),
    );
    await context.close();
  }
  if (name === 'chromium') {
    // the contrast of every text of the three looks, and a close-up of each state
    for (const [id, tag] of Object.entries(hosts)) {
      const { context, page } = await open(browser, id, {
        viewport: sizes[1280],
        deviceScaleFactor: 2,
        reducedMotion: 'reduce',
      });
      const closeup = async (label) => {
        await page.locator(tag).screenshot({ path: join(out, `look-${tag}-${label}.png`) });
        const list = await contrast(page, tag);
        report[`contrast-${tag}-${label}`] = list;
        const low = list.filter((item) => item.ratio < 4.5);
        check(
          `chromium ${tag} ${label} every text keeps 4.5:1`,
          low.length === 0,
          JSON.stringify(low),
        );
      };
      await closeup('default');
      if (tag === 'weather-strip') {
        await page.locator(tag).getByRole('button', { name: 'Oslo' }).click();
        await page.locator(tag).getByRole('button', { name: /Sat/ }).click();
        await closeup('oslo-saturday');
      }
      if (tag === 'code-sheet') {
        await page.locator(tag).getByRole('tab', { name: 'theme.css' }).click();
        await closeup('second-file');
      }
      if (tag === 'mail-slip') {
        await page.locator(tag).getByRole('button').click();
        await closeup('refused');
        await page.locator(tag).getByRole('textbox').fill('ada@example.com');
        await page.locator(tag).getByRole('button').click();
        await closeup('sent');
      }
      await context.close();
    }
    // the gallery frames in both themes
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
        await page.goto(`${base}/widgets`);
        await page.waitForSelector('.host-frame');
        for (const [id, tag] of Object.entries(hosts)) {
          const section = page.locator('.host', { hasText: `<${tag}>` }).first();
          await section.scrollIntoViewIfNeeded();
          await page.waitForTimeout(600);
          await section.screenshot({ path: join(out, `gallery-${id}-${theme}-${width}.png`) });
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        check(
          `chromium gallery ${theme} ${width} no sideways overflow`,
          overflow <= 0,
          String(overflow),
        );
        await context.close();
      }
    }
  }
  await browser.close();
}

check('no request left the server', foreign.length === 0, JSON.stringify([...new Set(foreign)]));
report.foreign = [...new Set(foreign)];
await writeFile(join(out, 'us4.4.json'), `${JSON.stringify(report, null, 2)}\n`);
server.close();
process.exit(failed ? 1 : 0);
