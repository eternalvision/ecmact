import { readFile } from 'node:fs/promises';
import {
  PNG,
  args,
  base,
  eachEngine,
  installFixtures,
  ratio,
  serve,
  serveSession,
  serveSite,
  stamp,
  writeRecord,
} from './lib.mjs';
import { todayTags } from './lists.mjs';
import { collectText } from './pageTools.mjs';

/*
 * Contrast of every text and of every meaningful part of a control against what is painted behind it, by the
 * transparent-text method of the redesign (ported from `docs/sessions/17122026-SiteRedesign/build/live-contrast.mjs`).
 * For a text the pixels of the box with the text made transparent are the ground; the worst ratio of the text colour
 * against them is the measure, against 4.5:1 (3:1 for large text). For a control with a border the ring of pixels
 * just outside the box is the ground and the limit is 3:1.
 *
 *   node docs/sessions/19122026-WidgetSet/build/contrast.mjs [--target session|site|planted] [--engines chromium,firefox]
 *
 * `session` shows the widgets of today from their source with their fonts, `site` reads pages of the built site
 * (run `npm run build --workspace packages/site` first), `planted` reads `fixtures/planted.html`, which holds a pair
 * under 4.5:1 that the script has to report (AC-04). The record goes to `measure/contrast-<target>.json`.
 */
const options = args();
const target = options.target ?? 'session';
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;
const sitePages = ['/', '/hosts/cafe.html', '/hosts/newsroom.html', '/hosts/travel.html'];

const limitOf = (item) => (item.size >= 24 || (item.size >= 18.66 && item.weight >= 700) ? 3 : 4.5);

/**
 * Measures one page: every text and every bordered control.
 *
 * @param {import('playwright').Page} page - The page, loaded and settled.
 * @returns {Promise<{checked: number, failing: object[], worst: object[]}>} The result.
 */
const measure = async (page) => {
  const items = await page.evaluate(`(${collectText.toString()})()`);
  const results = [];
  for (const item of items) {
    const locator = page.locator(`[data-m="${item.id}"]`).first();
    const box = await locator.boundingBox().catch(() => null);
    if (!box || box.width < 1 || box.height < 1) continue;
    await locator.scrollIntoViewIfNeeded().catch(() => {});
    const viewBox = await locator.boundingBox().catch(() => null);
    if (!viewBox) continue;
    // `clip` of a full-page capture is in document coordinates, so the scroll offset is added to the box.
    const [sx, sy] = await page.evaluate(() => [window.scrollX, window.scrollY]);
    const live = {
      x: viewBox.x + sx,
      y: viewBox.y + sy,
      width: viewBox.width,
      height: viewBox.height,
    };
    if (item.text) {
      const fg = item.color;
      await locator.evaluate((e) => {
        e.dataset.keep = e.style.cssText;
        e.style.setProperty('color', 'transparent', 'important');
        e.style.setProperty('text-shadow', 'none', 'important');
        e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
        e.style.setProperty('transition', 'none', 'important');
        e.querySelectorAll('*').forEach((c) => {
          c.style.setProperty('color', 'transparent', 'important');
          c.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
          c.style.setProperty('transition', 'none', 'important');
        });
      });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      // The ground is read inside the line boxes of the text only: the corners of a rounded box show the page behind it.
      const lines = await locator.evaluate((e) => {
        const rects = [];
        for (const node of e.childNodes) {
          if (node.nodeType !== 3 || !node.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) rects.push([r.left, r.top, r.right, r.bottom]);
        }
        return rects;
      });
      const area = lines.length
        ? {
            x: Math.max(0, Math.min(...lines.map((r) => r[0])) + sx),
            y: Math.max(0, Math.min(...lines.map((r) => r[1])) + sy),
            width: Math.max(
              1,
              Math.max(...lines.map((r) => r[2])) - Math.min(...lines.map((r) => r[0])),
            ),
            height: Math.max(
              1,
              Math.max(...lines.map((r) => r[3])) - Math.min(...lines.map((r) => r[1])),
            ),
          }
        : live;
      const shot = PNG.sync.read(await page.screenshot({ fullPage: true, clip: area }));
      await locator.evaluate((e) => {
        e.style.cssText = e.dataset.keep ?? '';
        e.querySelectorAll('*').forEach((c) => {
          c.style.removeProperty('color');
          c.style.removeProperty('-webkit-text-fill-color');
          c.style.removeProperty('transition');
        });
      });
      let worst = Infinity;
      for (let p = 0; p < shot.data.length; p += 4) {
        const alpha = fg[3];
        const px = [shot.data[p], shot.data[p + 1], shot.data[p + 2]];
        const mixed = [0, 1, 2].map((i) => fg[i] * alpha + px[i] * (1 - alpha));
        worst = Math.min(worst, ratio(mixed, px));
      }
      results.push({
        kind: 'text',
        widget: item.widget,
        element: `${item.tag}${item.cls ? '.' + item.cls.split(' ')[0] : ''}`,
        text: item.text,
        ratio: Math.round(worst * 100) / 100,
        limit: limitOf(item),
      });
    }
    if (item.control && item.border) {
      const bc = item.border;
      if (bc[3] > 0) {
        const pad = 3;
        const clip = {
          x: Math.max(0, live.x - pad),
          y: Math.max(0, live.y - pad),
          width: live.width + 2 * pad,
          height: live.height + 2 * pad,
        };
        const shot = PNG.sync.read(await page.screenshot({ fullPage: true, clip }));
        let worst = Infinity;
        const ox = live.x - clip.x;
        const oy = live.y - clip.y;
        for (let y = 0; y < shot.height; y++) {
          for (let x = 0; x < shot.width; x++) {
            const outside =
              x < ox - 1 || x > ox + live.width + 1 || y < oy - 1 || y > oy + live.height + 1;
            if (!outside) continue;
            const p = (y * shot.width + x) * 4;
            worst = Math.min(worst, ratio(bc, [shot.data[p], shot.data[p + 1], shot.data[p + 2]]));
          }
        }
        if (worst !== Infinity)
          results.push({
            kind: 'control border',
            widget: item.widget,
            element: `${item.tag}${item.cls ? '.' + item.cls.split(' ')[0] : ''}`,
            text: item.text,
            ratio: Math.round(worst * 100) / 100,
            limit: 3,
          });
      }
    }
  }
  const failing = results.filter((r) => r.ratio < r.limit);
  return {
    checked: results.length,
    failing,
    worst: [...results].sort((a, b) => a.ratio / a.limit - b.ratio / b.limit).slice(0, 8),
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
