/* eslint-disable -- a measuring script of the record, see contrast.mjs */
import { chromium, firefox, webkit } from 'playwright';
const engines = { chromium, firefox, webkit };
const [
  ,
  ,
  engine = 'chromium',
  theme = 'dark',
  width = '1280',
  path = '/ecmact/docs/routing',
  out = '/tmp/x.png',
  full = '0',
] = process.argv;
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
const ctx = await b.newContext({
  viewport: { width: +width, height: +width < 500 ? 740 : 800 },
  colorScheme: theme,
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
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
await page.goto('http://localhost:4391' + path);
await page.evaluate((t) => {
  document.documentElement.dataset.theme = t;
}, theme);
await page.waitForTimeout(5500);
console.log(
  await page.evaluate(() => ({
    gl: document.querySelector('.docs')?.classList.contains('has-gl'),
    w: document.querySelector('.docs-gl')?.width,
    h: document.querySelector('.docs-gl')?.height,
  })),
);
await page.screenshot({ path: out, fullPage: full === '1' });
console.log(logs.join('\n'));
await b.close();
