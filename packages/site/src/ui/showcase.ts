import { widgets, type WidgetRow } from '@site/content/widgets';
import { galleryClip, withBase } from '@site/lib/paths';
import { loadWidgetScript } from '@site/lib/widgetScript';
import { galleryElement, tileOf } from '@site/ui/deckPage';

/** How many widgets the fan holds. */
export const fanSize = 5;

/** How far under the window the fan is taken as near, so that the widgets are drawn when it comes into view. */
const nearMargin = '300px 0px';

/** What can stand on the fan: every widget that is a card itself and needs no ground from the page. */
export const fanWidgets = widgets.filter((row) => !tileOf(row));

/**
 * Draws entries at random, none twice.
 *
 * @param from - What to draw from.
 * @param count - How many.
 * @param random - A number from 0 up to 1.
 * @returns The entries, in the order they were drawn.
 */
export const draw = <T>(from: readonly T[], count: number, random = Math.random) => {
  const left = [...from];
  return Array.from(
    { length: Math.min(count, left.length) },
    () => left.splice(Math.floor(random() * left.length), 1)[0] as T,
  );
};

/**
 * Makes a widget of the fan: the element itself, with what the gallery gives it.
 *
 * @param row - The widget.
 * @returns The element.
 */
export const fanElement = (row: WidgetRow) =>
  galleryElement(row, {
    now: Date.now(),
    address: `${window.location.origin}${withBase('/widgets')}`,
    clip: galleryClip(),
  });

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
