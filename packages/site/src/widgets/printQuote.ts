import { computed, defineWidget, each, signal, tags } from 'ecmact';
import {
  fontFamily,
  money,
  moveIndex,
  plain,
  readNumber,
  useFonts,
  widgetCss,
} from '@site/widgets/kit';

const { button, div, option, select, span, sup } = tags;

const css = `
  :host {
    display: block;
    max-width: 24rem;
    font-family: var(--w-font, ${fontFamily('bodoni-moda')}, Didot, 'Bodoni MT', 'Bodoni 72', 'Noto Serif Display', Georgia, serif);
  }
  .ticket {
    --ink: var(--w-fg, #3d0f5e);
    --on: var(--w-on-accent, #2a0a42);
    --edge: var(--w-display, '${fontFamily('bodoni-moda')}', Didot, 'Bodoni MT', 'Bodoni 72', 'Noto Serif Display', Georgia, serif);
    --hot: var(--w-accent, #ff3f7f);
    box-sizing: border-box;
    padding: 22px 22px 20px;
    border-radius: var(--w-radius, 0);
    background: var(--w-bg, #ffcfe3);
    color: var(--ink);
  }
  @supports (color: oklch(from red l c h)) {
    .ticket { --on: var(--w-on-accent, oklch(from var(--hot) clamp(0, (0.6 - l) * 1000, 1) 0 0)); }
  }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .top span:first-child { font-size: 26px; font-style: italic; font-weight: 500; letter-spacing: -0.01em; line-height: 1.1; }
  .top span:last-child { font-size: 13px; }
  .price {
    display: flex; align-items: flex-start; gap: 6px; margin-top: 18px; padding-top: 14px;
    border-top: 1.5px solid var(--ink);
    font-family: var(--w-display, ${fontFamily('bodoni-moda')}, Didot, 'Bodoni MT', 'Bodoni 72', 'Noto Serif Display', Georgia, serif);
    font-size: 76px; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: lining-nums tabular-nums;
  }
  .price sup { margin-top: 4px; font-family: inherit; font-size: 28px; font-style: italic; font-weight: 400; line-height: 1.25; letter-spacing: 0; }
  .digits { display: inline-flex; overflow: hidden; height: 1em; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .per { margin-top: 8px; font-size: 13.5px; font-style: italic; line-height: 1.4; }
  .breaks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; margin-top: 18px; border: 1.5px solid var(--ink); }
  .breaks button {
    display: grid; justify-items: start; align-content: end; gap: 2px; min-height: 64px; padding: 10px; border: 0;
    border-right: 1.5px solid var(--ink); border-radius: 0; background: transparent; color: var(--ink); font: inherit; text-align: start; cursor: pointer;
  }
  .breaks button:last-child { border-right: 0; }
  .breaks b { font-family: var(--edge); font-size: 20px; font-weight: 700; line-height: 1; font-variant-numeric: lining-nums; }
  .breaks span { font-size: 11.5px; font-variant-numeric: lining-nums; }
  .breaks button[aria-checked='true'] { background: var(--hot); color: var(--on); }
  .opts { display: grid; grid-template-columns: auto 1fr; gap: 8px 12px; align-items: center; margin: 12px 0 0; font-size: 14px; font-style: italic; }
  .dots { display: flex; align-items: center; gap: 6px; }
  .dots button {
    box-sizing: border-box; width: 22px; height: 22px; padding: 0; border: 1.5px solid var(--ink); border-radius: 0;
    background: transparent; cursor: pointer;
  }
  .dots button.on { background: var(--ink); }
  .dots button.on.hot { background: var(--hot); border-color: var(--hot); }
  .dots span { margin-inline-start: 4px; font-style: italic; }
  .opts select {
    justify-self: start; box-sizing: border-box; height: 34px; padding: 0 10px; border: 1.5px solid var(--ink); border-radius: 0;
    background: transparent; color: var(--ink); font: inherit; font-size: 14px;
  }
  .stub { margin-top: 18px; }
  .stub button {
    width: 100%; min-height: 46px; border: 0; border-radius: 0; background: var(--hot); color: var(--on);
    font: inherit; font-size: 17px; font-style: italic; font-weight: 700; cursor: pointer;
  }
  button:focus-visible, select:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .breaks button:focus-visible { outline-offset: -4px; }
  .breaks button[aria-checked='true']:focus-visible { outline-color: var(--on); }
  @media (prefers-reduced-motion: no-preference) {
    .d { animation: roll 1.2s cubic-bezier(0.2, 0.9, 0.25, 1) both; animation-delay: calc(var(--i, 0) * 90ms); }
    @keyframes roll { from { transform: translateY(-0.9em); opacity: 0; } }
  }
`;

