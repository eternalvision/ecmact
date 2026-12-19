import { defineClueBox } from '@site/widgets/clueBox';
import { defineCodeSheet } from '@site/widgets/codeSheet';
import { defineFeedLamp } from '@site/widgets/feedLamp';
import { defineFilmStrip } from '@site/widgets/filmStrip';
import { defineFretMap } from '@site/widgets/fretMap';
import { defineMailSlip } from '@site/widgets/mailSlip';
import { defineMorseKey } from '@site/widgets/morseKey';
import { defineMoonDial } from '@site/widgets/moonDial';
import { defineNowPlaying } from '@site/widgets/nowPlaying';
import { definePrintQuote } from '@site/widgets/printQuote';
import { defineProofClock } from '@site/widgets/proofClock';
import { defineRowCounter } from '@site/widgets/rowCounter';
import { defineWeatherStrip } from '@site/widgets/weatherStrip';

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
    ['now-playing', defineNowPlaying],
    ['film-strip', defineFilmStrip],
    ['weather-strip', defineWeatherStrip],
    ['code-sheet', defineCodeSheet],
    ['mail-slip', defineMailSlip],
  ];
  widgets.forEach(([name, define]) => {
    if (!customElements.get(name)) define();
  });
};
