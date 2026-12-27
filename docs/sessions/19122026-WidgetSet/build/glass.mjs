import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PNG,
  args,
  base,
  buildEntry,
  eachEngine,
  installFixtures,
  playwright,
  ratio,
  serveBuilt,
  session,
  stamp,
  writeRecord,
} from './lib.mjs';
import { deckPage } from './deckPage.mjs';

/*
 * The glass of the liquid family (US4.1): a placeholder that wears `widgets/glass.ts` (a title, a small label, a second
 * line, an accented word, a text button, an icon button and a focus mark), measured by the transparent-text method
 * over every ground of E02, in both tones, with the filter on and with it taken away, under the request for less
 * transparency where an engine can emulate it, on the session stage (bob, drag, entrance, zoom of 60%), with the smallest tint that
 * holds. The captures go to `captures/us4.1/`, the record to `measure/glass.json`. A screenshot of Firefox or WebKit
 * does not draw `backdrop-filter`: in those engines the contrast is that of the tint alone over the ground, and
 * whether the blur shows is read from the video of the page.
 *
 *   node docs/sessions/19122026-WidgetSet/build/glass.mjs [--only measure,stage,board,dock,liquid] [--engines chromium,firefox]
 *
 * `dock` (US4.2) measures `ask-dock` and writes `measure/glass-dock.json`; a run of some parts only never replaces
 * `measure/glass.json`.
 *
 * Run from the repository root, on Node 22.
 */

const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;
const parts =
  typeof options.only === 'string' ? options.only.split(',') : ['measure', 'stage', 'board'];
// a run of one part keeps the captures and the record of US4.1 apart: the dock and a check of the board go to us4.2.
const whole = parts.join() === 'measure,stage,board';
const out = `${session}/captures/${whole ? 'us4.1' : parts.includes('liquid') ? 'us4.3' : 'us4.2'}`;
const photo = `${session}/build/fixtures/photo.jpg`;

/** The grounds: the three of E02, the orbs of the liquid tile of US1.4 and those of the board's scene, the photograph. */
const grounds = {
  white: '#ffffff',
  black: '#000000',
  grey: '#808080',
  'orb paper': '#f1f0ec',
  'orb muted': '#5e564a',
  'orb line': '#e2dfd6',
  'board teal': '#0e6b7a',
  'board amber': '#c9813f',
  'board blue': '#1b3e8f',
  'board cyan': '#5fe3ff',
  ...(existsSync(photo) ? { photo: `url(${base}/embed/photo.jpg) center / cover` } : {}),
};

const probeSource = `
import { glassCss, useGlass } from '/src/widgets/glass.ts';
import { widgetCss } from '/src/widgets/kit.ts';

const sheet = new CSSStyleSheet();
sheet.replaceSync(widgetCss(glassCss) + \`
  :host { display: block; width: 224px; }
  .panel { display: flex; flex-direction: column; gap: 10px; border-radius: 28px; padding: 18px; }
  h2, p { margin: 0; }
  h2 { font: 600 16px/1.3 var(--w-font, inherit); }
  p { font-size: 13px; line-height: 1.3; }
  .k { color: var(--glass-accent); font: 500 12px/1 monospace; }
  .row { display: flex; gap: 10px; }
  .row .gbtn { min-height: 44px; }
  .round { width: 44px; padding: 0; }\`);

class GlassProbe extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = '<div class="glass panel"><span class="glass-label">glass</span><h2>Signals hold a value</h2>' +
      '<p class="glass-muted">and tell whoever read it.</p><span class="k">GUIDE</span><div class="row">' +
      '<button class="gbtn glass text">Notify me</button><button class="gbtn glass round" aria-label="New">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg></button></div></div>';
  }
  connectedCallback() { useGlass(); }
}
customElements.define('glass-probe', GlassProbe);
window.__sheet = sheet;
`;

/** The parts of a probe that are measured, with the limit of each (C15, E02). */
const textParts = ['.glass-label', 'h2', 'p', '.k', '.text'];

/** Takes the `@supports` block out of the sheet of the probes, which is a browser that has no `backdrop-filter`. */
const switchFilterOff = (page) =>
  page.evaluate(() => {
    const rules = [...window.__sheet.cssRules];
    rules.forEach((rule, at) => {
      if (rule instanceof window.CSSSupportsRule) window.__sheet.deleteRule(at);
    });
  });

/**
 * Writes a tint of a given strength over the surface of every probe, to find the smallest one that holds. A style
 * element of each root, not a rule of the adopted sheet: WebKit does not restyle reliably after `insertRule` there.
 */
const forceTint = (page, alpha) =>
  page.evaluate((a) => {
    for (const probe of document.querySelectorAll('glass-probe')) {
      const root = probe.shadowRoot;
      root.getElementById('forced')?.remove();
      const style = document.createElement('style');
      style.id = 'forced';
      const base = probe.getAttribute('tone') === 'light' ? '255 255 255' : '7 16 22';
      style.textContent = `.glass { background-color: rgb(${base} / ${a}) !important; background-image: linear-gradient(160deg, #ffffff1c, #ffffff10 70%) !important; }`;
      root.append(style);
    }
  }, alpha);

const frame = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

/** The computed colour, with alpha, and the line boxes of every part of every probe in view. */
const readParts = (page, selectors) =>
  page.evaluate((list) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = (css) => {
      g.clearRect(0, 0, 1, 1);
      g.fillStyle = css;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    return [...document.querySelectorAll('glass-probe')].flatMap((probe, index) =>
      list.flatMap((selector) => {
        const el = probe.shadowRoot.querySelector(selector);
        const range = document.createRange();
        const text = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
        range.selectNodeContents(text ?? el);
        const boxes = [...range.getClientRects()].map((r) => [r.x, r.y, r.width, r.height]);
        return [
          {
            index,
            ground: probe.dataset.ground,
            tone: probe.getAttribute('tone') ?? 'dark',
            part: selector,
            color: rgba(getComputedStyle(el).color),
            boxes,
          },
        ];
      }),
    );
  }, selectors);

