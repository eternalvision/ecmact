import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { clamp, controlsCss, scrub, slider } from '@site/widgets/controls';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, slot, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'before-after',
  'before-label': 'BEFORE',
  'after-label': 'AFTER',
  hint: 'drag to compare',
  'divider-name': 'Move the divider',
  'spoken-text': 'Before {n} percent',
};

/** The ends of the divider and where it starts, as the range of the board card has them. */
const limits = { min: 10, max: 90, start: 50 };

/**
 * Reads the attribute `split`: the share of the picture left of the divider, in percent. A number outside the range
 * is held to it; anything else is the middle.
 *
 * @param value - The value of the attribute.
 * @returns The split, from 10 to 90.
 */
export const readSplit = (value: string) => {
  const parsed = value.trim() === '' ? NaN : Number(value);
  return Number.isFinite(parsed) ? clamp(Math.round(parsed), limits.min, limits.max) : limits.start;
};

/** The names of the two slots of the pictures, which the page writes in `slot`. They are no words of the widget. */
const pictures = ['before', 'after'] as const;

const face = `var(--w-font, '${fontFamily('unbounded')}', 'Unbounded', ui-sans-serif, system-ui, sans-serif)`;
const ground = 'var(--w-bg, #FFFFFF)';
const ink = 'var(--w-fg, #101426)';

const css = `
  .card { gap: 0; padding: 26px; border-radius: var(--w-radius, 34px); background: ${ground}; color: ${ink}; box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .label { padding: 0; font-size: 15px; font-weight: 500; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .caption { font-size: 14px; font-weight: 500; line-height: normal; }
  .cmp { direction: ltr; position: relative; flex: none; height: 200px; border-radius: 20px; overflow: hidden; touch-action: pan-y; cursor: ew-resize; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; background: repeating-linear-gradient(135deg, #D9DCE6 0 10px, #C9CEDB 10px 20px); }
  .cmp:focus-within { outline: 3px solid var(--w-focus, var(--w-accent, #3D5AFE)); outline-offset: 3px; }
  .side { position: absolute; inset: 0; pointer-events: none; }
  .after { background: var(--w-accent, #3D5AFE); clip-path: inset(0 0 0 var(--split)); }
  ::slotted(*) { display: block; width: 100%; height: 100%; margin: 0; object-fit: cover; }
  .line { position: absolute; top: 0; bottom: 0; left: calc(var(--split) - 3px); width: 3px; background: ${ground}; pointer-events: none; }
  .handle { position: absolute; top: 50%; left: calc(var(--split) - 20px); width: 40px; height: 40px; margin-top: -20px; border-radius: 50%; background: ${ground}; color: ${ink}; box-shadow: 0 6px 16px #10142655; display: grid; place-items: center; font: 700 13px/1 ${face}; pointer-events: none; }
  .cmp .c-slider { position: absolute; inset: 0; min-height: 0; pointer-events: none; }
  .cmp .c-slider::before, .cmp .c-slider i { display: none; }
  .cmp .c-range { opacity: 0; pointer-events: none; outline: none; }
  .tag { position: absolute; bottom: 10px; box-sizing: border-box; max-width: calc(50% - 14px); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 5px 8px; border-radius: 9px; font: 500 10px/1 ${face}; pointer-events: none; }
  .tag.from { left: 10px; background: ${ground}; color: ${ink}; }
  .tag.to { right: 10px; background: ${ink}; color: ${ground}; }
  @media (forced-colors: active) { .line, .handle, .tag { forced-color-adjust: none; background: Canvas; color: CanvasText; border: 1px solid CanvasText; box-sizing: border-box; } .line { background: CanvasText; border: 0; } }
`;

/**
 * Registers `<before-after>`: a card with an own look that lays two pictures of the host page under one divider. The
 * pictures are its two slots `before` and `after`; without them it draws the two grounds of the board. The divider
 * moves by a drag anywhere on the picture, by touch and by the arrows, Home and End of a range input that draws
 * nothing and says "Before 50 percent". It stays between 10 and 90 percent, as the board's range does.
 * Attributes: `split` (50) and the words of the table of defaults (`top-label`, `before-label`, `after-label`,
 * `hint`, `divider-name`, `spoken-text`).
 * Events: `change`, with `{ split }`, when the visitor moves the divider.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the ground of the after side), `--w-font`, `--w-radius`,
 * `--w-shadow`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineBeforeAfter = () =>
  defineWidget(
    'before-after',
    ({ props, emit }) => {
      useFonts(['unbounded']);
      const split = signal(readSplit(props.split));
      let settled = split.peek();
      effect(() => {
        const next = readSplit(props.split);
        untracked(() => {
          settled = next;
          split.value = next;
        });
      });
      effect(() => {
        const now = split.value;
        untracked(() => {
          if (now === settled) return;
          settled = now;
          emit('change', { split: now });
        });
      });

      const control = slider({
        name: computed(() => props.dividerName),
        value: split,
        min: limits.min,
        max: limits.max,
        /**
         * Says the place of the divider.
         *
         * @param value - The split.
         * @returns Such as "Before 50 percent".
         */
        spoken: (value) => say(props.spokenText, { n: value }),
      });

      const position = computed(() => `${split.value}%`);
      const picture = div(
        {
          class: 'cmp',
          ...scrub({
            /**
             * Gives the range that takes the focus.
             *
             * @returns The range.
             */
            range: () => control.querySelector('input') as HTMLInputElement,
            /**
             * Puts the divider under the pointer.
             *
             * @param share - Where the pointer is, from 0 to 1.
             */
            follow: (share) => {
              split.value = readSplit(String(share * 100));
            },
            /**
             * Remembers the place of the divider before a drag.
             *
             * @returns What puts it back there.
             */
            hold: () => {
              const from = split.peek();
              return () => {
                split.value = from;
              };
            },
          }),
        },
        div({ class: 'side before' }, slot({ name: pictures[0] })),
        div({ class: 'side after' }, slot({ name: pictures[1] })),
        span({ class: 'line', 'aria-hidden': 'true' }),
        span({ class: 'handle', 'aria-hidden': 'true' }, '‹ ›'),
        control,
        span(
          { class: 'tag from', title: computed(() => props.beforeLabel) },
          () => props.beforeLabel,
        ),
        span({ class: 'tag to', title: computed(() => props.afterLabel) }, () => props.afterLabel),
      );
      effect(() => {
        picture.style.setProperty('--split', position.value);
      });

      return card(
        () => props.topLabel,
        picture,
        () => props.hint,
      );
    },
    {
      attributes: { split: String(limits.start), ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
