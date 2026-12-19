import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import pw from 'playwright';

/*
 * The baseline of the site redesign (US0.1, section 7.7 of the specification): the sizes and the traces of the
 * home page of the site as it is. Run from the repository root, after `npm run build -w ecmact-site`:
 *
 *   OUT=docs/sessions/17122026-SiteRedesign/measure node docs/sessions/17122026-SiteRedesign/build/baseline.mjs
 *
 * Environment: OUT (folder of the records), RUNS (default 5), PORT (default 4191), LABEL (name of the record).
 * It starts `vite preview` of `packages/site` on its own port and stops it by its process id at the end.
 *
 * What it records:
 * - sizes: raw and gzip bytes of every script, stylesheet and font that the English and the Russian home page
 *   request (a fresh context, so a cold cache);
 * - frame intervals: the share over 16.7 ms is the number of the specification; rAF intervals jitter by a tenth of a
 *   millisecond around 16.67, so `missedShare` (over 20 ms, a frame really missed) is recorded beside it;
 * - traces: headless Chromium, two profiles (1280 by 800 and 360 by 740 with the CPU slowed four times through
 *   the DevTools protocol), each with WebGL on and off; per run the long tasks, the frame intervals and the
 *   layout shift of the first five seconds; the page is scrolled down in ten seconds and up in five while the
 *   pointer goes back and forth over the band of the top third of the viewport (the home page of today has no
 *   cast panel, so this band stands for it).
 * Nothing leaves the machine and no cookie or credential is used: the page is the local build.
 */
const OUT = process.env.OUT ?? 'docs/sessions/17122026-SiteRedesign/measure';
const RUNS = Number(process.env.RUNS ?? 5);
const PORT = Number(process.env.PORT ?? 4191);
const LABEL = process.env.LABEL ?? 'baseline-main';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const HOME = `${ORIGIN}/ecmact/`;
/** The page that `vite preview` must serve: the built one, byte for byte, so a foreign server on the port is refused. */
const DIST_HTML = fs.readFileSync('packages/site/dist/index.html', 'utf8');

const profiles = [
  { name: 'desktop 1280x800', width: 1280, height: 800, cpu: 1 },
  { name: 'phone 360x740, CPU x4', width: 360, height: 740, cpu: 4 },
];
const modes = [
  { name: 'webgl on', args: [] },
  { name: 'webgl off', args: ['--disable-3d-apis'] },
];

/** The median of a list of numbers. */
const median = (list) => {
  const sorted = [...list].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
/** The percentile `p` (0..1) of a list, nearest rank. */
const percentile = (list, p) => {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] ?? 0;
};

