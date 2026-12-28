import { readFile } from 'node:fs/promises';
import {
  PNG,
  args,
  base,
  eachEngine,
  installFixtures,
  ratio,
  ringRatio,
  serve,
  serveBuilt,
  serveSession,
  serveSite,
  stamp,
  writeRecord,
} from './lib.mjs';
import { builtSetTags, setAttributes, todayTags } from './lists.mjs';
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
 *   node docs/sessions/19122026-WidgetSet/build/contrast.mjs [--target session|site|planted|controls|stage|set] [--engines chromium,firefox]
 *   [--tags ask-dock] (with `set`: the dock alone, with its lists open; `scroll-badge`: the badge alone, with its ring)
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

/*
 * Widgets whose control border is drawn in the colour of the design board although it is under 3:1 (owner, "Совсем 1:1",
 * 2026-12-22, D217): the idle cell of `otp-input`, #9DFF6A at 33% on #0B0F0C, is 2.63:1, relaxed to 2.6; the hairline of
 * the glass buttons of `ask-dock`, #ffffff3d on the glass, is 1.0 to 1.03:1 (D223), relaxed to 1.
 */
const boardPairs = new Map([
  ['otp-input', 2.6],
  ['ask-dock', 1],
]);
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
        limit: boardPairs.get(item.widget) ?? 3,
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

/**
 * The stage of US1.4: the grip as drawn over the darkest and the lightest card and over both tiles, and the text of
 * the four panels over each of the two grounds. A panel over a card shows the card blurred, and a blur of one
 * colour is that colour, so the ground of the stage itself is painted in the colour for the panels.
 */
const stage = async () => {
  const { buildDeck, deckPage } = await import('./deckPage.mjs');
  const local = await serveBuilt(await buildDeck(), [{ path: '/stage.html', html: deckPage() }]);
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await page.goto(`${local.origin}${base}/stage.html?n=8&grounds=1&tiles=1`);
      await page.evaluate(() => document.fonts.ready);
      const results = [];
      const grips = await page.evaluate(() =>
        [...document.querySelectorAll('.deck-slot')].map((slot, index) => {
          const grip = slot.querySelector('.deck-grip');
          const style = getComputedStyle(grip);
          return {
            index,
            tag: slot.querySelector('[data-tag]').localName,
            tile: slot.querySelector('.deck-tile')?.className.split(' ')[1],
            color: style.color.match(/[\d.]+/g).map(Number),
            opacity: Number(style.opacity),
          };
        }),
      );
      for (const grip of grips.filter((g) => g.tag.startsWith('fx-') || g.tile)) {
        const el = page.locator('.deck-grip').nth(grip.index);
        // the focus pans the stage to the card, so that nothing lies over it.
        await el.focus();
        await el.evaluate((node) => node.blur());
        await el.evaluate((node) => (node.style.visibility = 'hidden'));
        const box = await page
          .locator('.deck-slot')
          .nth(grip.index)
          .locator('.deck-grip')
          .boundingBox();
        const shot = PNG.sync.read(
          await page.screenshot({ clip: { x: box.x + 12, y: box.y + 12, width: 20, height: 20 } }),
        );
        await el.evaluate((node) => (node.style.visibility = ''));
        const ratios = [];
        for (let i = 0; i < shot.data.length; i += 4) {
          const ground = [shot.data[i], shot.data[i + 1], shot.data[i + 2]];
          ratios.push(
            ratio(
              [0, 1, 2].map((c) => grip.color[c] * grip.opacity + ground[c] * (1 - grip.opacity)),
              ground,
            ),
          );
        }
        results.push({
          kind: 'grip',
          widget: grip.tile ?? grip.tag,
          element: 'button.deck-grip',
          ratio: Math.round(lowPercentile(ratios) * 100) / 100,
          limit: 3,
          opacity: grip.opacity,
        });
      }
      for (const [tag, color] of Object.entries({ 'fx-dark': '#05080a', 'fx-light': '#ffffff' })) {
        const style = await page.addStyleTag({
          content: `.deck-stage{background:${color}!important}.deck-field{visibility:hidden}`,
        });
        // the text of the panels; the hair line round a panel names no control.
        const all = await measure(page);
        const text = (list) => list.filter((item) => item.kind === 'text');
        const found = { failing: text(all.failing), worst: text(all.worst) };
        results.push(
          ...found.failing.map((item) => ({ ...item, widget: `panels over ${tag}` })),
          ...found.worst.slice(0, 3).map((item) => ({ ...item, widget: `panels over ${tag}` })),
        );
        await style.evaluate((node) => node.remove());
      }
      await context.close();
      return { results, failing: results.filter((r) => r.ratio < r.limit) };
    }, only);
    const failing = Object.entries(engines).flatMap(([e, r]) =>
      r.failing.map((f) => `${e} / ${f.widget} / ${f.element}: ${f.ratio} under ${f.limit}`),
    );
    const record = {
      ...(await stamp('contrast')),
      target: 'stage',
      limits: 'text 4.5:1 (3:1 large), grip 3:1',
      engines,
    };
    console.log(await writeRecord('contrast-stage', record));
    console.log(`contrast of the stage: ${failing.length} under the limit`);
    failing.forEach((f) => console.log(`  ${f}`));
    process.exitCode = failing.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * `--target set --tags ask-dock` (US4.2): the dock alone, in both tones, at 360 and 240 pixels, at rest, with its
 * results open and with its scope list open. The placeholder and the typed query have no text node: `glass.mjs`
 * measures them.
 */
