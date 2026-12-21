import { readFile } from 'node:fs/promises';
import {
  PNG,
  args,
  base,
  eachEngine,
  installFixtures,
  ratio,
  serve,
  serveBuilt,
  serveSession,
  serveSite,
  stamp,
  writeRecord,
} from './lib.mjs';
import { todayTags } from './lists.mjs';
import { collectText, hideText, showText } from './pageTools.mjs';

/*
 * Contrast of every text and of every bordered control against what is painted behind it, by the transparent-text
 * method of the redesign (`live-contrast.mjs` and `closing.mjs` of `docs/sessions/17122026-SiteRedesign/build/`): all
 * text of the page is made transparent at once, in every shadow root, with the box shadows turned off, and one capture
 * of the page is the ground. For a text the 20th percentile of the ratios of the text colour, mixed with its alpha
 * and with the opacity of the element and its ancestors, against the pixels inside its line boxes is the measure,
 * against 4.5:1 (3:1 for large text). A text with a transparent fill (a gradient or a clip) is listed apart, not
 * scored. For a control with a border the worst ratio of the border, mixed with its alpha, against the ring of pixels
 * just outside the box is the measure, against 3:1. Not measured: the fill of a control that has no border (a
 * switch track, a filled button), which a story that draws such a control adds when it needs it.
 *
 *   node docs/sessions/19122026-WidgetSet/build/contrast.mjs [--target session|site|planted|controls] [--engines chromium,firefox]
 *
 * `controls` shows the page of the twelve control patterns (US1.2) at 360 and 240 pixels, `session` shows the widgets of today from their source with their fonts, `site` reads pages of the built site
 * (run `npm run build --workspace packages/site` first), `planted` reads `fixtures/planted.html`, which holds a pair
 * under 4.5:1 that the script has to report (AC-04). The record goes to `measure/contrast-<target>.json`.
 */
const options = args();
const target = options.target ?? 'session';
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;
const sitePages = [
  '/',
  '/widgets',
  '/hosts/cafe.html',
  '/hosts/newsroom.html',
  '/hosts/travel.html',
];

const limitOf = (item) => (item.size >= 24 || (item.size >= 18.66 && item.weight >= 700) ? 3 : 4.5);

/** The 20th percentile of a list, so that one stray pixel of an edge does not decide a measure. */
const lowPercentile = (values) =>
  [...values].sort((x, y) => x - y)[Math.floor(values.length * 0.2)];

/**
 * Measures one page: every text and every bordered control. All text is hidden at once in every root, so that the
 * pixels are the ground, and the boxes are read from one capture of the page (the method of `closing.mjs`).
 *
 * @param {import('playwright').Page} page - The page, loaded and settled.
 * @returns {Promise<{checked: number, failing: object[], worst: object[], transparentFill: object[]}>} The result.
 */
