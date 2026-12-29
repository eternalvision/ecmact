import { signal, tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { external } from '@site/lib/links';
import { followPause, readPaused, writePaused } from '@site/lib/motion';
import { LanguageToggle } from '@site/ui/languageToggle';
import { Logo, svg } from '@site/ui/logo';
import { StarterLink } from '@site/ui/starterDialog';
import { ThemeToggle } from '@site/ui/themeToggle';

const { a, button, header, nav, span } = tags;

/** The mark of GitHub, in a 16 by 16 box. */
const githubMark =
  'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z';

/**
 * The link to the repository, as the mark of GitHub.
 *
 * @returns The anchor.
 */
const githubLink = () => {
  const mark = svg('svg', {
    viewBox: '0 0 16 16',
    width: '20',
    height: '20',
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  mark.append(svg('path', { d: githubMark }));
  return a(
    { href: external.github, target: '_blank', rel: 'noreferrer', 'aria-label': 'GitHub' },
    mark,
  );
};

/**
 * The pause control of the dock, which stops everything that moves by itself and keeps the choice (WCAG 2.2.2). The
 * "Hold still" control of the stage shares the choice.
 *
 * @returns The button, and the hidden element that keeps it in step with the other pause controls.
 */
const pauseControl = () => {
  const paused = signal(readPaused());
  const mark = svg('svg', {
    viewBox: '0 0 24 24',
    width: '18',
    height: '18',
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  mark.append(
    svg('path', { class: 'icon-pause', d: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' }),
    svg('path', { class: 'icon-run', d: 'M8 5l11 7-11 7z' }),
  );
  const control = button(
    {
      type: 'button',
      class: 'ib dock-pause',
      'aria-label': text().nav.pause,
      /**
       * Tells assistive technology whether the motion is paused.
       *
       * @returns `true` or `false`, as text.
       */
      'aria-pressed': () => String(paused.value),
      /**
       * Stops what moves, or lets it go on, and keeps the choice.
       */
      onclick: () => {
        paused.value = !paused.value;
        writePaused(paused.value);
      },
    },
    mark,
  );
  return { control, follow: followPause(paused) };
};

/** How much an item right under the pointer grows. */
const growth = 0.35;

/** The most pixels by which what an item shows may get wider, so that a long word does not reach the next item. */
const widening = 16;

/** How far from the pointer an item still grows, in pixels. */
const reach = 130;

/**
 * Lists the items of the dock.
 *
 * @param dock - The `header` of the dock.
 * @returns The items, in order.
 */
const itemsOf = (dock: EventTarget | null) => [
  ...(dock as Element).querySelectorAll<HTMLElement>('.dock-nav > *'),
];

/**
 * The most that what an item shows may grow: by the factor of the fish eye, and by no more pixels than `widening`. The
 * width is the one of its layout, which a transform does not change.
 *
 * @param item - The item.
 * @returns The scale.
 */
const peakOf = (item: HTMLElement) => {
  const width = parseFloat(getComputedStyle(item.firstElementChild as Element).width);
  return width > 0 ? Math.min(1 + growth, 1 + widening / width) : 1 + growth;
};

/**
 * Sizes what every item shows by the distance of the pointer to it, as a fish eye does. A finger is no pointer that
 * hovers, so touch leaves the sizes alone. Every box is read before any size is written.
 *
 * @param event - The move of the pointer over the dock.
 */
const magnify = (event: PointerEvent) => {
  if (event.pointerType === 'touch') return;
  const sizes = itemsOf(event.currentTarget).map((item) => {
    const box = item.getBoundingClientRect();
    const away = Math.hypot(
      event.clientX - box.left - box.width / 2,
      event.clientY - box.top - box.height / 2,
    );
    const near = Math.max(0, 1 - away / reach);
    return { item, grow: 1 + (peakOf(item) - 1) * near };
  });
  for (const { item, grow } of sizes) item.style.setProperty('--grow', grow.toFixed(3));
};

/**
 * Gives every item its own size again.
 *
 * @param event - The pointer leaving the dock.
 */
const settle = (event: PointerEvent) => {
  for (const item of itemsOf(event.currentTarget)) item.style.removeProperty('--grow');
};

/**
 * Tells the style sheet how much each item may grow, before the keyboard grows one of them and its neighbours.
 *
 * @param event - The focus arriving in the dock.
 */
const cap = (event: FocusEvent) => {
  const peaks = itemsOf(event.currentTarget).map((item) => ({ item, peak: peakOf(item) }));
  for (const { item, peak } of peaks) item.style.setProperty('--peak', peak.toFixed(3));
};

/**
 * The dock: the one piece of chrome of the site, a drop fixed at the bottom of every page with the mark, the links,
 * the repository, the language control and the theme control. Every item is always in the
 * document, and what it shows grows as the pointer comes near.
 *
 * @param router - The router.
 * @returns The `header` element.
 */
export const Dock = (router: Router) => {
  const m = text().nav;

  /**
   * Makes the text of a link an element of its own, which the style sheet scales while the link keeps its size.
   *
   * @param label - The text.
   * @returns The element.
   */
  const word = (label: string) => span({ class: 'dock-word' }, label);

  /**
   * Makes a link to a section of the site. The router marks a link only while its path is exactly the current
   * one, so the link also says by `data-current` that the visitor is somewhere inside the section.
   *
   * @param to - The path of the section.
   * @param label - The text.
   * @returns The anchor.
   */
  const section = (to: string, label: string) =>
    router.link(
      {
        to,
        /**
         * Tells whether the current path is the section or inside it.
         *
         * @returns `true` or `false`, as text.
         */
        'data-current': () => {
          const path = router.location.value.path;
          return String(path === to || path.startsWith(`${to}/`));
        },
      },
      word(label),
    );

  const pause = pauseControl();

  return header(
    { class: 'dock', onpointermove: magnify, onpointerleave: settle, onfocusin: cap },
    nav(
      { class: 'dock-nav', 'aria-label': m.label },
      Logo(router),
      section('/docs', m.docs),
      section('/widgets', m.widgets),
      StarterLink(router, word(m.starter)),
      githubLink(),
      pause.control,
      LanguageToggle(),
      ThemeToggle(),
    ),
    pause.follow,
  );
};
