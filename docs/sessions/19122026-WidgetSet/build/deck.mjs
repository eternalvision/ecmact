import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import {
  args,
  base,
  eachEngine,
  gz,
  require,
  installFixtures,
  ringRatio,
  serveBuilt,
  session,
  buildEntry,
  stamp,
  writeRecord,
} from './lib.mjs';
import { buildDeck, buildDeckPage, buildDeckSet, deckPage, fullPage } from './deckPage.mjs';
import { engineNames } from './lists.mjs';

/*
 * The stage (US1.4, PL30), on the real `ui/stage.ts` and `deck.css`: the layout of 28 and of 17 slots, the pan, the
 * wheel and the zoom, the pick up of a card by mouse and touch, the Tab walk, the column, the states that stop the
 * bob, reduced motion, the sizes of the window, a slot whose element comes late, the chip, the cost of the stage and
 * of the column (Chromium, processor slowed four times), and the captures and the recording for the owner (V08).
 *
 *   node docs/sessions/19122026-WidgetSet/build/deck.mjs [--engines chromium,firefox,webkit] [--only layout,walk]
 *   [--no-captures]
 *
 * `--only dock` (US4.2) checks `ask-dock` on its tile, writes `measure/stage-dock.json` and `captures/us4.2/tile-*`.
 *
 * `--only editorial` (US5.1) checks `scroll-badge` on its tile, writes `measure/stage-editorial.json` and
 * `captures/us5.1/tile-*`.
 * `--only pair` (US5.2) checks `big-stat` and `photo-stack` on their tiles, writes `measure/stage-pair.json` and
 * `captures/us5.2/tile-*`.
 * `--only liquid` (US4.3) checks `toast-stack` and `reader-controls` on their tiles, writes
 * `measure/stage-liquid.json` and `captures/us4.3/tile-*`.
 *
 * `--page full --only trace` (US6.1 AC-12) runs the two traces on the session page of the builder, with the
 * twenty-eight widgets and the fixtures of the services; its record goes to `measure/stage-full-trace.json`.
 *
 * Run from the repository root, on Node 22. The record goes to `measure/stage.json`.
 */
const options = args();
const engines = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const wanted = typeof options.only === 'string' ? options.only.split(',') : null;
const captureFolder = `${session}/captures/us1.4`;

const full = options.page === 'full';
if (full && wanted?.join() !== 'trace')
  throw new Error('--page full runs the trace alone: --only trace');
const built = await (full ? buildDeckPage() : buildDeck());
const server = await serveBuilt(built, [
  { path: '/stage.html', html: full ? fullPage() : deckPage() },
]);
const url = (query = '') => `${server.origin}${base}/stage.html${query}`;

/** Opens a stage page in a fresh context. */
const open = async (browser, { width = 1440, height = 900, query = '', context = {} } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, ...context });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  );
  await page.goto(url(query));
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page, errors };
};

/** Waits for the entrance to end. */
const settle = (page) => page.waitForTimeout(3100);

/** Makes a page answer that its main pointer is not coarse. */
const fine = () => {
  const real = window.matchMedia.bind(window);
  window.matchMedia = (query) =>
    query === '(pointer: coarse)'
      ? { matches: false, addEventListener() {}, removeEventListener() {} }
      : real(query);
};

/** The least gap between two boxes of the slots as the browser draws them; a negative gap is an overlap. */
const gapOf = (boxes) => {
  let least = Infinity;
  let pair = null;
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b, j) => {
      const gap = Math.max(
        Math.max(a.l, b.l) - Math.min(a.r, b.r),
        Math.max(a.t, b.t) - Math.min(a.b, b.b),
      );
      if (gap < least) [least, pair] = [gap, [i, i + 1 + j]];
    }),
  );
  return { least: Math.round(least * 10) / 10, pair };
};

/** The boxes of the slots: the card and the switch under it. */
const slotBoxes = () =>
  [...document.querySelectorAll('.deck-slot')].map((slot) => {
    const parts = [slot.querySelector('.deck-card, .deck-tile'), slot.querySelector('.deck-switch')]
      .filter(Boolean)
      .map((el) => el.getBoundingClientRect());
    return {
      l: Math.min(...parts.map((r) => r.left)),
      t: Math.min(...parts.map((r) => r.top)),
      r: Math.max(...parts.map((r) => r.right)),
      b: Math.max(...parts.map((r) => r.bottom)),
    };
  });

/** The stage with the two widgets that are dragged inside their cards (US2.7), built once. */
let mediaStage;
const mediaServer = () =>
  (mediaStage ??= buildDeckSet(
    ['before-after', 'audio-clip'],
    { 'audio-clip': { src: `${base}/audio/t-rex-roar.mp3`, label: 'T-rex roar' } },
    { 'before-after': '#FFFFFF', 'audio-clip': '#3B0A45' },
  ).then((made) => serveBuilt(made, [{ path: '/stage.html', html: deckPage() }])));

/** The surfaces that are dragged, and a reading of where their value stands. */
const surfaces = [
  ['before-after', '.cmp'],
  ['audio-clip', '.wave'],
];

/** The stage with `ask-dock` on a liquid tile among plain boxes (US4.2), built once. */
let dockStage;
const dockServer = () =>
  (dockStage ??= (async () => {
    const index = await readFile(`${session}/build/fixtures/ask-index.json`, 'utf8');
    const { setAttributes } = await import('./lists.mjs');
    const plain = {
      items: index,
      suggestions: JSON.stringify([
        { label: 'Signals', query: 'signal' },
        { label: 'Theming', query: 'theming' },
      ]),
      scopes: '["Docs","Widgets","Examples"]',
      hint: 'Try "signal" or "theme"',
      hotkey: 'k',
    };
    const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
import { defineAskDock } from '/src/widgets/askDock.ts';
defineAskDock();
const variants = ${JSON.stringify({ plain, long: setAttributes['ask-dock'], many: { ...plain, max: '12' } })};
const attributes = variants[new URLSearchParams(location.search).get('variant') ?? 'plain'];
const slots = Array.from({ length: 16 }, (_, index) => {
  const tag = index === 8 ? 'ask-dock' : 'x-box-' + index;
  const element = document.createElement(tag);
  if (tag === 'ask-dock') Object.entries(attributes).forEach(([k, v]) => element.setAttribute(k, v));
  return { tag, element, background: '#18140f', ...(tag === 'ask-dock' ? { tile: 'liquid' } : {}) };
});
document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in', grip: (tag) => 'Move ' + tag,
  moved: (tag, direction) => tag + ' moved ' + direction, edge: (tag) => tag + ' is at the edge',
}));
`;
    const made = await buildEntry(source, 'deck');
    return serveBuilt(made, [{ path: '/stage.html', html: deckPage() }]);
  })());

/** The stage with `toast-stack` and `reader-controls` on liquid tiles among plain boxes (US4.3), built once. */
let liquidStage;
const liquidServer = () =>
  (liquidStage ??= (async () => {
    const { setAttributes } = await import('./lists.mjs');
    const toasts = JSON.stringify([
      { id: '1', title: 'Saved', body: 'Your draft is safe in this browser.', kind: 'ok' },
      {
        id: '2',
        title: 'Deployed',
        body: 'Pages finished the build in 41 s · sample',
        kind: 'info',
      },
      {
        id: '3',
        title: 'New comment',
        body: '"Ship it" on the pricing page · sample',
        kind: 'warn',
      },
    ]);
    const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
import { defineToastStack } from '/src/widgets/toastStack.ts';
import { defineReaderControls } from '/src/widgets/readerControls.ts';
defineToastStack();
defineReaderControls();
const long = ${JSON.stringify(setAttributes)};
const variant = new URLSearchParams(location.search).get('variant') ?? 'flush';
const inset = variant !== 'flush';
const make = (tag, attributes) => {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([k, v]) => element.setAttribute(k, v));
  if (inset) element.setAttribute('clear', '');
  return element;
};
const holder = (child, story) => {
  const box = document.createElement('div');
  box.className = 'tile-holder';
  box.style.cssText = 'display:flex;flex:1;flex-direction:column;justify-content:flex-end;min-height:0;box-sizing:border-box;padding:' + (inset ? '0 14px 14px' : '0');
  if (story) box.append(story);
  box.append(child);
  return box;
};
const story = document.createElement('p');
story.id = 'story';
story.style.cssText = 'margin:0 0 auto;padding:4px 20px;overflow:hidden;min-height:0;color:#eaf6fa;font:14px/1.45 system-ui';
story.textContent = 'The stage holds still. A reader sets the size of this text and the theme of the page. Sample text of the tile.';
const toast = holder(make('toast-stack', variant === 'long' ? long['toast-stack'] : { items: ${JSON.stringify(toasts)} }));
const reader = holder(make('reader-controls', variant === 'long' ? { ...long['reader-controls'], target: '#story' } : { target: '#story' }), story);
const slots = Array.from({ length: 16 }, (_, index) => {
  const mine = { 6: ['toast-stack', toast], 8: ['reader-controls', reader] }[index];
  const tag = mine?.[0] ?? 'x-box-' + index;
  return { tag, element: mine?.[1] ?? document.createElement(tag), background: '#18140f', ...(mine ? { tile: 'liquid' } : {}) };
});
document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in', grip: (tag) => 'Move ' + tag,
  moved: (tag, direction) => tag + ' moved ' + direction, edge: (tag) => tag + ' is at the edge',
}));
`;
    const made = await buildEntry(source, 'deck');
    return serveBuilt(made, [{ path: '/stage.html', html: deckPage() }]);
  })());

/** The stage with `scroll-badge` on an editorial tile among plain boxes (US5.1), built once. */
let editorialStage;
const editorialServer = () =>
  (editorialStage ??= (async () => {
    const { setAttributes } = await import('./lists.mjs');
    const variants = {
      own: {},
      clear: { style: '--w-bg:transparent' },
      long: setAttributes['scroll-badge'],
      russian: { text: 'ЛИСТАЙТЕ ДАЛЬШЕ' },
    };
    const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
import { defineScrollBadge } from '/src/widgets/scrollBadge.ts';
import { editorialCss, useEditorial } from '/src/widgets/editorial.ts';
import { widgetCss } from '/src/widgets/kit.ts';
defineScrollBadge();
if (new URLSearchParams(location.search).has('block')) {
  // the shared rule with an English and a Russian line, as the block of US0.3 (F04, AC-02).
  useEditorial();
  const host = document.createElement('div');
  document.getElementById('mount').replaceChildren(host);
  host.style.cssText = 'display:block;width:1080px;margin:0 auto';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + widgetCss(editorialCss) + '.ed{padding:64px 56px 72px;text-align:center}.ed-display{margin:0 auto 56px;max-width:15ch;font-size:54px}</style><div class="ed">'
    + '<p class="ed-display">We make <b>small</b> tools for people who <b>build</b> on the web</p>'
    + '<p class="ed-display">Мы делаем <b>маленькие</b> инструменты для тех, кто <b>строит</b> в вебе</p>'
    + '<button class="ed-button">See the route</button> <button class="ed-button">Смотреть маршрут</button>'
    + '<p class="ed-note">A note · заметка</p></div>';
}
const variants = ${JSON.stringify(variants)};
const element = document.createElement('scroll-badge');
Object.entries(variants[new URLSearchParams(location.search).get('variant') ?? 'own']).forEach(([k, v]) => element.setAttribute(k, v));
const holder = document.createElement('div');
holder.style.cssText = 'display:flex;flex:1;flex-direction:column;justify-content:center;min-height:0';
holder.append(element);
const slots = Array.from({ length: 16 }, (_, index) =>
  index === 8
    ? { tag: 'scroll-badge', element: holder, background: '#18140f', tile: 'editorial' }
    : { tag: 'x-box-' + index, element: document.createElement('x-box-' + index), background: '#18140f' },
);
if (!new URLSearchParams(location.search).has('block')) document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in', grip: (tag) => 'Move ' + tag,
  moved: (tag, direction) => tag + ' moved ' + direction, edge: (tag) => tag + ' is at the edge',
}));
`;
    const made = await buildEntry(source, 'deck');
    return serveBuilt(made, [{ path: '/stage.html', html: deckPage() }]);
  })());

/** W-2: each documented custom property changes what is drawn. */
const editorialProperties = async (browser, server, problems) => {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  await page.goto(`${server.origin}${base}/stage.html?variant=own`);
  const read = () =>
    page.evaluate(() => {
      const root = document.querySelector('scroll-badge').shadowRoot;
      const style = (selector) => getComputedStyle(root.querySelector(selector));
      return {
        '--w-bg': style('.ed').backgroundColor,
        '--w-fg': style('.ed').color,
        '--w-font': style('.turn text').fontFamily,
        '--w-radius': style('.ed').borderTopLeftRadius,
        '--w-focus': style('a').outlineColor,
      };
    });
  await settle(page);
  await page.locator('.deck-slot:has(scroll-badge) .deck-grip').focus();
  await page.keyboard.press(browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');
  const before = await read();
  await page.evaluate(() => {
    const host = document.querySelector('scroll-badge');
    Object.entries({
      '--w-bg': 'red',
      '--w-fg': 'blue',
      '--w-font': 'monospace',
      '--w-radius': '3px',
      '--w-focus': 'lime',
    }).forEach(([name, value]) => host.style.setProperty(name, value));
  });
  const after = await read();
  // each against its own value: the outline falls back to the ink, so a change alone would not show `--w-focus`.
  const asked = {
    '--w-bg': 'rgb(255, 0, 0)',
    '--w-fg': 'rgb(0, 0, 255)',
    '--w-font': 'monospace',
    '--w-radius': '3px',
    '--w-focus': 'rgb(0, 255, 0)',
  };
  const same = Object.keys(before).filter((name) => after[name] !== asked[name]);
  if (same.length) problems.push(`properties without effect: ${same}`);
  await ctx.close();
  return { before, after };
};

/** AC-02: the shared rule with an English and a Russian line, and the faces that drew them. */
const editorialBlock = async (browser, server, engine, problems) => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${server.origin}${base}/stage.html?block=1`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family),
  );
  const faces = ['italiana', 'forum', 'syne', 'unbounded'].filter((key) =>
    loaded.some((family) => family.includes(key)),
  );
  if (faces.length !== 4) problems.push(`faces loaded: ${faces}`);
  await mkdir(`${session}/captures/us5.1`, { recursive: true });
  await page
    .locator('#mount > div')
    .screenshot({ path: `${session}/captures/us5.1/block-russian-${engine}.png` });
  // the label of a filled button stays where the ground of the widget is transparent (US5.2 uses the button).
  await page.evaluate(() =>
    document.querySelector('#mount > div').style.setProperty('--w-bg', 'transparent'),
  );
  const button = page.locator('.ed-button').first();
  await button.hover();
  const label = await button.evaluate((node) => getComputedStyle(node).color);
  if (/[,/]\s*0\)$/.test(label) || label === 'transparent')
    problems.push(`filled button without a label on a transparent ground: ${label}`);
  await ctx.close();
  return faces;
};

