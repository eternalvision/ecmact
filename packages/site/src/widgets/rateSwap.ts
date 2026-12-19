import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { icon } from '@site/widgets/icon';
import { fontFamily, plain, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div, i, input, label, output, p, span } = tags;

/** The family of the look; the file arrives with the fonts of the looks (D108), until then the system stack draws. */
const family = fontFamily('familjen-grotesk');

const css = `
  :host {
    display: block;
    max-width: 340px;
    font-family: var(--w-font, '${family}', system-ui, sans-serif);
  }
  .swap-box {
    --base: var(--w-bg, #e6e9ef);
    --hi: #ffffff;
    --sh: color-mix(in srgb, var(--base) 70%, #55657f);
    --ink: var(--w-fg, #1d2330);
    --mute: color-mix(in srgb, var(--ink) 74%, var(--base));
    --cobalt: var(--w-accent, #2e5bff);
    box-sizing: border-box;
    padding: 24px 22px 20px;
    border-radius: 36px;
    corner-shape: squircle;
    background: var(--base);
    color: var(--ink);
    font: 500 14px/1.35 var(--w-font, '${family}', system-ui, sans-serif);
    box-shadow: -10px -10px 24px var(--hi), 12px 14px 28px var(--sh);
  }
  @supports (corner-shape: squircle) {
    .swap-box { border-radius: 56px; }
  }
  .swap-box *, .swap-box *::before, .swap-box *::after { box-sizing: border-box; }
  .swap-box button { font: inherit; color: inherit; cursor: pointer; }
  .lbl { display: block; margin: 0 4px 8px; color: var(--mute); font-size: 13px; }
  .field {
    display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 16px; border-radius: 20px; corner-shape: squircle;
    background: var(--base); box-shadow: inset 5px 5px 10px var(--sh), inset -5px -5px 10px var(--hi);
  }
  @supports (corner-shape: squircle) {
    .field, .cur { border-radius: 30px; }
  }
  .amt {
    flex: 1; min-width: 0; border: 0; background: none; color: var(--ink); padding: 4px 0;
    font: 600 26px/1.2 var(--w-font, '${family}', system-ui, sans-serif); font-variant-numeric: tabular-nums; letter-spacing: -0.02em;
  }
  .amt:focus { outline: none; }
  .field:focus-within { box-shadow: inset 5px 5px 10px var(--sh), inset -5px -5px 10px var(--hi), 0 0 0 2px var(--cobalt); }
  .field.bad { box-shadow: inset 5px 5px 10px var(--sh), inset -5px -5px 10px var(--hi), 0 0 0 2px #b3261e; }
  .cur {
    flex: none; display: inline-flex; align-items: center; gap: 8px; border: 0; padding: 8px 12px 8px 8px; border-radius: 16px;
    corner-shape: squircle; background: var(--base); font-weight: 600; font-size: 14px; box-shadow: -4px -4px 8px var(--hi), 4px 4px 9px var(--sh);
  }
  .cur i {
    display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--ink); color: var(--base);
    font-style: normal; font-size: 12px;
  }
  .mid { display: flex; justify-content: center; margin: 14px 0 6px; }
  .flip {
    display: grid; place-items: center; width: 58px; height: 58px; border: 0; border-radius: 20px; corner-shape: squircle; background: var(--base);
    color: var(--cobalt); box-shadow: -6px -6px 12px var(--hi), 7px 7px 14px var(--sh);
  }
  @supports (corner-shape: squircle) {
    .flip { border-radius: 29px; }
  }
  .flip:active { box-shadow: inset 4px 4px 8px var(--sh), inset -4px -4px 8px var(--hi); }
  button:focus-visible { outline: 2px solid var(--cobalt); outline-offset: 3px; }
  .res { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 0 8px 0 4px; }
  .sum { min-width: 0; font: 700 var(--fs, 42px)/1.1 var(--w-font, '${family}', system-ui, sans-serif); letter-spacing: -0.035em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sum .p { color: var(--mute); }
  .rate { margin: 16px 4px 0; color: var(--mute); font-size: 13px; }
  .oops { margin: 12px 4px 0; color: #b3261e; font-size: 13px; }
  @media (prefers-reduced-motion: no-preference) {
    .flip { transition: box-shadow 0.15s ease, transform 0.25s ease; }
    .flip svg { transition: transform 0.35s ease; }
    .flip:hover svg { transform: rotate(180deg); }
    .sum .d { display: inline-block; animation: roll 0.55s calc(var(--i) * 70ms + 0.2s) cubic-bezier(0.2, 0.9, 0.25, 1.15) both; }
    @keyframes roll { from { transform: translateY(0.45em) rotateX(70deg); opacity: 0; } }
  }
`;

