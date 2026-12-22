import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { brutalCss, brutalFace, brutalLoud, brutalMono, useBrutal } from '@site/widgets/brutal';
import { action, controlsCss, textField } from '@site/widgets/controls';
import { widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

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

const css = `
  .card { background: var(--w-bg, ${brutalLoud}); }
  .body { gap: 10px; justify-content: space-between; }
  .heading { margin: 0; font-family: var(--w-display, ${brutalFace}); font-size: 34px; font-weight: 400; line-height: 0.95; letter-spacing: -0.02em; text-transform: uppercase; }
  .heading.clamp { -webkit-line-clamp: 3; line-clamp: 3; }
  .c-field label { font-family: ${brutalMono}; font-size: 12px; font-weight: 700; }
  .c-field input { border: 3px solid var(--w-fg, #000000); border-radius: var(--w-control-radius, 0); background: #ffffff; color: #000000; font-family: ${brutalMono}; font-size: 15px; }
  .c-field input::placeholder { color: #595959; opacity: 1; }
  .c-error { font-family: ${brutalMono}; font-size: 12px; font-weight: 700; min-height: 0; }
  .cta .c-btn { display: block; width: 100%; padding: 0 12px; border: 3px solid var(--w-fg, #000000); background: var(--w-fg, #000000); color: var(--w-accent, ${brutalLoud}); font-family: var(--w-display, ${brutalFace}); font-size: 15px; font-weight: 400; line-height: 40px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .line { margin: 0; font-family: ${brutalMono}; font-size: 12px; font-weight: 700; line-height: 1.3; }
  .line.clamp { -webkit-line-clamp: 2; line-clamp: 2; }
`;

/**
 * Registers `<waitlist-card>`: a card of the brutal family with one real `input` that takes an email address, with a
 * visible label and an error text that the field points to. The address is checked for its form only; a refused value
 * sets `aria-invalid` and shows the reason. Enter in the field and the action both send it. The address is held in the
 * field and leaves the widget in the event only: nothing is stored, logged or sent (B07). The position line shows
 * only when the host page gives a position (B04).
 * Attributes: `position` (a whole number from 1 up, set by the page when it has one after a `join`; empty or anything
 * else shows no line) and the words of the table of defaults (`top-label`, `heading`, `field-label`, `placeholder`,
 * `cta`, `position-text`, `error-text`, `done-text`).
 * Events: `join`, with `{ email }`, when a whole address is sent; the same address is not sent twice in a row.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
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
      /**
       * Checks the address and sends it, unless it is the one that was just sent.
       *
       * @param text - What the field holds.
       */
      const join = (text: string) => {
        const address = readAddress(text);
        if (address === undefined) {
          error.value = props.errorText;
          return;
        }
        if (joined.value && address === sent) return;
        sent = address;
        joined.value = true;
        emit('join', { email: address });
      };
      return card(
        () => props.topLabel,
        [
          p({ class: 'heading clamp', title: heading }, heading),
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
          div(
            { 'aria-live': 'polite' },
            () => (joined.value ? p({ class: 'line clamp' }, props.doneText) : null),
            () =>
              position.value === undefined
                ? null
                : p({ class: 'line clamp' }, say(props.positionText, { n: position.value })),
          ),
        ],
      );
    },
    {
      attributes: { position: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + brutalCss + controlsCss + css),
    },
  );