/** What the badge does now: its running animations, its angle and where its parts stand on its tile. */
const readBadge = (page) =>
  page.evaluate(() => {
    const host = document.querySelector('scroll-badge');
    const root = host.shadowRoot;
    const slot = host.closest('.deck-slot');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
    const at = document.elementFromPoint(grip.left + grip.width / 2, grip.top + grip.height / 2);
    const link = root.querySelector('a');
    return {
      tile: box(slot.querySelector('.deck-tile')),
      label: box(slot.querySelector('.deck-tile-tag')),
      parts: [root.querySelector('.ed'), link].map((el) => box(el)),
      running: root.getAnimations().filter((a) => a.playState === 'running').length,
      turn: getComputedStyle(root.querySelector('.turn')).transform,
      focused: root.activeElement === link,
      name: link.getAttribute('aria-label'),
      grip: at?.closest('.deck-grip') ? 'deck-grip' : String(at?.className || at?.localName),
    };
  });

/** The tile of a widget of US4.3: what of it leaves the tile, what is cut, and what the grip point reaches. */
const readTile = (page, tag) =>
  page.evaluate((tag) => {
    const host = document.querySelector(tag);
    const root = host.shadowRoot;
    const slot = host.closest('.deck-slot');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const tile = box(slot.querySelector('.deck-tile'));
    const label = box(slot.querySelector('.deck-tile-tag'));
    const parts = [...root.querySelectorAll('.c-notice, .c-note, button, .bar, .line, output')].map(
      (el) => ({ name: el.className || el.localName, box: box(el) }),
    );
    const cut = [...root.querySelectorAll('*')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 && !el.classList.contains('c-vh'))
      .filter(
        (el) => getComputedStyle(el).overflowX !== 'visible' || el.classList.contains('c-seg'),
      )
      .map((el) => `${el.className || el.localName} ${el.scrollWidth}>${el.clientWidth}`);
    const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
    const at = document.elementFromPoint(grip.left + grip.width / 2, grip.top + grip.height / 2);
    return {
      tile,
      label,
      parts,
      cut,
      grip: at?.closest('.deck-grip') ? 'deck-grip' : String(at?.className || at?.localName),
      line: root.querySelector('.line')?.textContent ?? null,
      story: document.querySelector('#story')?.getBoundingClientRect().height ?? null,
    };
  }, tag);

/** The boxes of the tile and of the parts of the dock, and what a press on each part of an open list would reach. */
const readDock = (page) =>
  page.evaluate(() => {
    const host = document.querySelector('ask-dock');
    const root = host.shadowRoot;
    const slot = host.closest('.deck-slot');
    const stage = document.querySelector('.deck-stage');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const tile = box(slot.querySelector('.deck-tile'));
    const tag = box(slot.querySelector('.deck-tile-tag'));
    const open = [...root.querySelectorAll('.c-list')].find((l) => !l.hidden);
    const chips = root.querySelector('.chips').getBoundingClientRect();
    /** The element that a pointer reaches, looked through the shadow root. */
    const reach = (x, y) => {
      const outer = document.elementFromPoint(x, y);
      return outer === host ? root.elementFromPoint(x, y) : outer;
    };
    const options = open
      ? [...open.querySelectorAll('[role=option]')].map((option) => {
          const r = option.getBoundingClientRect();
          const view = open.getBoundingClientRect();
          // the part of the option that the list shows; under the chips (the board draws it so) only its upper part.
          const top = Math.max(r.top, view.top);
          let bottom = Math.min(r.bottom, view.bottom);
          if (open.classList.contains('results')) bottom = Math.min(bottom, chips.top);
          if (bottom - top < 4) return { hidden: true };
          const points = [0.15, 0.5, 0.85].map((fx) => [r.left + r.width * fx, (top + bottom) / 2]);
          const missed = points
            .map(([x, y]) => [x, y, reach(x, y)])
            .filter(([, , el]) => !el || (el !== option && !option.contains(el)))
            .map(
              ([x, y, el]) =>
                `${Math.round(x)},${Math.round(y)} reaches ${el?.className || el?.localName}`,
            );
          return { hidden: false, missed, visible: Math.round(bottom - top) };
        })
      : [];
    const parts = Object.fromEntries(
      ['.chips', '.panel', '.c-combo input', '.row', '.c-pick > button'].map((q) => [
        q,
        box(root.querySelector(q)),
      ]),
    );
    const input = root.querySelector('.c-combo input');
    const ruler = document.createElement('canvas').getContext('2d');
    ruler.font = getComputedStyle(input).font;
    const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
    const at = document.elementFromPoint(grip.left + grip.width / 2, grip.top + grip.height / 2);
    return {
      tile,
      tag,
      parts,
      list: open ? box(open) : null,
      options,
      stage: box(stage),
      grip: at?.closest('.deck-grip') ? 'deck-grip' : String(at?.className || at?.localName),
      placeholder: {
        text: input.placeholder,
        needs: Math.round(ruler.measureText(input.placeholder).width),
        has: input.clientWidth,
      },
    };
  });

/** The problems of a reading: a part that leaves the tile, or a result or a scope that another slot covers. */
const judgeDock = (read, label) => {
  const problems = [];
  const { tile, tag } = read;
  for (const [name, part] of Object.entries(read.parts))
    if (part.l < tile.l - 1 || part.r > tile.r + 1 || part.b > tile.b + 1 || part.t < tag.b - 1)
      problems.push(`${label}: ${name} leaves the tile ${JSON.stringify({ part, tile })}`);
  if (
    read.list &&
    (read.list.l < tile.l - 1 || read.list.r > tile.r + 1 || read.list.b > tile.b + 1)
  )
    problems.push(`${label}: the list leaves the sides of the tile ${JSON.stringify(read.list)}`);
  if (read.list && read.list.t < read.stage.t - 1)
    problems.push(`${label}: the list is over the top of the stage`);
  read.options.forEach((option, at) => {
    if (option.missed?.length) problems.push(`${label}: option ${at} ${option.missed.join('; ')}`);
  });
  return problems;
};