/** Hides or shows the text, the icon and the focus mark of every probe, so that a capture is the ground alone. */
const hideInk = (page, hide) =>
  page.evaluate((h) => {
    for (const probe of document.querySelectorAll('glass-probe')) {
      const root = probe.shadowRoot;
      root.getElementById('hide')?.remove();
      if (!h) continue;
      const style = document.createElement('style');
      style.id = 'hide';
      style.textContent =
        '* { color: transparent !important; outline-color: transparent !important; caret-color: transparent !important; } svg { visibility: hidden; }';
      root.append(style);
    }
  }, hide);

const shoot = async (page) => {
  const png = PNG.sync.read(await page.screenshot({ animations: 'allow' }));
  return (x, y) => {
    const [col, row] = [Math.round(x), Math.round(y)];
    if (col < 0 || row < 0 || col >= png.width || row >= png.height)
      throw new Error(`the point ${col},${row} is outside the capture`);
    const i = (row * png.width + col) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
};

const over = (color, ground) =>
  [0, 1, 2].map((i) => color[i] * color[3] + ground[i] * (1 - color[3]));

/** The worst ratio of a colour over every pixel inside boxes. */
const worstOver = (px, color, boxes) => {
  let worst = 21;
  let sampled = 0;
  for (const [x, y, w, h] of boxes)
    for (let yy = y + 1; yy < y + h - 1; yy += 2)
      for (let xx = x + 1; xx < x + w - 1; xx += 2) {
        const ground = px(xx, yy);
        sampled++;
        worst = Math.min(worst, ratio(over(color, ground), ground));
      }
  if (!sampled) throw new Error('a box holds no pixel to sample');
  return worst;
};

const round = (n) => Math.floor(n * 100) / 100;

/** Measures every text of every probe in view: 4.5:1. */
const measureText = async (page) => {
  const parts_ = await readParts(page, textParts);
  await hideInk(page, true);
  await frame(page);
  const px = await shoot(page);
  await hideInk(page, false);
  return parts_.map((p) => ({
    ...p,
    color: undefined,
    boxes: undefined,
    ratio: round(worstOver(px, p.color, p.boxes)),
    limit: 4.5,
  }));
};

/** Measures the icon of the round button (a meaningful part of a control) and the focus mark of each probe: 3:1. */
const measureMarks = async (page) => {
  const rows = [];
  const count = await page.locator('glass-probe').count();
  for (let index = 0; index < count; index++) {
    const probe = page.locator('glass-probe').nth(index);
    await probe.scrollIntoViewIfNeeded();
    const button = probe.locator('.round');
    await button.evaluate((el) => el.focus({ focusVisible: true }));
    const data = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const svg = el.querySelector('svg').getBoundingClientRect();
      const canvas = document.createElement('canvas');
      const g = canvas.getContext('2d');
      const rgba = (css) => {
        g.clearRect(0, 0, 1, 1);
        g.fillStyle = css;
        g.fillRect(0, 0, 1, 1);
        const d = g.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
      };
      return {
        ground: el.getRootNode().host.dataset.ground,
        tone: el.getRootNode().host.getAttribute('tone') ?? 'dark',
        visible: el.matches(':focus-visible'),
        width: parseFloat(s.outlineWidth),
        outline: rgba(s.outlineColor),
        icon: rgba(s.color),
        box: [r.x, r.y, r.width, r.height],
        svg: [svg.x, svg.y, svg.width, svg.height],
      };
    });
    await hideInk(page, true);
    await frame(page);
    const px = await shoot(page);
    await hideInk(page, false);
    const [x, y, w, h] = data.box;
    // the mark is 2px wide at 3px from the button: its middle lies 4px out, on the four sides.
    const points = [
      [x + w / 2, y - 4],
      [x + w / 2, y + h + 4],
      [x - 4, y + h / 2],
      [x + w + 4, y + h / 2],
    ];
    const mark = Math.min(...points.map(([a, b]) => ratio(over(data.outline, px(a, b)), px(a, b))));
    const [sx, sy, sw, sh] = data.svg;
    const icon = worstOver(px, data.icon, [[sx + 2, sy + 2, sw - 4, sh - 4]]);
    const common = { index, ground: data.ground, tone: data.tone };
    rows.push({
      ...common,
      part: 'focus mark',
      ratio: data.visible && data.width >= 2 ? round(mark) : 0,
      limit: 3,
    });
    rows.push({ ...common, part: 'icon', ratio: round(icon), limit: 3 });
    await button.evaluate((el) => el.blur());
  }
  return rows;
};

/** The text of the first button while the pointer is on it. */
const measureHover = async (page) => {
  const rows = [];
  const count = await page.locator('glass-probe').count();
  for (let index = 0; index < count; index++) {
    const button = page.locator('glass-probe').nth(index).locator('.text');
    await button.hover();
    const row = (await measureText(page)).find((r) => r.index === index && r.part === '.text');
    rows.push({ ...row, part: '.text under the pointer' });
  }
  await page.mouse.move(0, 0);
  return rows;
};

