import { computed, defineWidget, effect, signal, tags } from 'ecmact';
import { editorialCss, editorialFace, editorialInk, useEditorial } from '@site/widgets/editorial';
import { safeHref, svgIcon, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { a, div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). An empty `label` stands for the text. */
const wordDefaults = {
  text: 'SCROLL TO EXPLORE',
  label: '',
};

/** The length of the circle that the words run on, of a radius of 46 in the box of 120. */
const circle = 2 * Math.PI * 46;

/** The space between the letters on the board, in the units of the box. */
const spacing = 3.2;

/** The degrees that the ring turns for each pixel that the page is scrolled. */
const degreesPerPixel = 0.2;

/** The mark between two copies of the words; the last space is kept, so that the ring closes like its middle. */
const between = '\u00a0·\u00a0';

/** The most characters of the words that are measured: the ring holds some thirty. */
const most = 200;

/**
 * Measures words without spacing, with the face of the ring.
 *
 * @param probe - The hidden text of the ring.
 * @param words - The words.
 * @returns The length in the units of the box, or 0 where the browser cannot measure (a widget not drawn).
 */
const widthOf = (probe: SVGElement, words: string) => {
  probe.textContent = words;
  return (probe as SVGTextContentElement).getComputedTextLength();
};

/**
 * Splits words into the marks that a reader sees, so that a cut never parts a letter from its accent or the parts of
 * one emoji; by code points where the browser cannot.
 *
 * @param words - The words.
 * @returns The marks.
 */
const marks = (words: string) =>
  typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter().segment(words)].map((part) => part.segment)
    : [...words];

/**
 * Counts the places of words that take the space between the letters. The engine is asked, because a joined script
 * takes none inside a word; one that leaves the spacing out of the length gets the count of the marks. Where a mark
 * is of several code points, WebKit spaces them on a path and not in the probe, so no fewer than the code points are
 * counted: a ring left part empty rather than words that run off it.
 *
 * @param probe - The hidden text of the ring.
 * @param words - The words.
 * @returns The count.
 */
const spacesOf = (probe: SVGElement, words: string) => {
  const style = (probe as SVGElement & ElementCSSInlineStyle).style;
  const bare = widthOf(probe, words);
  style.letterSpacing = '1px';
  const spaced = widthOf(probe, words);
  style.letterSpacing = '';
  const seen = marks(words).length;
  const points = [...words].length;
  const places = Math.round(spaced - bare) || seen;
  return seen === points ? places : Math.max(places, points);
};

/**
 * Writes the words on the ring. The default words are written as the board draws them: twice, and the path ends in the
 * middle of the second copy. Any other words are written whole, as many copies as the circle holds, with the space
 * between the letters changed so that the last copy meets the first; words too long for one copy are shortened.
 *
 * @param words - The words.
 * @param probe - The hidden text that measures.
 * @param ring - The `textPath` of the ring.
 */
export const writeRing = (words: string, probe: SVGElement, ring: SVGElement) => {
  const text = ring.parentElement as Element & ElementCSSInlineStyle;
  if (words === wordDefaults.text) {
    text.style.letterSpacing = '';
    ring.textContent = `${words} · ${words} ·`;
    return;
  }
  /**
   * Measures a copy with its space between the letters.
   *
   * @param copy - The copy.
   * @returns The length.
   */
  const length = (copy: string) => widthOf(probe, copy) + spacing * spacesOf(probe, copy);
  // SVG draws a run of spaces as one.
  const letters = marks(words.replace(/\s+/g, ' ')).slice(0, most);
  let copy = `${letters.join('')}${between}`;
  if (length(copy) > circle) {
    let low = 0;
    let high = letters.length - 1;
    while (low < high) {
      const at = Math.ceil((low + high) / 2);
      const tried = `${letters.slice(0, at).join('').trimEnd()}…${between}`;
      if (length(tried) > circle) high = at - 1;
      else low = at;
    }
    copy = `${letters.slice(0, low).join('').trimEnd()}…${between}`;
  }
  const one = widthOf(probe, copy);
  if (one <= 0) {
    text.style.letterSpacing = '';
    ring.textContent = copy;
    return;
  }
  const copies = Math.max(1, Math.floor(circle / length(copy)));
  const all = copy.repeat(copies);
  text.style.letterSpacing = `${((circle - widthOf(probe, all)) / spacesOf(probe, all)).toFixed(3)}px`;
  ring.textContent = all;
};

