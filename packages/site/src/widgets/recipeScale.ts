import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { clamp, controlsCss, stepper } from '@site/widgets/controls';
import { plain, readRecords, widgetCss } from '@site/widgets/kit';
import { organicCss, organicFace, useOrganic } from '@site/widgets/organic';
import { say, wordAttributes } from '@site/widgets/words';

const { div, li, span, ul } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'recipe-scale',
  'serves-text': 'serving|servings',
  'fewer-name': 'Fewer servings',
  'more-name': 'More servings',
  'items-name': 'Ingredients',
};

/** The three amounts of the board card, which show while the page gives no list. They are invented. */
const sampleData = [
  { name: 'Flour', amount: 500, unit: 'g' },
  { name: 'Water', amount: 350, unit: 'ml' },
  { name: 'Salt', amount: 10, unit: 'g' },
];

/** The numbers of the board card. */
const usual = { base: 4, serves: 4, min: 1, max: 12 };

/** The most ingredients of a list and the largest amount. */
const most = { items: 20, amount: 1_000_000 };

/** One ingredient of the list. */
export interface Ingredient {
  /** Its name. */
  name: string;
  /** How much of it the recipe takes for `base` servings. */
  amount: number;
  /** The unit, or an empty text. */
  unit: string;
}

/**
 * Reads the attribute `items`: a JSON list of one to twenty records with a `name`, an `amount` from 0 and a `unit`
 * that may be left out. A list with any other record is no list, so that no ingredient is left out in silence.
 *
 * @param value - The value of the attribute.
 * @returns The ingredients, or `undefined`.
 */
export const readItems = (value: string): Ingredient[] | undefined => {
  const records = readRecords(value);
  if (!records || records.length === 0 || records.length > most.items) return undefined;
  // `readRecords` skips what is no record, and a skipped one is an ingredient lost.
  if (records.length !== (JSON.parse(value) as unknown[]).length) return undefined;
  const items = records.map(({ name, amount, unit = '' }) =>
    typeof name === 'string' &&
    name.trim() !== '' &&
    typeof amount === 'number' &&
    amount >= 0 &&
    amount <= most.amount &&
    typeof unit === 'string'
      ? { name: name.trim(), amount, unit: unit.trim() }
      : undefined,
  );
  return items.every((item) => item !== undefined) ? items : undefined;
};

/**
 * Reads `base`, `serves`, `min` and `max`: a whole number from 1 to 999.
 *
 * @param value - The value of the attribute.
 * @returns The number, or `undefined` for anything else.
 */
export const readServings = (value: string) =>
  /^\d{1,3}$/.test(value.trim()) && Number(value) > 0 ? Number(value) : undefined;

/**
 * Writes an amount as the language of the page writes numbers: a whole number from 10 on, up to two decimals below,
 * and `0.01` for a smaller amount that is not nothing.
 *
 * @param amount - The amount.
 * @returns The text.
 */
export const writeAmount = (amount: number) => {
  const rounded =
    amount >= 10
      ? Math.round(amount)
      : amount > 0
        ? Math.max(0.01, Math.round(amount * 100) / 100)
        : 0;
  return plain(rounded, String(rounded).split('.')[1]?.length ?? 0);
};

const ink = 'var(--w-fg, #3B3218)';

const css = `
  .card { gap: 0; padding: 34px 26px 28px; border-radius: var(--w-radius, 56px 88px 64px 44px / 48px 72px 56px 40px); background: var(--w-bg, #E3DCC6); color: ${ink}; box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); line-height: normal; text-align: start; }
  .label { padding: 0; font-size: 15px; line-height: normal; text-align: center; }
  .body { display: contents; }
  .list { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; }
  .c-step { flex: none; flex-wrap: nowrap; justify-content: center; gap: 14px; }
  .card .c-step button { flex: none; width: 44px; height: 44px; padding: 0; border: 2px solid ${ink}; border-radius: 50%; background: none; color: ${ink}; font: 600 20px/1 var(--w-font, ${organicFace}); }
  .card .c-step button:last-of-type { border: 0; background: ${ink}; color: var(--w-on-accent, #F3EEDD); }
  .card .c-step button[aria-disabled='true'] { opacity: 0.5; }
  .card .c-step button:last-of-type[aria-disabled='true'] { border: 2px dashed; background: none; color: ${ink}; opacity: 1; }
  .card .c-step button:focus-visible { outline: 3px solid var(--w-focus, ${ink}); outline-offset: 2px; }
  .mid { min-width: 0; text-align: center; }
  .mid output { display: block; min-width: 0; font-size: 44px; font-weight: 600; line-height: 1; }
  .unit { padding: 3px 0; margin: -3px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-style: italic; line-height: 1; }
  .items { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; overflow-y: auto; list-style: none; font-size: 16px; line-height: 1.2; }
  .item { flex: none; display: flex; justify-content: space-between; gap: 8px; padding-bottom: 5px; border-bottom: 1px solid color-mix(in srgb, ${ink} 20%, transparent); }
  .what { min-width: 0; overflow-wrap: anywhere; }
  .much { flex: none; max-width: 55%; font-weight: 600; text-align: end; overflow-wrap: anywhere; }
  .items:focus-visible { outline: 3px solid var(--w-focus, ${ink}); outline-offset: 2px; }
`;