/** The stage with `big-stat` and `photo-stack` on editorial tiles among plain boxes (US5.2), built once. */
let pairStage;
const pairServer = () =>
  (pairStage ??= (async () => {
    const { setAttributes } = await import('./lists.mjs');
    const variants = {
      gallery: {
        value: '6226',
        unit: 'km',
        before: 'Along',
        after: 'of coastline',
        note: 'the number counts up when the block scrolls in · sample number',
        cta: 'See the route',
      },
      long: setAttributes['big-stat'],
      // far more words than three lines hold, which the widget shortens (AC-05).
      overlong: {
        ...setAttributes['big-stat'],
        before: 'Along the whole of the northern and the western',
        after: 'of coastline that the surveyors have walked',
      },
    };
    const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
import { defineBigStat } from '/src/widgets/bigStat.ts';
import { definePhotoStack } from '/src/widgets/photoStack.ts';
defineBigStat();
definePhotoStack();
const variants = ${JSON.stringify(variants)};
const given = variants[new URLSearchParams(location.search).get('variant') ?? 'gallery'];
const tile = (tag, attributes, pictures = []) => {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([k, v]) => element.setAttribute(k, v));
  element.style.setProperty('--w-bg', 'transparent');
  element.append(...pictures);
  const holder = document.createElement('div');
  holder.style.cssText = 'display:flex;flex:1;flex-direction:column;justify-content:center;min-height:0';
  holder.append(element);
  return { tag, element: holder, background: '#18140f', tile: 'editorial' };
};
const pictures = new URLSearchParams(location.search).get('variant') !== 'long' ? [] :
  [['Cottage', '#5C7A4E'], ['Coast', '#2F4F63'], ['Cliffs', '#6E5D3E']].map(([alt, colour]) => {
    const image = document.createElement('img');
    image.slot = 'photo';
    image.alt = alt;
    image.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="160"><rect width="220" height="160" fill="' + colour + '"/></svg>');
    return image;
  });
const slots = Array.from({ length: 28 }, (_, index) =>
  index === 27 ? tile('big-stat', given)
  : index === 13 ? tile('photo-stack', {}, pictures)
  : { tag: 'x-box-' + index, element: document.createElement('x-box-' + index), background: '#18140f' },
);
document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in', grip: (tag) => 'Move ' + tag,
  moved: (tag, direction) => tag + ' moved ' + direction, edge: (tag) => tag + ' is at the edge',
}));
`;
    const made = await buildEntry(source, 'deck');
    return serveBuilt(made, [{ path: '/stage.html', html: deckPage() }]);
  })());

/** What of a widget of US5.2 leaves its tile or reaches under the grip, and the words it shows now. */
const readPair = (page, tag) =>
  page.evaluate((tag) => {
    const host = document.querySelector(tag);
    const root = host.shadowRoot;
    const slot = host.closest('.deck-slot');
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    };
    const tile = box(slot.querySelector('.deck-tile'));
    const label = box(slot.querySelector('.deck-tile-tag'));
    const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
    const parts = [
      ...root.querySelectorAll(
        '.sentence .part, .sentence b, .note, .act, button, .title, .ed-note, .field',
      ),
      ...host.querySelectorAll('img'),
    ]
      .filter((el) => getComputedStyle(el).visibility !== 'hidden')
      .map((el) => ({ name: el.className || el.localName, box: box(el) }));
    const at = document.elementFromPoint(grip.left + grip.width / 2, grip.top + grip.height / 2);
    return {
      tile,
      label,
      parts,
      under: parts
        .filter((p) => p.box.r > grip.left && p.box.t < grip.bottom && p.box.l < grip.right)
        .map((p) => p.name),
      grip: at?.closest('.deck-grip') ? 'deck-grip' : String(at?.className || at?.localName),
      now: root.querySelector('.now')?.textContent ?? null,
      title: root.querySelector('.title')?.textContent ?? null,
      // the width of the number while it counts, and nothing after.
      width: root.querySelector('.number[data-counting]')?.getBoundingClientRect().width ?? null,
      // the home place and the move of the grip, not the lift and the order that a focus changes.
      place: `${slot.style.getPropertyValue('--x')} ${slot.style.getPropertyValue('--y')}`,
      css: slot.style.cssText,
    };
  }, tag);

/** The running animations of the three photos of a `photo-stack`: the fields of its tree, or the page's pictures. */
const moving = (page) =>
  page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const host = document.querySelector('photo-stack');
    const slotted = document.getAnimations().filter((a) => host.contains(a.effect.target));
    return [...host.shadowRoot.getAnimations(), ...slotted].filter(
      (a) => a.effect.target.hasAttribute('data-photo-place') && a.playState === 'running',
    ).length;
  });

/** A part of a tile widget that leaves the tile or rises over its label. */
const judgePair = (read, label) => [
  ...read.parts
    .filter(
      ({ box }) =>
        box.l < read.tile.l - 1 ||
        box.r > read.tile.r + 1 ||
        box.b > read.tile.b + 1 ||
        box.t < read.label.b - 1,
    )
    .map(
      ({ name, box }) =>
        `${label}: ${name} leaves the tile ${JSON.stringify(box)} ${JSON.stringify(read.tile)}`,
    ),
  ...read.under.map((name) => `${label}: ${name} under the grip`),
  ...(read.grip === 'deck-grip' ? [] : [`${label}: the grip point reaches ${read.grip}`]),
];

/* ---------------- the checks of one engine ---------------- */

const checks = {
  /**
   * US5.2 AC-04, AC-06 and V08: `big-stat` and `photo-stack` on editorial tiles of a stage of twenty-eight. The number
   * does not count before its tile is in the stage, counts once when the tile is panned into view (the grip takes the
   * focus) and stays at its end after that; under reduced motion it stands at its end at once. The arrow keys of
   * `photo-stack` change the photo and leave the tile; the arrow keys of the grip move the tile and leave the photo.
   * Both widgets stay inside their tiles, with the long values too.
   */
  async pair(browser, engine) {
    const out = { problems: [], readings: {} };
    const server = await pairServer();
    const folder = `${session}/captures/us5.2`;
    await mkdir(folder, { recursive: true });
    const webkit = browser.browserType().name() === 'webkit';
    for (const reduced of [false, true]) {
      for (const variant of ['gallery', 'long', 'overlong']) {
        const ctx = await browser.newContext({
          viewport: { width: 900, height: 560 },
          reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
        const page = await ctx.newPage();
        await page.goto(`${server.origin}${base}/stage.html?variant=${variant}`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(3100);
        const label = `${variant}${reduced ? ' reduced' : ''}`;
        const inView = () =>
          page.evaluate(() => {
            const r = document.querySelector('big-stat').getBoundingClientRect();
            const s = document.querySelector('.deck-stage').getBoundingClientRect();
            const h = Math.max(
              0,
              Math.min(r.bottom, s.bottom, innerHeight) - Math.max(r.top, s.top, 0),
            );
            const w = Math.max(
              0,
              Math.min(r.right, s.right, window.innerWidth) - Math.max(r.left, s.left, 0),
            );
            return (h * w) / (r.width * r.height);
          });
        const before = await readPair(page, 'big-stat');
        const shownBefore = await inView();
        if (shownBefore >= 0.5)
          out.problems.push(`${label}: big-stat starts in view (${shownBefore})`);
        if (!reduced && before.now !== '0')
          out.problems.push(`${label}: counted before in view: ${before.now}`);
        if (reduced && before.now === '0')
          out.problems.push(`${label}: not at its end under reduced motion`);
        // the focus of the grip pans the tile into view.
        await page.locator('.deck-slot:has(big-stat) .deck-grip').focus();
        const seen = [];
        const widths = [];
        for (let i = 0; i < 12; i += 1) {
          await page.waitForTimeout(100);
          const { now, width } = await readPair(page, 'big-stat');
          seen.push(now);
          if (width !== null) widths.push(width);
        }
        if (!reduced && !widths.length)
          out.problems.push(`${label}: no width was read in the count`);
        if (widths.length && Math.max(...widths) - Math.min(...widths) > 1)
          out.problems.push(`${label}: the digits change their width: ${widths.join(',')}`);
        await page.waitForTimeout(2000);
        const after = await readPair(page, 'big-stat');
        const final = variant === 'gallery' ? '6226' : '123456789012';
        if (after.now !== final) out.problems.push(`${label}: ends at ${after.now}`);
        if (!reduced && !seen.some((v) => v !== '0' && v !== final))
          out.problems.push(`${label}: no count was seen: ${seen.join(',')}`);
        out.problems.push(...judgePair(after, `${label} big-stat`));
        out.readings[label] = {
          shownBefore,
          shownAfter: await inView(),
          before: before.now,
          seen,
          widths,
        };
        await page.locator('.deck-slot:has(big-stat)').screenshot({
          path: `${folder}/tile-big-stat-${label.replace(' ', '-')}-${engine}.png`,
        });
        // once: away from it and back, the number stays.
        await page.locator('.deck-slot .deck-grip').first().focus();
        await page.waitForTimeout(600);
        await page.locator('.deck-slot:has(big-stat) .deck-grip').focus();
        await page.waitForTimeout(300);
        const again = await readPair(page, 'big-stat');
        if (again.now !== final) out.problems.push(`${label}: counts again: ${again.now}`);

        await page.locator('.deck-slot:has(photo-stack) .deck-grip').focus();
        await page.waitForTimeout(900);
        const rest = await readPair(page, 'photo-stack');
        out.problems.push(...judgePair(rest, `${label} photo-stack`));
        await page.locator('.deck-slot:has(photo-stack)').screenshot({
          path: `${folder}/tile-photo-stack-${label.replace(' ', '-')}-${engine}.png`,
        });
        // Tab from the grip to the previous and next buttons; WebKit needs Alt.
        const tab = webkit ? 'Alt+Tab' : 'Tab';
        await page.keyboard.press(tab);
        await page.keyboard.press('ArrowRight');
        const motion = await moving(page);
        await page.waitForTimeout(900);
        const stepped = await readPair(page, 'photo-stack');
        if (stepped.title !== 'Coast')
          out.problems.push(`${label}: the arrow did not change the photo: ${stepped.title}`);
        if (stepped.place !== rest.place)
          out.problems.push(`${label}: the arrow in the widget moved the tile`);
        if (reduced && motion) out.problems.push(`${label}: the photos move under reduced motion`);
        if (!reduced && !motion) out.problems.push(`${label}: the photos do not move`);
        await page.locator('.deck-slot:has(photo-stack)').screenshot({
          path: `${folder}/tile-photo-stack-stepped-${label.replace(' ', '-')}-${engine}.png`,
        });
        await page.locator('.deck-slot:has(photo-stack) .deck-grip').focus();
        await page.keyboard.press('ArrowRight');
        await page.waitForTimeout(600);
        const moved = await readPair(page, 'photo-stack');
        if (moved.title !== 'Coast')
          out.problems.push(`${label}: the key of the grip changed the photo`);
        if (moved.place === stepped.place)
          out.problems.push(`${label}: the key of the grip did not move the tile`);
        await ctx.close();
      }
    }
    return out;
  },
  /**
   * US5.1 AC-04, AC-05, AC-07 and V08: `scroll-badge` on an editorial tile of 260 by 360, with its own ground, with
   * `--w-bg: transparent` on the grain of the tile, with long and with Russian words. The badge is whole inside the
   * tile and below its label, the grip corner is free, nothing runs at rest, it turns under the pointer and the
   * keyboard focus only, never under reduced motion, and a press on it never picks the tile up. The ring of the arrow
   * keeps 3:1 on the grain.
   */
  async editorial(browser, engine) {
    const out = { problems: [], readings: {} };
    const server = await editorialServer();
    const folder = `${session}/captures/us5.1`;
    await mkdir(folder, { recursive: true });
    for (const reduced of [false, true]) {
      for (const variant of ['own', 'clear', 'long', 'russian']) {
        const ctx = await browser.newContext({
          viewport: { width: 1440, height: 900 },
          deviceScaleFactor: 2,
          reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
        const page = await ctx.newPage();
        page.on('pageerror', (error) => out.problems.push(String(error)));
        await page.goto(`${server.origin}${base}/stage.html?variant=${variant}`);
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        await page.addStyleTag({
          content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
        });
        const slot = page.locator('.deck-slot:has(scroll-badge)');
        await slot.locator('.deck-grip').focus();
        await page.waitForTimeout(700);
        await page.evaluate(() => document.activeElement.blur());
        await page.waitForTimeout(400);
        const label = `${variant}${reduced ? ' reduced' : ''}`;
        const upright = await page.addStyleTag({
          content: '.deck-rise,.deck-bob{transform:none!important;animation:none!important}',
        });
        const rest = await readBadge(page);
        for (const part of rest.parts)
          if (
            part.l < rest.tile.l - 1 ||
            part.r > rest.tile.r + 1 ||
            part.b > rest.tile.b + 1 ||
            part.t < rest.label.b - 1
          )
            out.problems.push(`${label}: leaves the tile ${JSON.stringify(part)}`);
        if (!/deck-grip/.test(rest.grip))
          out.problems.push(`${label}: grip covered by ${rest.grip}`);
        if (rest.running) out.problems.push(`${label}: ${rest.running} running at rest`);
        // measured under reduced motion only, where the tile stands still while its pixels are read.
        const ring =
          reduced && (variant === 'clear' || variant === 'own') ? await ringRatio(page) : undefined;
        if (ring && !(ring.worst >= 3)) out.problems.push(`${label}: ring ${JSON.stringify(ring)}`);
        // the tile hangs at a tilt: its parts are measured upright, the capture is taken as it hangs.
        await upright.evaluate((style) => (style.disabled = true));
        // taking the rule away starts the entrance again.
        await settle(page);
        const clip = await slot.locator('.deck-tile').boundingBox();
        if (!reduced)
          await page.screenshot({
            path: `${folder}/tile-${variant}-${engine}.png`,
            clip: {
              x: Math.max(0, clip.x - 40),
              y: Math.max(0, clip.y - 60),
              width: clip.width + 80,
              height: clip.height + 100,
            },
          });
        // a bobbing tile is never still enough for a hover: it is upright again for the rest.
        await upright.evaluate((style) => (style.disabled = false));
        const link = page.locator('scroll-badge a');
        await link.hover();
        await page.waitForTimeout(400);
        const over = await readBadge(page);
        await page.mouse.move(2, 2);
        await page.waitForTimeout(200);
        const left = await readBadge(page);
        await slot.locator('.deck-grip').focus();
        // WebKit puts links in the Tab order only with Alt, as Safari does.
        await page.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
        await page.waitForTimeout(400);
        const keyed = await readBadge(page);
        await page.evaluate(() => document.activeElement.blur());
        const expected = reduced ? 0 : 1;
        if (!keyed.focused) out.problems.push(`${label}: Tab from the grip missed the link`);
        if (over.running !== expected) out.problems.push(`${label}: ${over.running} under pointer`);
        if (keyed.running !== expected) out.problems.push(`${label}: ${keyed.running} with focus`);
        if (left.running) out.problems.push(`${label}: still running once the pointer left`);
        if (reduced && rest.turn !== 'none') out.problems.push(`${label}: turned ${rest.turn}`);
        // a press on the link, dragged away and released there, never picks the tile up or moves it.
        const place = () =>
          slot.evaluate((el) => ({
            held: el.hasAttribute('data-held'),
            at: `${el.style.getPropertyValue('--x')} ${el.style.getPropertyValue('--y')}`,
          }));
        const bounds = await link.boundingBox();
        const before = await place();
        await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await page.mouse.down();
        await page.mouse.move(bounds.x + bounds.width / 2 + 60, bounds.y - 40, { steps: 6 });
        const dragged = await place();
        await page.mouse.up();
        await page.waitForTimeout(200);
        const after = await place();
        if (dragged.held || after.at !== before.at)
          out.problems.push(`${label}: the link picked the tile up or moved it`);
        out.readings[label] = {
          name: rest.name,
          turn: rest.turn,
          ring,
          over: over.running,
          keyed: keyed.running,
        };
        await ctx.close();
      }
    }
    out.properties = await editorialProperties(browser, server, out.problems);
    out.faces = await editorialBlock(browser, server, engine, out.problems);
    return out;
  },

  /**
   * US4.3 AC-08 and V08: `toast-stack` and `reader-controls` on a tile of 260 by 360, flush with its edges (the
   * default glass) and with an inset and `clear` (as the gallery will draw them), and with long values. Every part
   * stays inside the tile and below its label, nothing is cut, the grip corner stays free, and a press on a button
   * never picks the tile up.
   */
  async liquid(browser, engine) {
    const out = { problems: [], readings: {} };
    const server = await liquidServer();
    const folder = `${session}/captures/us4.3`;
    await mkdir(folder, { recursive: true });
    for (const variant of ['flush', 'inset', 'long']) {
      const ctx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      page.on('pageerror', (error) => out.problems.push(String(error)));
      await page.goto(`${server.origin}${base}/stage.html?variant=${variant}`);
      await page.evaluate(() => document.fonts.ready);
      await settle(page);
      await page.addStyleTag({
        content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
      });
      for (const tag of ['toast-stack', 'reader-controls']) {
        const slot = page.locator(`.deck-slot:has(${tag})`);
        await slot.locator('.deck-grip').focus();
        await page.waitForTimeout(700);
        await page.evaluate(() => document.activeElement.blur());
        await page.waitForTimeout(400);
        const label = `${tag} ${variant}`;
        // the tile hangs at a tilt: its parts are measured upright, the capture is taken as it hangs.
        const upright = await page.addStyleTag({
          content: '.deck-rise,.deck-bob{transform:none!important;animation:none!important}',
        });
        const read = await readTile(page, tag);
        await upright.evaluate((style) => style.remove());
        out.readings[label] = read;
        // a stack of long notices grows past the tile: its height is the host's matter, its width is not.
        const tall = tag === 'toast-stack' && variant === 'long';
        for (const { name, box } of read.parts)
          if (
            box.r > box.l &&
            (box.l < read.tile.l - 1 ||
              box.r > read.tile.r + 1 ||
              (box.b > read.tile.b + 1 && !tall) ||
              box.t < read.label.b - 1)
          )
            out.problems.push(`${label}: ${name} leaves the tile ${JSON.stringify(box)}`);
        for (const cut of read.cut) out.problems.push(`${label}: cut ${cut}`);
        if (!/deck-grip/.test(read.grip))
          out.problems.push(`${label}: grip covered by ${read.grip}`);
        const clip = await slot.locator('.deck-tile').boundingBox();
        await page.screenshot({
          path: `${folder}/tile-${tag}-${variant}-${engine}.png`,
          clip: {
            x: Math.max(0, clip.x - 40),
            y: Math.max(0, clip.y - 60),
            width: clip.width + 80,
            height: clip.height + 100,
          },
        });
        // a press on a button, dragged away and released there, never picks the tile up or moves it.
        const place = () =>
          slot.evaluate((el) => ({
            held: el.hasAttribute('data-held'),
            at: `${el.style.getPropertyValue('--x')} ${el.style.getPropertyValue('--y')}`,
          }));
        const buttons = page.locator(`${tag} button`);
        for (let at = 0; at < (await buttons.count()); at++) {
          const bounds = await buttons.nth(at).boundingBox();
          if (!bounds) continue;
          const before = await place();
          await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
          await page.mouse.down();
          await page.mouse.move(bounds.x + bounds.width / 2 + 60, bounds.y - 40, { steps: 6 });
          const dragged = await place();
          await page.mouse.up();
          await page.waitForTimeout(200);
          const after = await place();
          if (dragged.held || after.at !== before.at)
            out.problems.push(`${label}: button ${at} picked the tile up or moved it`);
        }
      }
      await ctx.close();
    }
    return out;
  },

  /**
   * US4.2 AC-09: `ask-dock` on its tile of 260 by 360. Nothing of it leaves the tile; the results and the scope list
   * lie inside the tile or over it and in front of the other slots, at the home place and at two edges of the field; a
   * press on a chip, on the field or on a result never picks the tile up; a touch inside the results scrolls them and
   * moves neither the tile nor the field (Chromium, which can send a real touch).
   */
  async dock(browser, engine) {
    const out = { problems: [], readings: {} };
    const expect = (ok, text) => ok || out.problems.push(text);
    const server = await dockServer();
    const folder = `${session}/captures/us4.2`;
    await mkdir(folder, { recursive: true });
    const show = async (variant, { motion = 'no-preference', touch = false } = {}) => {
      const ctx = await browser.newContext({
        viewport: { width: touch ? 1024 : 1440, height: 900 },
        deviceScaleFactor: 2,
        reducedMotion: motion,
        hasTouch: touch,
      });
      const page = await ctx.newPage();
      page.on('pageerror', (error) => out.problems.push(String(error)));
      if (touch) await page.addInitScript(fine);
      await page.goto(`${server.origin}${base}/stage.html?variant=${variant}`);
      await page.evaluate(() => document.fonts.ready);
      await settle(page);
      // a press on a result would open its address: the page takes the pick over, which the widget allows.
      await page.evaluate(() =>
        document.querySelector('ask-dock').addEventListener('pick', (e) => e.preventDefault()),
      );
      await page.addStyleTag({
        content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
      });
      const slot = page.locator('.deck-slot:has(ask-dock)');
      await slot.locator('.deck-grip').focus();
      await page.waitForTimeout(700);
      await page.evaluate(() => document.activeElement.blur());
      await page.waitForTimeout(400);
      return { ctx, page, slot };
    };
    const shot = async (page, name) => {
      const tile = await page.locator('.deck-slot:has(ask-dock) .deck-tile').boundingBox();
      await page.screenshot({
        path: `${folder}/tile-${name}-${engine}.png`,
        clip: {
          x: Math.max(0, tile.x - 40),
          y: Math.max(0, tile.y - 60),
          width: tile.width + 80,
          height: tile.height + 100,
        },
      });
    };
    const place = (page) =>
      page.evaluate(() => {
        const slot = document.querySelector('ask-dock').closest('.deck-slot');
        const stage = document.querySelector('.deck-stage').style;
        return {
          held: slot.hasAttribute('data-held'),
          place: `${slot.style.getPropertyValue('--x')} ${slot.style.getPropertyValue('--y')}`,
          pan: `${stage.getPropertyValue('--pan-x')} ${stage.getPropertyValue('--pan-y')}`,
        };
      });
    const open = async (page) => {
      await page.locator('ask-dock .c-combo input').focus();
      await page.locator('ask-dock .c-combo input').fill('s');
      await page.waitForTimeout(500);
    };
    const openScopes = async (page) => {
      await page.locator('ask-dock .c-pick > button').click();
      await page.waitForTimeout(400);
    };
    const reading = async (page, label, name) => {
      const read = await readDock(page);
      out.readings[label] = read;
      out.problems.push(...judgeDock(read, label));
      if (name) await shot(page, name);
      return read;
    };

    // the home place, and the first capture of the tile.
    for (const variant of ['plain', 'long']) {
      const { ctx, page } = await show(variant);
      const rest = await reading(
        page,
        `${variant} home at rest`,
        variant === 'plain' ? 'closed' : 'long',
      );
      expect(
        /deck-grip/.test(rest.grip),
        `${variant}: the grip is covered at rest by ${rest.grip}`,
      );
      await open(page);
      const results = await reading(
        page,
        `${variant} home results`,
        `${variant === 'plain' ? '' : 'long-'}results`,
      );
      expect(results.options.length > 0, `${variant}: no results`);
      await page.keyboard.press('Escape');
      await openScopes(page);
      const scopes = await reading(
        page,
        `${variant} home scopes`,
        `${variant === 'plain' ? '' : 'long-'}scopes`,
      );
      expect(scopes.options.length > 0, `${variant}: no scopes`);
      await ctx.close();
    }

    // two edges of the field, by the arrow keys of the grip.
    for (const [edge, keys] of [
      ['top left', ['ArrowLeft', 'ArrowUp']],
      ['bottom right', ['ArrowRight', 'ArrowDown']],
    ]) {
      const { ctx, page, slot } = await show('plain', { motion: 'reduce' });
      await slot.locator('.deck-grip').focus();
      for (const key of keys) for (let i = 0; i < 80; i++) await page.keyboard.press(key);
      await page.waitForTimeout(900);
      const moved = await place(page);
      await open(page);
      await reading(page, `edge ${edge} results`, edge === 'top left' ? 'edge-results' : null);
      await page.keyboard.press('Escape');
      await openScopes(page);
      await reading(page, `edge ${edge} scopes`, edge === 'top left' ? 'edge-scopes' : null);
      out.readings[`edge ${edge}`] = moved;
      await ctx.close();
    }

    // a press on a chip, on the field, on the picker and on a result never picks the tile up, bobbing and held.
    for (const motion of ['no-preference', 'reduce']) {
      const { ctx, page } = await show('plain', { motion });
      const press = async (selector, label) => {
        const target = page.locator(`ask-dock ${selector}`).first();
        const box = await target.boundingBox();
        if (!box) return expect(false, `${motion} ${label}: not on the page`);
        const from = { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 12) };
        await page.mouse.move(from.x, from.y);
        await page.waitForTimeout(500);
        const before = await place(page);
        await page.mouse.down();
        const pressed = await place(page);
        await page.mouse.move(from.x + 50, from.y + 30, { steps: 6 });
        const dragged = await place(page);
        await page.mouse.up();
        await page.waitForTimeout(300);
        const after = await place(page);
        const what = `${motion} ${label}`;
        expect(!pressed.held && !dragged.held, `${what}: the tile is picked up`);
        expect(
          dragged.place === before.place && after.place === before.place,
          `${what}: the tile moved`,
        );
        expect(dragged.pan === before.pan && after.pan === before.pan, `${what}: the field panned`);
      };
      await press('.chips .clear', 'clear button');
      await press('.chips button:nth-child(2)', 'chip');
      await press('.c-combo input', 'field');
      await open(page);
      await press('.results [role=option]', 'result');
      await open(page);
      await press('.results', 'result list');
      await page.keyboard.press('Escape');
      await press('.c-pick > button', 'picker');
      // a press released on the button is a click and opens the list: close it before the next one.
      await page.keyboard.press('Escape');
      await openScopes(page);
      await press('.c-pick [role=option]', 'scope');
      await ctx.close();
    }

    // a touch inside the list of results scrolls the list only.
    if (engine === 'chromium') {
      const { ctx, page } = await show('many', { touch: true });
      await page.locator('ask-dock .c-combo input').focus();
      await page.locator('ask-dock .c-combo input').fill('e');
      await page.waitForTimeout(600);
      const list = page.locator('ask-dock .results');
      const box = await list.boundingBox();
      const state = async () => ({
        ...(await place(page)),
        scroll: await list.evaluate((el) => el.scrollTop),
        page: await page.evaluate(() => window.scrollY),
        rows: await list.locator('[role=option]').count(),
      });
      const before = await state();
      const cdp = await ctx.newCDPSession(page);
      const send = (type, points) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      const from = { x: box.x + box.width / 2, y: box.y + box.height * 0.45 };
      await send('touchStart', [from]);
      for (let i = 1; i <= 8; i++) {
        await send('touchMove', [{ x: from.x, y: from.y - 10 * i }]);
        await page.waitForTimeout(16);
      }
      await send('touchEnd', []);
      await page.waitForTimeout(600);
      const after = await state();
      out.touch = { before, after };
      expect(before.rows > 3, 'touch: too few results to scroll');
      expect(
        after.scroll > before.scroll,
        `touch: the list did not scroll ${JSON.stringify(out.touch)}`,
      );
      expect(
        after.place === before.place && after.pan === before.pan && after.page === before.page,
        `touch: the tile, the field or the page moved ${JSON.stringify(out.touch)}`,
      );
      await ctx.close();
    }
    return out;
  },

  /** AC-01: the layout as the browser draws it, at rest and risen, for 28 and for 17 with switches. */
  async layout(browser) {
    const out = { problems: [] };
    for (const [name, query] of [
      ['28', '?n=28'],
      ['17 with switches', '?n=17&switch=5'],
    ]) {
      const { ctx, page, errors } = await open(browser, {
        query,
        context: { reducedMotion: 'reduce' },
      });
      const rest = gapOf(await page.evaluate(slotBoxes));
      await page.addStyleTag({
        content:
          '.deck-rise{transform:translateY(-8px)!important}.deck-bob{transform:translateY(-14px)!important}',
      });
      const risen = gapOf(await page.evaluate(slotBoxes));
      const field = await page.evaluate(() => {
        const list = document.querySelector('.deck-field').getBoundingClientRect();
        const style = document.querySelector('.deck-stage').style;
        return {
          stage: document.querySelector('.deck-stage').getBoundingClientRect().height,
          pan: [style.getPropertyValue('--pan-x'), style.getPropertyValue('--pan-y')],
          list: [list.width, list.height],
        };
      });
      out[name] = { gapAtRest: rest, gapRisen: risen, ...field };
      if (rest.least <= 0) out.problems.push(`${name}: slots ${rest.pair} meet at rest`);
      if (risen.least <= 0) out.problems.push(`${name}: slots ${risen.pair} meet risen`);
      if (field.stage !== 824) out.problems.push(`${name}: the stage is ${field.stage} high`);
      out.problems.push(...errors);
      await ctx.close();
    }
    return out;
  },

  /** AC-02: a drag of the paper, the wheel and its limits, a wheel with the stage half out, Control, the zoom. */
  async pan(browser) {
    const out = { problems: [] };
    const expect = (ok, text) => ok || out.problems.push(text);
    const { ctx, page } = await open(browser, { query: '?n=28' });
    await settle(page);
    const read = () =>
      page.evaluate(() => {
        const s = document.querySelector('.deck-stage').style;
        return {
          x: parseFloat(s.getPropertyValue('--pan-x')),
          y: parseFloat(s.getPropertyValue('--pan-y')),
          zoom: Number(s.getPropertyValue('--zoom')),
          scrollY: window.scrollY,
          percent: document.querySelector('.deck-percent').textContent,
        };
      });
    // a point of the paper: above the field's first row, right of the hero.
    const paper = await page.evaluate(() => {
      for (let y = 90; y < 850; y += 20)
        for (let x = 480; x < 1400; x += 20) {
          const el = document.elementFromPoint(x, y);
          if (el?.matches('.deck-stage')) return { x, y };
        }
      return null;
    });
    out.paper = paper;
    const start = await read();
    await page.mouse.move(paper.x, paper.y);
    await page.mouse.down();
    await page.mouse.move(paper.x + 90, paper.y + 40, { steps: 6 });
    await page.mouse.up();
    const dragged = await read();
    expect(dragged.x === start.x + 90 && dragged.y === start.y + 40, 'the drag of the paper');
    await page.mouse.move(paper.x, paper.y);
    await page.mouse.wheel(30, 60);
    await page.waitForTimeout(150);
    const wheeled = await read();
    expect(wheeled.y < dragged.y && wheeled.scrollY === 0, 'the wheel moves the field');
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 400);
    await page.waitForTimeout(400);
    const bottom = await read();
    out.atLimit = bottom;
    expect(bottom.scrollY > 0, 'the page scrolls from the limit of the field');
    await page.evaluate(() => window.scrollTo({ top: 100, behavior: 'instant' }));
    await page.waitForTimeout(100);
    const half = await read();
    await page.mouse.wheel(0, -40);
    await page.waitForTimeout(300);
    const after = await read();
    expect(
      after.y === half.y && after.scrollY < half.scrollY,
      'a half shown stage scrolls the page',
    );
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    out.controlWheelCancelled = await page.evaluate(() => {
      const event = new window.WheelEvent('wheel', {
        deltaY: 10,
        ctrlKey: true,
        cancelable: true,
        bubbles: true,
      });
      document.querySelector('.deck-stage').dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(!out.controlWheelCancelled, 'a wheel with Control is cancelled');
    for (let i = 0; i < 8; i++) await page.locator('.deck-out').click({ force: true });
    const min = await read();
    expect(min.percent === '40%' && min.zoom === 0.4, 'zoom stops at 40');
    expect(
      (await page.locator('.deck-out').getAttribute('aria-disabled')) === 'true',
      'minus says unavailable',
    );
    for (let i = 0; i < 10; i++) await page.locator('.deck-in').click({ force: true });
    const max = await read();
    expect(max.percent === '120%', 'zoom stops at 120');
    out.dotGrid = await page.evaluate(
      () => getComputedStyle(document.querySelector('.deck-stage')).backgroundSize,
    );
    expect(Math.abs(parseFloat(out.dotGrid) - 33.6) < 0.1, 'the dot grid scales');
    await ctx.close();
    return out;
  },

  /** AC-03, AC-11: what picks a card up, at 100% and 60%, the drag that leaves the window, no selection. */
  async press(browser, engine) {
    const out = { problems: [] };
    const expect = (ok, text) => ok || out.problems.push(text);
    for (const zoom of [100, 60]) {
      const { ctx, page } = await open(browser, { query: '?n=8&fixtures=1&switch=8' });
      await settle(page);
      for (let i = 0; i < (100 - zoom) / 10; i++) await page.locator('.deck-out').click();
      // this check is about what picks a card up; at 60% a small field stands centred, partly behind the panels.
      await page.addStyleTag({
        content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
      });
      const held = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.deck-slot')].findIndex((s) =>
            s.hasAttribute('data-held'),
          ),
        );
      const place = (i) =>
        page.evaluate((n) => {
          const s = document.querySelectorAll('.deck-slot')[n].style;
          return [parseFloat(s.getPropertyValue('--x')), parseFloat(s.getPropertyValue('--y'))];
        }, i);
      /** Brings the slot to the middle of the stage and gives the centre of a part of it. */
      const at = async (i, selector, fx = 0.5, fy = 0.5) => {
        await page.locator('.deck-grip').nth(i).focus();
        await page.waitForTimeout(400);
        await page.evaluate(() => document.activeElement.blur());
        await page.waitForTimeout(400);
        const slot = page.locator('.deck-slot').nth(i);
        const box = await slot.locator(selector).first().boundingBox();
        return { x: box.x + box.width * fx, y: box.y + box.height * fy };
      };
      const press = async (point) => {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
      };
      const cases = [
        [0, 'fx-controls button', false, 'a button inside a shadow root'],
        [0, 'fx-controls input', false, 'a field inside a shadow root'],
        [1, '#area', false, 'the box that follows the pointer'],
        [3, '#region', false, 'the scrolling region'],
        [0, '.deck-switch button', false, 'the switch under a card'],
        [0, 'fx-controls', true, 'the body of a card', 0.5, 0.15],
        [0, '.deck-grip', true, 'the grip'],
      ];
      for (const [index, selector, picks, label, fx, fy] of cases) {
        const point = await at(index, selector, fx, fy);
        await press(point);
        const got = await held();
        await page.mouse.up();
        expect(
          (got === index) === picks,
          `${zoom}%: ${label} ${picks ? 'does not pick up' : 'picks up'}`,
        );
      }
      if (engine === 'chromium') {
        const point = await at(0, 'fx-controls', 0.5, 0.15);
        const cdp = await ctx.newCDPSession(page);
        const pen = (type) =>
          cdp.send('Input.dispatchMouseEvent', {
            type,
            ...point,
            button: 'left',
            buttons: type === 'mouseReleased' ? 0 : 1,
            clickCount: 1,
            pointerType: 'pen',
          });
        await pen('mousePressed');
        expect((await held()) === 0, `${zoom}%: a pen does not pick up`);
        await pen('mouseReleased');
      }
      // a drag moves by the distance on the field.
      const before = await place(0);
      const point = await at(0, 'fx-controls', 0.5, 0.15);
      await press(point);
      await page.mouse.move(point.x + 60, point.y + 30, { steps: 5 });
      await page.mouse.up();
      const after = await place(0);
      expect(
        Math.abs(after[0] - before[0] - 6000 / zoom) < 1.5 &&
          Math.abs(after[1] - before[1] - 3000 / zoom) < 1.5,
        `${zoom}%: the drag moves ${after[0] - before[0]} for 60`,
      );
      // the box that follows the pointer keeps its press.
      const area = await at(1, '#area');
      const boxBefore = await place(1);
      await press(area);
      await page.mouse.move(area.x + 40, area.y, { steps: 4 });
      const follows = await page.evaluate(
        () => document.querySelector('fx-follow').shadowRoot.getElementById('area').textContent,
      );
      await page.mouse.up();
      expect(follows !== '0', `${zoom}%: the follow box lost its drag`);
      expect((await place(1)).join() === boxBefore.join(), `${zoom}%: its card moved`);
      // a drag that leaves the window and comes back ends where the card was last drawn.
      const start = await place(2);
      const lip = await at(2, '.deck-card', 0.5, 0.6);
      await press(lip);
      await page.mouse.move(lip.x + 40, -40, { steps: 4 });
      await page.mouse.move(lip.x + 40, lip.y + 20, { steps: 4 });
      await page.mouse.up();
      const end = await place(2);
      expect((await held()) === -1, `${zoom}%: a card stayed held after leaving the window`);
      expect(
        Math.abs(end[0] - start[0] - 4000 / zoom) < 1.5,
        `${zoom}%: the card ended ${end[0] - start[0]} from the start`,
      );
      // a drag selects nothing on the stage.
      await press(lip);
      await page.mouse.move(lip.x + 300, lip.y + 100, { steps: 6 });
      const selected = await page.evaluate(() => String(window.getSelection()));
      await page.mouse.up();
      expect(selected === '', `${zoom}%: a drag selected "${selected.slice(0, 40)}"`);
      // the order of the nodes is the same.
      const order = await page.evaluate(() =>
        [...document.querySelectorAll('.deck-slot [data-tag]')].map((e) => e.localName).join(),
      );
      expect(
        order.startsWith('fx-controls,fx-follow,fx-list,fx-scroll'),
        `${zoom}%: the order changed`,
      );
      await ctx.close();
    }
    // AC-11: touch, on a stage of 1024 with a fine main pointer; a real touch is emulated by Chromium only.
    if (engine === 'chromium') {
      const { ctx, page } = await open(browser, {
        width: 1024,
        query: '?n=8&fixtures=1',
        context: { hasTouch: true },
      });
      // a touch screen with a fine main pointer: the emulation of touch also answers a coarse pointer, so say no.
      await page.addInitScript(fine);
      await page.reload();
      await settle(page);
      const cdp = await ctx.newCDPSession(page);
      const touch = async (from, dx, dy) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        for (let i = 1; i <= 8; i++) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: from.x + (dx * i) / 8, y: from.y + (dy * i) / 8 }],
          });
          await page.waitForTimeout(16);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(300);
      };
      const state = () =>
        page.evaluate(() => ({
          pan: [
            document.querySelector('.deck-stage').style.getPropertyValue('--pan-x'),
            document.querySelector('.deck-stage').style.getPropertyValue('--pan-y'),
          ].join(),
          place: [...document.querySelectorAll('.deck-slot')]
            .map((s) => s.style.getPropertyValue('--x'))
            .join(),
          region: document.querySelector('fx-scroll').shadowRoot.getElementById('region').scrollTop,
          scrollY: window.scrollY,
        }));
      out.column = await page.evaluate(() =>
        document.querySelector('.deck-stage').hasAttribute('data-column'),
      );
      expect(!out.column, 'touch on 1024 with a fine pointer gave the column');
      let s = await state();
      // a point with paper all round it: a touch is taken to a control that stands near.
      const paper = await page.evaluate(() => {
        const clear = (x, y) => document.elementFromPoint(x, y)?.matches('.deck-stage');
        for (let y = 120; y < 800; y += 10)
          for (let x = 500; x < 980; x += 10)
            if (
              [
                [0, 0],
                [-32, 0],
                [32, 0],
                [0, -32],
                [0, 32],
              ].every(([dx, dy]) => clear(x + dx, y + dy))
            )
              return { x, y };
      });
      await touch(paper, -60, -30);
      let t = await state();
      expect(t.pan !== s.pan && t.place === s.place, 'a touch on the paper does not pan');
      await page.locator('.deck-grip').nth(0).focus();
      await page.waitForTimeout(300);
      await page.evaluate(() => document.activeElement.blur());
      await page.waitForTimeout(400);
      const card = await page.locator('.deck-slot').nth(0).locator('fx-controls').boundingBox();
      s = await state();
      await touch({ x: card.x + 130, y: card.y + 60 }, 50, 30);
      t = await state();
      expect(t.place !== s.place && t.pan === s.pan, 'a touch on a card does not pick it up');
      await page.locator('.deck-grip').nth(3).focus();
      await page.waitForTimeout(300);
      await page.evaluate(() => document.activeElement.blur());
      await page.waitForTimeout(400);
      const region = await page.locator('fx-scroll #region').boundingBox();
      s = await state();
      await touch({ x: region.x + 100, y: region.y + 150 }, 0, -100);
      t = await state();
      out.touchRegion = { before: s.region, after: t.region };
      expect(
        t.region > s.region && t.place === s.place && t.pan === s.pan,
        'a touch in the region moved the card or field, or did not scroll',
      );
      await ctx.close();
    }
    return out;
  },

  /**
   * US2.7 AC-07: a drag inside `before-after` and `audio-clip`, by mouse and by touch, moves the value and neither
   * picks the card up nor pans the field, at 100% and 60%; the card does not bob under the pointer; the keys move no
   * card.
   */
  async media(browser, engine) {
    const out = { problems: [], drags: {} };
    const expect = (ok, text) => ok || out.problems.push(text);
    const server = await mediaServer();
    const read = (page, tag) =>
      page.evaluate((t) => {
        const host = document.querySelector(t);
        const slot = host.closest('.deck-slot');
        const stage = document.querySelector('.deck-stage').style;
        const box = slot.querySelector('.deck-card, .deck-tile').getBoundingClientRect();
        return {
          value: Number(host.shadowRoot.querySelector('input').value),
          held: slot.hasAttribute('data-held'),
          place: `${slot.style.getPropertyValue('--x')} ${slot.style.getPropertyValue('--y')}`,
          pan: `${stage.getPropertyValue('--pan-x')} ${stage.getPropertyValue('--pan-y')}`,
          box: `${box.x.toFixed(1)} ${box.y.toFixed(1)}`,
        };
      }, tag);
    const kinds = engine === 'chromium' ? ['mouse', 'touch'] : ['mouse'];
    for (const kind of kinds) {
      for (const zoom of [100, 60]) {
        const ctx = await browser.newContext({
          viewport: { width: kind === 'touch' ? 1024 : 1440, height: 900 },
          hasTouch: kind === 'touch',
        });
        const page = await ctx.newPage();
        page.on('pageerror', (error) => out.problems.push(String(error)));
        if (kind === 'touch') await page.addInitScript(fine);
        await page.goto(`${server.origin}${base}/stage.html`);
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        for (let i = 0; i < (100 - zoom) / 10; i++) await page.locator('.deck-out').click();
        await page.addStyleTag({
          content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
        });
        for (const [tag, selector] of surfaces) {
          const label = `${kind} ${zoom}% ${tag}`;
          const slot = page.locator(`.deck-slot:has(${tag})`);
          await slot.locator('.deck-grip').focus();
          await page.waitForTimeout(400);
          await page.evaluate(() => document.activeElement.blur());
          await page.waitForTimeout(400);
          const box = await page.locator(`${tag} ${selector}`).boundingBox();
          const from = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.3 };
          const to = { x: box.x + box.width * 0.8, y: from.y + 6 };
          let before;
          let during;
          if (kind === 'mouse') {
            await page.mouse.move(from.x, from.y);
            await page.waitForTimeout(500);
            before = await read(page, tag);
            await page.mouse.down();
            const pressed = await read(page, tag);
            await page.mouse.move(to.x, to.y, { steps: 8 });
            await page.waitForTimeout(700);
            during = await read(page, tag);
            await page.mouse.up();
            expect(!pressed.held && !during.held, `${label}: the card is held`);
            expect(pressed.value < during.value, `${label}: the drag moves no value`);
          } else {
            const cdp = await ctx.newCDPSession(page);
            const send = (type, points) =>
              cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
            before = await read(page, tag);
            await send('touchStart', [from]);
            const started = await read(page, tag);
            for (let i = 1; i <= 8; i++) {
              await send('touchMove', [
                { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 },
              ]);
              await page.waitForTimeout(16);
            }
            // the rise of the pointer over the card ends first: it is a transition, not the bob.
            await page.waitForTimeout(700);
            during = await read(page, tag);
            // the card does not bob while the finger that drags is down.
            await page.waitForTimeout(700);
            const later = await read(page, tag);
            expect(later.box === during.box, `${label}: the card bobbed during the drag`);
            await send('touchEnd', []);
            await page.waitForTimeout(300);
            expect(!started.held && !during.held, `${label}: the card is held`);
            expect(started.value < during.value, `${label}: the drag moves no value`);
          }
          const after = await read(page, tag);
          out.drags[label] = { before, after };
          expect(after.place === before.place, `${label}: the card moved`);
          expect(after.pan === before.pan, `${label}: the field panned`);
          if (kind === 'mouse') expect(during.box === before.box, `${label}: the card bobbed`);
          // the keys.
          await page.locator(`${tag} input`).focus();
          await page.waitForTimeout(600);
          const start = await read(page, tag);
          await page.keyboard.press('ArrowLeft');
          const stepped = await read(page, tag);
          await page.keyboard.press('Home');
          await page.keyboard.press('End');
          await page.waitForTimeout(400);
          const ended = await read(page, tag);
          expect(stepped.value === start.value - 1, `${label}: the arrow did not step`);
          expect(ended.place === start.place, `${label}: a key moved the card`);
          expect(!ended.held, `${label}: a key holds the card`);
          await page.evaluate(() => document.activeElement.blur());
        }
        await ctx.close();
      }
    }
    return out;
  },

  /** AC-04: every Tab stop of the stage, at 100% and 120%, in two windows. */
  async walk(browser, engine) {
    const out = { problems: [], sizes: {} };
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
    for (const [width, height] of [
      [1440, 900],
      [1280, 600],
      [960, 470],
    ])
      for (const zoom of [100, 120]) {
        const name = `${width}x${height} at ${zoom}%`;
        const { ctx, page } = await open(browser, {
          width,
          height,
          query: '?n=12&fixtures=1&switch=5',
        });
        await settle(page);
        for (let i = 0; i < (zoom - 100) / 10; i++) await page.locator('.deck-in').click();
        await page.locator('.deck-chip').focus();
        const stops = [];
        const failures = [];
        const covered = [];
        const started = await page.evaluate(() => [window.scrollX, window.scrollY]);
        for (let i = 0; i < 90; i++) {
          await page.keyboard.press(tab);
          await page.waitForTimeout(450);
          const stop = await page.evaluate(() => {
            let el = document.activeElement;
            while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
            const stage = document.querySelector('.deck-stage');
            const host = el.getRootNode() === document ? el : el.getRootNode().host;
            if (!stage.contains(host))
              return { left: true, what: el.textContent.trim().slice(0, 30) };
            const s = stage.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            let hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            while (hit?.shadowRoot) {
              const inner = hit.shadowRoot.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2,
              );
              if (!inner || inner === hit) break;
              hit = inner;
            }
            const slot = host.closest('.deck-slot');
            const panels = [
              ...stage.querySelectorAll('.deck-hero, .deck-chip, .deck-tools, .deck-map'),
            ];
            const meets = (a, b) =>
              a.left < b.right - 0.5 &&
              b.left < a.right - 0.5 &&
              a.top < b.bottom - 0.5 &&
              b.top < a.bottom - 0.5;
            const inPanel = !!el.closest('.deck-tools, .deck-chip');
            // the slot is its place, which neither the rise nor the bob moves.
            const box = slot?.getBoundingClientRect();
            return {
              what: `${slot ? slot.querySelector('[data-tag]').localName + ' ' : ''}${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20) || el.localName}`,
              inside:
                r.left >= s.left - 0.5 &&
                r.right <= s.right + 0.5 &&
                r.top >= s.top - 0.5 &&
                r.bottom <= s.bottom + 0.5,
              inWindow: r.top >= -0.5 && r.bottom <= innerHeight + 0.5,
              self: hit === el || el.contains(hit),
              under: !inPanel && panels.some((p) => meets(r, p.getBoundingClientRect())),
              slotUnder: box
                ? panels
                    .filter((p) => meets(box, p.getBoundingClientRect()))
                    .map((p) => p.className)
                : [],
              slotInside: box
                ? box.left >= s.left &&
                  box.right <= s.right &&
                  box.top >= s.top &&
                  box.bottom <= s.bottom
                : true,
              scroll: [window.scrollX, window.scrollY, stage.scrollLeft, stage.scrollTop],
            };
          });
          if (stop.left) break;
          stops.push(stop.what);
          if (!stop.inside) failures.push(`${stop.what}: the focus is not inside the stage`);
          if (!stop.inWindow) failures.push(`${stop.what}: outside the window`);
          // lower than the least stage the limit of the pan (J02) does not let every card out from under the hero
          // (J06), and AC-04 does not ask for that window: it is recorded for the owner and not failed.
          const panel = height < 556 ? covered : failures;
          if (!stop.self) panel.push(`${stop.what}: something lies over it`);
          if (stop.under) panel.push(`${stop.what}: under a panel`);
          if (stop.scroll.join() !== [...started, 0, 0].join())
            failures.push(`${stop.what}: scrolled to ${stop.scroll}`);
          if (zoom === 100 && height === 900 && (stop.slotUnder.length || !stop.slotInside))
            failures.push(
              `${stop.what}: the slot is ${stop.slotInside ? 'under ' + stop.slotUnder : 'outside'}`,
            );
        }
        const last = await page.evaluate(() =>
          document.activeElement.textContent.trim().slice(0, 30),
        );
        out.sizes[name] = {
          stops: stops.length,
          first: stops.slice(0, 7),
          last,
          failures: failures.length,
          covered,
        };
        out.problems.push(...failures.slice(0, 8).map((f) => `${name}: ${f}`));
        const order = ['Hold still', 'Tidy up', 'Replay', 'Zoom out', 'Zoom in'];
        if (stops.slice(0, 5).join() !== order.join())
          out.problems.push(`${name}: the toolbar is walked as ${stops.slice(0, 5)}`);
        if (!/^fx-controls Move /.test(stops[5] ?? ''))
          out.problems.push(`${name}: the first slot is entered at ${stops[5]}`);
        if (stops.length >= 90) out.problems.push(`${name}: Tab never leaves the stage`);
        // Shift+Tab leaves at the start.
        await page.locator('.deck-chip').focus();
        await page.keyboard.press(`Shift+${tab}`);
        out.sizes[name].leftAtStart = await page.evaluate(
          () => !document.querySelector('.deck-stage').contains(document.activeElement),
        );
        if (!out.sizes[name].leftAtStart)
          out.problems.push(`${name}: Shift+Tab does not leave the stage`);
        await ctx.close();
      }
    // a walk that starts with the stage scrolled half out brings the top to the header.
    const { ctx, page } = await open(browser, { query: '?n=12' });
    await settle(page);
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(150);
    await page.locator('.deck-grip').nth(0).focus();
    await page.waitForTimeout(300);
    const top = await page.evaluate(() => [
      window.scrollY,
      document.querySelector('.deck-stage').getBoundingClientRect().top,
    ]);
    out.halfScrolled = top;
    if (Math.abs(top[1] - 76) > 1)
      out.problems.push(`half scrolled: the stage top stands at ${top[1]}`);
    await page.evaluate(
      () => (document.activeElement.blur(), window.scrollTo({ top: 0, behavior: 'instant' })),
    );
    for (const key of ['PageDown', 'Space']) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      await page.keyboard.press(key);
      await page.waitForTimeout(500);
      const y = await page.evaluate(() => window.scrollY);
      out[key] = y;
      if (y === 0) out.problems.push(`${key} does not scroll the page`);
    }
    await ctx.close();
    return out;
  },

  /** AC-07: the column. */
  async column(browser) {
    const out = { problems: [] };
    for (const [width, coarse] of [
      [759, false],
      [640, false],
      [390, false],
      [360, false],
      [320, false],
      [1024, true],
    ]) {
      const name = `${width}${coarse ? ' coarse' : ''}`;
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: coarse });
      const page = await ctx.newPage();
      if (coarse)
        await page.addInitScript(() => {
          const real = window.matchMedia.bind(window);
          window.matchMedia = (q) =>
            q === '(pointer: coarse)'
              ? { matches: true, addEventListener() {}, removeEventListener() {} }
              : real(q);
        });
      await page.goto(url('?n=8&fixtures=1&switch=2'));
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => {
        const stage = document.querySelector('.deck-stage');
        const slots = [...document.querySelectorAll('.deck-slot')];
        const boxes = slots.map((s) => s.getBoundingClientRect());
        const shown = (sel) =>
          [...stage.querySelectorAll(sel)].some((e) => getComputedStyle(e).display !== 'none');
        return {
          column: stage.hasAttribute('data-column'),
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          centres: new Set(boxes.map((b) => Math.round((b.left + b.right) / 2))).size,
          ordered: boxes.every((b, i) => i === 0 || b.top > boxes[i - 1].top),
          tilts: [...stage.querySelectorAll('.deck-rise')]
            .slice(0, 2)
            .map((e) => getComputedStyle(e).transform),
          gap: Math.round(
            slots[1].getBoundingClientRect().top - slots[0].getBoundingClientRect().bottom,
          ),
          grip: shown('.deck-grip'),
          tools: shown('.deck-tools'),
          map: shown('.deck-map'),
          lead: getComputedStyle(stage.querySelector('.deck-lead-column')).display,
          chipBeforeCards:
            stage.querySelector('.deck-chip').getBoundingClientRect().bottom <=
            stage.querySelector('.deck-card').getBoundingClientRect().top,
        };
      });
      // a card rises when it comes into view, and only once.
      const last = page.locator('.deck-slot').nth(7);
      const state = () =>
        last.evaluate((slot) => [
          slot.hasAttribute('data-seen'),
          getComputedStyle(slot.querySelector('.deck-rise')).opacity,
        ]);
      m.below = await state();
      await last.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1200);
      m.seen = await state();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(300);
      m.away = await state();
      const tab = browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
      await page.keyboard.press(tab);
      m.firstStop = await page.evaluate(() => document.activeElement.className);
      if (name === '390') {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(600);
        m.afterChip = await page.evaluate(() => document.activeElement.id);
        if (m.afterChip !== 'list') out.problems.push(`${name}: the chip does not focus the list`);
      }
      if (m.below[0] || !m.seen[0] || m.seen[1] !== '1' || !m.away[0] || m.away[1] !== '1')
        out.problems.push(
          `${name}: the rise once in view: ${[m.below, m.seen, m.away].join(' / ')}`,
        );
      if (m.lead === 'none') out.problems.push(`${name}: the text of the column does not show`);
      if (m.tilts.includes('none') || m.tilts[0] === m.tilts[1])
        out.problems.push(`${name}: the cards are not tilted in turn: ${m.tilts}`);
      out[name] = m;
      if (!m.column) out.problems.push(`${name}: no column`);
      if (m.sideways > 0) out.problems.push(`${name}: scrolls sideways by ${m.sideways}`);
      if (m.centres !== 1 || !m.ordered) out.problems.push(`${name}: not one column in order`);
      if (m.grip || m.tools || m.map)
        out.problems.push(`${name}: a grip, toolbar or minimap shows`);
      if (!m.chipBeforeCards || !String(m.firstStop).includes('deck-chip'))
        out.problems.push(`${name}: the chip is not first (${m.firstStop})`);
      await ctx.close();
    }
    // a touch that starts on a card scrolls the page (Chromium emulates a touch).
    if (browser.browserType().name() === 'chromium') {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 800 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      await page.goto(url('?n=8'));
      const cdp = await ctx.newCDPSession(page);
      const box = await page.locator('.deck-card').nth(0).boundingBox();
      await cdp.send('Input.synthesizeScrollGesture', {
        x: Math.round(box.x + 100),
        y: Math.round(box.y + 150),
        yDistance: -300,
        gestureSourceType: 'touch',
      });
      await page.waitForTimeout(400);
      out.touchScrolled = await page.evaluate(() => window.scrollY);
      if (out.touchScrolled === 0) out.problems.push('a touch on a card does not scroll the page');
      await ctx.close();
    }
    return out;
  },

  /** AC-06, AC-09: the running animations in each state, the wave, the bob that stops in place, reduced motion. */
  async motion(browser) {
    const out = { problems: [] };
    const expect = (ok, text) => ok || out.problems.push(text);
    const running = (page) =>
      page.evaluate(() => {
        const list = document
          .getAnimations()
          .filter((a) => a.animationName && a.playState === 'running');
        const slots = [...document.querySelectorAll('.deck-slot')];
        return {
          names: [...new Set(list.map((a) => a.animationName))].sort(),
          slots: [
            ...new Set(list.map((a) => slots.indexOf(a.effect.target.closest('.deck-slot')))),
          ].sort((a, b) => a - b),
          props: [
            ...new Set(list.flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k)))),
          ]
            .filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k))
            .sort(),
          view: slots.map((s, i) => (s.hasAttribute('data-view') ? i : -1)).filter((i) => i >= 0),
        };
      });
    const { ctx, page } = await open(browser, { query: '?n=28&fixtures=1' });
    // the end of the wave.
    out.wave = await page.evaluate(async () => {
      const list = document.getAnimations().filter((a) => a.animationName === 'deck-rise');
      const ends = list.map((a) => a.effect.getComputedTiming().endTime);
      await Promise.all(list.map((a) => a.finished));
      return { count: list.length, last: Math.max(...ends) };
    });
    expect(out.wave.count === 28 && out.wave.last <= 3000, `the wave ends at ${out.wave.last}`);
    const rest = await running(page);
    out.atRest = {
      names: rest.names,
      props: rest.props,
      running: rest.slots.length,
      inView: rest.view.length,
    };
    expect(rest.names.join() === 'deck-bob,deck-floor', `at rest: ${rest.names}`);
    expect(rest.props.join() === 'opacity,transform', `at rest animates ${rest.props}`);
    expect(rest.slots.join() === rest.view.join(), 'the running slots are not those in view');
    expect(rest.slots.length < 28, 'every card is in view; a card out of view is not tried');
    const bobbing = async (i) => (await running(page)).slots.includes(i);
    // a slot in view that stands wholly in the window and under no panel.
    const index = await page.evaluate(
      (list) =>
        list.find((i) => {
          const slot = document.querySelectorAll('.deck-slot')[i];
          const box = slot.getBoundingClientRect();
          return [2, box.height - 2].every(
            (dy) =>
              document.elementFromPoint(box.left + 130, box.top + dy)?.closest('.deck-slot') ===
              slot,
          );
        }),
      rest.slots,
    );
    const slot = page.locator('.deck-slot').nth(index);
    const card = await slot.boundingBox();
    // pointer over the slot.
    await page.mouse.move(card.x + 130, card.y + 60);
    await page.waitForTimeout(100);
    expect(!(await bobbing(index)), 'bobs under the pointer');
    // pointer resting on the lower edge and the upper edge for ten seconds meets the same slot.
    for (const [edge, y] of [
      ['lower', card.y + 358],
      ['upper', card.y + 2],
    ]) {
      await page.mouse.move(card.x + 130, y);
      const seen = new Set();
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(250);
        seen.add(
          await page.evaluate(
            ([x, at, n]) => {
              const hit = document.elementFromPoint(x, at)?.closest('.deck-slot');
              const slots = [...document.querySelectorAll('.deck-slot')];
              return `${slots.indexOf(hit)} ${slots[n].matches(':hover')}`;
            },
            [card.x + 130, y, index],
          ),
        );
      }
      out[`${edge}Edge`] = [...seen];
      expect(
        seen.size === 1 && [...seen][0] === `${index} true`,
        `the ${edge} edge meets ${[...seen]}`,
      );
    }
    await page.mouse.move(5, 500);
    // the focus inside.
    await page.locator('.deck-grip').nth(index).focus();
    await page.waitForTimeout(150);
    expect(!(await bobbing(index)), 'bobs with the focus inside');
    await page.evaluate(() => document.activeElement.blur());
    // a card held.
    const held = await page.locator('.deck-slot').nth(index).boundingBox();
    await page.mouse.move(held.x + 130, held.y + 60);
    await page.mouse.down();
    await page.waitForTimeout(100);
    expect(!(await bobbing(index)), 'bobs while held');
    await page.mouse.up();
    // a press on the box that follows the pointer itself.
    await page.locator('.deck-grip').nth(1).focus();
    await page.waitForTimeout(400);
    await page.evaluate(() => document.activeElement.blur());
    const area = await page.locator('fx-follow #area').boundingBox();
    await page.mouse.move(area.x + 100, area.y + 100);
    await page.mouse.down();
    // out of the card, but inside the window: a driver delivers no release from outside it.
    await page.mouse.move(area.x + 120, Math.max(area.y - 300, 90));
    await page.waitForTimeout(100);
    expect(!(await bobbing(1)), 'bobs during a press inside');
    await page.mouse.up();
    // the bob stops where it is.
    await page.mouse.move(5, 500);
    await page.locator('.deck-hold').click();
    await page.evaluate(() => document.activeElement.blur());
    await page.mouse.move(5, 500);
    const held1 = await running(page);
    expect(held1.names.length === 0, `"Hold still" leaves ${held1.names}`);
    await page.locator('.deck-hold').click();
    await page.evaluate(() => document.activeElement.blur());
    const jump = await page.evaluate(
      () =>
        new Promise((done) => {
          const el = document.querySelector('.deck-slot[data-view] .deck-card');
          const button = document.querySelector('.deck-hold');
          requestAnimationFrame(() => {
            const before = el.getBoundingClientRect().top;
            button.click();
            requestAnimationFrame(() =>
              requestAnimationFrame(() => done(Math.abs(el.getBoundingClientRect().top - before))),
            );
          });
        }),
    );
    out.stopJump = jump;
    expect(jump < 1.5, `the bob jumps ${jump} px when it stops`);
    await page.evaluate(() => window.localStorage.clear());
    // a press during the wave picks its card up.
    await page.reload();
    await page.waitForTimeout(400);
    const early = await page.evaluate(() => {
      // where a card of the wave stands now, away from the panels.
      for (const card of document.querySelectorAll('.deck-slot[data-view] .deck-card')) {
        const box = card.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        if (card.closest('.deck-slot').contains(document.elementFromPoint(x, y))) return { x, y };
      }
    });
    await page.mouse.move(early.x, early.y);
    await page.mouse.down();
    const took = await page.evaluate(() => !!document.querySelector('.deck-slot[data-held]'));
    await page.mouse.up();
    expect(took, 'a press during the wave picks nothing up');
    // a stage that opens with the pause on shows no wave.
    await page.evaluate(() => window.localStorage.setItem('ecmact-site-motion', 'paused'));
    await page.reload();
    await page.waitForTimeout(100);
    const quiet = await page.evaluate(
      () =>
        document.getAnimations().filter((a) => a.animationName && a.playState === 'running').length,
    );
    expect(quiet === 0, `${quiet} animations run with the pause on`);
    await ctx.close();

    // AC-09: reduced motion.
    const reduced = await open(browser, {
      query: '?n=12&fixtures=1',
      context: { reducedMotion: 'reduce' },
    });
    const r = await reduced.page.evaluate(() => ({
      animations: document.getAnimations().length,
      transitions: [...document.querySelectorAll('.deck-stage *')].filter((e) =>
        getComputedStyle(e)
          .transitionDuration.split(',')
          .some((d) => parseFloat(d) > 0),
      ).length,
      hold: getComputedStyle(document.querySelector('.deck-hold')).display,
      replay: getComputedStyle(document.querySelector('.deck-replay')).display,
    }));
    out.reduced = r;
    expect(r.animations === 0 && r.transitions === 0, `reduced motion: ${JSON.stringify(r)}`);
    expect(
      r.hold === 'none' && r.replay === 'none',
      'Hold still or Replay show under reduced motion',
    );
    await reduced.ctx.close();
    return out;
  },

  /** AC-13: the windows, and the change of width across 760 with a value typed before it. */
  async sizes(browser) {
    const out = { problems: [] };
    const heights = {
      '2560x900': 824,
      '1440x900': 824,
      '1280x900': 824,
      '1024x900': 824,
      '1000x900': 824,
      '820x900': 824,
      '760x900': 824,
      '1366x657': 581,
      '1280x600': 524,
      '1440x556': 480,
      '760x556': 480,
      '960x470': 480,
    };
    for (const [name, high] of Object.entries(heights)) {
      const [width, height] = name.split('x').map(Number);
      const { ctx, page } = await open(browser, {
        width,
        height,
        query: '?n=28',
      });
      await settle(page);
      const m = await page.evaluate(() => {
        const stage = document.querySelector('.deck-stage');
        const s = stage.getBoundingClientRect();
        const panels = ['hero', 'chip', 'tools', 'map'].map((n) => [
          n,
          stage.querySelector(`.deck-${n}`).getBoundingClientRect(),
        ]);
        const problems = [];
        panels.forEach(([a, x], i) => {
          if (x.width === 0) problems.push(`${a} does not show`);
          if (
            x.left < s.left - 0.5 ||
            x.right > s.right + 0.5 ||
            x.top < s.top - 0.5 ||
            x.bottom > s.bottom + 0.5
          )
            problems.push(`${a} leaves the stage`);
          panels.slice(i + 1).forEach(([b, y]) => {
            if (
              x.left < y.right - 0.5 &&
              y.left < x.right - 0.5 &&
              x.top < y.bottom - 0.5 &&
              y.top < x.bottom - 0.5
            )
              problems.push(`${a} lies over ${b}`);
          });
        });
        const shown = (n) => {
          const r = stage.querySelector(`.deck-${n}`).getBoundingClientRect();
          return r.height > 0 && r.bottom <= innerHeight + 0.5;
        };
        return {
          height: s.height,
          width: s.width,
          hero: [panels[0][1].width, panels[0][1].height],
          problems,
          holdInWindow: shown('hold'),
          chipInWindow: shown('chip'),
        };
      });
      out[name] = m;
      out.problems.push(...m.problems.map((p) => `${name}: ${p}`));
      if (Math.abs(m.height - high) > 0.5)
        out.problems.push(`${name}: the stage is ${m.height} high, not ${high}`);
      if (!m.holdInWindow || !m.chipInWindow)
        out.problems.push(`${name}: Hold still or the chip is out of the window`);
      if (name === '960x470') {
        // the wheel scrolls the page, and a card under a panel is taken out by its grip and by "Tidy up".
        await page.mouse.move(700, 300);
        await page.mouse.wheel(0, 200);
        await page.waitForTimeout(400);
        const scrolled = await page.evaluate(() => window.scrollY);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        const covered = () =>
          page.evaluate(() => {
            const grips = [...document.querySelectorAll('.deck-grip')];
            return grips.findIndex((grip) => {
              const box = grip.getBoundingClientRect();
              const hit = document.elementFromPoint(box.left + 22, box.top + 22);
              return !!hit?.closest('.deck-hero');
            });
          });
        // the paper is dragged by what brings the first grip to the middle of the hero panel.
        const move = await page.evaluate(() => {
          const hero = document.querySelector('.deck-hero').getBoundingClientRect();
          const grip = document.querySelector('.deck-grip').getBoundingClientRect();
          const by = {
            x: hero.left + hero.width / 2 - grip.left - 22,
            y: hero.top + hero.height / 2 - grip.top - 22,
          };
          for (let y = 90; y < 460; y += 10)
            for (let x = 460; x < 950; x += 10)
              if (document.elementFromPoint(x, y)?.matches('.deck-stage')) return { x, y, by };
        });
        await page.mouse.move(move.x, move.y);
        await page.mouse.down();
        await page.mouse.move(move.x + move.by.x, move.y + move.by.y, { steps: 6 });
        await page.mouse.up();
        await page.waitForTimeout(300);
        const under = await covered();
        const out960 = { scrolled, under };
        if (under >= 0) {
          await page.locator('.deck-grip').nth(under).focus();
          await page.waitForTimeout(400);
          out960.byGrip = (await covered()) !== under;
          await page.locator('.deck-tidy').click();
          await page.waitForTimeout(900);
          out960.byTidy = await page.evaluate(
            () => document.querySelector('.deck-percent').textContent,
          );
        }
        out.low = out960;
        if (scrolled === 0) out.problems.push('960x470: the wheel does not scroll the page');
        if (under < 0) out.problems.push('960x470: no card could be put under the hero panel');
        if (under >= 0 && !out960.byGrip)
          out.problems.push('960x470: the grip does not bring its card out from under the panel');
      }
      await ctx.close();
    }
    const { ctx, page } = await open(browser, { query: '?n=8&fixtures=1' });
    await settle(page);
    await page.locator('fx-controls input').fill('typed before');
    await page.setViewportSize({ width: 700, height: 900 });
    await page.waitForTimeout(300);
    const kept = await page.evaluate(() => [
      document.querySelector('.deck-stage').hasAttribute('data-column'),
      document.querySelector('fx-controls').shadowRoot.querySelector('input').value,
    ]);
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.waitForTimeout(300);
    const back = await page.evaluate(() => {
      const stage = document.querySelector('.deck-stage');
      return [
        stage.hasAttribute('data-column'),
        document.querySelector('fx-controls').shadowRoot.querySelector('input').value,
        stage.style.getPropertyValue('--pan-x'),
        stage.style.getPropertyValue('--pan-y'),
      ];
    });
    out.across = { kept, back };
    if (!kept[0] || kept[1] !== 'typed before' || back[0] || back[1] !== 'typed before')
      out.problems.push(`across 760: ${JSON.stringify(out.across)}`);
    await ctx.close();
    return out;
  },

  /** AC-08: the tiles and the list that a fixture opens. */
  async tiles(browser) {
    const out = { problems: [] };
    const { ctx, page } = await open(browser, { query: '?n=8&fixtures=1&tiles=1' });
    await settle(page);
    const m = await page.evaluate(() => {
      const tile = [...document.querySelectorAll('.deck-tile')];
      return tile.map((t) => {
        const tag = t.querySelector('.deck-tile-tag').getBoundingClientRect();
        const grip = t.closest('.deck-slot').querySelector('.deck-grip').getBoundingClientRect();
        return {
          w: t.offsetWidth,
          h: t.offsetHeight,
          animations: t.getAnimations({ subtree: true }).length,
          tagLeftOfGrip: tag.left < grip.left,
          tag: t.querySelector('.deck-tile-tag').textContent,
        };
      });
    });
    out.tiles = m;
    if (
      m.length !== 2 ||
      m.some((t) => t.w !== 260 || t.h !== 360 || t.animations || !t.tagLeftOfGrip)
    )
      out.problems.push(`tiles: ${JSON.stringify(m)}`);
    await page.goto(url('?n=8&fixtures=1&tiles=list'));
    await settle(page);
    // the ground and what stands on it move together.
    const offset = () =>
      page.evaluate(() => {
        const host = document.querySelector('fx-list');
        const tile = host.closest('.deck-tile').getBoundingClientRect();
        const box = host.getBoundingClientRect();
        return [box.left - tile.left, box.top - tile.top];
      });
    const ground = await page.locator('.deck-tile').boundingBox();
    await page.mouse.move(ground.x + 130, ground.y + 90);
    await page.mouse.down();
    await page.waitForTimeout(400);
    const still = await offset();
    await page.mouse.move(ground.x + 170, ground.y + 130, { steps: 4 });
    await page.waitForTimeout(400);
    const dragged = await offset();
    await page.mouse.up();
    out.together = { still, dragged };
    if (Math.abs(still[0] - dragged[0]) > 1 || Math.abs(still[1] - dragged[1]) > 1)
      out.problems.push(`the tile and its widget part in a drag: ${JSON.stringify(out.together)}`);
    // the list opens upward over the tile and in front of the neighbours, at home and at an edge.
    const tryList = async (name) => {
      await page.locator('.deck-grip').nth(2).focus();
      await page.waitForTimeout(400);
      await page.locator('fx-list button').click();
      await page.waitForTimeout(400);
      const hit = await page.evaluate(() => {
        const host = document.querySelector('fx-list');
        const list = host.shadowRoot.querySelector('ul').getBoundingClientRect();
        const card = host.getBoundingClientRect();
        const points = [
          [list.left + 10, list.top + 10],
          [list.right - 10, list.top + 10],
          [list.left + 10, list.bottom - 10],
        ];
        return {
          inCard:
            list.top >= card.top && list.left >= card.left - 1 && list.right <= card.right + 1,
          front: points.every(([x, y]) => document.elementFromPoint(x, y) === host),
        };
      });
      out[name] = hit;
      if (!hit.front) out.problems.push(`${name}: the list lies under something`);
      await page.locator('fx-list button').click();
    };
    await tryList('atHome');
    for (let i = 0; i < 40; i++) await page.keyboard.press('Shift+ArrowUp');
    await page.locator('.deck-grip').nth(2).focus();
    for (let i = 0; i < 40; i++) await page.keyboard.press('Shift+ArrowUp');
    await tryList('atEdge');
    await ctx.close();
    return out;
  },

  /** AC-12: a slot whose element comes late. */
  async late(browser) {
    const out = { problems: [] };
    const { ctx, page } = await open(browser, { query: '?n=8&fixtures=1&defined=0' });
    await settle(page);
    const before = await page.evaluate(() =>
      [...document.querySelectorAll('.deck-card > *')].slice(0, 4).map((el) => ({
        w: el.offsetWidth,
        h: el.offsetHeight,
        name: getComputedStyle(el, '::before').content,
      })),
    );
    const grip = await page.locator('.deck-slot').nth(0).locator('.deck-card').boundingBox();
    await page.mouse.move(grip.x + 130, grip.y + 180);
    await page.mouse.down();
    await page.mouse.move(grip.x + 200, grip.y + 200, { steps: 4 });
    await page.mouse.up();
    await page.mouse.move(5, 500);
    await page.waitForTimeout(400);
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.deck-card')].slice(0, 4).map((c) => {
          const s = c.closest('.deck-slot');
          return [
            s.style.getPropertyValue('--x'),
            s.style.getPropertyValue('--y'),
            c.offsetWidth,
            c.offsetHeight,
          ];
        }),
      );
    const atBox = await places();
    out.boxBobs = await page.evaluate(() =>
      [...document.querySelectorAll('.deck-slot[data-view] .deck-bob')].some((bob) =>
        bob
          .getAnimations()
          .some((a) => a.animationName === 'deck-bob' && a.playState === 'running'),
      ),
    );
    if (!out.boxBobs) out.problems.push('the box of an element that is not defined does not bob');
    await page.waitForTimeout(6000);
    await page.evaluate(() => window.__define());
    await page.waitForTimeout(400);
    const after = await places();
    const defined = await page.evaluate(() =>
      [...document.querySelectorAll('.deck-card > *')]
        .slice(0, 4)
        .map((el) => ({ w: el.offsetWidth, h: el.offsetHeight })),
    );
    out.before = before;
    out.defined = defined;
    if (before.some((b) => b.w !== 260 || b.h !== 360 || !b.name.startsWith('"fx-')))
      out.problems.push('a box of an element that is not defined is wrong');
    if (JSON.stringify(atBox) !== JSON.stringify(after))
      out.problems.push('a slot moved or changed size when defined');
    if (defined.some((d) => d.w !== 260 || d.h !== 360))
      out.problems.push('a defined card is not 260 by 360');
    await ctx.close();
    return out;
  },

  /** J05, J10: the arrows and the edge, the chip on the stage, and the minimap. */
  async keys(browser, engine) {
    const out = { problems: [] };
    const { ctx, page } = await open(browser, { query: '?n=12' });
    await settle(page);
    const chip = page.locator('.deck-chip');
    await chip.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    out.chip = await page.evaluate(() => document.activeElement.id);
    if (out.chip !== 'list') out.problems.push('the chip does not move the focus to the list');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    const map = await page.locator('.deck-map').boundingBox();
    const pan = () =>
      page.evaluate(() =>
        [
          document.querySelector('.deck-stage').style.getPropertyValue('--pan-x'),
          document.querySelector('.deck-stage').style.getPropertyValue('--pan-y'),
        ].join(),
      );
    const before = await pan();
    // inside the rounded corner of the panel.
    await page.mouse.click(map.x + 24, map.y + 24);
    out.minimap = { before, after: await pan() };
    if (out.minimap.before === out.minimap.after)
      out.problems.push('a press on the minimap does nothing');
    if (engine === 'chromium' && !options['no-captures']) {
      await mkdir(captureFolder, { recursive: true });
      const box = await page.locator('.deck-slot').nth(5).locator('.deck-card').boundingBox();
      await page.mouse.move(box.x + 130, box.y + 180);
      await page.mouse.down();
      await page.mouse.move(box.x + 330, box.y + 280, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${captureFolder}/stage-minimap-after-drag.png` });
    }
    await ctx.close();
    return out;
  },
};

