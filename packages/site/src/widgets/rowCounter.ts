import { computed, defineWidget, effect, each, signal, tags, untracked } from 'ecmact';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { b, button, div, i, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 20rem;
    font-family: var(--w-font, '${fontFamily('figtree')}', ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', system-ui, sans-serif);
  }
  .rows {
    --deep: color-mix(in srgb, var(--w-fg, #fff6ea) 18%, color-mix(in srgb, var(--w-bg, #2d43ff) 70%, #000000));
    --display: var(--w-font, '${fontFamily('unbounded')}', '${fontFamily('figtree')}', ui-rounded, system-ui, sans-serif);
    --pebble: color-mix(in srgb, var(--w-bg, #2d43ff) 78%, #ffffff);
    --hot: var(--w-accent, #ffc61a);
    --tomato: #ff4b2b;
    box-sizing: border-box;
    padding: 22px 22px 24px;
    border-radius: 42px 38px 46px 40px;
    background: var(--w-bg, #2d43ff);
    color: var(--w-fg, #fff6ea);
    text-align: center;
    box-shadow: inset 0 6px 10px #ffffff33, inset 0 -10px 18px var(--deep), 0 18px 34px -16px var(--deep);
  }
  .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; font-family: var(--display); font-size: 17px; font-weight: 500; line-height: 1.2; text-align: start; }
  .undo {
    flex: none; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0;
    border-radius: 52% 48% 46% 54% / 56% 50% 50% 44%; background: var(--pebble); color: var(--w-fg, #fff6ea);
    font: inherit; font-size: 20px; cursor: pointer; box-shadow: inset 0 3px 4px #ffffff44, inset 0 -4px 6px var(--deep), 0 4px 8px -2px #0d178a88;
  }
  .undo:disabled { opacity: 0.8; cursor: default; }
  .big {
    position: relative; display: grid; place-items: center; align-content: center; gap: 4px; width: 210px; max-width: 100%; height: 196px; margin: 18px auto 0; padding: 0; border: 0;
    border-radius: 54% 46% 50% 50% / 48% 52% 48% 52%; color: #2b0a00; font: inherit; cursor: pointer;
    background: radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--tomato) 70%, #ffffff) 0, var(--tomato) 42%, color-mix(in srgb, var(--tomato) 92%, #000000) 100%);
    box-shadow: inset 0 10px 16px #ffffff55, inset 0 -16px 24px color-mix(in srgb, var(--tomato) 70%, #000000), 0 16px 0 -4px var(--deep), 0 24px 30px -8px #0d178a99;
  }
  .big::before { content: ''; position: absolute; inset: 14px; border: 3px dashed var(--hot); border-radius: inherit; pointer-events: none; }
  .big > * { position: relative; }
  .big b { font-family: var(--display); font-size: 76px; font-weight: 800; line-height: 1; letter-spacing: -0.03em; }
  .big span { font-size: 14px; font-weight: 700; }
  .repeat { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 26px; }
  .repeat i { width: 22px; height: 22px; border-radius: 50% 46% 52% 48%; background: var(--pebble); box-shadow: inset 0 3px 3px #ffffff33, inset 0 -3px 4px var(--deep); }
  .repeat i.on { background: var(--hot); box-shadow: inset 0 3px 3px #ffffffaa, inset 0 -3px 4px color-mix(in srgb, var(--hot) 70%, #000000), 0 3px 6px -2px #0d178a88; }
  .next { margin-top: 12px; font-size: 14.5px; font-weight: 600; }
  button:focus-visible { outline: 3px solid var(--w-fg, #fff6ea); outline-offset: 4px; }
  @media (prefers-reduced-motion: no-preference) {
    .big { transition: transform 0.45s cubic-bezier(0.3, 1.8, 0.5, 1); animation: spring 1.1s cubic-bezier(0.3, 1.6, 0.4, 1) both 0.2s; }
    .big:active { transform: scale(0.92, 0.88); transition-duration: 0.08s; }
    .repeat i.on { animation: bead 0.7s cubic-bezier(0.3, 1.8, 0.5, 1) both; }
    @keyframes spring { 0% { transform: scale(0.6, 0.5); } 45% { transform: scale(1.06, 1.1); } 70% { transform: scale(0.97, 0.95); } }
    @keyframes bead { from { transform: scale(0); } }
  }
`;

/** The most dots that a repeat shows. */
const mostRepeat = 24;

/**
 * Reads the count that is kept for a pattern. A storage that throws, and a value that is not a whole number, give 0.
 *
 * @param key - The name the count is kept under.
 * @returns The count.
 */
const readCount = (key: string) => {
  try {
    const count = Number.parseInt(localStorage.getItem(key) ?? '', 10);
    return Number.isFinite(count) && count >= 0 ? count : 0;
  } catch {
    return 0;
  }
};

/**
 * Keeps the count of a pattern. A storage that throws is ignored, so that the count still works for the visit.
 *
 * @param key - The name to keep the count under.
 * @param count - The count.
 */
const writeCount = (key: string, count: number) => {
  try {
    localStorage.setItem(key, String(count));
  } catch {
    /* The count stays for this visit only. */
  }
};

/**
 * Registers `<row-counter>`: one big round button that counts the rows of a knitting pattern, a button to take a row
 * back, and the position in a repeat. The count is kept in the browser for each `pattern`, so a reload goes on from
 * it; where the storage is blocked it still counts for the visit.
 * Attributes: `pattern` (the name of the pattern, which the count is kept under; `Pattern` when empty), `repeat` (how
 * many rows make a repeat, up to 24; `0`, a negative or malformed value, and the default, show no repeat).
 * Event: `row` with `{ pattern, count }`, when the count changes.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineRowCounter = () =>
  defineWidget(
    'row-counter',
    ({ props, emit }) => {
      useFonts(['figtree', 'unbounded']);
      /**
       * Reads the name of the pattern: the attribute, or `Pattern` when it is empty.
       *
       * @returns The name.
       */
      const pattern = () => props.pattern.trim() || 'Pattern';
      /**
       * Names the place the count is kept under.
       *
       * @returns The key.
       */
      const key = () => `ecmact-row-counter:${pattern()}`;
      const count = signal(0);
      effect(() => {
        const name = key();
        untracked(() => {
          count.value = readCount(name);
        });
      });
      /**
       * Reads the length of the repeat: a whole number from 1 to 24, or 0 for none.
       *
       * @returns The number of rows.
       */
      const repeat = () => {
        const rows = Math.floor(props.repeat);
        return rows >= 1 ? Math.min(rows, mostRepeat) : 0;
      };
      const position = computed(() => count.value % repeat());
      /**
       * Changes the count, keeps it and says so.
       *
       * @param next - The new count.
       */
      const set = (next: number) => {
        count.value = next;
        writeCount(key(), next);
        emit('row', { pattern: pattern(), count: next });
      };
      const dots = computed(() => Array.from({ length: repeat() }, (_, index) => index));
      const shown = computed(() => String(count.value));
      const label = computed(() => `Add a row, now row ${count.value}`);
      const none = computed(() => count.value === 0);
      const place = computed(() => `Row ${position.value} of a repeat of ${repeat()}`);
      const nextText = computed(() => {
        const turn = Math.floor(count.value / repeat()) + 1;
        return `Repeat ${turn} · next starts at row ${turn * repeat() + 1}`;
      });
      /** Takes a row back. */
      const back = () => {
        set(count.value - 1);
      };
      /** Adds a row. */
      const add = () => {
        set(count.value + 1);
      };
      /**
       * Names a dot of the repeat by its place, so that every dot keeps its node.
       *
       * @param index - The place.
       * @returns The key.
       */
      const byIndex = (index: number) => index;
      /**
       * Makes a dot of the repeat, which is filled up to the position.
       *
       * @param index - The place of the dot.
       * @returns The dot.
       */
      const dot = (index: number) => i({ class: computed(() => ({ on: index < position.value })) });

      return div(
        { class: 'rows' },
        div(
          { class: 'top' },
          span(pattern),
          button(
            {
              type: 'button',
              class: 'undo',
              'aria-label': 'Undo one row',
              disabled: none,
              onclick: back,
            },
            '↩',
          ),
        ),
        button(
          { type: 'button', class: 'big', 'aria-label': label, onclick: add },
          b(shown),
          span('tap for a row'),
        ),
        () =>
          repeat() > 0 && [
            div(
              { class: 'repeat', role: 'img', 'aria-label': place },
              each(dots, dot, { by: byIndex }),
            ),
            div({ class: 'next' }, nextText),
          ],
      );
    },
    { attributes: { pattern: 'Pattern', repeat: 0 }, css: widgetCss(css) },
  );
