import { base, buildEntry, session } from './lib.mjs';

/*
 * The session page of the stage (US1.4, PL30): a header of the height of the site's, the real stage of `ui/stage.ts`
 * with `site.css` and `deck.css`, and a list under it at `#list`. The query sets what stands on the stage:
 * `n` plain boxes (elements that are not defined), `fixtures=1` puts the four fixture elements first, `grounds=1`
 * puts a card of the darkest and one of the lightest ground before them, `tiles=1` makes
 * two of the slots tiles, `switch=k` gives the first k slots a switch, `defined=0` leaves the fixtures undefined
 * until `window.__define()`.
 */

const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
import { fixtures, grounds, groundElements } from '${session}/build/fixtures/stageElements.js';

const params = new URLSearchParams(location.search);
const count = Number(params.get('n') ?? 28);
const switches = Number(params.get('switch') ?? 0);
const names = params.get('fixtures') === '1' ? Object.keys(fixtures) : [];
if (params.get('grounds') === '1') {
  names.unshift(...Object.keys(grounds));
  Object.entries(groundElements).forEach(([tag, element]) => customElements.define(tag, element));
}
const tiles = { 1: { 4: 'liquid', 5: 'editorial' }, list: { 2: 'editorial' } }[params.get('tiles')] ?? {};

window.__define = () => Object.entries(fixtures).forEach(([tag, element]) => {
  if (!customElements.get(tag)) customElements.define(tag, element);
});
if (params.get('defined') !== '0') window.__define();

const choice = () => {
  const group = document.createElement('div');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Live or code');
  group.style.cssText = 'display:flex;gap:4px';
  ['Live', 'Code'].forEach((text) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.style.cssText = 'min-width:64px;min-height:44px';
    group.append(button);
  });
  return group;
};

const slots = Array.from({ length: count }, (_, index) => {
  const tag = names[index] ?? 'x-box-' + (index + 1);
  return {
    tag,
    element: document.createElement(tag),
    background: grounds[tag] ?? '#ffffff',
    tile: tiles[index],
    switch: index < switches ? choice() : undefined,
  };
});

// \`stage=0\` draws the text of the hero and the cards alone, the baseline of the cost (AC-14).
if (params.get('stage') === '0') {
  const plain = document.getElementById('mount');
  plain.innerHTML = '<h1>Twenty-eight widgets.</h1><p>Every card is live.</p>';
  slots.forEach(({ tag }) => plain.append(Object.assign(document.createElement('div'), { textContent: tag })));
} else document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets',
  headline: ['Twenty-eight widgets.', 'Pick one up.'],
  lead: 'Every card is live. Pick one up and put it where you like, drag the paper to look around.',
  columnLead: 'Every card is live. Scroll through them.',
  chip: '↓ the same twenty-eight as a list',
  listHref: '#list',
  listName: 'Twenty-eight widgets',
  toolbar: 'Stage',
  hold: 'Hold still',
  tidy: 'Tidy up',
  replay: 'Replay',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  grip: (tag) => 'Move ' + tag + ' with the arrow keys',
  moved: (tag, direction) => tag + ' moved ' + direction,
  edge: (tag) => tag + ' is at the edge of the field',
}));
`;

/**
 * Builds the script of the session stage once.
 *
 * @returns {Promise<{dir: string, file: string, css: string}>} The build.
 */
export const buildDeck = () => buildEntry(source, 'deck');

/**
 * Builds the script of a session stage that holds the real widgets of the new set (US2.1): the stage of `ui/stage.ts`
 * with one slot for every tag, the widget defined, its attributes from `setAttributes` and its ground from the row.
 *
 * @param {string[]} tags - The tags of the widgets.
 * @param {Record<string, Record<string, string>>} attributes - The attributes by tag.
 * @param {Record<string, string>} grounds - The ground of the card by tag.
 * @returns {Promise<{dir: string, file: string, css: string}>} The build.
 */
export const buildDeckSet = async (tags, attributes, grounds) => {
  const { names } = await import('./lists.mjs');
  const imports = tags.map(
    (tag) => `import { ${names(tag).define} } from '/src/widgets/${names(tag).file}.ts';`,
  );
  const body = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { Stage } from '/src/ui/stage.ts';
${imports.join('\n')}
${tags.map((tag) => `${names(tag).define}();`).join('\n')}
const attributes = ${JSON.stringify(attributes)};
const grounds = ${JSON.stringify(grounds)};
const slots = ${JSON.stringify(tags)}.map((tag) => {
  const element = document.createElement(tag);
  Object.entries(attributes[tag] ?? {}).forEach(([k, v]) => element.setAttribute(k, v));
  return { tag, element, background: grounds[tag] ?? '#ffffff' };
});
document.getElementById('mount').append(Stage(slots, {
  crumb: 'ecmact / widgets', headline: ['Widgets.', 'Pick one up.'], lead: 'Pick one up.', columnLead: 'Scroll.',
  chip: 'list', listHref: '#list', listName: 'Widgets', toolbar: 'Stage', hold: 'Hold still', tidy: 'Tidy up',
  replay: 'Replay', zoomOut: 'Zoom out', zoomIn: 'Zoom in',
  grip: (tag) => 'Move ' + tag + ' with the arrow keys',
  moved: (tag, direction) => tag + ' moved ' + direction,
  edge: (tag) => tag + ' is at the edge of the field',
}));
`;
  return buildEntry(body, 'deck');
};

