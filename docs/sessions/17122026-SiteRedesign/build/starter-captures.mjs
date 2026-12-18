import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/*
 * Captures the generated starter (plain, Tailwind, widget dev page) at 1280 and 360 px in both color
 * schemes, and lists the origins each page asks. Usage: node starter-captures.mjs plain=URL tw=URL widget=URL
 */
const out = fileURLToPath(new URL('../captures/us5.2/', import.meta.url));
const targets = Object.fromEntries(process.argv.slice(2).map((arg) => arg.split(/=(.*)/s)));
const browser = await chromium.launch();
const report = [];
/** Reads the outline of the focused element, through shadow roots. */
const focusInfo = () => {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  if (!element) return null;
  const style = getComputedStyle(element);
  return {
    tag: element.tagName.toLowerCase(),
    text: (element.textContent ?? '').trim().slice(0, 24),
    outlineStyle: style.outlineStyle,
    outlineWidth: style.outlineWidth,
    outlineColor: style.outlineColor,
  };
};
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
      const stops = [];
      for (let index = 0; index < 12; index++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(focusInfo);
        if (info && info.tag !== 'body') stops.push(info);
      }
      await page.screenshot({ path: `${out}${name}-${scheme}-${label}.png`, fullPage: true });
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      report.push({ name, scheme, width: label, origins: [...origins], sideways, stops });
      console.log(name, scheme, label, 'origins:', [...origins].join(' '), 'sideways:', sideways);
      await context.close();
    }
  }
}
writeFileSync(`${out}starter-report.json`, `${JSON.stringify(report, null, 2)}\n`);
await browser.close();