const dockAlone = async () => {
  const { sessionPage } = await import('./lib.mjs');
  const cases = ['dark', 'light'].flatMap((tone) =>
    [360, 240].flatMap((width) =>
      ['rest', 'results', 'scopes'].map((state) => ({ tone, width, state })),
    ),
  );
  const local = await serveSession(
    ['ask-dock'],
    cases.map(({ tone, width, state }) => ({
      path: `/dock-${tone}-${width}-${state}.html`,
      html: sessionPage(
        [
          {
            tag: 'ask-dock',
            attributes: {
              ...setAttributes['ask-dock'],
              // short chips: a chip that the row hides by scrolling has no ground to be measured against.
              suggestions:
                '[{"label":"Signals","query":"signal"},{"label":"Forms","query":"form"}]',
              tone,
            },
          },
        ],
        {
          width,
        },
      ).replace('</style>', 'body{padding-top:420px}</style>'),
    })),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 480, height: 900 },
        reducedMotion: 'reduce',
      });
      await installFixtures(context);
      const out = {};
      for (const { tone, width, state } of cases) {
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/dock-${tone}-${width}-${state}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        if (state === 'results') await page.locator('ask-dock .c-combo input').fill('p');
        if (state === 'scopes') await page.locator('ask-dock .c-pick > button').click();
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        // what the row of chips does not show whole, it does not show at all to this method.
        await page.evaluate(() => {
          const row = document.querySelector('ask-dock').shadowRoot.querySelector('.chips');
          const view = row.getBoundingClientRect();
          for (const chip of row.children)
            if (chip.getBoundingClientRect().right > view.right + 1)
              chip.style.visibility = 'hidden';
        });
        out[`${tone} ${width} ${state}`] = await measure(page);
        await page.close();
      }
      await context.close();
      return out;
    }, only);
    const record = {
      ...(await stamp('contrast')),
      target: 'set',
      tags: ['ask-dock'],
      limits: 'text 4.5:1 (3:1 large), control border 3:1',
      engines,
    };
    console.log(await writeRecord('contrast-set-ask-dock', record));
    for (const [name, byCase] of Object.entries(engines)) {
      const failing = Object.entries(byCase).flatMap(([key, result]) =>
        result.failing.map((f) => ({ key, ...f })),
      );
      const checked = Object.values(byCase).reduce((n, result) => n + result.checked, 0);
      console.log(name, `${checked} measures, ${failing.length} under the limit`);
      failing.slice(0, 20).forEach((f) => console.log(`  ${JSON.stringify(f)}`));
      if (failing.length) process.exitCode = 1;
    }
  } finally {
    local.close();
  }
};

/**
 * `--target set --tags toast-stack,reader-controls` (US4.3): the two widgets alone in their default glass (no `clear`),
 * on the grounds of the board, at 360 and 240 pixels. A stack is read in both tones; a reader bar in every theme, with
 * the tone left to the widget (light in Paper, AC-04) and with `tone` given.
 */
