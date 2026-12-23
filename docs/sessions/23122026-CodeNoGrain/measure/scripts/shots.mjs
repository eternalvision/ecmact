/* eslint-disable */
// usage: node shots.mjs <outdir>  (dev server of packages/site on 4391)
import { chromium, firefox, webkit } from 'playwright';
const engines = { chromium, firefox, webkit };
const [, , outDir = './captures'] = process.argv;
for (const [name, type] of Object.entries(engines)) {
  const b = await type.launch({
    args:
      name === 'chromium'
        ? [
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
          ]
        : [],
  });
  for (const theme of ['dark', 'light']) {
    const ctx = await b.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      colorScheme: theme,
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:4391/docs/signals');
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    await page.waitForTimeout(1200);
    const box = page.locator('.prose .code').nth(1);
    await box.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const r = await box.boundingBox();
    await page.screenshot({
      path: `${outDir}/code-${theme}-${name}.png`,
      clip: {
        x: Math.max(0, r.x - 40),
        y: Math.max(0, r.y - 30),
        width: Math.min(1280, r.width + 80),
        height: Math.min(r.height, 420) + 60,
      },
    });
    await ctx.close();
  }
  await b.close();
}