/* ---------------- the cost (AC-14) ---------------- */

const trace = async (browser) => {
  const out = { problems: [] };
  const watch = () => {
    window.__long = [];
    new PerformanceObserver((list) =>
      window.__long.push(...list.getEntries().map((e) => Math.round(e.duration))),
    ).observe({ type: 'longtask', buffered: true });
  };
  const frames = (page, label) =>
    page.evaluate((l) => {
      window.__frames = [];
      window.__stop = false;
      let last = performance.now();
      const tick = (now) => {
        window.__frames.push(now - last);
        last = now;
        if (!window.__stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      window.__label = l;
      window.__long.length = 0;
    }, label);
  const report = (page) =>
    page.evaluate(() => {
      window.__stop = true;
      const list = window.__frames.slice(1);
      return {
        frames: list.length,
        missedShare: list.length
          ? Math.round((list.filter((d) => d > (1000 / 60) * 1.5).length / list.length) * 1000) /
            1000
          : 0,
        longestTask: Math.max(0, ...window.__long),
        longTasks: window.__long.length,
      };
    });
  // the stage at 1440 by 900 with the processor slowed four times.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(watch);
    if (full) await installFixtures(ctx);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url('?n=28'), { waitUntil: 'commit' });
    await page.waitForSelector('.deck-slot');
    await page.waitForTimeout(100);
    const building = await page.evaluate(() => Math.max(0, ...window.__long));
    await frames(page, 'entrance');
    await page.waitForTimeout(3500);
    out.entrance = await report(page);
    out.entrance.longestTaskWhileBuilt = building;
    out.entrance.longestTask = Math.max(out.entrance.longestTask, building);
    const paper = await page.evaluate(() => {
      for (let y = 90; y < 850; y += 20)
        for (let x = 480; x < 1400; x += 20)
          if (document.elementFromPoint(x, y)?.matches('.deck-stage')) return { x, y };
    });
    await frames(page, 'pan');
    await page.mouse.move(paper.x, paper.y);
    await page.mouse.down();
    for (let i = 0; i < 40; i++)
      await page.mouse.move(paper.x + (i % 2 ? 200 : -200), paper.y + i * 4, { steps: 4 });
    await page.mouse.up();
    out.pan = await report(page);
    await frames(page, 'zoom');
    for (const button of [
      '.deck-out',
      '.deck-out',
      '.deck-out',
      '.deck-in',
      '.deck-in',
      '.deck-in',
      '.deck-in',
    ]) {
      await page.locator(button).click();
      await page.waitForTimeout(150);
    }
    out.zoom = await report(page);
    await page.locator('.deck-tidy').click();
    await page.waitForTimeout(900);
    const card = await page.locator('.deck-slot[data-view] .deck-card').nth(3).boundingBox();
    // a real widget has controls where a plain box has none: the drag starts near the lower left corner of the card.
    const from = full
      ? { x: card.x + 12, y: card.y + card.height - 12 }
      : { x: card.x + 130, y: card.y + 80 };
    const places = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.deck-slot')].map((s) => s.getAttribute('style')).join(),
      );
    const before = await places();
    await frames(page, 'drag');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 0; i < 30; i++)
      await page.mouse.move(from.x + (i % 2 ? 250 : -100), from.y + i * 3, { steps: 4 });
    await page.mouse.up();
    if (before === (await places())) out.problems.push('drag: no card moved');
    out.drag = await report(page);
    await ctx.close();
  }
  // the column on the phone profile at 390 pixels, scrolled from its head to its end.
  {
    const { devices } = require('playwright');
    const ctx = await browser.newContext({
      ...devices['Pixel 5'],
      viewport: { width: 390, height: 844 },
    });
    await ctx.addInitScript(watch);
    if (full) await installFixtures(ctx);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url('?n=28'));
    await page.waitForTimeout(800);
    await frames(page, 'column');
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 300) {
      await cdp.send('Input.synthesizeScrollGesture', {
        x: 200,
        y: 600,
        yDistance: -300,
        speed: 1200,
        gestureSourceType: 'touch',
      });
    }
    out.column = await report(page);
    out.column.scrolledTo = await page.evaluate(() => window.scrollY);
    await ctx.close();
  }
  for (const [name, value] of Object.entries(out))
    if (name !== 'problems' && value.longestTask > 50)
      out.problems.push(`${name}: a task of ${value.longestTask} ms`);
  return out;
};

