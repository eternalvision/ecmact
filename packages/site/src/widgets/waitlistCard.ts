import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { brutalCss, brutalFace, brutalLoud, brutalMono, useBrutal } from '@site/widgets/brutal';
import { action, controlsCss, textField } from '@site/widgets/controls';
import { fontFamily, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, h2, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'WAITLIST',
  heading: 'Join the line.',
  'field-label': 'EMAIL',
  placeholder: 'you@domain.com',
  cta: 'GET MY SPOT →',
  'position-text': "YOU'LL BE #{n} IN LINE",
  'error-text': 'ENTER A FULL EMAIL ADDRESS',
  'done-text': "YOU'RE ON THE LIST",
};

/** What the line shows while the page gives no number: the placeholder of the board, never an invented one (B04). */
const sampleData = { position: '[N]' };

/** The longest address that is taken, as the standard has it. */
const mostAddress = 254;

/** The largest position that the card shows; a larger number is read as no position. */
const mostPosition = 1_000_000_000;

/** The form of an address: something, an at sign, a host with a dot and a last part of two letters or more. */
const addressPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[^\s@.]{2,}$/;

/**
 * Checks the form of an address that the visitor typed (AC-02). It is a check of form: whether the address exists is
 * for the host page to find out.
 *
 * @param value - The text of the field.
 * @returns The address with no space around it, or `undefined` when it is refused.
 */
export const readAddress = (value: string) => {
  const address = value.trim();
  return address.length <= mostAddress && addressPattern.test(address) ? address : undefined;
};

/**
 * Reads the attribute `position`: a whole number from 1 up. Anything else is no position, and the line does not show
 * (B04).
 *
 * @param value - The value of the attribute.
 * @returns The position, or `undefined`.
 */
export const readPosition = (value: string) => {
  const text = value.trim();
  const position = text === '' ? Number.NaN : Number(text);
  return Number.isInteger(position) && position >= 1 && position <= mostPosition
    ? position
    : undefined;
};

/** The face of the action: its arrow is not in Archivo Black, and the board draws it with the arrow of Helvetica (D232). */
const arrowFace = `'${fontFamily('archivo-black')}', 'Archivo Black', Helvetica, sans-serif`;

