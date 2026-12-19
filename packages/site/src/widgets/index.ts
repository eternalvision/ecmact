import { defineBlogRoll } from '@site/widgets/blogRoll';
import { defineClueBox } from '@site/widgets/clueBox';
import { defineCodeSheet } from '@site/widgets/codeSheet';
import { defineFeedLamp } from '@site/widgets/feedLamp';
import { defineFilmStrip } from '@site/widgets/filmStrip';
import { defineFretMap } from '@site/widgets/fretMap';
import { defineLinkTree } from '@site/widgets/linkTree';
import { defineMarketChart } from '@site/widgets/marketChart';
import { defineMailSlip } from '@site/widgets/mailSlip';
import { defineMorseKey } from '@site/widgets/morseKey';
import { defineMoonDial } from '@site/widgets/moonDial';
import { defineNameBadge } from '@site/widgets/nameBadge';
import { defineNewsWire } from '@site/widgets/newsWire';
import { definePrintQuote } from '@site/widgets/printQuote';
import { defineProofClock } from '@site/widgets/proofClock';
import { defineNowPlaying } from '@site/widgets/nowPlaying';
import { definePinPad } from '@site/widgets/pinPad';
import { defineProjectCard } from '@site/widgets/projectCard';
import { defineRateSwap } from '@site/widgets/rateSwap';
import { defineRowCounter } from '@site/widgets/rowCounter';
import { defineSkyFeed } from '@site/widgets/skyFeed';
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
    ['blog-roll', defineBlogRoll],
    ['news-wire', defineNewsWire],
    ['name-badge', defineNameBadge],
    ['link-tree', defineLinkTree],
    ['market-chart', defineMarketChart],
    ['sky-feed', defineSkyFeed],
    ['rate-swap', defineRateSwap],
    ['project-card', defineProjectCard],
    ['pin-pad', definePinPad],
    ['weather-strip', defineWeatherStrip],
    ['code-sheet', defineCodeSheet],
    ['mail-slip', defineMailSlip],
    ['now-playing', defineNowPlaying],
    ['film-strip', defineFilmStrip],
  ];
  widgets.forEach(([name, define]) => {
    if (!customElements.get(name)) define();
  });
};
