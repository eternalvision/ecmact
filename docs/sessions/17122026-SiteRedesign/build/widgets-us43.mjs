import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US4.3 (rate-swap, project-card, pin-pad). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/widgets-us43.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In the three engines it opens the two host pages at 360 px and
 * checks that nothing scrolls sideways, that no page error is raised, that no request leaves the site, and that the
 * keyboard reaches and works each widget. In Chromium it takes the captures of the host pages and of the gallery
 * sections at 1280 and 360 px in both themes of the site, and measures the contrast of the text that has a solid
 * ground, with and without reduced motion. The numbers go to `widgets.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us4.3';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.json': 'application/json',
};
const requests = [];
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
const origin = `http://localhost:${server.address().port}`;
const base = `${origin}/ecmact`;

await mkdir(out, { recursive: true });
const report = { contrast: {}, checks: {} };
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  report.checks[name] = ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

/** Relative luminance and contrast by the WCAG formula, for colours as `rgb()` text. */
const lum = (c) => {
  const [r, g, b] = c
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  for (const host of ['travel', 'portfolio']) {
    const context = await browser.newContext({ viewport: { width: 360, height: 760 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (!request.url().startsWith(origin)) requests.push(request.url());
    });
    await page.goto(`${base}/hosts/${host}.html`);
    await page.waitForTimeout(800);
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    check(`${name} ${host} 360 does not scroll sideways`, !wide);
    check(`${name} ${host} raises no page error`, errors.length === 0, errors.join(' | '));
    if (host === 'portfolio') {
      await page.locator('project-card a.card').focus();
      const focused = await page.evaluate(() => {
        const card = document.querySelector('project-card').shadowRoot.activeElement;
        return card ? `${card.className}:${getComputedStyle(card).outlineStyle}` : 'none';
      });
      check(
        `${name} portfolio card takes the keyboard focus and shows its ring`,
        focused === 'card:solid',
        focused,
      );
    }
    if (host === 'travel') {
      const swap = page.locator('rate-swap').locator('.amt');
      await swap.fill('200');
      const sum = await page.locator('rate-swap').locator('.sum').textContent();
      check(`${name} rate-swap converts a typed amount`, sum === '4,860.00', sum);
      await page.locator('rate-swap').locator('.flip').focus();
      await page.keyboard.press('Enter');
      const after = await page.locator('rate-swap').locator('.cur').first().textContent();
      check(`${name} rate-swap swaps by keyboard`, after.includes('CZK'), after);
      const pad = page.locator('pin-pad');
      await pad.locator('.k', { hasText: '4' }).focus();
      for (const digit of ['4', '8', '2', '1']) await page.keyboard.type(digit);
      await pad.locator('.k.ok').focus();
      await page.keyboard.press('Enter');
      const note = await pad.locator('.note').textContent();
      check(
        `${name} pin-pad accepts the right code from the keyboard`,
        note === 'Code accepted.',
        note,
      );
    }
    await context.close();
  }
  await browser.close();
}
check('no request leaves the site', requests.length === 0, requests.join(' '));

const browser = await chromium.launch();
const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
for (const host of ['travel', 'portfolio']) {
  for (const [width, viewport] of Object.entries(sizes)) {
    const page = await browser.newPage({ viewport });
    await page.goto(`${base}/hosts/${host}.html`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(out, `host-${host}-${width}.png`), fullPage: true });
    await page.close();
  }
}
for (const theme of ['dark', 'light']) {
  for (const [width, viewport] of Object.entries(sizes)) {
    const context = await browser.newContext({ viewport });
    await context.addInitScript((value) => {
      localStorage.setItem(
        'ecmact-site-theme',
        JSON.stringify({ state: { mode: value }, version: 1 }),
      );
    }, theme);
    const page = await context.newPage();
    await page.goto(`${base}/widgets`);
    await page.waitForTimeout(2500);
    for (const host of ['travel', 'portfolio']) {
      const section = page
        .locator('section.host')
        .filter({ has: page.locator(`a[href$="/hosts/${host}.html"]`) });
      check(`gallery has a frame for ${host}`, (await section.count()) === 1);
      await section.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      await section.screenshot({ path: join(out, `gallery-${host}-${theme}-${width}.png`) });
    }
    for (const tag of ['rate-swap', 'project-card', 'pin-pad']) {
      const reference = page.locator('.widget-reference').filter({ has: page.locator(`#${tag}`) });
      check(`gallery has a reference for ${tag}`, (await reference.count()) === 1);
      if (theme === 'dark' && width === '1280') {
        await reference.scrollIntoViewIfNeeded();
        await reference.screenshot({ path: join(out, `reference-${tag}-${theme}-${width}.png`) });
      }
    }
    await context.close();
  }
}

for (const reduced of ['no-preference', 'reduce']) {
  const context = await browser.newContext({ viewport: sizes[1280], reducedMotion: reduced });
  const page = await context.newPage();
  await page.goto(`${base}/hosts/travel.html`);
  await page.waitForTimeout(1500);
  const colors = await page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const norm = (color) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    };
    const read = (tag, selector, ground) => {
      const root = document.querySelector(tag).shadowRoot;
      const text = norm(getComputedStyle(root.querySelector(selector)).color);
      const element = root.querySelector(ground);
      const solid = getComputedStyle(element).backgroundColor;
      const back = norm(
        solid === 'rgba(0, 0, 0, 0)' ? getComputedStyle(element).getPropertyValue('--body') : solid,
      );
      return { text, back };
    };
    return {
      'rate-swap label': read('rate-swap', '.lbl', '.swap-box'),
      'rate-swap rate': read('rate-swap', '.rate', '.swap-box'),
      'rate-swap amount': read('rate-swap', '.amt', '.swap-box'),
      'rate-swap result': read('rate-swap', '.sum', '.swap-box'),
      'pin-pad heading': read('pin-pad', '.hd', '.pad-box'),
      'pin-pad count': read('pin-pad', '.count', '.pad-box'),
      'pin-pad note': read('pin-pad', '.note', '.pad-box'),
      'pin-pad key': read('pin-pad', '.k', '.k'),
    };
  });
  const moving = await page.evaluate(() => {
    const animated = (tag) =>
      [...document.querySelector(tag).shadowRoot.querySelectorAll('*')].filter(
        (element) =>
          getComputedStyle(element).animationName !== 'none' ||
          ['::before', '::after'].some(
            (pseudo) => getComputedStyle(element, pseudo).animationName !== 'none',
          ),
      ).length;
    return { 'rate-swap': animated('rate-swap'), 'pin-pad': animated('pin-pad') };
  });
  if (reduced === 'reduce') {
    check(
      'reduced motion: nothing animates',
      moving['rate-swap'] === 0 && moving['pin-pad'] === 0,
      JSON.stringify(moving),
    );
  } else {
    check(
      'normal motion: the rolls and the caret run',
      moving['rate-swap'] > 0 && moving['pin-pad'] > 0,
      JSON.stringify(moving),
    );
    for (const [label, { text, back }] of Object.entries(colors)) {
      const value = Number(ratio(text, back).toFixed(2));
      report.contrast[label] = value;
      check(`contrast ${label}`, value >= 4.5, `${value}:1`);
    }
  }
  await context.close();
}
await browser.close();
server.close();
await writeFile(join(out, 'widgets.json'), `${JSON.stringify(report, null, 2)}\n`);
process.exit(failed ? 1 : 0);
