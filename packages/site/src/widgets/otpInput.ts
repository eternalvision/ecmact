import { computed, defineWidget, effect, signal, tags } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { hiTechCss, useHiTech } from '@site/widgets/hiTech';
import { action, codeCells, controlsCss } from '@site/widgets/controls';
import { widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'OTP-INPUT // VERIFY',
  'sent-text': 'Code sent to {to}',
  cta: '[ CONFIRM ]',
  'wait-text': 'RESEND IN {time}',
  'resend-label': 'RESEND',
  hint: 'PASTE WORKS',
  'field-name': 'Verification code',
};

/** How many digits a code has when `length` is missing or is not a whole number from 1 to {@link mostDigits}. */
const usualDigits = 6;

/** The most digits that the card draws: eight cells still fit the narrowest card, 240 pixels. */
export const mostDigits = 8;

/** The wait of the resend, in seconds, when `resend` is missing or is not a whole number from 0 to an hour. */
const usualWait = 30;

/** The longest wait that is taken, in seconds. */
const mostWait = 3600;

/**
 * Reads a whole number written with digits only, as the attributes `length` and `resend` are: no sign, no point, no
 * exponent and no hex, so `1e1` and `0x10` are not numbers here, and the empty text is not zero.
 *
 * @param value - The value of the attribute.
 * @returns The number, or `NaN`.
 */
const wholeNumber = (value: string) =>
  /^\d{1,4}$/.test(value.trim()) ? Number(value) : Number.NaN;

/**
 * Reads the attribute `length` (AC-05): a whole number of digits from 1 to eight. Anything else is the usual six.
 *
 * @param value - The value of the attribute.
 * @returns The number of cells.
 */
export const readLength = (value: string) => {
  const digits = wholeNumber(value);
  return digits >= 1 && digits <= mostDigits ? digits : usualDigits;
};

/**
 * Reads the attribute `resend`: the wait before the resend is offered, in whole seconds from 0 (offered at once) to
 * an hour. Anything else is thirty seconds.
 *
 * @param value - The value of the attribute.
 * @returns The wait in seconds.
 */
export const readWait = (value: string) => {
  const seconds = wholeNumber(value);
  return seconds >= 0 && seconds <= mostWait ? seconds : usualWait;
};

/**
 * Writes the seconds that are left as minutes and seconds, such as `0:24`.
 *
 * @param seconds - The seconds, 0 or more.
 * @returns The text.
 */
export const clockOf = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Finds how long the shown number of seconds stays right: the milliseconds until the time that is left drops to the
 * next lower whole second.
 *
 * @param rest - The milliseconds that are left, above 0.
 * @returns The milliseconds to wait.
 */
const untilChange = (rest: number) => rest - (Math.ceil(rest / 1000) - 1) * 1000;

/** The hue of this card, as the gallery board draws it: a green neon on a near-black green ground. */
const neon = '#9DFF6A';

/** The ground of this card, which a page changes with `--w-bg`. */
const ground = '#0B0F0C';

const css = `
  .card { border-radius: var(--w-radius, 10px); background: var(--w-bg, ${ground}); color: var(--w-accent, ${neon}); box-shadow: var(--w-shadow, 0 0 0 1px #9dff6a33, 0 18px 40px -16px #000000b3); }
  .card { padding: 26px; }
  .card::before { background: repeating-linear-gradient(0deg, #ffffff07 0 1px, transparent 1px 3px); }
  .card::after {
    --bracket: var(--w-accent, ${neon}); pointer-events: none;
    background:
      linear-gradient(var(--bracket), var(--bracket)) left 12px top 12px / 18px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 12px top 12px / 2px 18px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 12px top 12px / 18px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 12px top 12px / 2px 18px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 12px bottom 12px / 18px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 12px bottom 12px / 2px 18px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 12px bottom 12px / 18px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 12px bottom 12px / 2px 18px no-repeat;
  }
  .label { font-size: 15px; letter-spacing: 0.1em; }
  .body { display: contents; }
  .group { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .group.end { gap: 8px; }
  .top:empty { display: none; }
  .sent { margin: 0; font-size: 14px; font-weight: 500; line-height: 1.4; color: var(--w-fg, #CFEFC0); }
  .sent.clamp { -webkit-line-clamp: 2; line-clamp: 2; }
  .field { min-width: 0; }
  .c-code { gap: 5px; }
  .c-code span {
    border: 1px solid #9DFF6A55; border-color: color-mix(in srgb, var(--w-accent, ${neon}) 33.3%, transparent);
    border-radius: var(--w-control-radius, 0); color: var(--w-accent, ${neon}); font-family: inherit; font-size: 22px; font-weight: 700; max-width: none;
  }
  .c-code span.on { border-color: var(--w-accent, ${neon}); background: #9dff6a1a; background: color-mix(in srgb, var(--w-accent, ${neon}) 10%, transparent); }
  .cta .c-btn {
    display: block; width: 100%; max-width: 100%; padding: 0 12px; border: 1px solid var(--w-accent, ${neon}); border-radius: 2px;
    background: #9dff6a14; background: color-mix(in srgb, var(--w-accent, ${neon}) 8%, transparent); color: var(--w-accent, ${neon});
    font-size: 14px; font-weight: 700; letter-spacing: 0.2em; line-height: 44px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .cta .c-btn[aria-disabled='true'] { border-style: solid; }
  .foot { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-width: 0; }
  .foot .c-btn {
    max-width: 100%; border: 1px solid var(--w-accent, ${neon}); border-radius: 2px; color: var(--w-accent, ${neon});
    font-size: 12px; font-weight: 700; letter-spacing: 0.12em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .line { margin: 0; font-size: 12px; letter-spacing: 0.08em; color: var(--w-fg, #BFE8AE); }
  .line.clamp { -webkit-line-clamp: 2; line-clamp: 2; }
`;