/** The sample rates: how many units of each currency one euro buys. They are not live data and the widget says so. */
export const sampleRates = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  CZK: 24.3,
  PLN: 4.3,
  CHF: 0.96,
} as const;

/** A currency of the sample table. */
type Code = keyof typeof sampleRates;

/** The currency that a press on a currency button steps to, in the order of the table. */
const nextCode: Record<Code, Code> = {
  EUR: 'USD',
  USD: 'GBP',
  GBP: 'CZK',
  CZK: 'PLN',
  PLN: 'CHF',
  CHF: 'EUR',
};

/** The name of each currency, for the name of its button. */
const names: Record<Code, string> = {
  EUR: 'euro',
  USD: 'US dollar',
  GBP: 'pound sterling',
  CZK: 'Czech koruna',
  PLN: 'Polish zloty',
  CHF: 'Swiss franc',
};

/** The sign on the round mark of each currency. */
const signs: Record<Code, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CZK: 'Kč',
  PLN: 'zł',
  CHF: 'Fr',
};

/** The most that can be converted; a larger amount counts as not a number so that the digits stay on one line. */
const mostAmount = 1e9;

/**
 * Reads a currency code from an attribute. An unknown or empty code gives the fallback.
 *
 * @param value - The attribute value.
 * @param fallback - The code to use instead.
 * @returns A code of the sample table.
 */
export const readCurrency = (value: string, fallback: Code): Code => {
  const code = value.trim().toUpperCase();
  return code in sampleRates ? (code as Code) : fallback;
};

/**
 * Reads an amount that a visitor typed: digits with one decimal separator and spaces ignored. A comma before exactly
 * three digits (`1,000` or `1,234.50`) is a thousands separator; any other comma counts as a point.
 *
 * @param text - The text of the field.
 * @returns The amount, or `undefined` when the text is not a number from 0 to a thousand million.
 */
export const readAmount = (text: string) => {
  const spaced = text.replace(/\s/g, '');
  const clean = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(spaced)
    ? spaced.replaceAll(',', '')
    : spaced.replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(clean)) return undefined;
  const amount = Number(clean);
  return amount <= mostAmount ? amount : undefined;
};