/** Starts `vite preview` and resolves with the child once it answers. */
const startPreview = async () => {
  const child = spawn(
    process.execPath,
    [
      path.resolve('node_modules/vite/bin/vite.js'),
      'preview',
      '--host',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--strictPort',
    ],
    {
      cwd: 'packages/site',
      stdio: 'ignore',
    },
  );
  for (let i = 0; i < 60; i++) {
    try {
      if (child.exitCode !== null) throw new Error(`vite preview exited (is port ${PORT} taken?)`);
      const response = await fetch(HOME);
      if (response.ok && (await response.text()) === DIST_HTML) return child;
    } catch (error) {
      if (String(error.message).startsWith('vite preview exited')) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  child.kill();
  throw new Error('vite preview did not answer');
};

/** The sizes of what a home page requests. */
const sizes = async (browser, lang) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const files = [];
  const pending = [];
  page.on('response', (response) => {
    const type = response.request().resourceType();
    if (!['script', 'stylesheet', 'font'].includes(type) || !response.url().startsWith(ORIGIN))
      return;
    pending.push(
      response.body().then((body) => {
        files.push({
          url: response.url().replace(ORIGIN, ''),
          type,
          raw: body.length,
          gzip: gzipSync(body, { level: 9 }).length,
        });
      }),
    );
  });
  await page.goto(`${HOME}?lang=${lang}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await Promise.all(pending);
  await context.close();
  return files.sort((a, b) => a.url.localeCompare(b.url));
};

/** Runs in the page before it loads: collects long tasks, frame intervals and layout shift. */
const collector = () => {
  const data = { long: [], shifts: [], frames: [], done: false };
  window.__trace = data;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      data.long.push({ at: entry.startTime, duration: entry.duration });
  }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) data.shifts.push({ at: entry.startTime, value: entry.value });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  let last = 0;
  const frame = (now) => {
    if (last) data.frames.push(now - last);
    last = now;
    if (!data.done) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/** One trace: a cold load, then the scroll down and up with the pointer moving over the top band. */
const trace = async (browser, profile) => {
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
  });
  await context.addInitScript(collector);
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
  let moving = true;
  const pointer = (async () => {
    let t = 0;
    while (moving) {
      t += 0.05;
      const x = profile.width * (0.5 + 0.45 * Math.sin(t));
      const y = profile.height * (0.2 + 0.1 * Math.sin(t * 1.7));
      await page.mouse.move(x, y);
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
  })();
  await page.goto(HOME, { waitUntil: 'load' });
  const loadEnd = await page.evaluate(() => document.fonts.ready.then(() => performance.now()));
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const max = () => document.documentElement.scrollHeight - innerHeight;
        const start = performance.now();
        const step = (now) => {
          const t = now - start;
          const y = t < 10000 ? (t / 10000) * max() : Math.max(0, (1 - (t - 10000) / 5000) * max());
          scrollTo(0, y);
          if (t < 15000) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      }),
  );
  moving = false;
  await pointer;
  const data = await page.evaluate(() => {
    window.__trace.done = true;
    return window.__trace;
  });
  await context.close();
  const frames = data.frames;
  return {
    longTasks: data.long.length,
    longestTask: Math.max(0, ...data.long.map((task) => task.duration)),
    longTasksScroll: data.long.filter((task) => task.at >= loadEnd).length,
    longestTaskScroll: Math.max(
      0,
      ...data.long.filter((task) => task.at >= loadEnd).map((task) => task.duration),
    ),
    longTasksOver50Scroll: data.long.filter((task) => task.at >= loadEnd && task.duration > 50)
      .length,
    frames: frames.length,
    overShare: frames.filter((f) => f > 16.7).length / Math.max(1, frames.length),
    missedShare: frames.filter((f) => f > 20).length / Math.max(1, frames.length),
    p95: percentile(frames, 0.95),
    layoutShift: data.shifts.filter((s) => s.at < 5000).reduce((sum, s) => sum + s.value, 0),
  };
};

const fixed = (n, d) => Number(n.toFixed(d));

const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim();
const preview = await startPreview();
const record = {
  label: LABEL,
  commit,
  runs: RUNS,
};
try {
  const browser = await pw.chromium.launch();
  record.machine = {
    model: execFileSync('sysctl', ['-n', 'hw.model']).toString().trim(),
    cpu: os.cpus()[0].model,
    cores: os.cpus().length,
    system: `macOS ${execFileSync('sw_vers', ['-productVersion']).toString().trim()}`,
    node: process.version,
    chromium: browser.version(),
    playwright: JSON.parse(fs.readFileSync('node_modules/playwright/package.json', 'utf8')).version,
  };
  record.sizes = { en: await sizes(browser, 'en'), ru: await sizes(browser, 'ru') };
  await browser.close();
  record.traces = [];
  for (const mode of modes) {
    const engine = await pw.chromium.launch({ args: mode.args });
    for (const profile of profiles) {
      const results = [];
      for (let i = 0; i < RUNS; i++) results.push(await trace(engine, profile));
      const row = { mode: mode.name, profile: profile.name, runs: results };
      for (const key of [
        'longTasks',
        'longestTask',
        'longTasksScroll',
        'longestTaskScroll',
        'longTasksOver50Scroll',
        'overShare',
        'missedShare',
        'p95',
        'layoutShift',
      ]) {
        const list = results.map((r) => r[key]);
        row[key] = { median: fixed(median(list), 4), worst: fixed(Math.max(...list), 4) };
      }
      record.traces.push(row);
      console.log(mode.name, profile.name, JSON.stringify(row.p95), JSON.stringify(row.overShare));
    }
    await engine.close();
  }
} finally {
  preview.kill();
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/${LABEL}.json`, `${JSON.stringify(record, null, 2)}\n`);
console.log(`written ${OUT}/${LABEL}.json`);
