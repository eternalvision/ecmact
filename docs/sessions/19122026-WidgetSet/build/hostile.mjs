import { args, base, buildEntry, eachEngine, serveBuilt, stamp, writeRecord } from './lib.mjs';
import { engineNames } from './lists.mjs';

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
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  const record = {
    ...(await stamp('hostile')),
    status: 'measured',
    story: 'US1.1',
    args: options,
    tags: ['shell-probe (the shell of a card with a placeholder body)'],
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