/**
 * Registers `<rate-swap>`: a converter between two currencies, with an amount field, a button for each currency that
 * steps through the list, and a button that swaps them. The rates are sample data and the widget says so; it contacts
 * no service. The result rolls in digit by digit.
 * Attributes: `amount` (the amount to send, as text; `100` when empty or not a number; a comma before exactly three
 * digits is a thousands separator, any other comma a decimal point), `from` (the code of the
 * currency to send: `EUR`, `USD`, `GBP`, `CZK`, `PLN` or `CHF`; `EUR` for any other value), `to` (the currency to
 * receive, same codes; `CZK` for any other value).
 * Event: `convert` with `{ from, to, amount, result, rate }`, when the visitor changes the amount or a currency.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineRateSwap = () =>
  defineWidget(
    'rate-swap',
    ({ props, emit }) => {
      useFonts(['familjen-grotesk']);
      const from = signal<Code>('EUR');
      const to = signal<Code>('CZK');
      const text = signal('100');
      effect(() => {
        const code = readCurrency(props.from, 'EUR');
        untracked(() => {
          from.value = code;
        });
      });
      effect(() => {
        const code = readCurrency(props.to, 'CZK');
        untracked(() => {
          to.value = code;
        });
      });
      effect(() => {
        const value = props.amount;
        untracked(() => {
          text.value = readAmount(value) === undefined ? '100' : value.trim();
        });
      });
      const amount = computed(() => readAmount(text.value));
      const rate = computed(() => sampleRates[to.value] / sampleRates[from.value]);
      const result = computed(() =>
        amount.value === undefined ? undefined : amount.value * rate.value,
      );
      const shown = computed(() => (result.value === undefined ? '-' : plain(result.value, 2)));
      const bad = computed(() => amount.value === undefined);
      const size = computed(() => `${Math.min(42, Math.floor(480 / shown.value.length))}px`);
      /** Tells the page what the visitor changed. */
      const say = () => {
        emit('convert', {
          from: from.value,
          to: to.value,
          amount: amount.value ?? null,
          result: result.value ?? null,
          rate: rate.value,
        });
      };
      /** Swaps the two currencies. */
      const swap = () => {
        [from.value, to.value] = [to.value, from.value];
        say();
      };
      /**
       * Makes the handler of a currency button, which steps to the next code of the list.
       *
       * @param side - The signal that the button changes.
       * @returns The handler.
       */
      const step = (side: { value: Code }) => () => {
        side.value = nextCode[side.value];
        say();
      };
      /**
       * Takes the text of the field.
       *
       * @param event - The input event.
       */
      const typed = (event: Event) => {
        text.value = (event.target as HTMLInputElement).value;
        say();
      };
      /**
       * Makes the button of a currency.
       *
       * @param side - The signal that holds the code.
       * @param verb - What the currency does, for the name of the button.
       * @returns The button.
       */
      const currency = (side: { value: Code }, verb: string) =>
        button(
          {
            type: 'button',
            class: 'cur',
            'aria-label': computed(
              () => `Currency to ${verb}: ${names[side.value]}, press to change`,
            ),
            onclick: step(side),
          },
          i(computed(() => signs[side.value])),
          computed(() => side.value),
        );
      /**
       * Splits the result into digits that roll in one after another, and the marks between them.
       *
       * @returns The pieces of the figure.
       */
      const digits = () =>
        [...shown.value].map((char, index) =>
          /\d/.test(char)
            ? span({ class: 'd', style: { '--i': index } }, char)
            : span({ class: 'p' }, char),
        );

      return div(
        { class: 'swap-box' },
        label({ class: 'lbl', for: 'amount' }, 'You send'),
        div(
          { class: computed(() => ({ field: true, bad: bad.value })) },
          input({
            id: 'amount',
            class: 'amt',
            inputmode: 'decimal',
            autocomplete: 'off',
            'aria-invalid': computed(() => String(bad.value)),
            value: text,
            oninput: typed,
          }),
          currency(from, 'send'),
        ),
        div(
          { class: 'mid' },
          button(
            { type: 'button', class: 'flip', 'aria-label': 'Swap currencies', onclick: swap },
            icon(22, 'M8 4v15M8 4 4.5 7.5M8 4l3.5 3.5M16 20V5m0 15 3.5-3.5M16 20l-3.5-3.5', 2),
          ),
        ),
        div({ class: 'lbl' }, 'They get'),
        div(
          { class: 'res' },
          output(
            {
              class: 'sum',
              style: { '--fs': size },
              for: 'amount',
              'aria-label': computed(() =>
                result.value === undefined ? 'No result' : `${shown.value} ${to.value}`,
              ),
            },
            digits,
          ),
          currency(to, 'receive'),
        ),
        () =>
          bad.value
            ? p({ class: 'oops', role: 'alert' }, 'Enter the amount as a number, like 100.50')
            : p(
                { class: 'rate' },
                computed(
                  () => `1 ${from.value} is ${plain(rate.value, 2)} ${to.value}, a sample rate`,
                ),
              ),
      );
    },
    { attributes: { amount: '100', from: 'EUR', to: 'CZK' }, css: widgetCss(css) },
  );
