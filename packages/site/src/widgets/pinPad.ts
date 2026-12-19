import { computed, defineWidget, signal, tags } from 'ecmact';
import { icon } from '@site/widgets/icon';
import { announcer, fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div, i, p, span } = tags;

/** The family of the look. */
const family = fontFamily('martian-mono');

const css = `
  :host {
    display: block;
    max-width: 320px;
    font-family: var(--w-font, '${family}', ui-monospace, monospace);
  }
  .pad-box {
    --body: var(--w-bg, #e7e8eb);
    --ink: var(--w-fg, #23252b);
    --mute: color-mix(in srgb, var(--ink) 78%, var(--body));
    --orange: var(--w-accent, #ff5a1f);
    --focus: color-mix(in srgb, var(--orange) 70%, #000);
    box-sizing: border-box; padding: 20px 20px 16px; border-radius: 8px; color: var(--ink);
    background: linear-gradient(180deg, color-mix(in srgb, var(--body) 60%, #fff), var(--body));
    font: 400 12px/1.4 var(--w-font, '${family}', ui-monospace, monospace);
    box-shadow: inset 0 1px 0 #fff, inset 0 -2px 0 #d4d6db, 0 18px 36px -20px #23252b55;
  }
  .pad-box *, .pad-box *::before, .pad-box *::after { box-sizing: border-box; }
  .hd { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
  .count { color: var(--mute); }
  .wells { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0 18px; }
  .wells i { position: relative; height: 46px; border-radius: 6px; background: #dcdee2; overflow: hidden; box-shadow: inset 0 2px 4px #a9adb666, inset 0 -1px 0 #ffffffaa; }
  .wells i.f::before {
    content: ''; position: absolute; inset: 0; transform-origin: 50% 100%;
    background: linear-gradient(180deg, #ffffff8c 0 18%, transparent 46%), radial-gradient(120% 90% at 50% 110%, #c93a0a, transparent 70%), var(--orange);
  }
  .wells i.f::after { content: ''; position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: #fff; }
  .wells i.next::before { content: ''; position: absolute; left: 50%; bottom: 10px; width: 14px; height: 2px; margin-left: -7px; border-radius: 1px; background: var(--focus); }
  .pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .k {
    display: grid; place-items: center; height: 50px; border: 0; border-radius: 6px; color: var(--ink); cursor: pointer;
    background: linear-gradient(180deg, #ffffff 0 42%, #f1f2f4 58%, #e9eaed), #fafafb;
    font: 400 20px/1 var(--w-font, '${family}', ui-monospace, monospace);
    box-shadow: inset 0 1px 0 #fff, 0 0 0 1px #c9ccd2, 0 3px 0 #b9bdc5, 0 6px 10px -4px #23252b40;
  }
  .k:active { transform: translateY(2px); box-shadow: inset 0 1px 0 #fff, 0 0 0 1px #c9ccd2, 0 1px 0 #b9bdc5; }
  .k.fn { color: var(--mute); }
  .k.ok { background: linear-gradient(180deg, #ff8a5c 0 40%, var(--orange) 60%, #f04a10); color: #fff; box-shadow: inset 0 1px 0 #ffc2a8, 0 0 0 1px #d9440f, 0 3px 0 #b83a0c, 0 6px 10px -4px #ff5a1f66; }
  .k:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .note { margin: 14px 0 0; min-height: 1.4em; color: var(--mute); font-size: 11px; }
  .note.bad { color: #b3261e; }
  @media (prefers-reduced-motion: no-preference) {
    .wells i.f::before { animation: fill 0.5s cubic-bezier(0.3, 1.3, 0.5, 1) both; }
    .wells i.f::after { animation: dot 0.3s 0.3s ease both; }
    .wells i.next::before { animation: caret 1.1s steps(2, jump-none) infinite; }
    .k { transition: transform 0.08s ease, box-shadow 0.08s ease; }
    .bad-run .wells { animation: shake 0.3s ease; }
    @keyframes fill { from { transform: scaleY(0); } }
    @keyframes dot { from { transform: scale(0); } }
    @keyframes caret { 50% { opacity: 0; } }
    @keyframes shake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  }
`;

/** How many digits a code has. */
export const codeLength = 4;

/**
 * Reads the code of the pad: exactly four digits. Anything else gives the fallback.
 *
 * @param value - The attribute value.
 * @param fallback - The code to use instead.
 * @returns The code.
 */
export const readCode = (value: string, fallback: string) =>
  /^\d{4}$/.test(value.trim()) ? value.trim() : fallback;

/** The keys of the pad, in order. */
const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];