/* ---------------- the captures and the recording (V08) ---------------- */

const capture = async (browser) => {
  await mkdir(captureFolder, { recursive: true });
  const shot = async (name, opts, act) => {
    const { ctx, page } = await open(browser, opts);
    await settle(page);
    await act?.(page);
    await page.screenshot({ path: `${captureFolder}/${name}.png` });
    await ctx.close();
  };
  const query = '?n=28&fixtures=1&tiles=1&switch=0';
  await shot('stage-1440', { query });
  await shot('stage-card-held-1440', { query }, async (page) => {
    const box = await page.locator('.deck-slot[data-view] .deck-card').nth(3).boundingBox();
    await page.mouse.move(box.x + 130, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 190, box.y + 120, { steps: 4 });
    await page.waitForTimeout(500);
  });
  await shot('stage-reduced-motion-1440', { query, context: { reducedMotion: 'reduce' } });
  await shot('stage-zoom-60', { query }, async (page) => {
    for (let i = 0; i < 4; i++) await page.locator('.deck-out').click();
    await page.waitForTimeout(400);
  });
  await shot('stage-tab-grip-1440', { query }, async (page) => {
    await page.locator('.deck-chip').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(500);
  });
  await shot('stage-tab-control-1440', { query }, async (page) => {
    await page.locator('fx-controls input').focus();
    await page.waitForTimeout(500);
  });
  await shot('stage-1280x600', { width: 1280, height: 600, query });
  await shot('stage-760x556', { width: 760, height: 556, query });
  await shot('tile-liquid', { query: '?n=8&fixtures=1&tiles=1' }, async (page) => {
    await page.locator('.deck-grip').nth(4).focus();
    await page.waitForTimeout(500);
  });
  await shot('tile-editorial', { query: '?n=8&fixtures=1&tiles=1' }, async (page) => {
    await page.locator('.deck-grip').nth(5).focus();
    await page.waitForTimeout(500);
  });
  await shot('column-390', { width: 390, height: 844, query });
  await shot('column-390-scrolled', { width: 390, height: 844, query }, async (page) => {
    await page.evaluate(() => window.scrollTo({ top: 1100, behavior: 'instant' }));
    await page.waitForTimeout(1200);
  });
  // the Tab walk, frame by frame.
  {
    const { ctx, page } = await open(browser, { query });
    await settle(page);
    await page.locator('.deck-chip').focus();
    for (let i = 1; i <= 10; i++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(450);
      await page.screenshot({
        path: `${captureFolder}/tab-walk-${String(i).padStart(2, '0')}.png`,
        scale: 'css',
      });
    }
    await ctx.close();
  }
  // the recording: the entrance and ten seconds of the bob.
  const dir = `${captureFolder}/video`;
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir, size: { width: 1440, height: 900 } },
  });
  const page = await ctx.newPage();
  await page.goto(url(query));
  await page.waitForTimeout(13500);
  const video = page.video();
  await ctx.close();
  await rename(await video.path(), `${captureFolder}/stage-entrance-and-bob.webm`);
  await rm(dir, { recursive: true, force: true });
};

