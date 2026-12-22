/* eslint-disable -- a measuring script of the record, run by hand from the root of the repository: node <script> <engine> ... (its local server is the dev server of packages/site on port 4391) */
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';
const engines = { chromium, firefox, webkit };
const [
  ,
  ,
  engine = 'chromium',
  mode = 'gl',
  out = '/tmp/contrast.json',
  pathArg = '/ecmact/docs/routing',
] = process.argv;
const phases = 8;
const lin = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const parse = (s) => {
  let m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1]
      .split(/[ ,\/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  m = s.match(/color\(srgb ([^)]+)\)/);
  if (m) {
    const p = m[1]
      .split(/[ \/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1];
  }
  return null;
};
const result = [];
const b = await engines[engine].launch({
  args:
    engine === 'chromium'
      ? [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
          '--ignore-gpu-blocklist',
        ]
      : [],
});
for (const theme of ['dark', 'light'])
  for (const width of [1280, 360]) {
    const ctx = await b.newContext({
      viewport: { width, height: width < 500 ? 740 : 800 },
      colorScheme: theme,
    });
    const page = await ctx.newPage();
    await page.addInitScript((mode) => {
      window.__fake = 0;
      window.__hold = false;
      window.__held = [];
      window.requestAnimationFrame = (cb) =>
        setTimeout(() => {
          if (window.__hold) {
            window.__held.push(cb);
            return;
          }
          window.__fake += 50;
          cb(window.__fake);
        }, 3);
      if (mode === 'css') HTMLCanvasElement.prototype.getContext = () => null;
    }, mode);
    await page.goto('http://localhost:4391' + pathArg);
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
    }, theme);
    await page.waitForTimeout(800);
    const has = await page.evaluate(() =>
      document.querySelector('.docs')?.classList.contains('has-gl'),
    );
    let worst = { ratio: 99 };
    let samples = 0;
    const perPhase = [];
    for (let p = 0; p < (mode === 'gl' ? phases : 1); p++) {
      if (mode === 'gl') {
        await page.waitForTimeout((13000 / phases) * 1.0);
      }
      await page.evaluate(() => {
        window.__hold = true;
      });
      await page.waitForTimeout(80);
      const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (const y of [0, Math.min(1400, height), Math.min(2800, height)]) {
        await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
        await page.waitForTimeout(300);
        const items = await page.evaluate(() => {
          const out = [];
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (w.nextNode()) {
            const n = w.currentNode;
            if (!n.textContent.trim()) continue;
            const el = n.parentElement;
            if (el.closest('canvas,script,style')) continue;
            const cs = getComputedStyle(el);
            if (cs.visibility === 'hidden' || cs.display === 'none') continue;
            const r = document.createRange();
            r.selectNodeContents(n);
            const seenAt = (c) => {
              const t = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
              return !!t && el.contains(t);
            };
            const clip = el.closest('pre')?.getBoundingClientRect();
            for (const raw of r.getClientRects()) {
              const c = clip
                ? {
                    left: Math.max(raw.left, clip.left),
                    right: Math.min(raw.right, clip.right),
                    top: raw.top,
                    bottom: raw.bottom,
                    get width() {
                      return this.right - this.left;
                    },
                    get height() {
                      return this.bottom - this.top;
                    },
                  }
                : raw;
              if (
                c.width < 2 ||
                c.height < 2 ||
                c.bottom < 0 ||
                c.top > innerHeight ||
                c.right < 0 ||
                c.left > innerWidth ||
                !seenAt(c)
              )
                continue;
              out.push({
                x: Math.max(0, c.left),
                y: Math.max(0, c.top),
                w: Math.min(innerWidth, c.right) - Math.max(0, c.left),
                h: Math.min(innerHeight, c.bottom) - Math.max(0, c.top),
                color: cs.color,
                text: n.textContent.trim().slice(0, 24),
                cls: el.className?.toString?.().slice(0, 24) || el.localName,
              });
            }
          }
          return out;
        });
        const style = await page.addStyleTag({
          content:
            '*{color:transparent !important;text-shadow:none !important;-webkit-text-fill-color:transparent !important;caret-color:transparent !important;text-decoration:none !important;border-color:transparent !important;text-underline-offset:0 !important;outline-color:transparent !important} ',
        });
        await page.waitForTimeout(80);
        const png = PNG.sync.read(await page.screenshot());
        await style.evaluate((e) => e.remove());
        for (const it of items) {
          const col = parse(it.color);
          if (!col) continue;
          let min = 99,
            mx = 0;
          const x0 = Math.floor(it.x),
            y0 = Math.floor(it.y + it.h * 0.2),
            x1 = Math.min(png.width, Math.ceil(it.x + it.w)),
            y1 = Math.min(png.height, Math.ceil(it.y + it.h * 0.8));
          for (let yy = y0; yy < y1; yy += 1)
            for (let xx = x0; xx < x1; xx += 1) {
              const i = (yy * png.width + xx) * 4;
              const a = col[3];
              const r = col[0] * a + png.data[i] * (1 - a),
                g = col[1] * a + png.data[i + 1] * (1 - a),
                bl = col[2] * a + png.data[i + 2] * (1 - a);
              const c = ratio(lum(r, g, bl), lum(png.data[i], png.data[i + 1], png.data[i + 2]));
              if (c < min) min = c;
            }
          samples++;
          if (min < worst.ratio)
            worst = {
              ratio: +min.toFixed(2),
              text: it.text,
              cls: it.cls,
              color: it.color,
              phase: p,
              y,
            };
        }
      }
      perPhase.push(worst.ratio);
      await page.evaluate(() => {
        window.__hold = false;
        const h = window.__held.splice(0);
        h.forEach((f) => f((window.__fake += 50)));
      });
    }
    result.push({ engine, mode, theme, width, has, samples, worst });
    console.log(JSON.stringify(result.at(-1)));
    await ctx.close();
  }
await b.close();
writeFileSync(out, JSON.stringify(result, null, 1));
