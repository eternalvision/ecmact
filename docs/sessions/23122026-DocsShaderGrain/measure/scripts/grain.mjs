/* eslint-disable */
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';
const engines = { chromium, firefox, webkit };
const [, , engine = 'chromium', outDir = '/tmp'] = process.argv;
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
const regions = {
  docs: { x: 1090, y: 330, width: 180, height: 120 },
  hero: { x: 1090, y: 420, width: 180, height: 120 },
};
const paths = { docs: '/ecmact/docs/routing', hero: '/ecmact/' };
const out = [];
for (const theme of (process.env.THEMES || 'dark,light').split(','))
  for (const dpr of [1, 2])
    for (const kind of (process.env.KINDS || 'docs,hero').split(',')) {
      const ctx = await b.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: theme,
        deviceScaleFactor: dpr,
      });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        window.__fake = 0;
        window.requestAnimationFrame = (cb) =>
          setTimeout(() => {
            window.__fake += 50;
            cb(window.__fake);
          }, 3);
      });
      await page.goto('http://localhost:4391' + paths[kind]);
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
      await page.waitForTimeout(4000);
      console.error(kind, theme, dpr);
      const file = `${outDir}/grain-${engine}-${kind}-${theme}-${dpr}x.png`;
      await page.screenshot({
        path: file,
        clip: regions[kind],
        animations: 'allow',
        timeout: 150000,
      });
      const png = PNG.sync.read((await import('node:fs')).readFileSync(file));
      const { width, height, data } = png;
      const lum = new Float64Array(width * height);
      for (let i = 0; i < width * height; i++)
        lum[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
      // high-pass: pixel minus mean of 5x5
      let s = 0,
        s2 = 0,
        n = 0,
        mean = 0;
      for (let y = 3; y < height - 3; y++)
        for (let x = 3; x < width - 3; x++) {
          let m = 0;
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) m += lum[(y + dy) * width + x + dx];
          m /= 25;
          const d = lum[y * width + x] - m;
          s += d;
          s2 += d * d;
          n++;
          mean += lum[y * width + x];
        }
      out.push({
        engine,
        theme,
        dpr,
        kind,
        std: +Math.sqrt(s2 / n - (s / n) ** 2).toFixed(4),
        mean: +(mean / n).toFixed(4),
      });
      await ctx.close();
    }
console.log(JSON.stringify(out));
await b.close();
