/* US4.7: captures and request lists of the player and the video widgets. Run from the repository root after
 * `npm run build:widgets -w packages/site`, with the host pages and the bundle served at http://localhost:4801/ecmact/
 * (`hosts/` = packages/site/public/hosts, `embed/` = packages/site/dist/embed):
 *   node docs/sessions/17122026-SiteRedesign/build/us4.7.mjs docs/sessions/17122026-SiteRedesign/captures/us4.7
 */
import { chromium } from 'playwright';
const out = process.argv[2];
const base = 'http://localhost:4801/ecmact/hosts/';
const browser = await chromium.launch();
const results = {};
for (const scheme of ['light', 'dark']) {
  for (const width of [1280, 360]) {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    const requests = [];
    page.on('request', (r) => requests.push(r.url()));
    // now-playing: sample (player never answers), live (real), unavailable (refused)
    await page.route('**/spotify-widget.eternalvision.cc/**', () => {});
    await page.goto(`${base}portfolio.html`);
    await page.waitForTimeout(700);
    const np = page.locator('now-playing');
    await np.screenshot({ path: `${out}/now-playing-sample-${scheme}-${width}.png` });
    results[`np-hscroll-${scheme}-${width}`] = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    await page.unroute('**/spotify-widget.eternalvision.cc/**');
    await page.route('**/spotify-widget.eternalvision.cc/**', () => {});
    await page.reload();
    await page.waitForTimeout(8800);
    await np.screenshot({ path: `${out}/now-playing-unavailable-${scheme}-${width}.png` });
    await page.unroute('**/spotify-widget.eternalvision.cc/**');
    await page.reload();
    await page.waitForTimeout(3500);
    await np.screenshot({ path: `${out}/now-playing-live-${scheme}-${width}.png` });
    results[`np-frame-${scheme}-${width}`] = await page.evaluate(() => {
      const f = document.querySelector('now-playing').shadowRoot.querySelector('iframe');
      const r = f.getBoundingClientRect();
      return {
        w: r.width,
        h: r.height,
        sandbox: f.getAttribute('sandbox'),
        ref: f.referrerPolicy,
        cs: f.style.colorScheme,
      };
    });
    // film-strip
    await page.goto(`${base}travel.html`);
    await page.waitForTimeout(500);
    const before = requests.filter((u) => u.includes('mozilla')).length;
    const fs = page.locator('film-strip');
    await fs.screenshot({ path: `${out}/film-strip-sample-${scheme}-${width}.png` });
    results[`film-requests-before-play-${scheme}-${width}`] =
      requests.filter((u) => u.includes('mozilla')).length - before;
    await fs.locator('.big').click();
    await page.waitForTimeout(2500);
    await fs.screenshot({ path: `${out}/film-strip-live-${scheme}-${width}.png` });
    results[`film-state-${scheme}-${width}`] = await page.evaluate(() => {
      const v = document.querySelector('film-strip').shadowRoot.querySelector('video');
      return { src: v.currentSrc.slice(0, 5), t: v.currentTime, paused: v.paused };
    });
    results[`film-hscroll-${scheme}-${width}`] = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    // unavailable
    await page.route('**/interactive-examples.mdn.mozilla.net/**', (r) => r.abort());
    await page.goto(`${base}travel.html`);
    await page.locator('film-strip .big').click();
    await page.waitForTimeout(800);
    await fs.screenshot({ path: `${out}/film-strip-unavailable-${scheme}-${width}.png` });
    results[`origins-${scheme}-${width}`] = [
      ...new Set(requests.map((u) => new URL(u).origin)),
    ].sort();
    await ctx.close();
  }
}
await browser.close();
results.origins = {};
console.log(JSON.stringify(results, null, 1));