const measure = async (page) => {
  const items = await page.evaluate(`(${collectText.toString()})()`);
  await page.evaluate(`(${hideText.toString()})()`);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  const shot = PNG.sync.read(await page.screenshot({ fullPage: true }));
  await page.evaluate(`(${showText.toString()})()`);
  const dpr = shot.width / (await page.evaluate(() => document.documentElement.scrollWidth));
  const px = (x, y) => {
    const i =
      (Math.min(shot.height - 1, Math.max(0, Math.round(y * dpr))) * shot.width +
        Math.min(shot.width - 1, Math.max(0, Math.round(x * dpr)))) *
      4;
    return [shot.data[i], shot.data[i + 1], shot.data[i + 2]];
  };
  const results = [];
  const transparentFill = [];
  for (const item of items) {
    const name = `${item.tag}${item.cls ? '.' + item.cls.split(' ')[0] : ''}`;
    if (item.text && item.transparentFill) {
      transparentFill.push({ widget: item.widget, element: name, text: item.text });
    } else if (item.text && item.lines.length) {
      const fg = item.color;
      const alpha = fg[3] * item.opacity;
      const ratios = [];
      for (const [x, y, w, h] of item.lines)
        for (let yy = y; yy < y + h; yy += Math.max(1, 1 / dpr))
          for (let xx = x; xx < x + w; xx += Math.max(1, 1 / dpr)) {
            const ground = px(xx, yy);
            ratios.push(
              ratio(
                [0, 1, 2].map((i) => fg[i] * alpha + ground[i] * (1 - alpha)),
                ground,
              ),
            );
          }
      if (ratios.length)
        results.push({
          kind: 'text',
          widget: item.widget,
          element: name,
          text: item.text,
          ratio: Math.round(lowPercentile(ratios) * 100) / 100,
          limit: limitOf(item),
          opacity: Math.round(item.opacity * 100) / 100,
        });
    }
    if (item.control && item.border && item.border[3] > 0) {
      const [x, y, w, h] = item.box;
      const ring = [];
      for (let xx = x - 3; xx <= x + w + 3; xx += 1)
        for (const yy of [y - 3, y + h + 3]) ring.push(px(xx, yy));
      for (let yy = y - 3; yy <= y + h + 3; yy += 1)
        for (const xx of [x - 3, x + w + 3]) ring.push(px(xx, yy));
      const bc = item.border;
      const worst = Math.min(
        ...ring.map((ground) =>
          ratio(
            [0, 1, 2].map(
              (i) => bc[i] * bc[3] * item.opacity + ground[i] * (1 - bc[3] * item.opacity),
            ),
            ground,
          ),
        ),
      );
      results.push({
        kind: 'control border',
        widget: item.widget,
        element: name,
        text: item.text,
        ratio: Math.round(worst * 100) / 100,
        limit: 3,
        opacity: Math.round(item.opacity * 100) / 100,
      });
    }
  }
  const failing = results.filter((r) => r.ratio < r.limit);
  return {
    checked: results.length,
    failing,
    worst: [...results].sort((a, b) => a.ratio / a.limit - b.ratio / b.limit).slice(0, 8),
    transparentFill,
  };
};

const run = async (origin, paths, browser) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const log = await installFixtures(context);
  const out = {};
  for (const path of paths) {
    const page = await context.newPage();
    await page.goto(`${origin}${base}${path}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    out[path] = await measure(page);
    await page.close();
  }
  out.leaks = log.requests.filter((r) => !r.local && r.outcome === 'refused').map((r) => r.url);
  return out;
};

let server;
let paths;
if (target === 'session') {
  const items = todayTags.map((tag) => ({ tag }));
  const { sessionPage } = await import('./lib.mjs');
  server = await serveSession(todayTags, [{ path: '/session.html', html: sessionPage(items) }]);
  paths = ['/session.html'];
} else if (target === 'controls') {
  const { buildControls, controlsPage } = await import('./controlsPage.mjs');
  server = await serveBuilt(await buildControls(), [
    { path: '/controls.html', html: controlsPage({}) },
    { path: '/controls-240.html', html: controlsPage({ width: 240 }) },
  ]);
  paths = ['/controls.html', '/controls-240.html'];
} else if (target === 'planted') {
  const html = await readFile(new URL('./fixtures/planted.html', import.meta.url), 'utf8');
  server = await serve({ memory: { [`${base}/planted.html`]: html }, folders: [] });
  paths = ['/planted.html'];
} else {
  server = await serveSite();
  paths = sitePages;
}
try {
  const engines = await eachEngine((name, browser) => run(server.origin, paths, browser), only);
  const failing = Object.values(engines).flatMap((e) => paths.flatMap((p) => e[p].failing));
  const record = {
    ...(await stamp('contrast')),
    target,
    limits: 'text 4.5:1 (3:1 large), control border 3:1',
    engines,
  };
  console.log(await writeRecord(`contrast-${target}`, record));
  for (const [name, e] of Object.entries(engines))
    console.log(
      name,
      paths
        .map((p) => `${p}: ${e[p].checked} checked, ${e[p].failing.length} under the limit`)
        .join(' | '),
    );
  if (target !== 'planted' && failing.length)
    console.log(`${failing.length} measures under their limit: see the record`);
} finally {
  server.close();
}