/** A page of probes: one column a ground, one row a tone. */
const groundsPage = (names) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>glass</title>
<style>body{margin:0;display:grid;grid-template-columns:repeat(4,264px);font:13px system-ui}
.cell{height:340px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
.cell span{background:#000;color:#fff;padding:0 6px}</style></head><body>
${['dark', 'light']
  .flatMap((tone) =>
    names.map(
      (name) =>
        `<div class="cell" style="background:${grounds[name]}"><span>${name}, ${tone}</span><glass-probe tone="${tone}" data-ground="${name}"></glass-probe></div>`,
    ),
  )
  .join('')}
<script src="${base}/embed/probe.js"></script></body></html>`;

const failingOf = (rows) => rows.filter((r) => r.ratio < r.limit);
const line = (r) => `${r.tone} over ${r.ground}, ${r.part}: ${r.ratio} under ${r.limit}`;

const open = async (browser, origin, path, settings = {}) => {
  const context = await browser.newContext({
    viewport: { width: 1056, height: 2100 },
    ...settings,
  });
  await installFixtures(context);
  const page = await context.newPage();
  await page.goto(`${origin}${base}${path}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  return page;
};

/** The request for less transparency, where the engine lets a script make it. */
const emulateReduced = async (name, browser, origin) => {
  if (name === 'chromium') {
    const page = await open(browser, origin, '/glass.html');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    });
    return page;
  }
  if (name === 'firefox') {
    const own = await playwright.firefox.launch({
      firefoxUserPrefs: {
        'layout.css.prefers-reduced-transparency.enabled': true,
        'ui.prefersReducedTransparency': 1,
      },
    });
    const page = await open(own, origin, '/glass.html');
    page.__own = own;
    return page;
  }
  return open(browser, origin, '/glass.html');
};

const measure = async (built) => {
  const names = Object.keys(grounds);
  const server = await serveBuilt(built, [
    { path: '/glass.html', html: groundsPage(names) },
    ...(existsSync(photo) ? [{ path: '/embed/photo.jpg', html: await readFile(photo) }] : []),
  ]);
  await mkdir(out, { recursive: true });
  try {
    return await eachEngine(async (name, browser) => {
      const result = {};
      const page = await open(browser, server.origin, '/glass.html');
      await page.screenshot({ path: `${out}/grounds-${name}.png`, fullPage: true });
      result.filterOn = [
        ...(await measureText(page)),
        ...(await measureMarks(page)),
        ...(await measureHover(page)),
      ];
      result.computed = await page.evaluate(() => {
        const s = getComputedStyle(
          document.querySelector('glass-probe').shadowRoot.querySelector('.panel'),
        );
        return { filter: s.backdropFilter || s.webkitBackdropFilter, tint: s.backgroundColor };
      });
      // the properties of a page: a broken or a lower tint stays at the floor, a higher one is taken, the blur is read.
      result.properties = await page.evaluate(() => {
        const probe = document.querySelector('glass-probe');
        const panel = probe.shadowRoot.querySelector('.panel');
        const read = () => {
          const s = getComputedStyle(panel);
          return [s.backgroundColor, s.backgroundImage, s.backdropFilter || s.webkitBackdropFilter];
        };
        const out_ = { none: read() };
        for (const [key, name_, value] of [
          ['low', '--w-glass-tint', '0.2'],
          ['high', '--w-glass-tint', '0.97'],
          ['broken', '--w-glass-tint', 'thick'],
          ['blur', '--w-glass-blur', '4px'],
        ]) {
          probe.style.setProperty(name_, value);
          out_[key] = read();
          probe.style.removeProperty(name_);
        }
        probe.style.setProperty('--glass-floor', '0');
        out_.forged = read();
        probe.style.removeProperty('--glass-floor');
        probe.setAttribute('clear', '');
        out_.clear = read();
        probe.setAttribute('tone', 'light');
        out_.clearLight = read();
        probe.setAttribute('tone', 'dark');
        probe.removeAttribute('clear');
        return out_;
      });
      // the smallest tint: one search for each tone, to a hundredth.
      result.smallest = {};
      for (const tone of ['dark', 'light']) {
        let low = 0;
        let high = 100;
        while (high - low > 1) {
          const mid = Math.floor((low + high) / 2);
          await forceTint(page, mid / 100);
          const rows = [...(await measureText(page)), ...(await measureHover(page))];
          rows.push(...(await measureMarks(page)));
          if (failingOf(rows.filter((r) => r.tone === tone)).length) low = mid;
          else high = mid;
        }
        result.smallest[tone] = high / 100;
      }
      await page.context().close();

      const off = await open(browser, server.origin, '/glass.html');
      await switchFilterOff(off);
      await off.screenshot({ path: `${out}/no-filter-${name}.png`, fullPage: true });
      result.filterOff = [...(await measureText(off)), ...(await measureMarks(off))];
      result.clearWithoutFilter = await off.evaluate(() => {
        const probe = document.querySelector('glass-probe');
        probe.setAttribute('clear', '');
        return getComputedStyle(probe.shadowRoot.querySelector('.panel')).backgroundColor;
      });
      await off.context().close();

      const reduced = await emulateReduced(name, browser, server.origin);
      result.reducedEmulated = await reduced.evaluate(
        () => window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
      );
      if (result.reducedEmulated) {
        result.reducedSurface = await reduced.evaluate(() => {
          const s = getComputedStyle(
            document.querySelector('glass-probe').shadowRoot.querySelector('.panel'),
          );
          return { filter: s.backdropFilter || s.webkitBackdropFilter, tint: s.backgroundColor };
        });
        result.reduced = [...(await measureText(reduced)), ...(await measureMarks(reduced))];
        result.clearReduced = await reduced.evaluate(() => {
          const probe = document.querySelector('glass-probe');
          probe.setAttribute('clear', '');
          return getComputedStyle(probe.shadowRoot.querySelector('.panel')).backgroundColor;
        });
      }
      await reduced.__own?.close();
      return result;
    }, only);
  } finally {
    server.close();
  }
};

/**
 * The search dock (US4.2, AC-08) over every ground, in both tones, by the default glass and, in the dark tone, by the
 * glass of the board (`clear`): at rest, with its results open and one of them active, and with its scope list open.
 * Text is held at 4.5:1; the icon of the clear button, the arrow of the picker and the focus mark at 3:1. The rows of
 * `clear` are kept as the exception of D252, not scored. The part of a result that the chips paint over (as the board
 * draws it) and of a text that a scrolled row hides are left out of the samples.
 */
const dockProbe = `
import { defineAskDock } from '/src/widgets/askDock.ts';
defineAskDock();
`;

