import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';

/*
 * The browser check of US4.5 (blog-roll, news-wire, name-badge, link-tree: V06, V07, V09, AC-05). Run from the
 * repository root after `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/content-widgets.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In Chromium it takes the captures of the two host pages and of the
 * four sections of `/widgets` at 1280 and 360 px in both themes, and measures: sideways overflow, the font files that
 * were asked for and the ones that loaded, the contrast of every text inside its look (the background is read from a
 * screenshot with the text made transparent), and the targets of the controls. In the three engines it drives each
 * widget with real keys. With reduced motion it checks that nothing runs. The numbers go to `content-widgets.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us4.5';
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

await mkdir(out, { recursive: true });
const report = { fonts: {}, contrast: [], overflow: {}, targets: [] };
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const hosts = { newsroom: ['news-wire', 'blog-roll'], portfolio: ['name-badge', 'link-tree'] };
const tags = Object.values(hosts).flat();
const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };

/**
 * Computes the contrast ratio of two colours.
 *
 * @param {number[]} a - The first colour, as r, g, b.
 * @param {number[]} b - The second colour.
 * @returns {number} The ratio.
 */
const ratio = (a, b) => {
  const lum = ([r, g, bl]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * Reads a computed colour, in `rgb()` or `color(srgb)` form.
 *
 * @param {string} text - The computed value.
 * @returns {[number[], number]} The channels from 0 to 255 and the alpha.
 */
const parseColor = (text) => {
  const numbers = text.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
  if (text.startsWith('color(')) return [numbers.slice(0, 3).map((v) => v * 255), numbers[3] ?? 1];
  return [numbers.slice(0, 3), numbers[3] ?? 1];
};

/**
 * Reads the contrast of every text of a widget: its colour against the median pixel under it with the text hidden.
 *
 * @param {import('playwright').Page} page - The page.
 * @param {string} tag - The widget.
 * @returns {Promise<object[]>} The rows.
 */
const contrastOf = async (page, tag) => {
  const items = await page.evaluate((name) => {
    const host = document.querySelector(name);
    const rootNode = host.shadowRoot;
    const rows = [];
    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent.trim();
      const parent = node.parentElement;
      if (!text || !parent || parent.localName === 'style') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      const style = getComputedStyle(parent);
      if (rect.width < 2 || rect.height < 2 || style.visibility === 'hidden') continue;
      rows.push({
        text: text.slice(0, 30),
        color: style.color,
        opacity: Number(style.opacity),
        size: parseFloat(style.fontSize),
        weight: Number(style.fontWeight),
        x: rect.x + window.scrollX,
        y: rect.y + window.scrollY,
        w: rect.width,
        h: rect.height,
      });
    }
    return rows;
  }, tag);
  await page.addStyleTag({ content: `${tag}{}` });
  await page.evaluate((name) => {
    const style = document.createElement('style');
    style.id = 'hide-text';
    style.textContent =
      '*{color:transparent!important;text-decoration:none!important;caret-color:transparent!important}';
    document.querySelector(name).shadowRoot.append(style);
  }, tag);
  const rows = [];
  for (const item of items) {
    const clip = { x: item.x, y: item.y, width: Math.max(2, item.w), height: Math.max(2, item.h) };
    const png = PNG.sync.read(await page.screenshot({ clip, fullPage: true }));
    const px = [];
    for (let i = 0; i < png.data.length; i += 4)
      px.push([png.data[i], png.data[i + 1], png.data[i + 2]]);
    const med = (n) => px.map((p) => p[n]).sort((a, b) => a - b)[Math.floor(px.length / 2)];
    const bg = [med(0), med(1), med(2)];
    const [channels, a] = parseColor(item.color);
    const alpha = a * item.opacity;
    const fg = channels.map((value, n) => Math.round(value * alpha + bg[n] * (1 - alpha)));
    const large = item.size >= 24 || (item.size >= 18.66 && item.weight >= 700);
    rows.push({
      tag,
      text: item.text,
      ratio: Math.round(ratio(fg, bg) * 100) / 100,
      need: large ? 3 : 4.5,
    });
  }
  await page.evaluate(
    (name) => document.querySelector(name).shadowRoot.querySelector('#hide-text')?.remove(),
    tag,
  );
  return rows;
};

const chromiumBrowser = await chromium.launch();
for (const theme of ['dark', 'light']) {
  for (const [width, viewport] of Object.entries(sizes)) {
    const context = await chromiumBrowser.newContext({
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
    await page.goto(`${base}/widgets`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    for (const tag of tags) {
      const section = page.locator('.widget-reference', { has: page.locator(`#${tag}`) });
      await section.scrollIntoViewIfNeeded();
      await section.screenshot({ path: `${out}/gallery-${tag}-${theme}-${width}.png` });
    }
    await context.close();
  }
}

for (const [host, list] of Object.entries(hosts)) {
  for (const [width, viewport] of Object.entries(sizes)) {
    const context = await chromiumBrowser.newContext({ viewport, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const asked = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.woff2')) asked.push(request.url().split('/').pop());
    });
    const other = [];
    page.on('request', (request) => {
      // The network widgets of the same host page (market-chart, sky-feed) ask their own services; my widgets must not.
      const network =
        /^https:\/\/(api\.exchange\.coinbase\.com|public\.api\.bsky\.app|cdn\.bsky\.app)\//;
      if (
        !request.url().startsWith(`http://localhost:${server.address().port}`) &&
        !network.test(request.url())
      )
        other.push(request.url());
    });
    await page.goto(`${base}/hosts/${host}.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/host-${host}-${width}.png`, fullPage: true });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const hostsWide = await page.evaluate(
      (names) =>
        names.map((name) => {
          const el = document.querySelector(name);
          const root = el.shadowRoot;
          const box = el.getBoundingClientRect();
          const inner = [...root.querySelectorAll('*')].reduce(
            (m, n) => Math.max(m, n.getBoundingClientRect().right),
            0,
          );
          return [name, Math.round(inner - box.right)];
        }),
      list,
    );
    report.overflow[`${host}-${width}`] = { page: wide, widgets: Object.fromEntries(hostsWide) };
    check(`${host} at ${width}: no sideways scroll of the page`, wide <= 0, String(wide));
    hostsWide.forEach(([name, spill]) =>
      check(`${host} at ${width}: ${name} stays inside its box`, spill <= 1, String(spill)),
    );
    check(
      `${host} at ${width}: nothing is asked of another origin`,
      other.length === 0,
      other.join(' '),
    );
    report.fonts[`${host}-${width}`] = [...new Set(asked)];
    if (width === '1280') {
      const loaded = await page.evaluate(() =>
        [...document.fonts]
          .filter((f) => f.family.includes('ecmact-w-'))
          .map((f) => `${f.family}:${f.status}`),
      );
      report.fonts[`${host}-registered`] = loaded;
      check(
        `${host}: fonts are registered with the prefix`,
        loaded.length > 0,
        String(loaded.length),
      );
      for (const tag of list) report.contrast.push(...(await contrastOf(page, tag)));
      const targets = await page.evaluate(
        (names) =>
          names.flatMap((name) =>
            [
              ...document
                .querySelector(name)
                .shadowRoot.querySelectorAll('a, button, label.turn, input'),
            ].map((n) => {
              const r = n.getBoundingClientRect();
              return {
                tag: name,
                el: n.localName + '.' + n.className,
                w: Math.round(r.width),
                h: Math.round(r.height),
              };
            }),
          ),
        list,
      );
      report.targets.push(...targets);
    }
    const running = await page.evaluate(
      (names) =>
        names.flatMap((name) =>
          document
            .querySelector(name)
            .shadowRoot.getAnimations({ subtree: true })
            .filter((a) => a.playState === 'running')
            .map(() => name),
        ),
      list,
    );
    check(
      `${host} at ${width}: with reduced motion nothing runs`,
      running.length === 0,
      running.join(','),
    );
    await context.close();
  }
}
// The default palettes: the four widgets with no attributes and no colours of the host, on a plain page.
{
  const context = await chromiumBrowser.newContext({
    viewport: sizes[1280],
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(`${base}/hosts/newsroom.html`, { waitUntil: 'networkidle' });
  await page.evaluate((names) => {
    document.head.querySelectorAll('style').forEach((node) => node.remove());
    document.body.replaceChildren(
      ...names.map((name) => {
        const holder = document.createElement('div');
        holder.style.cssText = 'padding:20px;background:#ffffff';
        holder.append(document.createElement(name));
        return holder;
      }),
    );
  }, tags);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/defaults-1280.png`, fullPage: true });
  for (const tag of tags) {
    const rows = await contrastOf(page, tag);
    report.contrast.push(...rows.map((row) => ({ ...row, palette: 'default' })));
  }
  await context.close();
}

// The focus is visible: a focused control draws something that the same control does not draw unfocused.
{
  const context = await chromiumBrowser.newContext({
    viewport: sizes[1280],
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  report.focus = [];
  for (const [host, list] of Object.entries(hosts)) {
    await page.goto(`${base}/hosts/${host}.html`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.keyboard.press('Shift');
    for (const tag of list) {
      const controls = await page.locator(`${tag} a, ${tag} button, ${tag} input`).count();
      for (let index = 0; index < controls; index++) {
        const control = page.locator(`${tag} a, ${tag} button, ${tag} input`).nth(index);
        await page.locator(tag).scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollBy(0, -80));
        const box = await page.locator(tag).boundingBox();
        const clip = {
          x: box.x - 8,
          y: box.y - 8,
          width: box.width + 16,
          height: Math.min(box.height + 16, 780 - Math.max(0, box.y - 8)),
        };
        await page.evaluate(() => document.activeElement?.blur?.());
        const before = await page.screenshot({ clip });
        await control.focus();
        await page.keyboard.press('Shift');
        const after = await page.screenshot({ clip });
        const label = await control.evaluate((node) => `${node.localName}.${node.className}`);
        const ok = !before.equals(after);
        report.focus.push({ tag, control: label, visible: ok });
        check(`${tag} ${label}: the focus changes what is drawn`, ok);
      }
    }
  }
  await context.close();
}
await chromiumBrowser.close();

const low = report.contrast.filter((row) => row.ratio < row.need);
low.forEach((row) => console.log('LOW', JSON.stringify(row)));
check(
  'every text keeps its contrast in its look',
  low.length === 0,
  `${report.contrast.length} texts, ${low.length} low`,
);

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  const context = await browser.newContext({
    viewport: sizes[1280],
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  await page.goto(`${base}/hosts/newsroom.html`, { waitUntil: 'networkidle' });
  const active = (tag) =>
    page.evaluate(
      (t) => document.querySelector(t).shadowRoot.activeElement?.localName ?? null,
      tag,
    );
  const expanded = () =>
    page.evaluate(() =>
      [...document.querySelector('news-wire').shadowRoot.querySelectorAll('button')]
        .map((b) => b.getAttribute('aria-expanded'))
        .join(),
    );
  await page.locator('news-wire button').first().focus();
  check(`${name}: a stop of news-wire takes the focus`, (await active('news-wire')) === 'button');
  const before = await expanded();
  // Safari does not move to a button by Tab unless the user asks it to, so the second stop is focused directly.
  await page.locator('news-wire button').nth(1).focus();
  await page.keyboard.press('Space');
  const after = await expanded();
  check(
    `${name}: Space opens the second stop`,
    before === 'true,false' && after === 'false,true',
    `${before} -> ${after}`,
  );
  await page.locator('blog-roll a').first().focus();
  check(`${name}: a post of blog-roll takes the focus`, (await active('blog-roll')) === 'a');
  await context.close();
  const phone = await browser.newContext({ viewport: sizes[360] });
  const p2 = await phone.newPage();
  await p2.goto(`${base}/hosts/portfolio.html`, { waitUntil: 'networkidle' });
  await p2.locator('name-badge input').first().focus();
  await p2.keyboard.press('Space');
  const turned = await p2.evaluate(
    () => document.querySelector('name-badge').shadowRoot.querySelector('.card').className,
  );
  check(`${name}: the badge turns by keyboard`, turned.includes('turned'), turned);
  const hidden = await p2.evaluate(() =>
    document.querySelector('name-badge').shadowRoot.querySelector('.front').hasAttribute('inert'),
  );
  check(`${name}: the face that is turned away is inert`, hidden);
  await p2.locator('link-tree a').first().focus();
  const leaf = await p2.evaluate(
    () => document.querySelector('link-tree').shadowRoot.activeElement?.className,
  );
  check(
    `${name}: a leaf of link-tree takes the focus`,
    String(leaf).startsWith('leaf'),
    String(leaf),
  );
  await browser.close();
}

await writeFile(
  'docs/sessions/17122026-SiteRedesign/build/content-widgets.json',
  `${JSON.stringify(report, null, 2)}\n`,
);
server.close();
if (failed) process.exitCode = 1;
