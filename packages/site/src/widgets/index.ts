import { defineBlogRoll } from '@site/widgets/blogRoll';
import { defineClueBox } from '@site/widgets/clueBox';
import { defineFeedLamp } from '@site/widgets/feedLamp';
import { defineFretMap } from '@site/widgets/fretMap';
import { defineLinkTree } from '@site/widgets/linkTree';
import { defineMorseKey } from '@site/widgets/morseKey';
import { defineMoonDial } from '@site/widgets/moonDial';
import { defineNameBadge } from '@site/widgets/nameBadge';
import { defineNewsWire } from '@site/widgets/newsWire';
import { definePrintQuote } from '@site/widgets/printQuote';
import { defineProofClock } from '@site/widgets/proofClock';
import { defineRowCounter } from '@site/widgets/rowCounter';

/**
 * Registers every widget of the gallery, each once. The script that host pages load calls it; calling it again
 * does nothing.
 */
export const defineAll = () => {
  const widgets: [string, () => unknown][] = [
    ['print-quote', definePrintQuote],
    ['moon-dial', defineMoonDial],
    ['proof-clock', defineProofClock],
    ['row-counter', defineRowCounter],
    ['feed-lamp', defineFeedLamp],
    ['morse-key', defineMorseKey],
    ['fret-map', defineFretMap],
    ['clue-box', defineClueBox],
    ['blog-roll', defineBlogRoll],
    ['news-wire', defineNewsWire],
    ['name-badge', defineNameBadge],
    ['link-tree', defineLinkTree],
  ];
  widgets.forEach(([name, define]) => {
    if (!customElements.get(name)) define();
  });
};