const dockPage = (items, ground, tone, clear) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>dock</title>
<style>html,body{margin:0;height:100%}body{background:${grounds[ground]};font:13px system-ui}
.row{width:300px;margin:0 auto;padding-top:230px}</style></head><body><div class="row">
<ask-dock tone="${tone}"${clear ? ' clear' : ''} hotkey="k" hint='Try "signal" or "theme"'
 suggestions='[{"label":"Signals","query":"signal"},{"label":"Theming","query":"theming"}]'
 scopes='["Docs","Widgets","Examples"]' items='${items.replace(/'/g, '&#39;')}'></ask-dock></div>
<script src="${base}/embed/dock.js"></script></body></html>`;

/** The colour and the boxes of every text, of the icon and of the arrow of the picker that are drawn in this state. */
const dockParts = (page, state) =>
  page.evaluate((what) => {
    const root = document.querySelector('ask-dock').shadowRoot;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = (css) => {
      g.clearRect(0, 0, 1, 1);
      g.fillStyle = css;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const list = root.querySelector('.c-pick .c-list');
    const scope = what === 'scopes' ? list : root.querySelector('.dock');
    const results = root.querySelector('.results');
    const chips = root.querySelector('.chips').getBoundingClientRect();
    const clipTo = (el, [x, y, w, h]) => {
      let r = { x, y, right: x + w, bottom: y + h };
      const inside = (box) => {
        r = {
          x: Math.max(r.x, box.left),
          y: Math.max(r.y, box.top),
          right: Math.min(r.right, box.right),
          bottom: Math.min(r.bottom, box.bottom),
        };
      };
      if (el.closest('.results')) {
        inside(results.getBoundingClientRect());
        r.bottom = Math.min(r.bottom, chips.top);
      }
      if (el.closest('.chips')) inside(chips);
      return r.right - r.x > 4 && r.bottom - r.y > 4
        ? [r.x, r.y, r.right - r.x, r.bottom - r.y]
        : null;
    };
    const out = [];
    for (const el of scope.querySelectorAll('*')) {
      if (el.closest('[hidden]') || el.closest('.c-vh')) continue;
      if (what !== 'scopes' && el.closest('.c-pick .c-list')) continue;
      const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      const boxes = nodes.flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()]
          .map((r) => clipTo(el, [r.x, r.y, r.width, r.height]))
          .filter(Boolean);
      });
      const name =
        el.className?.baseVal ??
        `${el.localName}${el.className ? '.' + el.className.split(' ')[0] : ''}`;
      if (boxes.length)
        out.push({
          part: name,
          text: el.textContent.trim().slice(0, 30),
          color: rgba(getComputedStyle(el).color),
          boxes,
          limit: 4.5,
        });
      if (el.localName === 'input') {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        const typed = !!el.value;
        out.push({
          part: typed ? 'typed query' : 'placeholder',
          text: el.value || el.placeholder,
          color: rgba(typed ? s.color : getComputedStyle(el, '::placeholder').color),
          boxes: [[r.x, r.y + 10, Math.min(r.width, 100), r.height - 20]],
          limit: 4.5,
        });
      }
      if (el.localName === 'svg') {
        const r = el.getBoundingClientRect();
        out.push({
          part: 'clear icon',
          color: rgba(getComputedStyle(el).color),
          boxes: [[r.x + 2, r.y + 2, r.width - 4, r.height - 4]],
          limit: 3,
        });
      }
      if (el.matches('.c-pick > button')) {
        const r = el.getBoundingClientRect();
        out.push({
          part: 'picker arrow',
          color: rgba(getComputedStyle(el).color),
          boxes: [[r.right - 30, r.top + r.height / 2 - 4, 8, 8]],
          limit: 3,
        });
      }
    }
    const field = root.querySelector('.c-combo input');
    if (what === 'results') {
      const r = field.getBoundingClientRect();
      const s = getComputedStyle(field);
      out.push({
        part: 'focus mark',
        color: rgba(s.outlineColor),
        points: [
          [r.x + r.width / 2, r.y - 4],
          [r.x + r.width / 2, r.bottom + 4],
          [r.x - 4, r.y + r.height / 2],
        ],
        width: parseFloat(s.outlineWidth),
        limit: 3,
      });
    }
    return out;
  }, state);

const hideDockInk = (page, hide) =>
  page.evaluate((h) => {
    const root = document.querySelector('ask-dock').shadowRoot;
    root.getElementById('hide')?.remove();
    if (!h) return;
    const style = document.createElement('style');
    style.id = 'hide';
    style.textContent =
      '*, *::before, *::after { color: transparent !important; outline-color: transparent !important; caret-color: transparent !important; transition: none !important; } input::placeholder { color: transparent !important; } svg { visibility: hidden; }';
    root.append(style);
  }, hide);

const measureDock = async (page, state) => {
  const found = await dockParts(page, state);
  await hideDockInk(page, true);
  await frame(page);
  const px = await shoot(page);
  await hideDockInk(page, false);
  return found.map(({ color, boxes, points, width, ...row }) => ({
    ...row,
    state,
    ratio: round(
      points
        ? width >= 2
          ? Math.min(...points.map(([x, y]) => ratio(over(color, px(x, y)), px(x, y))))
          : 0
        : worstOver(px, color, boxes),
    ),
  }));
};

const dock = async () => {
  const built = await buildEntry(dockProbe, 'dock');
  const items = (await readFile(`${session}/build/fixtures/ask-index.json`, 'utf8')).trim();
  const names = Object.keys(grounds);
  const cells = names.flatMap((ground, at) =>
    [
      ['dark', false],
      ['light', false],
      ['dark', true],
    ].map(([tone, clear]) => ({
      ground,
      tone,
      clear,
      path: `/dock-${at}-${tone}${clear ? '-clear' : ''}.html`,
    })),
  );
  const server = await serveBuilt(built, [
    ...cells.map(({ path, ground, tone, clear }) => ({
      path,
      html: dockPage(items, ground, tone, clear),
    })),
    ...(existsSync(photo) ? [{ path: '/embed/photo.jpg', html: await readFile(photo) }] : []),
  ]);
  await mkdir(out, { recursive: true });
  try {
    return await eachEngine(async (name, browser) => {
      const rows = [];
      for (const { ground, tone, clear, path } of cells) {
        const page = await open(browser, server.origin, path, {
          viewport: { width: 340, height: 620 },
          reducedMotion: 'reduce',
        });
        const add = async (state) => {
          rows.push(
            ...(await measureDock(page, state)).map((r) => ({ ...r, ground, tone, clear })),
          );
          if (name === 'chromium' && (ground === 'white' || ground === 'board teal'))
            await page.screenshot({
              path: `${out}/dock-${state}-${ground.replace(' ', '-')}-${tone}${clear ? '-clear' : ''}-${name}.png`,
            });
        };
        await add('rest');
        await page.locator('ask-dock .c-combo input').fill('signal');
        await page.keyboard.press('ArrowDown');
        await frame(page);
        await add('results');
        await page.locator('ask-dock .c-pick > button').click();
        await frame(page);
        await page.mouse.move(0, 0);
        await add('scopes');
        await page.context().close();
      }
      return rows;
    }, only);
  } finally {
    server.close();
  }
};

/**
 * `toast-stack` and `reader-controls` (US4.3) over every ground, in both tones, by the default glass and, in the dark
 * tone, by the glass of the board (`clear`), with one button focused. Text is held at 4.5:1; the dismiss mark, the dot
 * of a notice and the focus ring at 3:1. The rows of `clear` are kept as the exception of D252, not scored.
 */
const liquidProbe = `
import { defineToastStack } from '/src/widgets/toastStack.ts';
import { defineReaderControls } from '/src/widgets/readerControls.ts';
defineToastStack();
defineReaderControls();
`;

const liquidToasts = JSON.stringify([
  { id: '1', title: 'Saved', body: 'Your draft is safe in this browser.', kind: 'ok' },
  { id: '2', title: 'Deployed', body: 'Pages finished the build in 41 s · sample', kind: 'info' },
  { id: '3', title: 'New comment', body: '"Ship it" on the pricing page · sample', kind: 'warn' },
]);

const liquidPage = (tag, ground, tone, clear) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>liquid</title>
<style>html,body{margin:0;height:100%}body{background:${grounds[ground]};font:13px system-ui}
.row{width:300px;margin:0 auto;padding-top:40px}#story{visibility:hidden;margin:0}</style></head><body><div class="row">
<p id="story">Sample text that the bar reads.</p>
<${tag} tone="${tone}"${clear ? ' clear' : ''} ${tag === 'toast-stack' ? `items='${liquidToasts.replace(/'/g, '&#39;')}'` : 'target="#story"'}></${tag}>
</div><script src="${base}/embed/liquid.js"></script></body></html>`;

/** The colour and the boxes of every text and mark of one widget. */
const liquidParts = (page, tag) =>
  page.evaluate((name) => {
    const root = document.querySelector(name).shadowRoot;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = (css) => {
      g.clearRect(0, 0, 1, 1);
      g.fillStyle = css;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const out = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('[hidden]') || el.closest('.c-vh') || el.localName === 'style') continue;
      const label = `${el.localName}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''}`;
      const boxes = [...el.childNodes]
        .filter((n) => n.nodeType === 3 && n.textContent.trim())
        .flatMap((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return [...range.getClientRects()].map((r) => [r.x, r.y, r.width, r.height]);
        });
      if (boxes.length)
        out.push({
          part: label,
          text: el.textContent.trim().slice(0, 30),
          color: rgba(getComputedStyle(el).color),
          boxes,
          limit: 4.5,
        });
      if (el.localName === 'svg') {
        const r = el.getBoundingClientRect();
        out.push({
          part: 'dismiss mark',
          color: rgba(getComputedStyle(el).color),
          boxes: [[r.x + 2, r.y + 2, r.width - 4, r.height - 4]],
          limit: 3,
        });
      }
      if (el.classList.contains('dot')) {
        const r = el.getBoundingClientRect();
        out.push({
          part: 'dot',
          color: rgba(getComputedStyle(el).backgroundColor),
          boxes: [[r.x + 1, r.y + 1, r.width - 2, r.height - 2]],
          limit: 3,
        });
      }
    }
    const button = root.querySelector('button');
    button.focus({ focusVisible: true });
    const r = button.getBoundingClientRect();
    const s = getComputedStyle(button);
    out.push({
      part: 'focus ring',
      color: rgba(s.outlineColor),
      points: [
        [r.x + r.width / 2, r.y - 4],
        [r.x + r.width / 2, r.bottom + 4],
        [r.x - 4, r.y + r.height / 2],
      ],
      width: parseFloat(s.outlineWidth),
      limit: 3,
    });
    return out;
  }, tag);

const hideLiquidInk = (page, tag, hide) =>
  page.evaluate(
    ([name, h]) => {
      const root = document.querySelector(name).shadowRoot;
      root.getElementById('hide')?.remove();
      if (!h) return;
      const style = document.createElement('style');
      style.id = 'hide';
      style.textContent =
        '*, *::before, *::after { color: transparent !important; outline-color: transparent !important; transition: none !important; } svg, .dot { visibility: hidden !important; }';
      root.append(style);
    },
    [tag, hide],
  );

const measureLiquid = async (page, tag) => {
  const found = await liquidParts(page, tag);
  await hideLiquidInk(page, tag, true);
  await frame(page);
  const px = await shoot(page);
  await hideLiquidInk(page, tag, false);
  return found.map(({ color, boxes, points, width, ...row }) => ({
    ...row,
    ratio: round(
      points
        ? width >= 2
          ? Math.min(...points.map(([x, y]) => ratio(over(color, px(x, y)), px(x, y))))
          : 0
        : worstOver(px, color, boxes),
    ),
  }));
};

const liquid = async () => {
  const built = await buildEntry(liquidProbe, 'liquid');
  const names = Object.keys(grounds);
  const cells = ['toast-stack', 'reader-controls'].flatMap((tag) =>
    names.flatMap((ground, at) =>
      [
        ['dark', false],
        ['light', false],
        ['dark', true],
      ].map(([tone, clear]) => ({
        tag,
        ground,
        tone,
        clear,
        path: `/${tag}-${at}-${tone}${clear ? '-clear' : ''}.html`,
      })),
    ),
  );
  const server = await serveBuilt(built, [
    ...cells.map(({ path, tag, ground, tone, clear }) => ({
      path,
      html: liquidPage(tag, ground, tone, clear),
    })),
    ...(existsSync(photo) ? [{ path: '/embed/photo.jpg', html: await readFile(photo) }] : []),
  ]);
  await mkdir(out, { recursive: true });
  try {
    return await eachEngine(async (name, browser) => {
      const rows = [];
      for (const { tag, ground, tone, clear, path } of cells) {
        const page = await open(browser, server.origin, path, {
          viewport: { width: 340, height: 620 },
          reducedMotion: 'reduce',
        });
        rows.push(
          ...(await measureLiquid(page, tag)).map((r) => ({ ...r, tag, ground, tone, clear })),
        );
        if (name === 'chromium' && (ground === 'white' || ground === 'board teal'))
          await page.screenshot({
            path: `${out}/${tag}-${ground.replace(' ', '-')}-${tone}${clear ? '-clear' : ''}-${name}.png`,
          });
        await page.context().close();
      }
      return rows;
    }, only);
  } finally {
    server.close();
  }
};

/** The probe on a liquid tile of the session stage (AC-07). */
const stageSource = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
${probeSource}
const slots = Array.from({ length: 8 }, (_, index) =>
  index === 5 || index === 6
    ? { tag: 'glass-probe', element: Object.assign(document.createElement('glass-probe'), {}), background: '#18140f', tile: 'liquid' }
    : { tag: 'x-box-' + index, element: document.createElement('x-box-' + index), background: '#ffffff' });
slots[6].element.setAttribute('tone', 'light');
slots.forEach(({ element }, index) => (element.dataset.ground = 'tile ' + index));
const t = (s) => s;
document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in', grip: (tag) => 'Move ' + tag,
  moved: (tag, direction) => tag + ' moved ' + direction, edge: (tag) => tag + ' is at the edge',
}));
`;