/**
 * Registers `<recipe-scale>`: a card of the organic family with a stepper of servings and the amounts of a recipe for
 * them, as the board card draws it. The new number of servings is spoken politely; at `min` and `max` the button says
 * it is unavailable and does nothing.
 * Attributes: `items` (a JSON list of one to twenty `{ name, amount, unit }`; anything else shows the three of the
 * board, and a list of the page is a stop of the keyboard
 * that scrolls when it is higher than the card), `base` (the servings the amounts are for, default 4), `serves` (4),
 * `min` (1) and `max` (12) as whole numbers from 1 to 999, and the words of the table of defaults (`top-label`,
 * `serves-text` with its plural forms, `fewer-name`, `more-name`, `items-name`).
 * Events: `change`, with `{ serves }`, when the visitor changes the number.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-on-accent` (the plus sign), `--w-font`, `--w-radius`, `--w-shadow`,
 * `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineRecipeScale = () =>
  defineWidget(
    'recipe-scale',
    ({ props, emit }) => {
      useOrganic();
      const min = computed(() => readServings(props.min) ?? usual.min);
      const max = computed(() => Math.max(min.value, readServings(props.max) ?? usual.max));
      const base = computed(() => readServings(props.base) ?? usual.base);
      const serves = signal(clamp(usual.serves, min.peek(), max.peek()));
      let settled = serves.peek();
      // the number last asked for, by the page or the visitor: a wider limit brings it back.
      let wanted = usual.serves;
      /** Takes the wanted number into the limits, which sends no `change`. */
      const settle = () => {
        settled = clamp(wanted, min.peek(), max.peek());
        serves.value = settled;
      };
      effect(() => {
        const given = readServings(props.serves);
        untracked(() => {
          wanted = given ?? usual.serves;
          settle();
        });
      });
      effect(() => {
        void min.value;
        void max.value;
        untracked(settle);
      });
      effect(() => {
        const now = serves.value;
        untracked(() => {
          if (now === settled) return;
          settled = now;
          wanted = now;
          emit('change', { serves: now });
        });
      });
      const counter = stepper({
        name: computed(() => props.topLabel),
        lessName: computed(() => props.fewerName),
        moreName: computed(() => props.moreName),
        value: serves,
        min,
        max,
      });
      const count = counter.querySelector('output') as HTMLOutputElement;
      const word = computed(() => say(props.servesText, { n: serves.value }));
      const middle = div({ class: 'mid' });
      count.before(middle);
      middle.append(count, div({ class: 'unit', title: word }, word));
      const items = computed(() => readItems(props.items) ?? sampleData);
      /**
       * Draws the amounts for the chosen servings. A list of the page can be higher than the card, so it is a stop of
       * the keyboard and can be scrolled.
       *
       * @returns The list.
       */
      const amounts = () =>
        ul(
          {
            class: 'items',
            'aria-label': computed(() => props.itemsName),
            tabindex: items.value === sampleData ? null : 0,
          },
          items.value.map(({ name, amount, unit }) =>
            li(
              { class: 'item' },
              span({ class: 'what' }, name),
              span(
                { class: 'much' },
                computed(() =>
                  `${writeAmount((amount * serves.value) / base.value)} ${unit}`.trim(),
                ),
              ),
            ),
          ),
        );
      return card(() => props.topLabel, [counter, div({ class: 'list' }, amounts)]);
    },
    {
      attributes: {
        items: '',
        base: String(usual.base),
        serves: String(usual.serves),
        min: String(usual.min),
        max: String(usual.max),
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + organicCss + controlsCss + css),
    },
  );