const css = `
  .card { gap: 0; padding: 26px; background: var(--w-bg, ${brutalLoud}); font-family: var(--w-font, ${brutalMono}); line-height: normal; }
  .label { font-family: var(--w-font, ${brutalMono}); font-size: 15px; font-weight: 700; letter-spacing: normal; line-height: normal; text-transform: none; }
  .body { display: contents; }
  .heading { margin: 0; font-family: var(--w-display, ${brutalFace}); font-size: 40px; font-weight: 400; line-height: 0.95; letter-spacing: -0.02em; text-transform: uppercase; }
  .heading.clamp { flex: 0 1 auto; min-height: 0; -webkit-line-clamp: 3; line-clamp: 3; padding: 1px 0; margin: -1px 0; }
  .card:has(.c-error:not(:empty)) .heading { font-size: 28px; }
  .stack { flex: none; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .form, .c-field { min-width: 0; }
  .c-field label { overflow-wrap: anywhere; font-family: ${brutalMono}; font-size: 12px; font-weight: 700; line-height: normal; }
  .c-field input { box-sizing: border-box; width: 100%; min-width: 0; padding: 10px 12px; border: 3px solid var(--w-fg, #000000); border-radius: var(--w-control-radius, 0); background: #ffffff; color: #000000; font-family: ${brutalMono}; font-size: 15px; line-height: 1.2; }
  .c-field input::placeholder { color: #757575; opacity: 1; }
  .c-error { font-family: ${brutalMono}; font-size: 12px; font-weight: 700; min-height: 0; }
  .c-error:empty { position: absolute; }
  .cta .c-btn { display: block; box-sizing: border-box; min-height: 46px; width: 100%; max-width: 100%; min-width: 0; padding: 0 12px; border: 3px solid var(--w-fg, #000000); background: var(--w-fg, #000000); color: var(--w-accent, ${brutalLoud}); font-family: var(--w-display, ${arrowFace}); font-size: 15px; font-weight: 400; line-height: 40px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .line { margin: 0; overflow-wrap: anywhere; font-family: ${brutalMono}; font-size: 12px; font-weight: 700; line-height: normal; }
  .line.clamp { -webkit-line-clamp: 1; line-clamp: 1; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<waitlist-card>`: a card of the brutal family with one real `input` that takes an email address, with a
 * visible label and an error text that the field points to. The address is checked for its form only; a refused value
 * sets `aria-invalid` and shows the reason. Enter in the field and the action both send it. The address is held in the
 * field and leaves the widget in the event only: nothing is stored, logged or sent (B07). The position line
 * holds the number of the host page, or the board's `[N]` while there is none (B04, D232).
 * Attributes: `position` (a whole number from 1 up, set by the page when it has one after a `join`; empty or anything
 * else shows `[N]`) and the words of the table of defaults (`top-label`, `heading`, `field-label`, `placeholder`,
 * `cta`, `position-text`, `error-text`, `done-text`).
 * Events: `join`, with `{ email }`, when a whole address is sent; the same address is not sent twice in a row (an edit that comes back to it is the same address).
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`, `--w-control-radius`.
 *
 * @returns The registered element class.
 */
export const defineWaitlistCard = () =>
  defineWidget(
    'waitlist-card',
    ({ props, emit }) => {
      useBrutal();
      const email = signal('');
      const error = signal('');
      const joined = signal(false);
      const heading = computed(() => props.heading);
      let sent = '';
      // a change of the text takes back the error and the "you are on the list" line.
      effect(() => {
        void email.value;
        untracked(() => {
          error.value = '';
          joined.value = false;
        });
      });
      const position = computed(() => readPosition(props.position));
      // one line: the number of the page or the board's placeholder; after a send with no number, that it was sent.
      const line = computed(() =>
        joined.value && position.value === undefined
          ? props.doneText
          : say(
              // with no number there is no plural to choose: the last form is the general one.
              position.value === undefined
                ? (props.positionText.split('|').pop() as string)
                : props.positionText,
              { n: position.value ?? sampleData.position },
            ),
      );
      // what a screen reader is told after a send: that it was sent, and the number once the page has one.
      const sentText = computed(() => {
        if (!joined.value) return '';
        return position.value === undefined ? props.doneText : `${props.doneText}. ${line.value}`;
      });
      /**
       * Checks the address and sends it, unless it is the one that was just sent.
       *
       * @param text - What the field holds.
       */
      const join = (text: string) => {
        const address = readAddress(text);
        if (address === undefined) {
          error.value = props.errorText.trim() || wordDefaults['error-text'];
          return;
        }
        joined.value = true;
        if (address === sent) return;
        sent = address;
        emit('join', { email: address });
      };
      return card(
        () => props.topLabel,
        [
          h2({ class: 'heading clamp', title: heading }, heading),
          div(
            { class: 'stack' },
            div({ class: 'form' }, () =>
              textField({
                label: props.fieldLabel,
                value: email,
                error,
                type: 'email',
                autocomplete: 'email',
                placeholder: props.placeholder,
                onsubmit: join,
              }),
            ),
            div({ class: 'cta' }, () => {
              const send = action({
                label: props.cta,
                /**
                 * Sends what the field holds.
                 */
                onpress: () => {
                  join(email.peek());
                },
              });
              send.title = props.cta;
              return send;
            }),
            div({ class: 'line clamp', title: line }, line),
            span({ class: 'c-vh', role: 'status' }, sentText),
          ),
        ],
      );
    },
    {
      attributes: { position: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + brutalCss + controlsCss + css),
    },
  );
