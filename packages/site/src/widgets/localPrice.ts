import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss } from '@site/widgets/controls';
import { sharedWordAttributes, sharedWords } from '@site/widgets/hostData';
import {
  currencySign,
  fontFamily,
  money,
  plain,
  readNumber,
  useFonts,
  widgetCss,
} from '@site/widgets/kit';
import { createFeed, origins, requestJson, type Feed } from '@site/widgets/net';
import { say, wordAttributes } from '@site/widgets/words';

const { div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'local-price',
  'local-text': '≈ {amount} {symbol} where you are',
  note: 'rate of the day, cached',
  'rate-name': 'Rate of {date}: 1 {from} is {rate} {to}',
};

/** The price of the template, used when `amount` is absent or is not a number from 0 up. */
const templateAmount = 49;

/** The currency of the price when `currency` is absent or is not one that the service offers. */
const templateCurrency = 'EUR';

/** The largest amount that the widget shows, so that no result passes what a number can hold. */
const mostAmount = 1e12;

/** The currencies that the service offers (the list of `/v1/currencies`, read on 22 December 2026). */
export const offered = [
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'CZK',
  'DKK',
  'EUR',
  'GBP',
  'HKD',
  'HUF',
  'IDR',
  'ILS',
  'INR',
  'ISK',
  'JPY',
  'KRW',
  'MXN',
  'MYR',
  'NOK',
  'NZD',
  'PHP',
  'PLN',
  'RON',
  'SEK',
  'SGD',
  'THB',
  'TRY',
  'USD',
  'ZAR',
];

/**
 * The currency of a region, by its code of two letters (N05): the regions of the currencies that the service offers.
 * A region that is not in the table has no currency here, and the line is not shown.
 */
export const regionCurrency: Record<string, string> = {
  AU: 'AUD',
  AT: 'EUR',
  BE: 'EUR',
  BG: 'EUR',
  BR: 'BRL',
  CA: 'CAD',
  CH: 'CHF',
  CN: 'CNY',
  CY: 'EUR',
  CZ: 'CZK',
  DE: 'EUR',
  DK: 'DKK',
  EE: 'EUR',
  ES: 'EUR',
  FI: 'EUR',
  FR: 'EUR',
  GB: 'GBP',
  GR: 'EUR',
  HK: 'HKD',
  HR: 'EUR',
  HU: 'HUF',
  ID: 'IDR',
  IE: 'EUR',
  IL: 'ILS',
  IN: 'INR',
  IS: 'ISK',
  IT: 'EUR',
  JP: 'JPY',
  KR: 'KRW',
  LT: 'EUR',
  LU: 'EUR',
  LV: 'EUR',
  MT: 'EUR',
  MX: 'MXN',
  MY: 'MYR',
  NL: 'EUR',
  NO: 'NOK',
  NZ: 'NZD',
  PH: 'PHP',
  PL: 'PLN',
  PT: 'EUR',
  RO: 'RON',
  SE: 'SEK',
  SG: 'SGD',
  SI: 'EUR',
  SK: 'EUR',
  TH: 'THB',
  TR: 'TRY',
  US: 'USD',
  ZA: 'ZAR',
};

/** A reference rate, as the widget uses it. */
export interface Rate {
  /** How many units of the second currency one unit of the first is worth. */
  rate: number;
  /** The day of the rate, `YYYY-MM-DD`. */
  date: string;
}

/**
 * Reads the currency of a region from the language of the browser (N05): the region that the tag itself names, as in
 * `cs-CZ`. A tag with no region, as `en`, or with a region that is not in the table has none; the browser is never
 * asked to guess a region.
 *
 * @param tag - The language tag, such as `navigator.language`.
 * @returns The currency, or `undefined`.
 */
export const regionOf = (tag: string) => {
  try {
    const region = new Intl.Locale(tag).region;
    return region === undefined ? undefined : regionCurrency[region];
  } catch {
    return undefined;
  }
};