/**
 * Registers `<otp-input>`: a card of the hi-tech family with one real `input` (`inputmode="numeric"`,
 * `autocomplete="one-time-code"`) under drawn cells, so the keyboard, assistive technology and the device's offer of a
 * code see one field. Typing fills from the left, Backspace clears, a pasted code fills every cell, and only digits
 * are taken. The code leaves the widget in the detail of `complete` and nowhere else (B07): it is sent when the last
 * cell is filled and again on `[ CONFIRM ]` or Enter while the code is whole, and it is not stored, logged, sent or
 * left in an attribute. The resend is offered once the wait of `resend` seconds is over; the countdown is not a live
 * region, so it is not announced each second; one polite status says the resend label when the wait is over. The wait runs only while the card is near the window and the tab is
 * visible; when the card comes back it shows the time that is left, or the resend if the wait is over.
 * Attributes: `length` (digits, 1 to 8; anything else is 6), `sent-to` (where the code went; empty shows no line),
 * `resend` (seconds, 0 to 3600; anything else is 30) and the words of the table of defaults (`top-label`, `sent-text`,
 * `cta`, `wait-text`, `resend-label`, `hint`, `field-name`).
 * Events: `complete`, with `{ code }`; `resend`, with no detail, when the resend is pressed (the wait then starts again).
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-shadow`, `--w-focus`,
 * `--w-control-radius`.
 *
 * @returns The registered element class.
 */
export const defineOtpInput = () =>
  defineWidget(
    'otp-input',
    ({ host, props, emit }) => {
      useHiTech();
      const code = signal('');
      const length = computed(() => readLength(props.length));
      const wait = computed(() => readWait(props.resend));
      const start = signal(Date.now());
      const now = signal(start.value);
      const near = signal(typeof IntersectionObserver === 'undefined');
      const seen = signal(!document.hidden);
      const left = computed(() =>
        Math.max(0, Math.ceil((start.value + wait.value * 1000 - now.value) / 1000)),
      );
      const whole = computed(() => code.value.length === length.value);
      const sent = computed(() => {
        const to = props.sentTo.trim();
        return to === '' ? '' : say(props.sentText, { to });
      });
      // a shorter `length` takes the digits that no longer fit.
      effect(() => {
        const most = length.value;
        if (code.peek().length > most) code.value = code.peek().slice(0, most);
      });
      effect(() => {
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near.value = (
                  entries[entries.length - 1] as IntersectionObserverEntry
                ).isIntersecting;
              });
        observer?.observe(host);
        /** Follows the tab: shown or hidden. */
        const visible = () => {
          seen.value = !document.hidden;
        };
        document.addEventListener('visibilitychange', visible);
        return () => {
          observer?.disconnect();
          document.removeEventListener('visibilitychange', visible);
        };
      });
      // the one timer: it ticks only while the wait runs and the card is seen (P04).
      effect(() => {
        const end = start.value + wait.value * 1000;
        let timer: ReturnType<typeof setTimeout> | undefined;
        /** Draws the time that is left now, and waits for the next whole second. */
        const run = () => {
          const at = Date.now();
          now.value = at;
          if (at < end) timer = setTimeout(run, untilChange(end - at));
        };
        if (near.value && seen.value) run();
        return () => clearTimeout(timer);
      });
      const field = div(
        {
          class: 'field',
          /**
           * Confirms the code on Enter, as a form would.
           *
           * @param event - The keyboard event.
           */
          onkeydown: (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || event.isComposing || !whole.peek()) return;
            event.preventDefault();
            emit('complete', { code: code.peek() });
          },
        },
        codeCells({
          name: computed(() => props.fieldName),
          length,
          value: code,
          /**
           * Sends the code once the last cell is filled.
           *
           * @param digits - The whole code.
           */
          oncomplete: (digits) => {
            emit('complete', { code: digits });
          },
        }),
      );
      /** Asks for a new code, starts the wait again and returns to the field with the old code selected, so the next code replaces it. */
      const again = () => {
        emit('resend');
        start.value = Date.now();
        now.value = start.value;
        const input = field.querySelector('input') as HTMLInputElement;
        input.focus();
        // the old code is selected, so that the next digit replaces it and no digit is cut off by a full field.
        input.select();
      };
      return card(
        () => props.topLabel,
        [
          div(
            { class: 'group' },
            div({ class: 'top' }, () =>
              sent.value === '' ? null : p({ class: 'sent clamp', title: sent }, sent),
            ),
            field,
          ),
          div(
            { class: 'group end' },
            div({ class: 'cta' }, () => {
              const confirm = action({
                label: props.cta,
                unavailable: !whole.value,
                /**
                 * Sends the whole code again, as the visitor's own word that it is the one.
                 */
                onpress: () => {
                  emit('complete', { code: code.peek() });
                },
              });
              confirm.title = props.cta;
              return confirm;
            }),
            div({ class: 'foot' }, () => {
              if (left.value > 0) {
                const line = `${say(props.waitText, { time: clockOf(left.value) })} · ${props.hint}`;
                return p({ class: 'line clamp', title: line }, line);
              }
              const resend = action({ label: props.resendLabel, onpress: again });
              resend.title = props.resendLabel;
              return [resend, p({ class: 'line clamp', title: props.hint }, props.hint)];
            }),
            // said once, when the wait is over; the countdown itself is never read out.
            div({ class: 'c-vh', role: 'status' }, () => (left.value > 0 ? '' : props.resendLabel)),
          ),
        ],
      );
    },
    {
      attributes: {
        length: String(usualDigits),
        sentTo: '',
        resend: String(usualWait),
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + hiTechCss + controlsCss + css),
    },
  );
