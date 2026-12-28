import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { editorialCss, useEditorial } from '@site/widgets/editorial';
import { readNumber, safeHref, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { a, b, button, div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  before: '',
  unit: '',
  after: '',
  note: '',
  cta: '',
};

/** The template state: what the sentence shows while the page gives no number (B04). */
const sampleData = {
  before: '[Before]',
  value: '[Number]',
  after: '[After]',
};

/** The longest count, and the count without the attribute `duration`, in milliseconds. */
const longest = 2000;
const usual = 1200;

/** The share of the widget that has to be in the window before the number counts; a little under half for rounding. */
const half = 0.49;

/** The points at which the observer reports, close enough for a widget that is never half in a low window. */
const steps = Array.from({ length: 11 }, (_, at) => at / 20);

/**
 * Says whether enough is in the window to count: half of the widget, or, for a widget so tall that half of it never
 * fits, a part that fills half of the window.
 *
 * @param seen - What the observer reports.
 * @returns Whether the count may start.
 */
const enough = (seen: IntersectionObserverEntry) => {
  if (seen.intersectionRatio >= half) return true;
  const room = seen.rootBounds?.height ?? window.innerHeight;
  return (
    seen.boundingClientRect.height * half > room && seen.intersectionRect.height >= room * half
  );
};

/**
 * Reads the attribute `value`: a number written with digits, with a minus sign and decimals if it has them. It is
 * shown as it is written, so it keeps the form that the page chose; longer than sixteen characters is no number.
 *
 * @param value - The value of the attribute.
 * @returns The number as written, or `undefined`.
 */
export const readStat = (value: string) => {
  const text = value.trim();
  return text.length <= 16 && /^-?\d+(\.\d+)?$/.test(text) ? text : undefined;
};

/**
 * Writes the number of one frame of the count, with the decimals of the final one.
 *
 * @param final - The number as the page wrote it.
 * @param share - How much of the count has passed, from 0 to 1.
 * @returns The text.
 */
export const countAt = (final: string, share: number) => {
  if (share >= 1) return final;
  const decimals = (final.split('.')[1] as string | undefined)?.length ?? 0;
  return (Number(final) * (1 - (1 - share) ** 3)).toFixed(decimals);
};

const css = `
  :host { min-width: 0; }
  .ed { line-height: normal; }
  .box { container-type: inline-size; contain-intrinsic-inline-size: 396px; display: flex; flex-direction: column; gap: 22px; }
  .sentence { font-size: clamp(26px, 15.2cqw, 60px); line-height: 1.02; }
  /* more words than the board has make the type smaller, so that they hold on a tile. */
  .sentence.mid { font-size: clamp(22px, 11cqw, 44px); }
  .sentence.long { font-size: clamp(18px, 8.5cqw, 36px); }
  .long .part { -webkit-line-clamp: 2; line-clamp: 2; }
  .part { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  /* a character of Syne 800 takes some 1.16 of its size; the number may use the padding at its right, as on the board. */
  .ed-display b { font-size: min(1em, calc((100cqw + 22px) / (var(--chars) * 1.16))); white-space: nowrap; }
  .number { display: inline-grid; }
  /* digits of one width while they change; at its end the number stands as the board draws it. */
  .number[data-counting] { font-variant-numeric: tabular-nums; }
  .number > span { grid-area: 1 / 1; }
  .number .room { visibility: hidden; }
  .note { max-width: 30ch; }
  .act { justify-self: start; align-self: flex-start; text-decoration: none; }
  .sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<big-stat>`: a sentence in display type around one number. The number counts up once, when half of the
 * widget is in the window, in `duration` milliseconds and at most two seconds; under reduced motion, and where the
 * browser cannot tell what is in the window, it stands at its end at once. Assistive technology gets the whole
 * sentence with the final number from the start. Without a number it shows a template and counts nothing (B04).
 * With `cta` a ghost button stands under the note: a link where `href` is an `https:` address or a path of the host.
 * Attributes: `value`, `href`, `duration` (1200) and the words of the table of defaults (`before`, `unit`, `after`,
 * `note`, `cta`).
 * Events: `action`, cancelable, when the button or the link is pressed; a cancelled link goes nowhere.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-font`, `--w-display`, `--w-radius`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineBigStat = () =>
  defineWidget(
    'big-stat',
    ({ host, props, emit }) => {
      useEditorial();
      const final = computed(() => readStat(props.value));
      const real = computed(() => final.value !== undefined);
      const share = signal(0);
      let started: number | undefined;

      const before = computed(() => props.before.trim() || (real.value ? '' : sampleData.before));
      const after = computed(() => props.after.trim() || (real.value ? '' : sampleData.after));
      const unit = computed(() => props.unit.trim());
      const number = computed(() => final.value ?? sampleData.value);
      const now = computed(() =>
        final.value === undefined ? sampleData.value : countAt(final.value, share.value),
      );
      const sentence = computed(() =>
        [before.value, `${number.value}${unit.value}`, after.value]
          .filter((part) => part !== '')
          .join(' '),
      );

      effect(() => {
        if (!real.value || untracked(() => share.value) >= 1) return;
        if (
          typeof IntersectionObserver === 'undefined' ||
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ) {
          share.value = 1;
          return;
        }
        let frame: number | undefined;
        /** Stops asking for frames. */
        const stop = () => {
          if (frame !== undefined) cancelAnimationFrame(frame);
          frame = undefined;
        };
        /**
         * Draws one frame of the count, from the moment it started.
         *
         * @param time - The time of the frame.
         */
        const draw = (time: number) => {
          started ??= time;
          const length = Math.min(longest, readNumber(props.duration, usual));
          share.value = length === 0 ? 1 : Math.min(1, (time - started) / length);
          if (share.peek() >= 1) {
            frame = undefined;
            observer.disconnect();
            return;
          }
          frame = requestAnimationFrame(draw);
        };
        const observer = new IntersectionObserver(
          (entries) => {
            const seen = entries[entries.length - 1] as IntersectionObserverEntry;
            if (!seen.isIntersecting) stop();
            else if (
              frame === undefined &&
              share.peek() < 1 &&
              (started !== undefined || enough(seen))
            )
              frame = requestAnimationFrame(draw);
          },
          { threshold: steps },
        );
        observer.observe(host);
        return () => {
          stop();
          observer.disconnect();
        };
      });

      /** The step of the type, by the length of the words around the number. */
      const step = computed(() => {
        const { length } = `${before.value}${after.value}`;
        return length > 60 ? 'long' : length > 30 ? 'mid' : '';
      });
      /**
       * Makes a part of the sentence before or after the number.
       *
       * @param text - The words.
       * @returns The line, or `null` without words.
       */
      const part = (text: { value: string }) => () =>
        text.value === '' ? null : span({ class: 'part', title: text.value }, text.value);

      // a number reads from the left in every script, its minus first
      const digits = span(
        { class: 'number', dir: 'ltr' },
        span({ class: 'room' }, number),
        span({ class: 'now' }, now),
      );
      effect(() => {
        digits.toggleAttribute('data-counting', real.value && share.value < 1);
      });

      // the direction of the unit's own script: "6226km" keeps its order on a right-to-left page
      const figure = b({ dir: 'auto' }, digits, unit);
      effect(() => {
        figure.style.setProperty('--chars', String(number.value.length + unit.value.length));
      });

      /**
       * Says that the button was pressed, and stops a link that the page cancels.
       *
       * @param event - The press.
       */
      const press = (event: Event) => {
        if (!emit('action')) event.preventDefault();
      };
      /**
       * Makes the ghost button.
       *
       * @returns The link, the button, or `null` without `cta`.
       */
      const act = () => {
        const text = props.cta.trim();
        if (text === '') return null;
        const href = safeHref(props.href);
        return href === undefined
          ? button({ type: 'button', class: 'ed-button act', onclick: press }, text)
          : a({ class: 'ed-button act', href, rel: 'noopener noreferrer', onclick: press }, text);
      };

      return div(
        { class: 'ed' },
        div(
          { class: 'box' },
          p(
            {
              class: computed(() => `ed-display sentence ${step.value}`),
              'aria-hidden': 'true',
            },
            part(before),
            figure,
            part(after),
          ),
          p({ class: 'sr' }, sentence),
          () => (props.note.trim() === '' ? null : p({ class: 'ed-note note' }, props.note.trim())),
          act,
        ),
      );
    },
    {
      attributes: {
        value: '',
        href: '',
        duration: String(usual),
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(editorialCss + css),
    },
  );
