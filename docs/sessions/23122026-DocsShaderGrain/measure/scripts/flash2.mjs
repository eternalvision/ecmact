/* eslint-disable */
import { chromium, firefox, webkit } from 'playwright';
const engines = { chromium, firefox, webkit };
const engine = process.argv[2] || 'chromium';
const b = await engines[engine].launch({
  args:
    engine === 'chromium'
      ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : [],
});
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
const page = await ctx.newPage();
await page.addInitScript(() => {
  const d = WebGLRenderingContext.prototype.drawArrays;
  WebGLRenderingContext.prototype.drawArrays = function (...a) {
    this.canvas.__d = (this.canvas.__d || 0) + 1;
    return d.apply(this, a);
  };
  window.__log = [];
  const tick = () => {
    const docs = document.querySelector('.docs');
    const cv = document.querySelector('.docs-gl');
    window.__log.push([
      performance.now() | 0,
      location.pathname.split('/').pop(),
      docs ? (docs.classList.contains('has-gl') ? 'gl' : 'css') : 'none',
      cv ? cv.__d || 0 : -1,
      cv ? (cv.__id ||= Math.random().toString(36).slice(2, 5)) : '',
    ]);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await page.goto('http://localhost:4391/ecmact/docs/routing');
await page.evaluate(() => {
  document.documentElement.dataset.theme = 'light';
});
await page.waitForTimeout(1500);
await page.evaluate(() => {
  window.__log.length = 0;
});
await page.click('.sidebar a[href$="/docs/state"]');
await page.waitForTimeout(800);
const log = await page.evaluate(() => window.__log);
// collapse
const out = [];
let prev = '';
for (const [t, p, m, d, id] of log) {
  const k = `${p}|${m}|${d > 0 ? 'drawn' : d === 0 ? 'EMPTY' : '-'}|${id}`;
  if (k !== prev) out.push(`${t} ${k}`);
  prev = k;
}
console.log(engine, '\n' + out.join('\n'));
await b.close();