/**
 * Chooses the currency that the line converts to (N05): `to` when it is one the service offers, else the currency of
 * the region of the browser. The same currency as the price, and a currency that the service does not offer, give none.
 *
 * @param from - The currency of the price.
 * @param to - The value of `to`.
 * @param tag - The language of the browser.
 * @returns The currency, or `undefined` when the line is not shown.
 */
export const targetOf = (from: string, to: string, tag: string) => {
  const asked = to.trim().toUpperCase();
  const chosen = asked === '' ? regionOf(tag) : asked;
  if (chosen === undefined || !offered.includes(chosen) || !offered.includes(from))
    return undefined;
  return chosen === from ? undefined : chosen;
};

/**
 * Reads the attribute `currency`: any well-formed code of three letters, so that a price in a currency the service does
 * not offer is still shown as it was given (D138); anything malformed is the template.
 *
 * @param value - The value of the attribute.
 * @returns The code.
 */
export const readCurrency = (value: string) => {
  const code = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : templateCurrency;
};

/**
 * Checks the answer of the service and keeps the rate and its day (N05): the base is the one asked, the day is a
 * date, and the rate for the currency is a number above 0. Nothing else of the answer is read.
 *
 * @param raw - The parsed JSON.
 * @param from - The base that was asked.
 * @param to - The currency that was asked.
 * @returns The rate, or `undefined` for a shape that does not fit.
 */
export const parseRate = (raw: unknown, from: string, to: string): Rate | undefined => {
  const answer = raw as { base?: unknown; date?: unknown; rates?: unknown } | null;
  const rates = answer?.rates as Record<string, unknown> | null | undefined;
  const rate =
    rates && typeof rates === 'object' && Object.hasOwn(rates, to) ? rates[to] : undefined;
  if (answer?.base !== from || typeof answer.date !== 'string') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(answer.date) || Number.isNaN(Date.parse(answer.date)))
    return undefined;
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
    ? { rate, date: answer.date }
    : undefined;
};

/**
 * Writes the day of a rate the way the language of the page writes dates.
 *
 * @param date - The day, `YYYY-MM-DD`.
 * @returns The text.
 */
const dayText = (date: string) => {
  const language = document.documentElement.lang || 'en';
  try {
    return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(
      new Date(date),
    );
  } catch {
    return date;
  }
};

/**
 * Limits the decimals that were asked for to what the currency itself writes (the yen has none).
 *
 * @param wanted - The decimals asked for.
 * @param currency - The code of the currency.
 * @returns The number of decimals.
 */
const digitsFor = (wanted: number, currency: string) =>
  // a code of three letters never makes `Intl` throw, and `from` and `to` are always such a code.
  Math.min(
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits as number,
    wanted,
  );

const face = `var(--w-font, '${fontFamily('bricolage-grotesque')}', 'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif)`;