/** The price breaks: how many copies, and what a copy costs against the base price. */
const breaks = [
  { copies: 50, factor: 1.3 },
  { copies: 100, factor: 1 },
  { copies: 250, factor: 0.6 },
  { copies: 500, factor: 0.47 },
];

/**
 * Names the identity of a drawn digit: its place and its value, so that a digit that did not change keeps its node.
 *
 * @param item - The digit.
 * @param item.id - Its place and value.
 * @returns The key.
 */
const byId = (item: { id: string }) => item.id;

/** One price break. */
type Break = (typeof breaks)[number];

/** The inks that can be printed: one, two or three, each more costly than the last. */
const inkNames = ['One ink', 'Two inks', 'Three inks'];
const inkFactors = [0.85, 1, 1.2];

/** The papers on offer, with what each does to the price. */
const stocks = [
  { weight: 90, label: '90 g uncoated', factor: 0.9 },
  { weight: 120, label: '120 g uncoated', factor: 1 },
  { weight: 170, label: '170 g coated', factor: 1.25 },
];

/** One paper. */
type Stock = (typeof stocks)[number];

/**
 * Registers `<print-quote>`: a print-run quote with the price breaks as radio cards, the inks, the paper and a
 * "Request quote" button.
 * Attributes: `currency` (default `EUR`; an empty value counts as the default, and a code the browser does not know is
 * shown as typed), `base` (the price of a copy at the break of 100, default `1.84`; an empty or malformed value counts as
 * the default), `heading` (the title of the ticket; not `title`, which would also show a tooltip over the whole widget).
 * Event: `quote` with `{ copies, inks, stock, perCopy, total, currency }`.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-font`, `--w-display`, `--w-radius`.
 *
 * @returns The registered element class.
 */
