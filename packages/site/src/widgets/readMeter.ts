import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { svg, widgetCss } from '@site/widgets/kit';
import { organicCss, useOrganic } from '@site/widgets/organic';
import { reading } from '@site/widgets/reading';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'read-meter',
  'left-text': '{n} min left',
  'total-text': 'of {a} {n} min read',
  'done-text': 'read to the end',
};

/** The outline of the ring: an uneven loop, drawn as a path so that its length is 100 units for the dash. */
const loop = 'M60 8C92 6 114 30 112 60S90 114 60 112 6 92 8 60 28 10 60 8Z';

/**
 * Chooses "a" or "an" for a whole number, by how it is said in English: "an" before a number whose spoken form starts
 * with a vowel sound, that is "eight", "eleven" or "eighteen" (8, 11, 18, 80 to 89, 800 to 899, and the same followed
 * by "thousand", "million" and so on: 8,000, 11,000, 18,000, 80,000), and "a" before every other number.
 *
 * @param value - The number.
 * @returns The article.
 */
export const articleFor = (value: number) => {
  const digits = String(Math.trunc(Math.abs(value)));
  // the first group of up to three digits is what is said first, before "thousand", "million" and so on.
  const first = Number(digits.slice(0, digits.length % 3 || 3));
  return first === 8 ||
    first === 11 ||
    first === 18 ||
    (first >= 80 && first < 90) ||
    (first >= 800 && first < 900)
    ? 'an'
    : 'a';
};

/**
 * Finds the element that the meter follows: the one `target` selects, or, with no `target`, the first `article`, else
 * `main`. A selector that the browser rejects, and one that matches nothing, find no element.
 *
 * @param selector - The value of `target`.
 * @returns The element, or `null`.
 */
export const readTarget = (selector: string) => {
  try {
    return selector.trim() === ''
      ? (document.querySelector('article') ?? document.querySelector('main'))
      : document.querySelector(selector);
  } catch {
    return null;
  }
};

const css = `
  .card { box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); }
  .body { display: contents; }
  .ring { flex: 0 1 150px; min-height: 0; aspect-ratio: 1; align-self: center; max-width: 100%; }
  .ring svg { display: block; width: 100%; height: 100%; }
  .ring .track { fill: none; stroke: var(--w-track, #c3cfb2); stroke-width: 10; }
  .ring .done { fill: none; stroke: var(--w-accent, #2f4a2a); stroke-width: 10; stroke-linecap: round; }
  .pct { fill: currentColor; font-size: 24px; font-weight: 600; text-anchor: middle; }
  .group { display: flex; flex-direction: column; align-items: center; min-width: 0; }
  .left { margin: 0; font-family: var(--w-display, inherit); font-size: 30px; font-weight: 600; line-height: 1; }
  .total { margin: 4px 0 0; font-size: 15px; font-style: italic; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<read-meter>`: a card of the organic family that shows how much of an element of the page has been
 * scrolled past, as a ring and a percentage, and the minutes left from the length of its text. It reads the page and
 * contacts nothing (B01). While it is out of view it draws nothing and only looks whether the end is reached, and when the element leaves the page it drops
 * its listeners. A target that is missing, empty or not taller than the window counts as read, and nothing is divided
 * by zero. Reaching the end sends `done` once; it is sent again after the reader goes back up and down.
 * Attributes: `target` (a selector; empty takes the first `article`, else `main`), `wpm` (words a minute, default
 * 200) and the words of the table of defaults (`top-label`, `left-text`, `total-text`, `done-text`).
 * Event: `done`, with no detail.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-track` (the ring behind the arc), `--w-font`, `--w-display`,
 * `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineReadMeter = () =>
  defineWidget(
    'read-meter',
    ({ host, props, emit }) => {
      useOrganic();
      const tick = signal(0);
      const outcome = computed(() => {
        void tick.value;
        return reading(readTarget(props.target), Number(props.wpm));
      });
      const percent = computed(() => Math.floor(outcome.value.share * 100));
      const finished = computed(() => outcome.value.share >= 1);
      const big = computed(() =>
        finished.value ? props.doneText : say(props.leftText, { n: outcome.value.left }),
      );
      const total = computed(() =>
        outcome.value.total > 0
          ? say(props.totalText, { n: outcome.value.total, a: articleFor(outcome.value.total) })
          : '',
      );
      const name = computed(() => props.topLabel);
      const valueNow = computed(() => String(percent.value));
      const valueText = computed(() => `${percent.value}% · ${big.value}`);
      const shown = computed(() => `${percent.value}%`);
      const spoken = computed(() => (finished.value ? props.doneText : ''));

      /**
       * Tells whether the end of the target has been scrolled to, one read of its box.
       *
       * @returns Whether the bottom of the target is within a pixel of the bottom of the window.
       */
      const atEnd = () => {
        const target = readTarget(props.target);
        return !!target && target.getBoundingClientRect().bottom - window.innerHeight < 1;
      };

      effect(() => {
        let near = typeof IntersectionObserver === 'undefined';
        /** Measures again, when the meter is in view. */
        const measure = () => {
          if (near) tick.value++;
          // out of view nothing is drawn, but the end of the text is still noticed, so that `done` is sent.
          else if (!finished.value && atEnd()) tick.value++;
        };
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
                measure();
              });
        observer?.observe(host);
        window.addEventListener('scroll', measure, { passive: true });
        window.addEventListener('resize', measure, { passive: true });
        return () => {
          observer?.disconnect();
          window.removeEventListener('scroll', measure);
          window.removeEventListener('resize', measure);
        };
      });

      let sent = false;
      effect(() => {
        const ended = finished.value && outcome.value.total > 0;
        untracked(() => {
          if (ended && !sent) emit('done');
          sent = ended;
        });
      });

      const arc = svg('path', { d: loop, pathLength: '100', class: 'done' });
      effect(() => {
        arc.setAttribute('stroke-dasharray', `${outcome.value.share * 100} 100`);
        arc.setAttribute('stroke-opacity', percent.value === 0 ? '0' : '1');
      });
      const track = svg('path', { d: loop, class: 'track' });
      const pct = svg('text', { class: 'pct', x: '60', y: '66' });
      effect(() => {
        pct.textContent = shown.value;
      });
      const ring = svg('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, track, arc, pct);

      /**
       * Makes the line of the whole length, which a text with no words does not have.
       *
       * @returns The line, or nothing.
       */
      const minutes = () =>
        total.value === '' ? null : p({ class: 'total clamp', title: total }, total);

      return card(
        () => props.topLabel,
        [
          div(
            {
              class: 'ring',
              role: 'meter',
              'aria-label': name,
              'aria-valuemin': '0',
              'aria-valuemax': '100',
              'aria-valuenow': valueNow,
              'aria-valuetext': valueText,
            },
            ring,
          ),
          div(
            { class: 'group' },
            p({ class: 'left clamp', title: big }, big),
            div({ class: 'slot' }, minutes),
          ),
          div({ class: 'c-vh', role: 'status' }, spoken),
        ],
      );
    },
    {
      attributes: { target: '', wpm: 200, ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + organicCss + css),
    },
  );