/** Where the tile stands, to know that the state is the one named. */
const where = (page) =>
  page.evaluate(() => {
    const probe = document.querySelector('glass-probe');
    const panel = probe.shadowRoot.querySelector('.panel').getBoundingClientRect();
    let opacity = 1;
    for (let el = probe; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity);
    return {
      opacity: Math.round(opacity * 100) / 100,
      panel: [panel.x, panel.y, panel.width, panel.height].map(Math.round),
      running: document.getAnimations().filter((a) => a.playState === 'running').length,
    };
  });

/** The ffmpeg that Playwright ships for its videos. */
const ffmpeg = () => {
  const cache = `${homedir()}/Library/Caches/ms-playwright`;
  const dir = readdirSync(cache).find((name) => name.startsWith('ffmpeg'));
  const bin = readdirSync(`${cache}/${dir}`).find((name) => name.startsWith('ffmpeg'));
  return `${cache}/${dir}/${bin}`;
};

/** The last frame of the video of a page that was closed. */
const lastFrame = async (path) => {
  const png = `${path}.png`;
  execFileSync(ffmpeg(), ['-y', '-sseof', '-0.3', '-i', path, '-frames:v', '1', png], {
    stdio: 'ignore',
  });
  return PNG.sync.read(await readFile(png));
};

