import { base, buildEntry } from './lib.mjs';

/*
 * The pages of the deck scripts (US1.1): a placeholder widget made of the real shell of a card, the real fan and the
 * real stylesheets (`site.css` for the tokens of the stage, `deck.css` for the layout), bundled by the helper of
 * PL4. The placeholder holds a control for the tags of `withControl`, so that a Tab walk has stops inside a card and
 * a card with none is reached through its name link.
 */

/** The six tags of the fan, with the longest names of the set among them, which the link under a card must hold. */
export const sixTags = [
  'uptime-bar',
  'launch-countdown',
  'repo-pulse',
  'read-meter',
  'price-toggle',
  'slot-picker',
];

/** The tags that hold a control in the placeholder. */
export const withControl = ['launch-countdown', 'read-meter', 'slot-picker'];

const source = `
import '/src/styles/site.css';
import '/src/styles/deck.css';
import { defineWidget, tags } from 'ecmact';
import { Fan } from '/src/ui/fan.ts';
import { card, cardCss } from '/src/widgets/card.ts';
import { widgetCss } from '/src/widgets/kit.ts';

const { button, span } = tags;
const withControl = ${JSON.stringify(withControl)};
const params = new URLSearchParams(location.search);
const clicks = [];
window.__clicks = clicks;

const extra = \`
  .go { align-self: flex-end; box-sizing: border-box; width: 64px; min-height: 44px; margin-right: 6px; border: 2px solid currentColor; border-radius: 12px; background: none; color: inherit; font: inherit; cursor: pointer; }
  .go:focus-visible { outline: 3px solid var(--w-accent, #2f7a58); outline-offset: 2px; }
  .big { font-size: 40px; font-weight: 700; }
\`;

const define = (tag) => {
  if (customElements.get(tag)) return;
  defineWidget(
    tag,
    () =>
      card(
        tag,
        withControl.includes(tag)
          ? button({ class: 'go', type: 'button', onclick: () => clicks.push(tag) }, 'go')
          : span({ class: 'big' }, '42'),
        'a placeholder body',
      ),
    { css: widgetCss(cardCss + extra) },
  );
};
window.__define = define;

const list = params.get('tags')?.split(',') ?? [];
if (params.get('defined') !== '0') list.forEach(define);
document.getElementById('mount').append(Fan(list, 'Widgets'));
`;

/**
 * Builds the script of the deck page once.
 *
 * @returns {Promise<{dir: string, file: string, css: string}>} The build.
 */
export const buildDeck = () => buildEntry(source, 'deck');

/**
 * Makes the HTML of a deck page: the stylesheet and the script of the build, and the stage the fan goes into.
 *
 * @param {{theme?: string}} [options] - The theme of the page; the stage must look the same in both.
 * @returns {string} The HTML.
 */
export const deckPage = ({ theme } = {}) => `<!doctype html>
<html lang="en"${theme ? ` data-theme="${theme}"` : ''}><head><meta charset="utf-8"><title>deck</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${base}/embed/deck.css"></head>
<body><div class="deck-stage"><div id="mount"></div></div>
<script src="${base}/embed/deck.js"></script></body></html>`;
