import { tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { widgets, type WidgetRow } from '@site/content/widgets';
import { demos, type Demo } from '@site/demos/index';
import { galleryClip, withBase } from '@site/lib/paths';
import { loadWidgetScript } from '@site/lib/widgetScript';
import { furnish, galleryElement, tileOf } from '@site/ui/deckPage';

const { div, span } = tags;

/** How many cards the fan holds. */
export const fanSize = 5;

/** How far under the window the fan is taken as near, so that the widgets are drawn when it comes into view. */
const nearMargin = '300px 0px';

/** One thing that can stand on a card of the fan. */
export type Piece = { widget: WidgetRow } | { demo: Demo };

/**
 * What can stand on the fan: every widget of the gallery, and every example that runs on its own (the atlas is a
 * branch of the routes of the site and does not).
 */
export const pieces: Piece[] = [
  ...widgets.map((widget) => ({ widget })),
  ...demos.filter((demo) => !demo.open).map((demo) => ({ demo })),
];

/**
 * Draws pieces at random, none twice.
 *
 * @param from - What to draw from.
 * @param count - How many.
 * @param random - A number from 0 up to 1.
 * @returns The pieces, in the order they were drawn.
 */
export const draw = <T>(from: readonly T[], count: number, random = Math.random) => {
  const left = [...from];
  return Array.from(
    { length: Math.min(count, left.length) },
    () => left.splice(Math.floor(random() * left.length), 1)[0] as T,
  );
};

/**
 * Keeps a preview inside its card: the scale follows the size of both.
 *
 * @param box - The card.
 * @param fit - The preview.
 */
const fitInto = (box: HTMLElement, fit: HTMLElement) => {
  if (typeof ResizeObserver !== 'function') return;
  const observer = new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = fit;
    if (width === 0 || height === 0 || box.offsetWidth === 0) return;
    fit.style.setProperty(
      '--fit',
      String(Math.min(box.offsetWidth / width, box.offsetHeight / height)),
    );
  });
  observer.observe(box);
  observer.observe(fit);
};

/**
 * Makes the widget as the gallery shows it: alone, or on the ground of its tile with what the page puts beside it.
 *
 * @param row - The widget.
 * @returns The element.
 */
const widgetPreview = (row: WidgetRow) => {
  const element = galleryElement(row, {
    now: Date.now(),
    address: `${window.location.origin}${withBase('/widgets')}`,
    clip: galleryClip(),
  });
  const tile = tileOf(row);
  if (!tile) return element;
  const ground = div({ class: `deck-tile deck-tile-${tile}` }, element);
  furnish(row.tag, element, text().deck);
  return ground;
};

/**
 * Makes what a card shows: the live piece, and over it the link to its own place.
 *
 * @param router - The router.
 * @param piece - The widget or the example.
 * @returns The element.
 */
export const Showcase = (router: Router, piece: Piece) => {
  const { title, to, content } =
    'widget' in piece
      ? {
          title: `<${piece.widget.tag}>`,
          to: `/widgets#${piece.widget.tag}`,
          content: widgetPreview(piece.widget),
        }
      : {
          title: text().demos[piece.demo.id]?.title ?? piece.demo.title,
          to: `/examples#${piece.demo.id}`,
          content: piece.demo.create(),
        };
  const example = 'demo' in piece;
  const fit = div({ class: 'showcase-fit' }, content);
  const preview = div({ class: 'showcase-preview', 'aria-hidden': 'true', inert: true }, fit);
  const box = div(
    { class: 'showcase', 'data-kind': example ? 'example' : 'widget' },
    preview,
    example && span({ class: 'showcase-name', 'aria-hidden': 'true' }, title),
    router.link({
      to,
      class: 'showcase-link',
      'aria-label': title,
    }),
  );
  fitInto(box, fit);
  return box;
};

/**
 * Loads the public script of the widgets when the fan comes near the window, so that the home page does not ask for it
 * before; at once where there is no `IntersectionObserver`.
 *
 * @param fan - The fan.
 */
export const loadWhenNear = (fan: Element) => {
  if (typeof IntersectionObserver !== 'function') {
    loadWidgetScript();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      loadWidgetScript();
    },
    { rootMargin: nearMargin },
  );
  observer.observe(fan);
};