/**
 * Whether the glass shows the ground blurred: hard stripes are laid on the tile, and the difference between
 * neighbouring pixels of the panel, in a row whose ink is hidden, is measured on the last frame of the video of the
 * page. A blur of 22 pixels leaves no stripe; a filter that is cut off leaves them sharp under the tint (about 38
 * levels at a tint of 0.84). A screenshot cannot answer: in Firefox and WebKit it does not draw `backdrop-filter`,
 * the video does. The page is closed.
 */
const stripes = async (page) => {
  await page.addStyleTag({
    content:
      '.deck-tile-liquid{background-image:repeating-linear-gradient(90deg,#fff 0 6px,#000 6px 12px)!important}',
  });
  await hideInk(page, true);
  await page.waitForTimeout(900);
  const [x, y, w] = (await where(page)).panel;
  const video = page.video();
  await page.close();
  const png = await lastFrame(await video.path());
  let sharpest = 0;
  for (let at = x + 30; at < x + w - 30; at++) {
    const i = ((y + 26) * png.width + at) * 4;
    sharpest = Math.max(sharpest, Math.abs(png.data[i + 1] - png.data[i + 6 * 4 + 1]));
  }
  return sharpest;
};

/** The sharpest stripe under which the glass still counts as blurred. */
const blurredUnder = 20;

/** Takes the filter of the glass away, for the control of the measure. */
const dropFilter = (page) =>
  page.evaluate(() => {
    for (const probe of document.querySelectorAll('glass-probe')) {
      const style = document.createElement('style');
      style.textContent =
        '.glass{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';
      probe.shadowRoot.append(style);
    }
  });

/** The states of AC-07: what is done to a fresh page before the tile is measured. */
const stageStates = {
  entrance: {
    // the last sample is the card after its entrance, the one of these moments whose text is scored.
    samples: [200, 300, 400, 1500],
    reach: async (page, at) => {
      await page.getByRole('button', { name: 'Replay' }).click();
      await page.waitForTimeout(at);
      // a moment of the wave, held still so that it can be measured.
      await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    },
  },
  bob: {
    samples: [0, 700, 1400, 2100],
    reach: async (page, at) => {
      await page.mouse.move(2, 898);
      await page.waitForTimeout(at);
    },
  },
  drag: {
    samples: [0],
    reach: async (page) => {
      const box = await page.locator('.deck-slot').nth(5).boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height - 20);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height - 110, { steps: 8 });
      await page.waitForTimeout(400);
      if ((await page.locator('.deck-slot[data-held]').count()) !== 1)
        throw new Error('no card is held');
    },
  },
  'zoom-60': {
    samples: [0],
    reach: async (page) => {
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
      await page.waitForTimeout(1500);
      if (!(await page.locator('.deck-tools').textContent()).includes('60%'))
        throw new Error('the zoom is not 60%');
    },
  },
};

