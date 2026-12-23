/* eslint-disable */
// usage: node code.mjs <engine> <out.json> [path]  (dev server of packages/site on 4391)
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';
const engines = { chromium, firefox, webkit };
const [, , engine = 'chromium', out = './code.json', pathArg = '/docs/routing'] = process.argv;
const lin = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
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
const result = [];
for (const theme of ['dark', 'light'])
  for (const dpr of [1, 2]) {
    const ctx = await b.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: dpr,
      colorScheme: theme,
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:4391' + pathArg);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => {
      const code = [...document.querySelectorAll('.prose .code')];
      const block = code[0];
      // the colour a token has inside a block; a page may have no comment, so a probe span is read
      const pick = (cls) => {
        const probe = document.createElement('span');
        probe.className = cls;
        block.querySelector('pre').append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      };
      return {
        blocks: code.length,
        bg: code[0] ? getComputedStyle(code[0]).backgroundColor : null,
        bgImage: code[0] ? getComputedStyle(code[0]).backgroundImage : null,
        comment: pick('tok-comment'),
        punctuation: pick('tok-punctuation'),
        counts: {
          comment: document.querySelectorAll('.prose .code .tok-comment').length,
          punctuation: document.querySelectorAll('.prose .code .tok-punctuation').length,
        },
      };
    });
    // flat background: hide the text, screenshot a block, measure the spread of its pixels
    await page.addStyleTag({ content: '.prose .code *{visibility:hidden!important}' });
    const box = page.locator('.prose .code').first();
    await box.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const r = await box.boundingBox();
    const shot = await page.screenshot({
      clip: { x: r.x + 6, y: r.y + 6, width: r.width - 12, height: r.height - 12 },
    });
    const png = PNG.sync.read(shot);
    let min = 255,
      max = 0,
      sum = 0,
      n = 0;
    for (let i = 0; i < png.data.length; i += 4) {
      const v = png.data[i] + png.data[i + 1] + png.data[i + 2];
      min = Math.min(min, v);
      max = Math.max(max, v);
      sum += v;
      n++;
    }
    const mean = sum / n;
    let sq = 0;
    for (let i = 0; i < png.data.length; i += 4) {
      const v = png.data[i] + png.data[i + 1] + png.data[i + 2];
      sq += (v - mean) ** 2;
    }
    const parse = (s) =>
      s
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    const bgRgb = parse(info.bg);
    const row = { engine, theme, dpr, ...info, spread: { min, max, std: Math.sqrt(sq / n) } };
    for (const k of ['comment', 'punctuation'])
      if (info[k]) row[k + 'Ratio'] = ratio(lum(...parse(info[k])), lum(...bgRgb));
    result.push(row);
    await ctx.close();
  }
await b.close();
writeFileSync(out, JSON.stringify(result, null, 2));
console.log(
  JSON.stringify(
    result.map((r) => [
      r.theme,
      r.dpr,
      r.bg,
      r.comment,
      r.commentRatio?.toFixed(2),
      r.punctuationRatio?.toFixed(2),
      r.spread.std.toFixed(3),
      r.bgImage,
    ]),
  ),
);
