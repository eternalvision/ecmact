import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { fontFamily, money, plain, svg, useFonts, widgetCss } from '@site/widgets/kit';
import { createFeed, netWords, origins, requestJson, type Feed } from '@site/widgets/net';

const { b, button, div, em, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 21.25rem;
    font-family: var(--w-font, '${fontFamily('barlow')}', 'Barlow', system-ui, sans-serif);
  }
  .stage {
    --ice: var(--w-accent, #8ee3ff);
    --rose: var(--w-down, #ff8fa3);
    --mute: #c3cae8;
    box-sizing: border-box;
    position: relative;
    padding: 0;
    border-radius: 12px;
    background:
      radial-gradient(160px 120px at 12% 8%, #2b3fd6aa, transparent 70%),
      radial-gradient(180px 140px at 95% 70%, #0fa3b188, transparent 70%),
      var(--w-bg, #070c1f);
    color: var(--w-fg, #e8edff);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    font-variant-numeric: tabular-nums;
  }
  .glass {
    padding: 18px 20px;
    overflow: hidden;
    border-radius: 12px;
    border: 1px solid #c8d4ff22;
    background: linear-gradient(180deg, #a0b4ff14, #a0b4ff08);
    box-shadow: inset 0 1px 0 #ffffff18, 0 24px 48px -24px #000c;
    backdrop-filter: blur(18px) saturate(140%);
  }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .pair { display: flex; align-items: center; gap: 10px; font-weight: 600; }
  .pair em { display: block; font: 500 12px/1.2 '${fontFamily('barlow-semi-condensed')}', 'Barlow Semi Condensed', system-ui, sans-serif; font-style: normal; letter-spacing: 0.06em; color: var(--mute); }
  .coin { display: grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 8px; background: #f7931a; color: #1a1206; font-size: 16px; font-weight: 600; }
  .chg { padding: 4px 9px; border-radius: 8px; font: 600 13px/1 '${fontFamily('barlow-semi-condensed')}', 'Barlow Semi Condensed', system-ui, sans-serif; }
  .chg.up { color: var(--ice); background: #8ee3ff1a; }
  .chg.down { color: var(--rose); background: #ff8fa31a; }
  .px { margin-top: 14px; font: 500 38px/1 '${fontFamily('barlow-semi-condensed')}', 'Barlow Semi Condensed', system-ui, sans-serif; letter-spacing: -0.01em; overflow-wrap: anywhere; }
  .plot { display: block; width: calc(100% + 38px); height: auto; margin: 6px -19px 0; }
  .open { stroke: #c8d4ff40; stroke-width: 1; stroke-dasharray: 2 5; }
  .line { fill: none; stroke: var(--ice); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; filter: drop-shadow(0 0 6px #8ee3ff88); }
  .area { fill: url(#fill); }
  .pen { fill: #fff; }
  .halo { fill: #8ee3ff33; }
  .range { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; margin-top: 6px; padding: 3px; border-radius: 10px; border: 1px solid #c8d4ff14; background: #00000040; }
  .range button { padding: 9px 0; border: 0; border-radius: 7px; background: none; color: var(--mute); font: 600 13px/1 '${fontFamily('barlow-semi-condensed')}', 'Barlow Semi Condensed', system-ui, sans-serif; letter-spacing: 0.04em; cursor: pointer; }
  .range button[aria-pressed='true'] { background: #c8d4ff1f; color: var(--w-fg, #e8edff); box-shadow: inset 0 1px 0 #ffffff1c; }
  button:focus-visible { outline: 2px solid var(--ice); outline-offset: 1px; }
  .foot { display: flex; justify-content: space-between; gap: 8px; margin-top: 14px; font-size: 13px; }
  .src { margin-top: 4px; font-size: 12px; color: var(--mute); }
  .flag { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 8px; font-size: 12px; color: var(--mute); }
  .flag b { padding: 2px 8px; border-radius: 6px; background: #c8d4ff1a; color: var(--w-fg, #e8edff); font-weight: 600; }
  .retry { padding: 6px 10px; border: 1px solid #c8d4ff40; border-radius: 8px; background: none; color: var(--w-fg, #e8edff); font: inherit; font-weight: 600; cursor: pointer; }
  @media (prefers-reduced-motion: no-preference) {
    .line { stroke-dasharray: 1; animation: draw 1.6s cubic-bezier(0.6, 0, 0.2, 1) both; }
    .area { animation: fade 1.6s ease both; }
    .pen, .halo { animation: fade 0.4s 1.5s ease both; }
    @keyframes draw { from { stroke-dashoffset: 1; } }
    @keyframes fade { from { opacity: 0; } }
  }
`;

/** The ranges that the tabs offer, in order: how many candles, and how long each lasts, in seconds. */
const ranges = {
  '1D': { granularity: 900, count: 96 },
  '1W': { granularity: 3600, count: 168 },
  '1M': { granularity: 21600, count: 120 },
  '3M': { granularity: 86400, count: 90 },
} as const;

/** The name of a range. */
export type Range = keyof typeof ranges;

/** The names of the ranges, in the order of the tabs. */
const rangeNames = Object.keys(ranges) as Range[];

/** The product that is shown when the attribute is missing or is not a pair of codes. */
const defaultProduct = 'BTC-USD';

/** What the candles of a range say: the closing prices, oldest first. */
export interface Series {
  /** The closing prices. */
  prices: number[];
}

/**
 * Reads the attribute `product`: two codes of letters and digits with a hyphen. Anything else is the default, so
 * that no text of the page reaches the address of a request.
 *
 * @param value - The attribute.
 * @returns The product.
 */
export const readProduct = (value: string) => {
  const product = value.trim().toUpperCase();
  return /^[A-Z0-9]{2,10}-[A-Z0-9]{2,10}$/.test(product) ? product : defaultProduct;
};

/**
 * Reads the attribute `range`: one of the tabs. Anything else is the first tab.
 *
 * @param value - The attribute.
 * @returns The range.
 */
export const readRange = (value: string): Range => {
  const name = value.trim().toUpperCase();
  return rangeNames.find((range) => range === name) ?? '1D';
};

/**
 * Checks the answer of the service and keeps what the chart draws (N05): rows of numbers, each with a time and a
 * closing price. Anything else is not an answer.
 *
 * @param raw - The parsed JSON.
 * @param count - How many candles the chart shows, at most.
 * @returns The series, or `undefined` for a shape that does not fit.
 */
export const parseCandles = (raw: unknown, count: number): Series | undefined => {
  if (!Array.isArray(raw)) return undefined;
  const rows: [number, number][] = [];
  for (const row of raw as unknown[]) {
    if (!Array.isArray(row)) return undefined;
    const time = row[0] as unknown;
    const close = row[4] as unknown;
    if (
      typeof time !== 'number' ||
      typeof close !== 'number' ||
      !Number.isFinite(time) ||
      !Number.isFinite(close) ||
      close <= 0
    ) {
      return undefined;
    }
    rows.push([time, close]);
  }
  if (rows.length < 2) return undefined;
  const newest = rows
    .sort((a, b) => b[0] - a[0])
    .slice(0, count)
    .reverse();
  return { prices: newest.map((row) => row[1]) };
};

/**
 * Makes the same sample walk for a range on every load, so that the sample state never changes under the eye.
 *
 * @param count - How many points.
 * @returns The prices.
 */
export const sampleSeries = (count: number) => {
  let seed = 11;
  let price = 95480;
  return Array.from({ length: count }, () => {
    seed = (seed * 9301 + 49297) % 233280;
    price += (seed / 233280 - 0.46) * 260;
    return price;
  });
};

const width = 340;
const height = 150;

/**
 * Draws the line of a series, its area, the level of the first price and the pen at the end of the line.
 *
 * @param prices - The prices.
 * @returns The SVG element.
 */
export const plot = (prices: number[]) => {
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  /**
   * Finds the place of a point along the line.
   *
   * @param index - The index of the price.
   * @returns The horizontal place.
   */
  const x = (index: number) => (index / (prices.length - 1)) * (width - 24);
  /**
   * Finds the height of a price.
   *
   * @param price - The price.
   * @returns The vertical place.
   */
  const y = (price: number) => 18 + (1 - (price - low) / (high - low || 1)) * (height - 40);
  const line = `M${prices.map((price, index) => `${x(index).toFixed(1)},${y(price).toFixed(1)}`).join('L')}`;
  const endX = x(prices.length - 1).toFixed(1);
  const endY = y(prices.at(-1) as number).toFixed(1);
  const openY = y(prices[0] as number).toFixed(1);
  return svg(
    'svg',
    { class: 'plot', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' },
    svg(
      'defs',
      {},
      svg(
        'linearGradient',
        { id: 'fill', x1: '0', y1: '0', x2: '0', y2: '1' },
        svg('stop', { offset: '0', 'stop-color': '#8ee3ff', 'stop-opacity': '0.28' }),
        svg('stop', { offset: '1', 'stop-color': '#8ee3ff', 'stop-opacity': '0' }),
      ),
    ),
    svg('line', { class: 'open', x1: '0', x2: String(width), y1: openY, y2: openY }),
    svg('path', { class: 'area', d: `${line}L${endX},${height}L0,${height}Z` }),
    svg('path', { class: 'line', d: line, pathLength: '1' }),
    svg('circle', { class: 'halo', cx: endX, cy: endY, r: '9' }),
    svg('circle', { class: 'pen', cx: endX, cy: endY, r: '3.5' }),
  );
};

/**
 * Registers `<market-chart>`: the price of a product over a day, a week, a month or three months, drawn as a line
 * on a night glass panel. It shows a sample from the first frame, asks the candles of Coinbase Exchange once when it
 * comes near the window (and once for each other range the visitor picks), and replaces the sample when a whole,
 * valid answer arrives. When the service cannot be reached it keeps the sample, says so, and offers "Try again". It
 * never asks again by itself, sends no cookie and no referrer, and keeps nothing of an answer.
 * Attributes: `product` (two codes joined by a hyphen, default `BTC-USD`; anything else is the default), `range`
 * (the first range shown: `1D`, `1W`, `1M` or `3M`, default `1D`).
 * Event: `range-change` with `{ range }`, when the visitor picks a range.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the line), `--w-down` (a fall), `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineMarketChart = () =>
  defineWidget(
    'market-chart',
    ({ host, props, emit }) => {
      useFonts(['barlow', 'barlow-semi-condensed']);
      const picked = signal<Range>('1D');
      effect(() => {
        const range = readRange(props.range);
        untracked(() => {
          picked.value = range;
        });
      });
      const feeds = new Map<string, Feed<Series>>();
      // Set by the effect below, which runs before anything reads it.
      const current = signal<Feed<Series>>(undefined as unknown as Feed<Series>);
      effect(() => {
        const product = readProduct(props.product);
        const range = picked.value;
        const key = `${product}/${range}`;
        untracked(() => {
          let feed = feeds.get(key);
          if (!feed) {
            const { granularity, count } = ranges[range];
            const address = `${origins.market}/products/${product}/candles?granularity=${granularity}`;
            feed = createFeed(host, (signal) =>
              requestJson(address, (raw) => parseCandles(raw, count), signal),
            );
            feeds.set(key, feed);
          }
          // Only the feed that is shown asks: the one before it stops, and asks again when it is shown again.
          if (current.value !== feed) {
            current.value?.stop();
            current.value = feed;
          }
          feed.start();
        });
      });
      effect(() => () => {
        feeds.forEach((feed) => {
          feed.stop();
        });
        feeds.clear();
      });
      const words = netWords();
      const codes = computed(() => readProduct(props.product).split('-') as [string, string]);
      const state = computed(() => current.value.state.value);
      const series = computed(() => {
        const live = current.value.data.value;
        return state.value === 'live' && live
          ? live.prices
          : sampleSeries(ranges[picked.value].count);
      });
      const last = computed(() => series.value.at(-1) as number);
      const change = computed(() => {
        const prices = series.value;
        return (((prices.at(-1) as number) - (prices[0] as number)) / (prices[0] as number)) * 100;
      });
      const rises = computed(() => change.value >= 0);
      const updated = computed(() =>
        new Date(current.value.at.value as number).toLocaleTimeString(
          document.documentElement.lang || 'en',
          { hour: '2-digit', minute: '2-digit' },
        ),
      );
      /**
       * Picks a range and says so.
       *
       * @param range - The range.
       */
      const pick = (range: Range) => {
        if (range === picked.value) return;
        picked.value = range;
        emit('range-change', { range });
      };
      /**
       * Makes the handler of the tab of a range.
       *
       * @param range - The range.
       * @returns The handler.
       */
      const chooser = (range: Range) => () => {
        pick(range);
      };
      /**
       * Makes the tab of a range.
       *
       * @param range - The range.
       * @returns The button.
       */
      const tab = (range: Range) =>
        button(
          {
            type: 'button',
            'aria-pressed': computed(() => String(picked.value === range)),
            onclick: chooser(range),
          },
          range,
        );
      const changeClass = computed(() => (rises.value ? 'chg up' : 'chg down'));
      const changeText = computed(
        () => `${rises.value ? '+' : '−'}${plain(Math.abs(change.value), 2)}%`,
      );
      const priceText = computed(() => money(last.value, codes.value[1], 2));
      /**
       * Asks again, after a failure.
       *
       * @param event The click on the retry button.
       */
      const again = (event: Event) => {
        // The button is replaced by the new state, so the focus moves to the line that holds it first.
        ((event.currentTarget as Element).closest('.flag') as HTMLElement).focus();
        current.value.retry();
      };

      return div(
        { class: 'stage' },
        div(
          { class: 'glass' },
          div(
            { class: 'top' },
            div(
              { class: 'pair' },
              span({ class: 'coin', 'aria-hidden': 'true' }, () =>
                codes.value[0] === 'BTC' ? '₿' : codes.value[0].slice(0, 1),
              ),
              span(
                () => (codes.value[0] === 'BTC' ? 'Bitcoin' : codes.value[0]),
                ' ',
                em(() => codes.value.join(' / ')),
              ),
            ),
            span({ class: changeClass }, changeText),
          ),
          div({ class: 'px' }, priceText),
          () => plot(series.value),
          div({ class: 'range', role: 'group', 'aria-label': 'Range' }, ...rangeNames.map(tab)),
          div(
            { class: 'foot' },
            span(() => `Low ${money(Math.min(...series.value), codes.value[1], 0)}`),
            span(() => `High ${money(Math.max(...series.value), codes.value[1], 0)}`),
          ),
          div({ class: 'src' }, () =>
            state.value === 'live'
              ? `Coinbase Exchange, updated ${updated.value}`
              : 'Coinbase Exchange',
          ),
          div(
            {
              class: 'flag',
              role: 'status',
              tabindex: -1,
            },
            () =>
              state.value !== 'live' && [
                b(words.sample),
                state.value === 'unavailable' && [
                  span(words.unavailable),
                  button({ type: 'button', class: 'retry', onclick: again }, words.retry),
                ],
              ],
          ),
        ),
      );
    },
    { attributes: { product: defaultProduct, range: '1D' }, css: widgetCss(css) },
  );
