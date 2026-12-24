import {
  PNG,
  args,
  base,
  buildEntry,
  buildSession,
  eachEngine,
  installFixtures,
  playwright,
  serveBuilt,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import { builtSetTags, engineNames, setAttributes } from './lists.mjs';
import { buildControls, controlsPage } from './controlsPage.mjs';

/*
 * The shell of a card on a page with hostile CSS and a dark ground (US1.1, L04): a placeholder body in the real shell,
 * at 240, 260, 300 by 470 and 360 pixels, on a clean page and on a hostile one. The surface, the radius, the padding
 * and the shadow of the card must be the same on both, and the ones that the shell declares. Later stories add the
 * widgets of the set to the list of tags that this script runs.
 *
 *   node docs/sessions/19122026-WidgetSet/build/hostile.mjs [--engines chromium,firefox,webkit]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/hostile.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const sizes = [
  [240, 360],
  [260, 360],
  [300, 470],
  [360, 360],
];

const source = `
import { defineWidget, tags } from 'ecmact';
import { card, cardCss } from '/src/widgets/card.ts';
import { widgetCss } from '/src/widgets/kit.ts';

const { span } = tags;
defineWidget('shell-probe', () => card('shell probe', span({ class: 'big' }, 'body'), 'a placeholder caption'), {
  css: widgetCss(cardCss + '.big { font-size: 40px; font-weight: 700; }'),
});
`;

/** What a page can do to a host: every rule below wins over the rules of `:host`, and none of them can enter the shadow root. */
const hostile = `
  * { box-sizing: content-box !important; padding: 17px !important; margin: 9px !important; border: 3px dotted red !important;
      background: lime !important; color: red !important; font: italic 900 31px/3 fantasy !important; letter-spacing: 5px !important;
      text-transform: uppercase !important; border-radius: 0 !important; box-shadow: none !important; filter: contrast(3) !important;
      text-shadow: 2px 2px red !important; word-spacing: 20px !important; text-align: right !important;
      text-indent: 30px !important; }
  body { background: #0a0a0a !important; }
`;

const page = (width, height, css) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>hostile</title><style>body{margin:0;background:#0a0a0a}${css}
shell-probe{width:${width}px;height:${height}px}</style></head>
<body><shell-probe></shell-probe><script src="${base}/embed/hostile.js"></script></body></html>`;

/** Reads the surface of the card and the box of its host. */
const read = () => {
  const host = document.querySelector('shell-probe');
  const el = host.shadowRoot.querySelector('.card');
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    background: s.backgroundColor,
    radius: s.borderTopLeftRadius,
    padding: s.padding,
    shadow: s.boxShadow,
    fontFamily: s.fontFamily,
    width: Math.round(r.width * 10) / 10,
    height: Math.round(r.height * 10) / 10,
    label: getComputedStyle(el.querySelector('.label')).textTransform,
    caption: [
      'fontStyle',
      'fontWeight',
      'letterSpacing',
      'wordSpacing',
      'textTransform',
      'textShadow',
      'textAlign',
      'textIndent',
      'lineHeight',
    ]
      .map((p) => getComputedStyle(el.querySelector('.caption'))[p])
      .join('|'),
    body: [
      'fontStyle',
      'fontWeight',
      'letterSpacing',
      'wordSpacing',
      'textTransform',
      'textShadow',
      'textAlign',
      'textIndent',
    ]
      .map((p) => getComputedStyle(el.querySelector('.body'))[p])
      .join('|'),
    hostPadding: getComputedStyle(host).padding,
  };
};

const built = await buildEntry(source, 'hostile');
const pages = [];
sizes.forEach(([w, h]) => {
  pages.push({ path: `/clean-${w}x${h}.html`, html: page(w, h, '') });
  pages.push({ path: `/hostile-${w}x${h}.html`, html: page(w, h, hostile) });
});
const server = await serveBuilt(built, pages);
try {
  const engines = await eachEngine(async (_name, browser) => {
    const out = { cases: {}, problems: [] };
    for (const [w, h] of sizes) {
      const measured = {};
      for (const kind of ['clean', 'hostile']) {
        const context = await browser.newContext({
          viewport: { width: 700, height: 800 },
          colorScheme: 'dark',
        });
        const tab = await context.newPage();
        await tab.goto(`${server.origin}${base}/${kind}-${w}x${h}.html`);
        await tab.evaluate(() => document.fonts.ready);
        measured[kind] = await tab.evaluate(read);
        await context.close();
      }
      const problems = [];
      const { clean, hostile: dirty } = measured;
      if (dirty.hostPadding === clean.hostPadding)
        problems.push('the hostile CSS did not reach the host');
      for (const key of [
        'background',
        'radius',
        'padding',
        'shadow',
        'fontFamily',
        'label',
        'caption',
        'body',
      ])
        if (clean[key] !== dirty[key])
          problems.push(`${key}: ${clean[key]} on a clean page, ${dirty[key]} on a hostile one`);
      if (dirty.width !== w || dirty.height !== h)
        problems.push(`the card is ${dirty.width}x${dirty.height}, not ${w}x${h}`);
      if (dirty.radius !== '28px') problems.push(`radius ${dirty.radius}, not 28px`);
      if (dirty.padding !== '20px') problems.push(`padding ${dirty.padding}, not 20px`);
      if (!dirty.shadow.includes('0px 18px 40px')) problems.push(`shadow ${dirty.shadow}`);
      if (dirty.background !== 'rgb(255, 255, 255)')
        problems.push(`background ${dirty.background}`);
      out.cases[`${w}x${h}`] = { clean, hostile: dirty, problems };
      out.problems.push(...problems.map((p) => `${w}x${h}: ${p}`));
    }
    return out;
  }, only);
  const controlWidths = [240, 260, 360];
  const controlsServer = await serveBuilt(
    await buildControls(),
    controlWidths.flatMap((w) => [
      { path: `/controls-clean-${w}.html`, html: controlsPage({ width: w }) },
      { path: `/controls-hostile-${w}.html`, html: controlsPage({ width: w, css: hostile }) },
    ]),
  );
  /** Reads what a page could change of the controls: box, font, colours and focus mark of every target. */
  const readControls = () => {
    const root = document.querySelector('controls-probe').shadowRoot;
    return [...root.querySelectorAll('button, a[href], input')]
      .filter((el) => !el.closest('[hidden]'))
      .map((el) => {
        const r = el.getBoundingClientRect();
        el.focus();
        const s = getComputedStyle(el);
        return [
          el.getAttribute('aria-label') || el.textContent.trim().slice(0, 16) || el.localName,
          Math.round(r.width),
          Math.round(r.height),
          s.fontFamily,
          s.fontStyle,
          s.fontWeight,
          s.letterSpacing,
          s.textTransform,
          s.color,
          s.backgroundColor,
          s.borderTopWidth,
          s.borderTopStyle,
          s.borderTopLeftRadius,
          s.outlineWidth,
          s.outlineStyle,
          s.outlineColor,
        ].join('|');
      });
  };
  try {
    for (const [name, record] of Object.entries(engines)) {
      const browser = await playwright[name].launch();
      record.controls = {};
      for (const w of controlWidths) {
        const read = {};
        for (const kind of ['clean', 'hostile']) {
          const context = await browser.newContext({
            viewport: { width: 700, height: 900 },
            colorScheme: 'dark',
          });
          const tab = await context.newPage();
          await tab.goto(`${controlsServer.origin}${base}/controls-${kind}-${w}.html`);
          await tab.evaluate(() => document.fonts.ready);
          await tab.keyboard.press('Shift');
          read[kind] = await tab.evaluate(readControls);
          await context.close();
        }
        const differ = read.clean.filter((row, i) => row !== read.hostile[i]);
        record.controls[w] = { targets: read.clean.length, differ };
        if (read.clean.length < 18)
          record.problems.push(`controls ${w}: only ${read.clean.length} targets found`);
        differ.forEach((row) =>
          record.problems.push(`controls ${w}: a hostile page changed ${row.split('|')[0]}`),
        );
      }
      await browser.close();
    }
  } finally {
    controlsServer.close();
  }

  /** Reads, for each widget of the set, the surface of its card and the box of its host. */
  const readSet = () =>
    [...document.querySelectorAll('[data-tag]')].map((host) => {
      const el = host.querySelector('*').shadowRoot.querySelector('.card');
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const label = el.querySelector('.label');
      return {
        tag: host.dataset.tag,
        background: s.backgroundColor,
        radius: s.borderTopLeftRadius,
        padding: s.padding,
        shadow: s.boxShadow,
        fontFamily: s.fontFamily,
        color: s.color,
        label: label ? getComputedStyle(label).textTransform : '',
        width: Math.round(r.width * 10) / 10,
        height: Math.round(r.height * 10) / 10,
      };
    });
  const setBuild = await buildSession(builtSetTags, 'hostile-set');
  const setItems = builtSetTags.map((tag) => ({ tag, attributes: setAttributes[tag] }));
  const setPage = (css) =>
    sessionPage(setItems, { width: 0, script: `${base}/embed/hostile-set.js` })
      .replace('width:0px', 'width:260px')
      .replace('</style>', `${css}</style>`);
  // a dark page of a colour of its own, so that a cut-out of a card is told apart from the card (US2.6, AC-04).
  const under = [32, 64, 128];
  const setServer = await serveBuilt(setBuild, [
    { path: '/set-clean.html', html: setPage('') },
    { path: '/set-hostile.html', html: setPage(hostile) },
    {
      path: '/set-cut.html',
      html: setPage(`body{background:rgb(${under.join(',')})!important}`),
    },
  ]);
  // days of three, four and seven digits at the narrow card: no number leaves its column or meets a colon (AC-06).
  const fitDates = ['2028-06-01', '2045-01-01', '9999-12-31'];
  const fitPage = (width) =>
    sessionPage(
      fitDates.map((to) => ({ tag: 'launch-countdown', attributes: { to } })),
      { width: 0, script: `${base}/embed/hostile-set.js` },
    )
      .replace('width:0px', `width:${width}px`)
      // the quantity of three and four digits stands between its two buttons and touches neither.
      .replace(
        '<script src',
        '<cart-chip qty="999" max="999" style="width:' +
          width +
          'px"></cart-chip><cart-chip qty="9999" max="9999" style="width:' +
          width +
          'px"></cart-chip><script src',
      );
  const fitWidths = [240, 260, 360];
  const fitServer = await serveBuilt(
    setBuild,
    fitWidths.map((w) => ({ path: `/fit-${w}.html`, html: fitPage(w) })),
  );
  // a point inside a cut-out of a card, from its top left corner, and the colour of the card there.
  const cutOuts = {
    'testimonial-card': [
      { at: [5, 250], card: [236, 231, 223], share: 1 },
      { at: [255, 250], card: [236, 231, 223], share: 1 },
    ],
    'launch-countdown': [
      { at: [16, 21], card: [11, 11, 11], share: 0.85 },
      { at: [16, 339], card: [11, 11, 11], share: 0.85 },
    ],
  };
  try {
    for (const [name, record] of Object.entries(engines)) {
      const browser = await playwright[name].launch();
      const measured = {};
      for (const kind of ['clean', 'hostile']) {
        const context = await browser.newContext({
          viewport: { width: 700, height: 900 },
          colorScheme: 'dark',
          reducedMotion: 'reduce',
        });
        // the two services answer from fixtures: no request leaves the machine (N08).
        await installFixtures(context);
        const tab = await context.newPage();
        await tab.goto(`${setServer.origin}${base}/set-${kind}.html`);
        await tab.evaluate(() => document.fonts.ready);
        measured[kind] = await tab.evaluate(readSet);
        await context.close();
      }
      record.set = {};
      measured.clean.forEach((clean, index) => {
        const dirty = measured.hostile[index];
        const differ = Object.keys(clean).filter((key) => clean[key] !== dirty[key]);
        record.set[clean.tag] = { clean, hostile: dirty, differ };
        differ.forEach((key) =>
          record.problems.push(
            `${clean.tag}: ${key} is ${clean[key]} on a clean page and ${dirty[key]} on a hostile one`,
          ),
        );
        if (dirty.width !== 260 || dirty.height !== 360)
          record.problems.push(`${clean.tag}: the card is ${dirty.width}x${dirty.height}`);
      });
      const context = await browser.newContext({
        viewport: { width: 700, height: 900 },
        reducedMotion: 'reduce',
      });
      await installFixtures(context);
      const tab = await context.newPage();
      await tab.goto(`${setServer.origin}${base}/set-cut.html`);
      await tab.evaluate(() => document.fonts.ready);
      record.cutOuts = {};
      for (const [tag, points] of Object.entries(cutOuts)) {
        if (!builtSetTags.includes(tag)) continue;
        const host = tab.locator(tag);
        await host.scrollIntoViewIfNeeded();
        const shot = PNG.sync.read(await host.screenshot({ scale: 'css' }));
        record.cutOuts[tag] = points.map(({ at: [x, y], card, share }) => {
          const i = (y * shot.width + x) * 4;
          const seen = [...shot.data.subarray(i, i + 3)];
          const wanted = card.map((c, n) => Math.round(under[n] * share + c * (1 - share)));
          if (seen.some((v, n) => Math.abs(v - wanted[n]) > 3))
            record.problems.push(`${tag}: the cut-out at ${x},${y} is ${seen}, not ${wanted}`);
          return { at: [x, y], seen, wanted };
        });
      }
      record.fit = {};
      for (const width of fitWidths) {
        await tab.goto(`${fitServer.origin}${base}/fit-${width}.html`);
        await tab.evaluate(() => document.fonts.ready);
        record.fit[width] = await tab.evaluate(() =>
          [...document.querySelectorAll('launch-countdown')].map((host) => {
            const parts = [...host.shadowRoot.querySelectorAll('.number, .colon')].map((el) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return { text: el.textContent, ink: range.getBoundingClientRect() };
            });
            const card = host.getBoundingClientRect();
            const touching = parts.filter(
              (part, i) => i > 0 && part.ink.left < parts[i - 1].ink.right - 0.5,
            ).length;
            const out = parts.filter(
              (part) => part.ink.left < card.left || part.ink.right > card.right,
            ).length;
            return { days: parts[0].text, touching, out };
          }),
        );
        record.fitCart ??= {};
        record.fitCart[width] = await tab.evaluate(() =>
          [...document.querySelectorAll('cart-chip')].map((host) => {
            const root = host.shadowRoot;
            const [less, more] = [...root.querySelectorAll('button')].map((b) =>
              b.getBoundingClientRect(),
            );
            const range = document.createRange();
            range.selectNodeContents(root.querySelector('output'));
            const ink = range.getBoundingClientRect();
            return {
              qty: root.querySelector('output').textContent,
              before: Math.round((ink.left - less.right) * 10) / 10,
              after: Math.round((more.left - ink.right) * 10) / 10,
            };
          }),
        );
        for (const { qty, before, after } of record.fitCart[width])
          if (before < 2 || after < 2)
            record.problems.push(
              `cart-chip: ${qty} at ${width}: ${before} and ${after} px of room`,
            );
        for (const { days, touching, out } of record.fit[width])
          if (touching || out)
            record.problems.push(
              `launch-countdown: ${days} days at ${width}: ${touching} touching, ${out} outside`,
            );
      }
      await context.close();
      await browser.close();
    }
  } finally {
    fitServer.close();
    setServer.close();
  }
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  const record = {
    ...(await stamp('hostile')),
    status: 'measured',
    story: 'US1.1, US1.2, US2.1, US2.2, US2.6',
    args: options,
    tags: [
      'shell-probe (the shell of a card with a placeholder body)',
      'controls-probe (the twelve control patterns, US1.2)',
      ...builtSetTags,
    ],
    engines,
    problems,
  };
  console.log(`hostile: ${problems.length} problems`);
  problems.slice(0, 40).forEach((p) => console.log(`  ${p}`));
  console.log(await writeRecord('hostile', record));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
}
