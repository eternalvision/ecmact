import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss, stepper } from '@site/widgets/controls';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'cart-chip',
  'less-name': 'One less',
  'more-name': 'One more',
  'more-text': '{n} more for free shipping',
  'free-text': 'Free shipping unlocked',
};

/** The quantity and the threshold of the board card, and the highest quantity when the page gives none. */
const usual = { qty: 2, min: 0, max: 99, freeAt: 4 };

/**
 * Reads the attributes `qty`, `min`, `max` and `free-at`: a whole number from 0 to 9999.
 *
 * @param value - The value of the attribute.
 * @returns The number, or `undefined` for anything else.
 */
export const readWhole = (value: string) =>
  /^\d{1,4}$/.test(value.trim()) ? Number(value) : undefined;

const face = `var(--w-font, '${fontFamily('inter-tight')}', 'Inter Tight', ui-sans-serif, system-ui, sans-serif)`;

const css = `
  .card { gap: 0; padding: 54px 26px 26px; border-radius: var(--w-radius, 130px 130px 34px 34px); background: var(--w-bg, #E9513A); color: var(--w-fg, #2A0B05); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .label { padding: 0; font-size: 15px; font-weight: 700; letter-spacing: normal; line-height: normal; text-transform: none; text-align: center; opacity: 1; }
  .body { display: contents; }
  .count { flex: none; container-type: inline-size; }
  .c-step { flex-wrap: nowrap; justify-content: space-between; gap: 0; }
  .c-step button { flex: none; width: 48px; height: 48px; padding: 0; border: 2px solid var(--w-fg, #2A0B05); border-radius: 50%; font: 700 22px/1 ${face}; }
  .c-step button:last-of-type { border: 0; background: var(--w-fg, #2A0B05); color: var(--w-on-accent, #FFFFFF); }
  .c-step button[aria-disabled='true'] { opacity: 0.5; }
  .c-step button:last-of-type[aria-disabled='true'] { border: 2px dashed var(--w-on-accent, #FFFFFF); opacity: 1; }
  .c-step output { flex: 1 1 0; min-width: 0; color: var(--w-accent, #FFFFFF); font-family: var(--w-display, ${face}); font-size: min(96px, calc((100cqi - 96px) * 0.86)); font-weight: 800; line-height: 0.9; letter-spacing: -0.06em; white-space: nowrap; }
  .c-step.long output { font-size: min(64px, calc((100cqi - 96px) * 0.56)); }
  .c-step.longest output { font-size: min(48px, calc((100cqi - 96px) * 0.42)); }
  .ship { flex: none; }
  .bar { height: 8px; border-radius: 9px; background: color-mix(in srgb, var(--w-fg, #2A0B05) 20%, transparent); overflow: hidden; }
  .fill { height: 8px; border-radius: 9px; background: var(--w-accent, #FFFFFF); }
  @media (forced-colors: active) { .bar, .fill { forced-color-adjust: none; background: Canvas; border: 1px solid CanvasText; box-sizing: border-box; } .fill { background: CanvasText; } }
  .note { margin: 10px 0 0; font-size: 14px; font-weight: 700; line-height: normal; }
`;

/**
 * Registers `<cart-chip>`: a card with an own look that holds a quantity between its two buttons, and the way to free
 * shipping as a bar and a line. The quantity is spoken politely when it changes; at `min` and at `max` the button says
 * it is unavailable and does nothing.
 * Attributes: `qty` (default 2), `min` (0), `max` (99) and `free-at` (4; 0 or anything that is no whole number draws
 * no bar) as whole numbers up to 9999, and the words of the table of defaults (`top-label`, `less-name`, `more-name`,
 * `more-text`, `free-text`).
 * Events: `change`, with `{ qty }`, when the visitor changes the quantity.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the number and the bar), `--w-on-accent` (the plus sign),
 * `--w-font`, `--w-display` (the number), `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineCartChip = () =>
  defineWidget(
    'cart-chip',
    // deck:code
    ({ props, emit }) => {
      useFonts(['inter-tight']);
      const min = computed(() => readWhole(props.min) ?? usual.min);
      const max = computed(() => Math.max(min.value, readWhole(props.max) ?? usual.max));
      /**
       * Keeps a quantity between the limits.
       *
       * @param value - The quantity.
       * @returns The quantity, or the limit it passed.
       */
      const limit = (value: number) => Math.min(max.peek(), Math.max(min.peek(), value));
      const qty = signal(limit(usual.qty));
      let settled = qty.peek();
      /**
       * Takes a quantity that the page gave, which sends no `change`.
       *
       * @param value - The quantity.
       */
      const settle = (value: number) => {
        settled = limit(value);
        qty.value = settled;
      };
      effect(() => {
        const given = readWhole(props.qty);
        untracked(() => {
          if (given !== undefined) settle(given);
        });
      });
      effect(() => {
        void min.value;
        void max.value;
        untracked(() => {
          settle(qty.peek());
        });
      });
      effect(() => {
        const now = qty.value;
        untracked(() => {
          if (now !== settled) emit('change', { qty: now });
          settled = now;
        });
      });
      const freeAt = computed(() => readWhole(props.freeAt) ?? 0);
      const left = computed(() => Math.max(0, freeAt.value - qty.value));
      const note = computed(() =>
        left.value > 0 ? say(props.moreText, { n: left.value }) : props.freeText,
      );
      const size = computed(() => {
        const digits = String(qty.value).length;
        return digits > 3 ? 'longest' : digits > 2 ? 'long' : '';
      });
      /**
       * Makes the stepper with the names and the limits of this moment.
       *
       * @returns The group, which keeps the class of the size of its number.
       */
      const counter = () => {
        const group = stepper({
          name: props.topLabel,
          lessName: props.lessName,
          moreName: props.moreName,
          value: qty,
          min: min.value,
          max: max.value,
        });
        effect(() => {
          group.className = `c-step ${size.value}`;
        });
        return group;
      };
      return card(
        () => props.topLabel,
        [
          div({ class: 'count' }, counter),
          div({ class: 'ship' }, () =>
            freeAt.value === 0
              ? null
              : [
                  div(
                    { class: 'bar', 'aria-hidden': 'true' },
                    div({
                      class: 'fill',
                      style: {
                        width: computed(
                          () => `${Math.min(100, (qty.value / freeAt.value) * 100)}%`,
                        ),
                      },
                    }),
                  ),
                  p({ class: 'note clamp', title: note }, note),
                ],
          ),
        ],
      );
    },
    // deck:end
    {
      attributes: {
        qty: String(usual.qty),
        min: String(usual.min),
        max: String(usual.max),
        freeAt: String(usual.freeAt),
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