const liquidAlone = async () => {
  const { sessionPage } = await import('./lib.mjs');
  const grounds = {
    night: '#071016',
    paper: '#F1ECE2',
    sepia: '#3A2A1C',
    dark: '#071016',
    light: '#F1ECE2',
  };
  const items = JSON.stringify([
    { id: '1', title: 'Saved', body: 'Your draft is safe in this browser.', kind: 'ok' },
    { id: '2', title: 'Deployed', body: 'Pages finished the build in 41 s · sample', kind: 'info' },
    { id: '3', title: 'New comment', body: '"Ship it" on the pricing page · sample', kind: 'warn' },
  ]);
  const cases = [360, 240].flatMap((width) => [
    ...['dark', 'light'].map((tone) => ({
      name: `toast-stack ${tone} ${width}`,
      tag: 'toast-stack',
      attributes: { items, tone },
      ground: grounds[tone],
      width,
    })),
    ...['night', 'paper', 'sepia'].map((theme) => ({
      name: `reader-controls ${theme} ${width}`,
      tag: 'reader-controls',
      attributes: { target: '#story', theme },
      ground: grounds[theme],
      width,
    })),
    ...[
      ['night', 'light', 'light'],
      ['paper', 'dark', 'dark'],
    ].map(([theme, tone, ground]) => ({
      name: `reader-controls ${theme} tone ${tone} ${width}`,
      tag: 'reader-controls',
      attributes: { target: '#story', theme, tone },
      ground: grounds[ground],
      width,
    })),
  ]);
  const local = await serveSession(
    ['toast-stack', 'reader-controls'],
    cases.map(({ tag, attributes, ground, width }, at) => ({
      path: `/liquid-${at}.html`,
      html: sessionPage([{ tag, attributes }], { width, background: ground }).replace(
        '<body>',
        '<body><p id="story" style="margin:0;visibility:hidden">Sample text that the bar reads.</p>',
      ),
    })),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 480, height: 900 },
        reducedMotion: 'reduce',
      });
      await installFixtures(context);
      const out = {};
      for (const [at, { name: key }] of cases.entries()) {
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/liquid-${at}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        out[key] = await measure(page);
        await page.close();
      }
      await context.close();
      return out;
    }, only);
    const record = {
      ...(await stamp('contrast')),
      target: 'set',
      tags: ['toast-stack', 'reader-controls'],
      limits: 'text 4.5:1 (3:1 large), control border 3:1',
      engines,
    };
    console.log(await writeRecord('contrast-set-toast-stack-reader-controls', record));
    for (const [name, byCase] of Object.entries(engines)) {
      const failing = Object.entries(byCase).flatMap(([key, result]) =>
        result.failing.map((f) => ({ key, ...f })),
      );
      const checked = Object.values(byCase).reduce((n, result) => n + result.checked, 0);
      console.log(name, `${checked} measures, ${failing.length} under the limit`);
      failing.slice(0, 20).forEach((f) => console.log(`  ${JSON.stringify(f)}`));
      if (failing.length) process.exitCode = 1;
    }
  } finally {
    local.close();
  }
};

/**
 * `--target set --tags scroll-badge` (US5.1): the badge alone on its own ground and with `--w-bg: transparent` on the
 * ground of a tile, at 360, 260 and 240 pixels, with the default, a long and a Russian text; the ring of the arrow too.
 */
const editorialAlone = async () => {
  const { sessionPage } = await import('./lib.mjs');
  const cases = [360, 260, 240].flatMap((width) =>
    [
      ['default', {}],
      ['long', setAttributes['scroll-badge']],
      ['russian', { text: 'ЛИСТАЙТЕ ДАЛЬШЕ' }],
    ].flatMap(([kind, attributes]) => [
      { name: `${kind} own ${width}`, attributes, ground: '#ffffff', width, style: '' },
      {
        name: `${kind} tile ${width}`,
        attributes,
        ground: '#18140f',
        width,
        style: '--w-bg:transparent',
      },
    ]),
  );
  const local = await serveSession(
    ['scroll-badge'],
    cases.map(({ attributes, ground, width, style }, at) => ({
      path: `/badge-${at}.html`,
      html: sessionPage([{ tag: 'scroll-badge', attributes: { ...attributes, style } }], {
        width,
        background: ground,
      }),
    })),
  );
  try {
    const rings = {};
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 480, height: 600 },
        reducedMotion: 'reduce',
      });
      await installFixtures(context);
      const out = {};
      for (const [at, { name: key }] of cases.entries()) {
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/badge-${at}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        out[key] = await measure(page);
        rings[`${name} ${key}`] = await ringRatio(page);
        await page.close();
      }
      await context.close();
      return out;
    }, only);
    const record = {
      ...(await stamp('contrast')),
      target: 'set',
      tags: ['scroll-badge'],
      limits: 'text 4.5:1 (3:1 large), control border and the ring of the arrow 3:1',
      rings,
      engines,
    };
    console.log(await writeRecord('contrast-set-scroll-badge', record));
    for (const [name, byCase] of Object.entries(engines)) {
      const failing = Object.entries(byCase).flatMap(([key, result]) =>
        result.failing.map((f) => ({ key, ...f })),
      );
      const checked = Object.values(byCase).reduce((n, result) => n + result.checked, 0);
      const ringsHere = Object.entries(rings).filter(([key]) => key.startsWith(`${name} `));
      const lowest = Math.min(...ringsHere.map(([, value]) => value.worst));
      console.log(
        name,
        `${checked} measures, ${failing.length} under the limit, lowest ring ${lowest}:1`,
      );
      failing.slice(0, 10).forEach((f) => console.log(`  ${JSON.stringify(f)}`));
      if (failing.length || !(lowest >= 3)) process.exitCode = 1;
    }
  } finally {
    local.close();
  }
};

