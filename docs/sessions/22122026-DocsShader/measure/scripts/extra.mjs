/* eslint-disable -- a measuring script of the record, run by hand from the root of the repository: node <script> <engine> ... (its local server is the dev server of packages/site on port 4391) */
import { chromium } from 'playwright';
const D = process.argv[2];
const b = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
for (const theme of ['dark', 'light']) {
  // CSS fallback
  let ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
  let page = await ctx.newPage();
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('http://localhost:4391/ecmact/docs/routing');
  await page.evaluate((t) => {
    document.documentElement.dataset.theme = t;
  }, theme);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${D}/captures/fallback-${theme}-1280-chromium.png` });
  await ctx.close();
  // code block close-up, 2x
  ctx = await b.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  page = await ctx.newPage();
  await page.goto('http://localhost:4391/ecmact/docs/routing');
  await page.evaluate((t) => {
    document.documentElement.dataset.theme = t;
  }, theme);
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: `${D}/captures/code-grain-${theme}-chromium.png`,
    clip: { x: 344, y: 518, width: 624, height: 282 },
  });
  await ctx.close();
  // the rise: four moments
  ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
  page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__fake = 0;
    window.requestAnimationFrame = (cb) =>
      setTimeout(() => {
        window.__fake += 50;
        cb(window.__fake);
      }, 3);
  });
  await page.goto('http://localhost:4391/ecmact/docs/routing');
  await page.evaluate((t) => {
    document.documentElement.dataset.theme = t;
  }, theme);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(i === 0 ? 300 : 3300);
    await page.screenshot({ path: `${D}/captures/rise-${theme}-${i + 1}-chromium.png` });
  }
  await ctx.close();
}
await b.close();