export const definePrintQuote = () =>
  defineWidget(
    'print-quote',
    ({ props, emit }) => {
      useFonts(['bodoni-moda']);
      const chosen = signal(1);
      const inks = signal(1);
      const stock = signal(1);
      /**
       * Reads the currency: the attribute, or euros when it is empty.
       *
       * @returns The code.
       */
      const currency = () => props.currency.trim() || 'EUR';
      /**
       * Reads the price of a copy at the break of 100.
       *
       * @returns The price.
       */
      const base = () => readNumber(props.base, 1.84);
      const perCopy = computed(
        () =>
          base() *
          (breaks[chosen.value] as Break).factor *
          (inkFactors[inks.value] as number) *
          (stocks[stock.value] as Stock).factor,
      );
      const copies = computed(() => (breaks[chosen.value] as Break).copies);
      const total = computed(() => Math.round(perCopy.value * copies.value * 100) / 100);
      const digits = computed(() =>
        [...plain(Math.round(total.value))].map((digit, index) => ({
          digit,
          index,
          id: `${index}:${digit}`,
        })),
      );
      const spoken = computed(() => money(total.value, currency(), 2));
      const summary = computed(
        () =>
          `${money(perCopy.value, currency(), 2)} a copy · ${inkNames[inks.value]?.toLowerCase()} · ${stocks[stock.value]?.weight} g`,
      );
      const inkText = computed(() => `${inkNames[inks.value]?.toLowerCase()}`);
      /**
       * Moves the choice of a group of radios with the arrow keys and gives the new radio the focus.
       *
       * @param event - The key press.
       * @param current - The signal that holds the choice.
       * @param count - How many radios the group has.
       */
      const steer = (event: KeyboardEvent, current: { value: number }, count: number) => {
        const next = moveIndex(event.key, current.value, count);
        if (next === undefined) return;
        event.preventDefault();
        current.value = next;
        const radios = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
          '[role="radio"]',
        );
        radios[next]?.focus();
      };
      /**
       * Steers the price breaks.
       *
       * @param event - The key press.
       */
      const steerBreaks = (event: KeyboardEvent) => {
        steer(event, chosen, breaks.length);
      };
      /**
       * Steers the inks.
       *
       * @param event - The key press.
       */
      const steerInks = (event: KeyboardEvent) => {
        steer(event, inks, inkNames.length);
      };
      /**
       * Makes the handler that chooses an item of a group.
       *
       * @param current - The signal that holds the choice.
       * @param index - The item.
       * @returns The handler.
       */
      const choose = (current: { value: number }, index: number) => () => {
        current.value = index;
      };
      /**
       * Chooses the paper.
       *
       * @param event - The change.
       */
      const pickStock = (event: Event) => {
        stock.value = Number((event.target as HTMLSelectElement).value);
      };
      /** Announces the quote. */
      const ask = () => {
        emit('quote', {
          copies: copies.value,
          inks: inks.value + 1,
          stock: stocks[stock.value]?.weight,
          perCopy: Math.round(perCopy.value * 100) / 100,
          total: total.value,
          currency: currency(),
        });
      };
      /**
       * Makes the radio card of a price break.
       *
       * @param item - The price break.
       * @param index - Its place in the list.
       * @returns The card.
       */
      const card = (item: Break, index: number) =>
        button(
          {
            type: 'button',
            role: 'radio',
            'aria-checked': computed(() => String(chosen.value === index)),
            tabindex: computed(() => (chosen.value === index ? 0 : -1)),
            onclick: choose(chosen, index),
          },
          tags.b(String(item.copies)),
          span(() => plain(base() * item.factor, 2)),
        );
      /**
       * Makes the radio that chooses a number of inks.
       *
       * @param name - What the radio is called.
       * @param index - How many inks, less one.
       * @returns The radio.
       */
      const dot = (name: string, index: number) =>
        button({
          type: 'button',
          role: 'radio',
          'aria-label': name,
          'aria-checked': computed(() => String(inks.value === index)),
          tabindex: computed(() => (inks.value === index ? 0 : -1)),
          class: computed(() => ({
            on: index <= inks.value,
            hot: index === inks.value && index > 0,
          })),
          onclick: choose(inks, index),
        });

      return div(
        { class: 'ticket' },
        div(
          { class: 'top' },
          span(() => props.heading),
          span('Print-run quote'),
        ),
        div(
          { class: 'price' },
          sup(currency),
          span(
            { class: 'digits', 'aria-hidden': 'true' },
            each(
              digits,
              ({ digit, index }) => span({ class: 'd', style: { '--i': index } }, digit),
              { by: byId },
            ),
          ),
          span({ class: 'sr' }, spoken),
        ),
        div({ class: 'per' }, summary),
        div(
          { class: 'breaks', role: 'radiogroup', 'aria-label': 'Copies', onkeydown: steerBreaks },
          breaks.map(card),
        ),
        div(
          { class: 'opts' },
          span('Inks'),
          div(
            { class: 'dots', role: 'radiogroup', 'aria-label': 'Inks', onkeydown: steerInks },
            inkNames.map(dot),
            span(inkText),
          ),
          span('Stock'),
          select(
            { 'aria-label': 'Stock', onchange: pickStock },
            stocks.map((item, index) =>
              option({ value: String(index), selected: index === stock.peek() }, item.label),
            ),
          ),
        ),
        div({ class: 'stub' }, button({ type: 'button', onclick: ask }, 'Request quote')),
      );
    },
    { attributes: { currency: 'EUR', base: '1.84', heading: 'Print quote' }, css: widgetCss(css) },
  );