/**
 * `--target set --tags big-stat,photo-stack` (US5.2): the two on their own ground and with `--w-bg: transparent` on
 * the ground of a tile, at 360, 260 and 240 pixels, with the long values; `photo-stack` after a step too.
 */
const editorialPair = async () => {
  const { sessionPage } = await import('./lib.mjs');
  const tags = ['big-stat', 'photo-stack'];
  const cases = tags.flatMap((tag) =>
    [360, 260, 240].flatMap((width) => [
      { name: `${tag} own ${width}`, tag, ground: '#ffffff', width, style: '' },
      { name: `${tag} tile ${width}`, tag, ground: '#18140f', width, style: '--w-bg:transparent' },
    ]),
  );
  const local = await serveSession(
    tags,
    cases.map(({ tag, ground, width, style }, at) => ({
      path: `/pair-${at}.html`,
      html: sessionPage([{ tag, attributes: { ...(setAttributes[tag] ?? {}), style } }], {
        width,
        background: ground,
      }),
    })),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 480, height: 700 },
        reducedMotion: 'reduce',
      });
      await installFixtures(context);
      const out = {};
      for (const [at, { name: key, tag }] of cases.entries()) {
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/pair-${at}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(600);
        out[key] = await measure(page);
        if (tag === 'photo-stack') {
          await page.locator('photo-stack button').nth(1).click();
          await page.waitForTimeout(300);
          out[`${key} stepped`] = await measure(page);
        }
        await page.close();
      }
      await context.close();
      return out;
    }, only);
    const record = {
      ...(await stamp('contrast')),
      target: 'set',
      tags,
      limits: 'text 4.5:1 (3:1 large), control border 3:1',
      engines,
    };
    console.log(await writeRecord('contrast-set-big-stat-photo-stack', record));
    for (const [name, byCase] of Object.entries(engines)) {
      const failing = Object.entries(byCase).flatMap(([key, result]) =>
        result.failing.map((f) => ({ key, ...f })),
      );
      const checked = Object.values(byCase).reduce((n, result) => n + result.checked, 0);
      console.log(name, `${checked} measures, ${failing.length} under the limit`);
      failing.slice(0, 12).forEach((f) => console.log(`  ${JSON.stringify(f)}`));
      if (failing.length) process.exitCode = 1;
    }
  } finally {
    local.close();
  }
};

if (target === 'set' && options.tags === 'big-stat,photo-stack') {
  await editorialPair();
  process.exit();
}

if (target === 'set' && options.tags === 'scroll-badge') {
  await editorialAlone();
  process.exit();
}
if (target === 'stage') {
  await stage();
  process.exit();
}
if (target === 'set' && options.tags === 'ask-dock') {
  await dockAlone();
  process.exit();
}
if (target === 'set' && options.tags === 'toast-stack,reader-controls') {
  await liquidAlone();
  process.exit();
}

let server;
let paths;
if (target === 'session') {
  const items = todayTags.map((tag) => ({ tag }));
  const { sessionPage } = await import('./lib.mjs');
  server = await serveSession(todayTags, [{ path: '/session.html', html: sessionPage(items) }]);
  paths = ['/session.html'];
} else if (target === 'set') {
  const { sessionPage } = await import('./lib.mjs');
  const items = builtSetTags.map((tag) => ({ tag, attributes: setAttributes[tag] }));
  server = await serveSession(builtSetTags, [{ path: '/session.html', html: sessionPage(items) }]);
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