/* ---------------- run ---------------- */

/** The gzip sizes of the stage as a build of the helper carries it (PL4): each entry with all that it imports. */
const sizes = async () => {
  const out = {};
  for (const [name, source] of [
    [
      'stageMath.ts',
      `import * as m from '/src/lib/stageMath.ts';\nObject.assign(window, { m });\n`,
    ],
    [
      'stage.ts with stageMath.ts and what it imports',
      `import { Stage } from '/src/ui/stage.ts';\nObject.assign(window, { Stage });\n`,
    ],
    ['deck.css', `import '/src/styles/deck.css';\n`],
  ]) {
    const made = await buildEntry(source, 'size');
    const file = name === 'deck.css' ? made.css : made.file;
    out[name] = gz(await readFile(`${made.dir}/${file}`));
  }
  return out;
};

const collect = (value, path = '') =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, inner]) =>
        key === 'problems'
          ? inner.map((text) => `${path}: ${text}`)
          : collect(inner, `${path}${path ? ' / ' : ''}${key}`),
      )
    : [];

try {
  const results = await eachEngine(async (engine, browser) => {
    const out = {};
    for (const [name, check] of Object.entries(checks)) {
      if (wanted && !wanted.includes(name)) continue;
      console.log(`${engine}: ${name}`);
      try {
        out[name] = await check(browser, engine);
      } catch (error) {
        out[name] = { problems: [`threw: ${String(error.message).split('\n')[0]}`] };
      }
    }
    if (engine === 'chromium') {
      if (!wanted || wanted.includes('trace')) {
        console.log(`${engine}: trace`);
        out.trace = await trace(browser);
      }
      if (!options['no-captures'] && (!wanted || wanted.includes('capture'))) {
        console.log(`${engine}: capture`);
        await capture(browser);
      }
    }
    return out;
  }, engines);
  const problems = Object.entries(results).flatMap(([engine, result]) => collect(result, engine));
  const record = {
    ...(await stamp('deck')),
    status: 'measured',
    story: full ? 'US6.1' : 'US1.4',
    args: options,
    gzip: await sizes(),
    engines: results,
    problems,
  };
  console.log(`deck: ${problems.length} problems`);
  problems.slice(0, 80).forEach((p) => console.log(`  ${p}`));
  const partial =
    {
      dock: 'stage-dock',
      liquid: 'stage-liquid',
      editorial: 'stage-editorial',
      pair: 'stage-pair',
    }[wanted?.join()] ?? 'stage-partial';
  console.log(await writeRecord(full ? 'stage-full-trace' : wanted ? partial : 'stage', record));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
  (await mediaStage)?.close();
  (await dockStage)?.close();
  (await liquidStage)?.close();
  (await editorialStage)?.close();
  (await pairStage)?.close();
}
