import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
/*
 * Contrast and keyboard check of US4.6 (V09), run from the repository root after
 * `npm run build --workspace packages/site`: node docs/sessions/17122026-SiteRedesign/build/live-contrast.mjs
 * Per engine it paints the text of `market-chart` transparent, takes the worst contrast of the pixels behind it
 * against the text colour, checks that `sky-feed` keeps the focus on an arrow when it is pressed, and measures
 * the overflow at 360 px. Fixtures answer the origins; the result goes to `captures/us4.6/contrast.json`.
 */
const repo = process.cwd();
const require = createRequire(repo + '/package.json');
const { chromium, firefox, webkit } = require('playwright');
const { PNG } = require('pngjs');
const root = repo + '/packages/site/dist';
const out = repo + '/docs/sessions/17122026-SiteRedesign/captures/us4.6';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/ecmact/, '');
  try {
    const b = await readFile(join(root, p));
    r.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
    r.end(b);
  } catch {
    r.writeHead(404);
    r.end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/ecmact`;
const candles = Array.from({ length: 300 }, (_, i) => {
  const c = 97210 + Math.sin(i / 9) * 600 - i * 6;
  return [1_766_000_000 - i * 900, c - 20, c + 30, c - 10, c, 12];
});
const png = (() => {
  const p = new PNG({ width: 32, height: 20 });
  p.data.fill(128);
  return PNG.sync.write(p);
})();
const feed = {
  feed: Array.from({ length: 4 }, (_, n) => ({
    post: {
      author: { handle: 'esa.int', displayName: 'ESA', avatar: 'https://cdn.bsky.app/a.jpg' },
      record: { text: 'Post ' + n, createdAt: '2026-12-15T09:30:00Z' },
      embed: { images: [{ thumb: `https://cdn.bsky.app/p${n}.jpg`, alt: 'x' }] },
    },
  })),
};
const lum = ([r, g, b]) => {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const res = {};
for (const [name, type] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await type.launch();
  const row = (res[name] = {});
  for (const mode of ['sample', 'live']) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'reduce',
    });
    await ctx.route(
      /^https:\/\/(api\.exchange\.coinbase\.com|public\.api\.bsky\.app|cdn\.bsky\.app)\//,
      async (route) => {
        const u = new URL(route.request().url());
        if (u.host === 'cdn.bsky.app')
          return route.fulfill({ status: 200, contentType: 'image/png', body: png });
        if (mode === 'sample') return;
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': '*' },
          contentType: 'application/json',
          body: JSON.stringify(u.host.startsWith('api') ? candles : feed),
        });
      },
    );
    const page = await ctx.newPage();
    await page.goto(`${base}/hosts/newsroom.html`);
    await page.locator('sky-feed').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    if (mode === 'live') {
      // keyboard: focus Next and press Enter twice
      await page.evaluate(() =>
        document
          .querySelector('sky-feed')
          .shadowRoot.querySelector('button[aria-label="Next post"]')
          .focus(),
      );
      await page.keyboard.press('Enter');
      row.afterEnter = await page.evaluate(() => {
        const s = document.querySelector('sky-feed').shadowRoot;
        return {
          docActive: document.activeElement?.tagName,
          shadowActive: s.activeElement?.getAttribute('aria-label') ?? null,
          count: s.querySelector('.count').textContent,
        };
      });
      await page.keyboard.press('Enter');
      row.afterEnter2 = await page.evaluate(() => {
        const s = document.querySelector('sky-feed').shadowRoot;
        return {
          count: s.querySelector('.count').textContent,
          shadowActive: s.activeElement?.getAttribute('aria-label') ?? null,
        };
      });
    }
    // contrast of market-chart texts
    await page.locator('market-chart').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const targets = [
      '.pair em',
      '.src',
      '.flag',
      '.foot span',
      '.range button[aria-pressed="false"]',
    ];
    row[mode] = {};
    for (const sel of targets) {
      const els = await page.evaluateHandle(
        (s) => [...document.querySelector('market-chart').shadowRoot.querySelectorAll(s)],
        sel,
      );
      const n = await els.evaluate((a) => a.length);
      let worst = Infinity;
      for (let i = 0; i < n; i++) {
        const el = await els.evaluateHandle((a, i) => a[i], i);
        const color = await el.evaluate((e) => getComputedStyle(e).color);
        const fg = color
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map(Number);
        const box = await el.boundingBox();
        if (!box || box.width < 1 || box.height < 1) continue;
        await el.evaluate((e) => {
          e.dataset.c = e.style.color;
          e.style.setProperty('color', 'transparent', 'important');
          e.querySelectorAll('*').forEach((c) =>
            c.style.setProperty('color', 'transparent', 'important'),
          );
        });
        const shot = PNG.sync.read(await page.screenshot({ clip: box }));
        await el.evaluate((e) => {
          e.style.color = e.dataset.c;
          e.querySelectorAll('*').forEach((c) => c.style.removeProperty('color'));
        });
        for (let p = 0; p < shot.data.length; p += 4) {
          const r = ratio(fg, [shot.data[p], shot.data[p + 1], shot.data[p + 2]]);
          if (r < worst) worst = r;
        }
      }
      row[mode][sel] = Math.round(worst * 100) / 100;
    }
    await ctx.close();
  }
  // 360 overflow
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  await ctx.route(/^https:\/\//, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${base}/hosts/newsroom.html`);
  await page.waitForTimeout(800);
  row.overflow360 = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    widgets: [...document.querySelectorAll('market-chart, sky-feed')].map((w) =>
      Math.round(w.getBoundingClientRect().right),
    ),
  }));
  await ctx.close();
  await browser.close();
}
server.close();
await writeFile(`${out}/contrast.json`, JSON.stringify(res, null, 2) + '\n');
console.log(JSON.stringify(res, null, 1));
