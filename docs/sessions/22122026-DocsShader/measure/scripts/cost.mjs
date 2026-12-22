/* eslint-disable -- a measuring script of the record, run by hand from the root of the repository: node <script> <engine> ... (its local server is the dev server of packages/site on port 4391) */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const flags = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];
const b = await chromium.launch({ args: flags });
const out = [];
const run = async (name, { css = false, reduced = false, finish = false, width = 1280 }) => {
  const ctx = await b.newContext({
    viewport: { width, height: 800 },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    colorScheme: 'dark',
  });
  const page = await ctx.newPage();
  await page.addInitScript(
    ({ css, finish }) => {
      if (css) HTMLCanvasElement.prototype.getContext = () => null;
      window.__draws = [];
      if (finish) {
        const d = WebGLRenderingContext.prototype.drawArrays;
        WebGLRenderingContext.prototype.drawArrays = function (...a) {
          const t = performance.now();
          d.apply(this, a);
          this.finish();
          window.__draws.push(performance.now() - t);
        };
      }
      window.__frames = [];
      window.__long = [];
      const loop = (t) => {
        window.__frames.push(t);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => window.__long.push(e.duration)),
      ).observe({ entryTypes: ['longtask'] });
    },
    { css, finish },
  );
  await page.goto('http://localhost:4391/ecmact/docs/routing');
  await page.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    );
  const phase = async (label, act) => {
    await page.evaluate(() => {
      window.__frames = [];
      window.__long = [];
      window.__draws = [];
    });
    const m0 = await metrics();
    const t0 = Date.now();
    await act();
    const m1 = await metrics();
    const secs = (Date.now() - t0) / 1000;
    const r = await page.evaluate(() => {
      const f = window.__frames,
        iv = f
          .slice(1)
          .map((t, i) => t - f[i])
          .sort((a, b) => a - b);
      const dr = [...window.__draws].sort((a, b) => a - b);
      return {
        frames: f.length,
        p50: iv[Math.floor(iv.length * 0.5)],
        p95: iv[Math.floor(iv.length * 0.95)],
        max: iv.at(-1),
        long: window.__long.length,
        drawMean: dr.length ? dr.reduce((a, b) => a + b, 0) / dr.length : null,
        drawP95: dr.length ? dr[Math.floor(dr.length * 0.95)] : null,
        draws: dr.length,
      };
    });
    const d = (k) => +(((m1[k] - m0[k]) / secs) * 1000).toFixed(1);
    out.push({
      name,
      label,
      secs: +secs.toFixed(1),
      taskMsPerS: d('TaskDuration'),
      scriptMsPerS: d('ScriptDuration'),
      layoutMsPerS: d('LayoutDuration'),
      styleMsPerS: d('RecalcStyleDuration'),
      ...r,
    });
    console.log(JSON.stringify(out.at(-1)));
  };
  await phase('idle', () => page.waitForTimeout(8000));
  await phase('scroll', async () => {
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(100);
    }
  });
  await ctx.close();
};
await run('css-lights', { css: true });
await run('band-running', {});
await run('band-still', { reduced: true });
await run('band-running-360', { width: 360 });
await run('band-draw-timing', { finish: true });
await b.close();
writeFileSync('./cost.json', JSON.stringify(out, null, 1));
