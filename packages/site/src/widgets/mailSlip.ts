import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { announcer, fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div, form, h4, i, input, p, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 330px;
    padding-top: 50px;
    font-family: var(--w-font, ${fontFamily('besley')}, Clarendon, Georgia, serif);
  }
  .wg {
    --blue: #2d3cff;
    --flap: #4b5aff;
    --lemon: #fff27a;
    --ink: #15125e;
    --red: #d6213f;
    perspective: 700px;
    color: var(--ink);
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  .env {
    position: relative; padding: 66px 18px 16px; border-radius: 6px 6px 26px 18px / 6px 6px 18px 28px;
    background: repeating-linear-gradient(115deg, #ffffff08 0 2px, transparent 2px 5px), var(--blue);
    box-shadow: inset 0 -2px 0 #0000002e, 0 22px 34px -22px #15125ecc;
  }
  .flap {
    position: absolute; inset: 0 0 auto 0; height: 52px; transform-origin: 50% 0;
    background: linear-gradient(#5f6dff, var(--flap)); clip-path: polygon(0 0, 100% 0, 52% 100%, 48% 100%);
    filter: drop-shadow(0 4px 0 #15125e40);
  }
  .letter {
    position: relative; padding: 18px 20px; transform: rotate(-1.6deg); border-radius: 3px 14px 4px 18px / 16px 4px 14px 3px;
    background: radial-gradient(#15125e0d 1px, transparent 1.2px) 0 0 / 7px 7px, var(--lemon);
    box-shadow: 0 10px 18px -12px #15125e;
  }
  h4 { margin: 0 64px 8px 0; font-size: 25px; font-weight: 800; line-height: 1.08; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  .letter p { margin: 0; font-size: 14.5px; font-style: italic; line-height: 1.45; }
  .stamp {
    position: absolute; top: 14px; right: 14px; width: 46px; height: 54px; padding: 4px; transform: rotate(5deg);
    background:
      radial-gradient(circle at 50% 0, transparent 3px, #fff 3.5px) 0 -3px / 8px 8px repeat-x,
      radial-gradient(circle at 50% 100%, transparent 3px, #fff 3.5px) 0 calc(100% + 3px) / 8px 8px repeat-x,
      #fff;
  }
  .stamp i {
    display: block; height: 100%;
    background: radial-gradient(circle at 50% 62%, var(--lemon) 0 7px, transparent 7.5px), linear-gradient(var(--red) 0 60%, var(--blue) 60%);
  }
  .slot { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 0; }
  input {
    flex: 1 1 9rem; min-width: 0; padding: 11px 14px; border: 0; border-radius: 14px 4px 12px 5px / 5px 12px 4px 14px;
    background: #fff; color: var(--ink); font: inherit; font-size: 14px; line-height: 1.2;
  }
  input::placeholder { color: #15125eb3; }
  input[aria-invalid='true'] { box-shadow: 0 0 0 3px var(--red); }
  button {
    flex: none; padding: 10px 16px 11px; border: 2px solid var(--ink); border-radius: 22px 8px 20px 9px / 9px 20px 8px 22px;
    background: var(--red); color: #fff; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; box-shadow: 3px 3px 0 var(--ink);
  }
  button:hover { transform: translate(-1px, -1px) rotate(-2deg); box-shadow: 4px 4px 0 var(--ink); }
  button:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--ink); }
  input:focus-visible, button:focus-visible { outline: 2px solid var(--lemon); outline-offset: 2px; }
  .say { min-height: 1.45em; margin: 10px 2px 0; font-size: 13px; line-height: 1.35; color: #ffffff; }
  .note { margin: 6px 2px 0; font-size: 12.5px; font-style: italic; color: #dfe3ff; }
  @media (prefers-reduced-motion: no-preference) {
    .flap { animation: fold 7s cubic-bezier(0.6, 0, 0.3, 1) infinite; }
    .letter { animation: rise 7s cubic-bezier(0.6, 0, 0.3, 1) infinite; }
    button { transition: transform 0.15s, box-shadow 0.15s; }
    @keyframes fold {
      0%, 38% { transform: rotateX(0deg); }
      50%, 88% { transform: rotateX(178deg); background: #6e7bff; }
      100% { transform: rotateX(0deg); }
    }
    @keyframes rise {
      0%, 44%, 96%, 100% { transform: rotate(-1.6deg); }
      56%, 84% { transform: translateY(-12px) rotate(-2.6deg); }
    }
  }
`;

/** The longest address that an email can have. */
const longest = 254;

/**
 * Judges an address: one at-sign, a name before it, a host with a dot after it, no space, and not longer than an
 * email can be. It does not look for the host, since the widget sends nothing.
 *
 * @param value - The text that the visitor typed.
 * @returns `true` for an address.
 */
export const isAddress = (value: string) =>
  value.length <= longest && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value);

/**
 * Registers `<mail-slip>`: an ultramarine envelope whose flap folds open and shut over a lemon letter, with a field
 * for an address and a button. It is a demo: it checks the address, fires an event and sends nothing anywhere, and
 * says so on the slip. An address that is not valid is refused in text and with `aria-invalid`.
 * Attributes: `heading` (the headline of the letter, `One letter when a release lands` when empty), `text` (the line
 * under it, `Release notes and nothing else. Leave with one click.` when empty), `button` (the words on the button,
 * `Subscribe` when empty).
 * Event: `subscribe` with `{ email }`, when the visitor sends a valid address.
 * Custom properties: `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineMailSlip = () =>
  defineWidget(
    'mail-slip',
    ({ props, emit }) => {
      useFonts(['besley']);
      const address = signal('');
      const message = signal('');
      const speech = announcer(message);
      effect(() => untracked(() => speech.stop));
      const refused = signal(false);
      const statusId = 'ms-status';
      /**
       * Reads an attribute as text, or the default when it is empty.
       *
       * @param value - The attribute.
       * @param fallback - The default.
       * @returns The text.
       */
      const words = (value: string, fallback: string) => value.trim() || fallback;
      /**
       * Checks the address and answers: a valid one is announced and fired, any other is refused.
       *
       * @param event - The submit event.
       */
      const send = (event: Event) => {
        event.preventDefault();
        const email = address.value.trim();
        if (isAddress(email)) {
          refused.value = false;
          speech.say(`Thanks. This is a demo, so nothing was sent to ${email}.`);
          emit('subscribe', { email });
          return;
        }
        refused.value = true;
        speech.say('Enter an address like you@example.com.');
      };
      /**
       * Drops the message when the visitor types again.
       *
       * @param event - The input event.
       */
      const typed = (event: Event) => {
        address.value = (event.target as HTMLInputElement).value;
        refused.value = false;
        speech.say('');
      };

      return div(
        { class: 'wg' },
        div(
          { class: 'env' },
          i({ class: 'flap', 'aria-hidden': 'true' }),
          div(
            { class: 'letter' },
            h4(() => words(props.heading, 'One letter when a release lands')),
            p(() => words(props.text, 'Release notes and nothing else. Leave with one click.')),
            span({ class: 'stamp', 'aria-hidden': 'true' }, i()),
          ),
          form(
            { class: 'slot', novalidate: true, onsubmit: send },
            input({
              type: 'email',
              autocomplete: 'email',
              placeholder: 'you@example.com',
              'aria-label': 'Email address',
              'aria-invalid': computed(() => (refused.value ? 'true' : undefined)),
              'aria-describedby': computed(() => (refused.value ? statusId : undefined)),
              oninput: typed,
            }),
            button({ type: 'submit' }, () => words(props.button, 'Subscribe')),
          ),
          p({ class: 'say', id: statusId, role: 'status' }, message),
          p({ class: 'note' }, 'Demo only. No email is sent.'),
        ),
      );
    },
    { attributes: { heading: '', text: '', button: '' }, css: widgetCss(css) },
  );