const css = `
  .card { gap: 8px; padding: 26px; border-radius: var(--w-radius, 48px); background: var(--w-bg, #DCD6FF); color: var(--w-fg, #1B1442); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; }
  .label { font-size: 15px; font-weight: 500; line-height: normal; letter-spacing: 0; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .coins { display: flex; flex: none; align-items: center; }
  .coins { --coin: 92px; }
  .coins.small { --coin: 56px; }
  .coin { box-sizing: border-box; display: grid; flex: none; place-items: center; width: var(--coin); height: var(--coin); border-radius: 50%; font-weight: 800; line-height: 1; white-space: nowrap; }
  .coin.s1 { font-size: calc(var(--coin) * 0.413); }
  .coin.s2 { font-size: calc(var(--coin) * 0.326); }
  .coin.s3 { font-size: calc(var(--coin) * 0.239); }
  .coin.s4 { font-size: calc(var(--coin) * 0.196); }
  .coin.lead { background: var(--w-fg, #1B1442); color: var(--w-bg, #DCD6FF); }
  .coins.duo .coin.lead.s2, .coins.duo .coin.lead.s3, .coins.duo .coin.lead.s4 { padding-inline-end: calc(var(--coin) * 0.35); }
  .coin.tail { margin-inline-start: calc(var(--coin) * -0.283); background: var(--w-accent, #FF8A5C); color: var(--w-fg, #1B1442); box-shadow: -6px 0 0 var(--w-bg, #DCD6FF); }
  .block { flex: none; min-width: 0; }
  .price { max-width: 100%; font-family: var(--w-display, ${face}); font-size: 60px; font-weight: 800; line-height: 0.9; letter-spacing: -0.05em; overflow-wrap: anywhere; }
  .price.mid { font-size: 40px; }
  .price.long { font-size: 26px; padding: 4px 2px; margin: -4px -2px; }
  .local { margin: 8px 0 0; font-size: 17px; font-weight: 500; line-height: 1.25; }
  .caption { flex: none; margin: 0; font-size: 14px; font-weight: 400; line-height: normal; opacity: 1; }
  .slot { display: contents; }
  .again { align-self: flex-start; max-width: 100%; }
  .again .c-btn { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; max-width: 100%; text-align: center; padding-block: 10px; line-height: 1.2; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<local-price>`: a card with an own look that shows a price and, under it, the same price in the currency
 * of the visitor at the reference rate of the day. The price is there from the first frame; the converted line is
 * added only with a real rate, with the day of the rate in its text, and the event `convert` is sent with it. There is
 * no sample rate. The currency is `to` or else the currency of the region in the language of the browser; with no
 * region, an unknown region, the same currency as the price or a currency that the service does not offer, the line is
 * not shown and nothing is asked. The widget asks the service with no key, no credentials, no referrer and no
 * redirect, only when it is near the window and the tab is visible, once, and again only on the retry after a failure.
 * A failure leaves the price with one line and a retry. It matches the board (D226): two coins with the signs of the
 * two currencies, the price, the converted line and the note.
 * Attributes: `amount` (default 49), `currency` (default EUR), `to` (empty: from the language of the browser), the
 * words of the table of defaults (`top-label`, `local-text`, `note`, `rate-name`) and the two shared words
 * `unavailable-text` and `retry-label`.
 * Event: `convert`, with `{ from, to, amount, result, rate, date }`.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineLocalPrice = () =>
  defineWidget(
    'local-price',
    ({ host, props, emit }) => {
      useFonts(['bricolage-grotesque']);
      const amount = computed(
        () => Math.min(mostAmount, readNumber(props.amount, templateAmount)) || 0,
      );
      const from = computed(() => readCurrency(props.currency), Object.is);
      const target = computed(() => targetOf(from.value, props.to, navigator.language));
      // equal pairs must not restart the feed, so that a value written another way keeps the live rate (N03).
      const pair = computed(() => {
        const to = target.value;
        return to === undefined ? undefined : `${from.value}>${to}`;
      });
      const pairKey = computed(() => pair.value, Object.is);
      const feed = signal<Feed<Rate> | undefined>(undefined);
      effect(() => {
        const key = pairKey.value;
        if (key === undefined) return undefined;
        const [base = '', to = ''] = key.split('>');
        const next = untracked(() =>
          createFeed<Rate>(host, (cancel) =>
            requestJson(
              `${origins.rates}/v1/latest?base=${base}&symbols=${to}`,
              (raw) => parseRate(raw, base, to),
              cancel,
            ),
          ),
        );
        feed.value = next;
        untracked(() => {
          next.start();
        });
        return () => {
          next.stop();
          feed.value = undefined;
        };
      });
      // the sample word is not used: the widget shows no sample rate (D138).
      const words = computed(() => sharedWords({ ...props, sampleText: '' }));
      const rate = computed(() => feed.value?.data.value);
      const unavailable = computed(() => feed.value?.state.value === 'unavailable');
      const price = computed(() =>
        money(
          amount.value,
          from.value,
          digitsFor(Number.isInteger(amount.value) ? 0 : 2, from.value),
        ),
      );
      const result = computed(() => (rate.value ? amount.value * rate.value.rate : undefined));
      /**
       * The sign of the second currency; two currencies that share a narrow sign ($ and $) are told apart by its code (D226).
       *
       * @param to - The second currency.
       * @returns The sign, or the code.
       */
      const targetSign = (to: string) => {
        const sign = currencySign(to);
        return sign === currencySign(from.value) ? to : sign;
      };
      const local = computed(() => {
        const value = result.value;
        const to = target.value;
        if (value === undefined || to === undefined || !Number.isFinite(value)) return '';
        const digits = digitsFor(value >= 100 ? 0 : 2, to);
        return say(props.localText, {
          amount: plain(value, digits),
          price: money(value, to, digits),
          symbol: targetSign(to),
        });
      });
      const rateName = computed(() => {
        const live = rate.value;
        const to = target.value;
        if (!live || to === undefined || local.value === '') return '';
        return say(props.rateName, {
          date: dayText(live.date),
          from: from.value,
          rate: String(live.rate),
          to,
        });
      });
      effect(() => {
        const live = rate.value;
        const to = target.value;
        const value = result.value;
        if (!live || to === undefined || value === undefined || !Number.isFinite(value)) return;
        const detail = {
          from: from.value,
          to,
          amount: amount.value,
          result: value,
          rate: live.rate,
          date: live.date,
        };
        untracked(() => {
          emit('convert', detail);
        });
      });
      const caption = computed(() => (unavailable.value ? words.value.unavailable : local.value));
      /** Asks again after a failure, and keeps the focus where the button was. */
      const again = () => {
        feed.peek()?.retry();
        // the price takes the focus only now, so that a press on it elsewhere still holds the card.
        bigPrice.tabIndex = -1;
        bigPrice.addEventListener('blur', () => bigPrice.removeAttribute('tabindex'), {
          once: true,
        });
        bigPrice.focus();
      };
      /**
       * Makes the retry button, whole in its title when a long label is shortened.
       *
       * @returns The button.
       */
      const retryButton = () => {
        const button = action({ label: words.value.retry, onpress: again });
        button.title = words.value.retry;
        return button;
      };
      const priceClass = computed(() => {
        const size = price.value.length > 10 ? ' long' : price.value.length > 5 ? ' mid' : '';
        return `price clamp${size}`;
      });
      const bigPrice = div({ class: priceClass, title: price }, price);
      /**
       * Makes a coin: the sign of a currency, smaller as the sign is longer so that three letters fit.
       *
       * @param code - The currency.
       * @param tail - Whether it is the coin of the line, which lies beside the coin of the price.
       * @returns The coin.
       */
      const coin = (code: string, tail: boolean) => {
        const sign = tail ? targetSign(code) : currencySign(code);
        const size = Math.min(4, sign.length);
        return span(
          { class: tail ? `coin tail s${size}` : `coin lead s${size}`, 'aria-hidden': 'true' },
          sign,
        );
      };
      return card(
        () => props.topLabel,
        [
          div(
            {
              class: computed(() => {
                const pair = target.value === undefined ? '' : ' duo';
                return unavailable.value ? `coins${pair} small` : `coins${pair}`;
              }),
              'aria-hidden': 'true',
            },
            [
              () => coin(from.value, false),
              () => (target.value === undefined ? null : coin(target.value, true)),
            ],
          ),
          div({ class: 'block' }, [
            bigPrice,
            () =>
              caption.value === ''
                ? null
                : div({ class: 'local clamp', title: caption.value }, caption.value),
          ]),
          div({ class: 'slot' }, () =>
            unavailable.value ? div({ class: 'again' }, retryButton()) : null,
          ),
          div({ class: 'c-vh', role: 'status' }, () =>
            unavailable.value ? words.value.unavailable : rateName.value,
          ),
          // the note is not the caption of the shell: it shows only with the converted line, since without a rate nothing is "of the day".
          div({ class: 'slot' }, () =>
            unavailable.value || local.value === ''
              ? null
              : div({ class: 'caption clamp', title: props.note }, props.note),
          ),
        ],
      );
    },
    {
      attributes: {
        amount: String(templateAmount),
        currency: templateCurrency,
        to: '',
        ...wordAttributes(wordDefaults),
        unavailableText: sharedWordAttributes.unavailableText,
        retryLabel: sharedWordAttributes.retryLabel,
      },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