/**
 * Registers `<pin-pad>`: a keypad for a four-digit code, with the digits filling the wells one after another. It
 * only compares what is typed with the `code` attribute, in the page; nothing is stored or sent. The keys of the
 * keyboard work too: digits, Backspace and Enter.
 * Attributes: `code` (the right code, four digits; `2580` for any other value), `heading` (the line on top; `Enter the
 * code` when empty).
 * Event: `check` with `{ correct }`, when the visitor presses the check key with four digits typed. The detail never
 * holds the digits.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const definePinPad = () =>
  defineWidget(
    'pin-pad',
    ({ props, emit }) => {
      useFonts(['martian-mono']);
      const typed = signal('');
      const note = signal('Demo only. Nothing is stored.');
      const wrong = signal(false);
      const spoken = signal('');
      const speech = announcer(spoken);
      const count = computed(() => typed.value.length);
      /**
       * Shows a message below the keys and says it to assistive technology.
       *
       * @param text - The message.
       * @param bad - Whether it is an error.
       */
      const tell = (text: string, bad: boolean) => {
        note.value = text;
        wrong.value = bad;
        speech.say(text);
      };
      /**
       * Adds a digit, up to the length of the code.
       *
       * @param digit - The digit.
       */
      const add = (digit: string) => {
        if (typed.value.length >= codeLength) return;
        typed.value += digit;
        wrong.value = false;
        note.value = 'Demo only. Nothing is stored.';
      };
      /** Takes the last digit back. */
      const del = () => {
        typed.value = typed.value.slice(0, -1);
        wrong.value = false;
        note.value = 'Demo only. Nothing is stored.';
      };
      /** Checks the code. */
      const check = () => {
        if (typed.value.length < codeLength) {
          tell(`Enter ${codeLength} digits first.`, true);
          return;
        }
        const correct = typed.value === readCode(props.code, '2580');
        emit('check', { correct });
        tell(correct ? 'Code accepted.' : 'Wrong code, try again.', !correct);
        if (!correct) typed.value = '';
      };
      /**
       * Handles a key of the keyboard.
       *
       * @param event - The keyboard event.
       */
      const onKey = (event: KeyboardEvent) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (/^\d$/.test(event.key)) add(event.key);
        else if (event.key === 'Backspace') del();
        else if (event.key === 'Enter' && !(event.target as Element).matches('.fn, .ok')) check();
        else return;
        event.preventDefault();
      };
      /**
       * Makes the handler of a digit key.
       *
       * @param value - The digit.
       * @returns The handler.
       */
      const digit = (value: string) => () => {
        add(value);
      };
      /**
       * Makes a key of the pad.
       *
       * @param key - The digit, `del` or `ok`.
       * @returns The button.
       */
      const makeKey = (key: string) => {
        if (key === 'del')
          return button(
            { type: 'button', class: 'k fn', 'aria-label': 'Delete the last digit', onclick: del },
            icon(20, 'M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6zM12 10l4 4m0-4-4 4', 1.7),
          );
        if (key === 'ok')
          return button(
            { type: 'button', class: 'k ok', 'aria-label': 'Enter the code', onclick: check },
            icon(20, 'M5 12.5 10 17l9-10', 2.2),
          );
        return button({ type: 'button', class: 'k', onclick: digit(key) }, key);
      };
      /**
       * Makes a well: filled when its digit is typed, marked as the next one when it is the place of the next digit.
       *
       * @param index - The place of the well.
       * @returns The well.
       */
      const well = (index: number) =>
        i({
          class: computed(() => (index < count.value ? 'f' : index === count.value ? 'next' : '')),
        });

      return div(
        { class: computed(() => ({ 'pad-box': true, 'bad-run': wrong.value })), onkeydown: onKey },
        div(
          { class: 'hd' },
          span(computed(() => props.heading.trim() || 'Enter the code')),
          span(
            { class: 'count' },
            computed(() => `${count.value} of ${codeLength}`),
          ),
        ),
        div(
          {
            class: 'wells',
            role: 'img',
            'aria-label': computed(() => `${count.value} of ${codeLength} digits entered`),
          },
          Array.from({ length: codeLength }, (_, index) => well(index)),
        ),
        div({ class: 'pad' }, keys.map(makeKey)),
        p(
          { class: computed(() => ({ note: true, bad: wrong.value })) },
          computed(() => note.value),
        ),
        span(
          {
            role: 'status',
            style: {
              position: 'absolute',
              width: '1px',
              height: '1px',
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
            },
          },
          spoken,
        ),
      );
    },
    { attributes: { code: '2580', heading: 'Enter the code' }, css: widgetCss(css) },
  );