const css = `
  .ed { display: flex; justify-content: center; line-height: normal; }
  .badge { position: relative; display: block; flex: none; width: 124px; height: 124px; border-radius: 50%; color: inherit; text-decoration: none; }
  .badge:focus-visible { outline: 2px solid var(--w-focus, currentColor); outline-offset: 3px; }
  .turn, .turn svg { display: block; width: 124px; height: 124px; }
  .turn text { direction: ltr; font: 500 10.5px var(--w-font, ${editorialFace}); letter-spacing: 3.2px; fill: currentColor; }
  .turn .probe { letter-spacing: 0; visibility: hidden; }
  .arrow { position: absolute; inset: 38px; display: grid; place-items: center; box-sizing: border-box; border-radius: 50%; border: 1px solid color-mix(in srgb, var(--w-fg, ${editorialInk}) 40%, transparent); font: 400 20px/1 var(--w-font, ${editorialFace}); }
  @media (prefers-reduced-motion: no-preference) {
    .turn { transform: rotate(var(--turn, 0deg)); }
    .turn svg { animation: badge-turn 22s linear infinite paused; }
    .badge:focus-visible:not([data-away]) svg { animation-play-state: running; }
    @media (hover: hover) { .badge:hover:not([data-away]) svg { animation-play-state: running; } }
    @keyframes badge-turn { to { transform: rotate(360deg); } }
  }
`;

/**
 * Registers `<scroll-badge>`: a round link whose words run around an arrow. The words turn with the scroll of the page
 * and while the pointer or the keyboard focus is on the link, and stand still otherwise; under reduced motion they
 * never turn (D148). The accessible name is `label`, or the words. With an address the link goes there (`https:` or a
 * path of the host); without one, or with one that is not used, a press scrolls one window height down.
 * Attributes: `text` (`SCROLL TO EXPLORE`), `href` (empty), `label` (empty: the text).
 * Custom properties: `--w-bg`, `--w-fg`, `--w-font`, `--w-radius`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineScrollBadge = () =>
  defineWidget(
    'scroll-badge',
    ({ host, props }) => {
      useEditorial();
      const words = computed(() => props.text.trim() || wordDefaults.text);
      const address = computed(() => safeHref(props.href));

      const art = svgIcon([
        'svg',
        { viewBox: '0 0 120 120', width: '124', height: '124' },
        [
          [
            'defs',
            {},
            [['path', { id: 'ring', d: 'M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0' }]],
          ],
          ['text', {}, [['textPath', { href: '#ring' }]]],
          ['text', { class: 'probe', x: '0', y: '60' }],
        ],
      ]);
      const ring = art.querySelector('textPath') as SVGElement;
      const probe = art.querySelector('.probe') as SVGElement;
      const turn = div({ class: 'turn' }, art);
      const link = a(
        {
          class: 'badge',
          href: computed(() => address.value ?? '#'),
          'aria-label': computed(() => props.label.trim() || words.value),
          /**
           * Scrolls down when there is no address.
           *
           * @param event - The press.
           */
          onclick: (event: Event) => {
            if (address.value !== undefined) return;
            event.preventDefault();
            window.scrollBy({ top: window.innerHeight });
          },
        },
        turn,
        span({ class: 'arrow', 'aria-hidden': 'true' }, '↓'),
      );

      // a face that loads changes what the words measure, and so does the widget coming into view.
      const drawn = signal(0);
      effect(() => {
        void drawn.value;
        writeRing(words.value, probe, ring);
      });
      /** Writes the words again. */
      const again = () => {
        drawn.value = drawn.peek() + 1;
      };

      effect(() => {
        let near = typeof IntersectionObserver === 'undefined';
        /** Sets the angle of the ring from the scroll of the page, while the badge is in view. */
        const moved = () => {
          if (near)
            turn.style.setProperty('--turn', `${(window.scrollY * degreesPerPixel) % 360}deg`);
        };
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
                link.toggleAttribute('data-away', !near);
                if (near) again();
                moved();
              });
        observer?.observe(host);
        moved();
        window.addEventListener('scroll', moved, { passive: true });
        document.fonts?.addEventListener('loadingdone', again);
        return () => {
          observer?.disconnect();
          window.removeEventListener('scroll', moved);
          document.fonts?.removeEventListener('loadingdone', again);
        };
      });

      return div({ class: 'ed' }, link);
    },
    {
      attributes: {
        href: '',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(editorialCss + css),
    },
  );
