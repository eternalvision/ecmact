import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

/*
 * Captures the generated starter (plain, Tailwind, widget dev page) at 1280 and 360 px in both color
 * schemes, and lists the origins each page asks. Usage: node starter-captures.mjs plain=URL tw=URL widget=URL
 */
const out = fileURLToPath(new URL('../captures/us5.2/', import.meta.url));
const targets = Object.fromEntries(process.argv.slice(2).map((arg) => arg.split(/=(.*)/s)));
const browser = await chromium.launch();
for (const [name, url] of Object.entries(targets)) {
  for (const scheme of ['dark', 'light']) {
    for (const [label, width, height] of [
      ['1280', 1280, 800],
      ['360', 360, 740],
    ]) {
      const context = await browser.newContext({
        colorScheme: scheme,
        viewport: { width, height },
      });
      const page = await context.newPage();
      const origins = new Set();
      page.on('request', (request) => origins.add(new URL(request.url()).origin));
      await page.goto(url, { waitUntil: 'networkidle' });
      const key = page.locator('button, a').first();
      await key.focus();
      await page.keyboard.press('Tab');
      await page.screenshot({ path: `${out}${name}-${scheme}-${label}.png`, fullPage: true });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      console.log(name, scheme, label, 'origins:', [...origins].join(' '), 'sideways:', sideways);
      await context.close();
    }
  }
}
await browser.close();