/** The HTML of the session stage. */
export const deckPage = () => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>stage</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${base}/embed/deck.css">
<style>body{margin:0}.bar{height:76px;background:#17120c;color:#c6ad88;display:flex;align-items:center;padding:0 24px}
#list{min-height:1400px;padding:24px}</style></head>
<body><header class="bar">header of the site, 76 px</header><div id="mount"></div>
<section id="list"><h2>The list</h2><a href="#x">a link after the stage</a></section>
<script src="${base}/embed/deck.js"></script></body></html>`;

/**
 * Builds the script of the session page of the builder (US6.1, AC-09): `DeckPage` of `ui/deckPage.ts` with the rows,
 * the texts and the twenty-eight widgets of the new set, as the gallery will call it. `?lang=ru` gives the Russian
 * page. The gallery clip is given to `audio-clip` here, which the gallery gets in US6.2.
 *
 * @returns {Promise<{dir: string, file: string, css: string}>} The build.
 */
export const buildDeckPage = async () => {
  const { names, setTags } = await import('./lists.mjs');
  const imports = setTags.map(
    (tag) => `import { ${names(tag).define} } from '/src/widgets/${names(tag).file}.ts';`,
  );
  return buildEntry(
    `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { messages } from '/src/content/messages.ts';
import { retiredTags, widgetSet } from '/src/content/widgetSet.ts';
import { galleryClip } from '/src/lib/paths.ts';
import { DeckPage } from '/src/ui/deckPage.ts';
import { longestAddress } from '/src/widgets/qrShare.ts';
${imports.join('\n')}
${setTags.map((tag) => `${names(tag).define}();`).join('\n')}

const lang = new URLSearchParams(location.search).get('lang') === 'ru' ? 'ru' : 'en';
document.documentElement.lang = lang;
const page = DeckPage({
  // the clip of the gallery instance is given to the row here.
  rows: widgetSet.map((row) =>
    row.tag === 'audio-clip' ? { ...row, gallery: { ...row.gallery, src: galleryClip() } } : row,
  ),
  retired: retiredTags,
  copy: messages[lang].deck,
  visit: { now: Date.now(), address: location.origin + location.pathname },
  longestAddress,
});
document.getElementById('mount').append(page);
`,
    'deck',
  );
};

/** The HTML of the session page of the builder, under a bar of the height of the header of the site. */
export const fullPage = () => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>gallery</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${base}/embed/deck.css">
<style>body{margin:0}.bar{height:76px;background:#17120c;color:#c6ad88;display:flex;align-items:center;padding:0 24px}</style>
</head><body><header class="bar">header of the site, 76 px</header><div id="mount"></div>
<script src="${base}/embed/deck.js"></script></body></html>`;