const stage = async () => {
  const built = await buildEntry(stageSource, 'deck');
  const server = await serveBuilt(built, [{ path: '/stage.html', html: deckPage() }]);
  const videos = await mkdtemp(join(tmpdir(), 'glass-video-'));
  await mkdir(out, { recursive: true });
  try {
    return await eachEngine(async (name, browser) => {
      const size = { width: 1440, height: 900 };
      const context = await browser.newContext({
        viewport: size,
        recordVideo: { dir: videos, size },
      });
      await installFixtures(context);
      const open_ = async () => {
        const page = await context.newPage();
        await page.goto(`${server.origin}${base}/stage.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(3500);
        return page;
      };
      const states = {};
      for (const [state, { samples, reach }] of Object.entries(stageStates)) {
        states[state] = { samples: [], rows: [] };
        for (const at of samples) {
          const page = await open_();
          await reach(page, at);
          const found = await where(page);
          // the card is held at a moment of its motion while it is measured, or the boxes and the picture part ways.
          await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
          const rows = await measureText(page);
          if (at === samples[Math.floor(samples.length / 2)])
            await page.screenshot({ path: `${out}/stage-${state}-${name}.png` });
          // a card that fades in is translucent with its text, as every card of the stage: its rows are not scored.
          if (found.opacity >= 0.99) states[state].rows.push(...rows);
          if (state !== 'entrance')
            await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
          const sharp = await stripes(page);
          // the same moment without the filter: stripes that it leaves soft say nothing about the blur.
          const bare = await open_();
          await reach(bare, at);
          await dropFilter(bare);
          if (state !== 'entrance')
            await bare.evaluate(() => document.getAnimations().forEach((a) => a.play()));
          const control = await stripes(bare);
          const blurred = control >= blurredUnder ? sharp < blurredUnder : null;
          states[state].samples.push({ ...found, stripes: sharp, control, blurred });
        }
      }
      // the glass of the board, under `clear`, on the same tile: what the gallery draws; its rows are not scored.
      const page = await open_();
      await page.screenshot({ path: `${out}/stage-rest-${name}.png` });
      await page
        .locator('glass-probe')
        .first()
        .evaluate((el) => el.setAttribute('clear', ''));
      await frame(page);
      await page.screenshot({ path: `${out}/stage-clear-${name}.png` });
      states.clear = (await measureText(page)).filter((r) => r.tone === 'dark' && r.index === 0);
      await context.close();
      return states;
    }, only);
  } finally {
    server.close();
  }
};

/**
 * The glass of the board beside the shared rule, over the board's own stage with its orbs held still: the board's
 * `.glass`, read from `Main.dc.html`, and the probe's panel of the same size. `clear` is the rule under the attribute
 * `clear`, `floor` the rule as it is.
 */
const board = async (built) => {
  const source = await readFile(`${session}/canvas/Main.dc.html`, 'utf8');
  const rule = source.split('\n').find((l) => l.startsWith('.glass{'));
  const orbs = [
    ['420', '-80', '-120', '#0E6B7A', 0.42],
    ['300', '330', '20', '#C9813F', 0.42],
    ['360', '150', '130', '#1B3E8F', 0.42],
    ['160', '90', '100', '#5FE3FF', 0.2],
  ]
    .map(
      ([size, left, top, color, opacity]) =>
        `<span style="position:absolute;width:${size}px;height:${size}px;left:${left}px;top:${top}px;border-radius:50%;filter:blur(64px);background:${color};opacity:${opacity}"></span>`,
    )
    .join('');
  const content = `<span class="l" style="font:500 13px/1 monospace;color:#D6EEF5B3">7 min left, 38% read</span>
<p style="margin:8px 0 0;font:600 15px/1.25 system-ui">Signals hold a value</p>
<p style="margin:4px 0 0;font:400 13px/1.3 system-ui;color:#D6EEF5CC">and tell whoever read it when it changes.</p>`;
  const html = (kind) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#071016;width:460px;height:300px;overflow:hidden;position:relative;font-family:system-ui}
.b{position:absolute;left:40px;top:90px;width:380px;height:130px;padding:18px;box-sizing:border-box;border-radius:28px}
glass-probe{position:absolute;left:0;top:0;width:460px;height:300px}
${kind === 'board' ? rule : ''}</style>${orbs}${
    kind === 'board'
      ? `<div class="b glass">${content}</div>`
      : `<glass-probe></glass-probe><script src="${base}/embed/probe.js"></script>
<script>customElements.whenDefined('glass-probe').then(()=>{const r=document.querySelector('glass-probe').shadowRoot;
r.innerHTML='<div class="glass panel" style="position:absolute;left:40px;top:90px;width:380px;height:130px;padding:18px;box-sizing:border-box;border-radius:28px;display:block;font-family:system-ui">${content.replace(/\n/g, '')}</div>';
window.__kind='${kind}';
if(window.__kind==='clear')r.host.setAttribute('clear','');
});</script>`
  }`;
  const kinds = ['board', 'clear', 'floor'];
  const server = await serveBuilt(
    built,
    kinds.map((kind) => ({ path: `/${kind}.html`, html: html(kind) })),
  );
  await mkdir(out, { recursive: true });
  try {
    return await eachEngine(async (name, browser) => {
      const shots = {};
      for (const kind of kinds) {
        for (const [ground, color] of [
          ['stage', null],
          ['white', '#ffffff'],
        ]) {
          const page = await open(browser, server.origin, `/${kind}.html`, {
            viewport: { width: 460, height: 300 },
            deviceScaleFactor: 2,
          });
          if (color)
            await page.addStyleTag({
              content: `body{background:${color}!important}body>span{visibility:hidden}`,
            });
          await frame(page);
          shots[`${ground} ${kind}`] = PNG.sync.read(await page.screenshot());
          await page.context().close();
        }
      }
      const numbers = {};
      for (const ground of ['stage', 'white']) {
        const [w, h] = [shots[`${ground} board`].width, shots[`${ground} board`].height];
        const sheet = new PNG({ width: w * kinds.length + 20 * (kinds.length - 1), height: h });
        sheet.data.fill(255);
        kinds.forEach((kind, at) => {
          const shot = shots[`${ground} ${kind}`];
          PNG.bitblt(shot, sheet, 0, 0, w, h, at * (w + 20), 0);
          if (kind === 'board') return;
          let differ = 0;
          let over8 = 0;
          let largest = 0;
          for (let i = 0; i < shot.data.length; i += 4) {
            const d = Math.max(
              ...[0, 1, 2].map((c) =>
                Math.abs(shot.data[i + c] - shots[`${ground} board`].data[i + c]),
              ),
            );
            if (d > 0) differ++;
            if (d > 8) over8++;
            largest = Math.max(largest, d);
          }
          numbers[`${ground} ${kind}`] = { differ, over8, largest };
        });
        await writeFile(
          `${out}/${whole ? '' : 'glass-'}board-${ground}-${name}.png`,
          PNG.sync.write(sheet),
        );
      }
      return numbers;
    }, only);
  } finally {
    server.close();
  }
};

const built = await buildEntry(probeSource, 'probe');
const record = { ...(await stamp('glass')), grounds };
if (parts.includes('measure')) record.measure = await measure(built);
if (parts.includes('stage')) record.stage = await stage();
if (parts.includes('board')) record.board = await board(built);
if (parts.includes('dock')) record.dock = await dock();
if (parts.includes('liquid')) record.liquid = await liquid();

let failed = 0;
for (const [engine, r] of Object.entries(record.measure ?? {})) {
  const rows = [...r.filterOn, ...r.filterOff, ...(r.reduced ?? [])];
  const failing = failingOf(rows);
  // the search may not ask for more tint than the rule ships.
  const alpha = (css) => Number(css.split(',')[3]?.replace(')', '') ?? 1);
  const floors = {
    dark: alpha(r.properties.none[0]),
    light: alpha(r.properties.clearLight[0]),
  };
  const short = Object.keys(floors).filter((tone) => r.smallest[tone] > floors[tone]);
  failed += failing.length + short.length;
  short.forEach((tone) =>
    console.log(`  ${tone}: the floor ${floors[tone]} is under the smallest tint`),
  );
  console.log(
    engine,
    `${rows.length} rows, ${failing.length} under the limit, smallest tint ${JSON.stringify(r.smallest)}, reduced emulated: ${r.reducedEmulated}`,
  );
  failing.slice(0, 12).forEach((f) => console.log(`  ${line(f)}`));
  console.log('  ', JSON.stringify(r.computed), JSON.stringify(r.reducedSurface));
  console.log('  ', JSON.stringify(r.properties), r.clearWithoutFilter, r.clearReduced);
}
for (const [engine, states] of Object.entries(record.stage ?? {}))
  for (const [state, s] of Object.entries(states)) {
    if (!s?.rows) continue;
    const failing = failingOf(s.rows);
    // a state has to be scored, its blur decided at least once, and no decided sample sharp.
    const unsound =
      !s.rows.length ||
      s.samples.every((x) => x.blurred === null) ||
      s.samples.some((x) => x.blurred === false);
    failed += failing.length + (unsound ? 1 : 0);
    console.log(
      engine,
      state,
      `stripes ${s.samples.map((x) => x.stripes).join(',')} control ${s.samples.map((x) => x.control).join(',')} blurred ${s.samples.map((x) => x.blurred).join(',')} opacity ${s.samples.map((x) => x.opacity).join(',')} running ${s.samples.map((x) => x.running).join(',')}, worst ${s.rows.length ? Math.min(...s.rows.map((x) => x.ratio)) : '-'}, ${failing.length} under the limit${unsound ? ', UNSOUND' : ''}`,
    );
  }
if (record.board) console.log(JSON.stringify(record.board, null, 1));
for (const [engine, rows] of Object.entries(record.dock ?? {})) {
  const scored = rows.filter((r) => !r.clear);
  const failing = failingOf(scored);
  const exception = failingOf(rows.filter((r) => r.clear));
  failed += failing.length;
  console.log(
    engine,
    `dock: ${scored.length} rows, ${failing.length} under the limit; lowest ${Math.min(...scored.map((r) => r.ratio / r.limit)).toFixed(2)} of the limit; clear: ${exception.length} of ${rows.length - scored.length} under (D252)`,
  );
  failing.slice(0, 20).forEach((f) => console.log(`  ${line(f)} [${f.state}] ${f.text ?? ''}`));
}
for (const [engine, rows] of Object.entries(record.liquid ?? {})) {
  const scored = rows.filter((r) => !r.clear);
  const failing = failingOf(scored);
  const exception = failingOf(rows.filter((r) => r.clear));
  failed += failing.length;
  console.log(
    engine,
    `liquid: ${scored.length} rows, ${failing.length} under the limit; lowest ${Math.min(...scored.map((r) => r.ratio / r.limit)).toFixed(2)} of the limit; clear: ${exception.length} of ${rows.length - scored.length} under (D252)`,
  );
  failing.slice(0, 20).forEach((f) => console.log(`  ${line(f)} [${f.tag}] ${f.text ?? ''}`));
}
// only a run of the whole script replaces the record of US4.1.
console.log(await writeRecord(whole ? 'glass' : `glass-${parts.join('-')}`, record));
process.exitCode = failed ? 1 : 0;
