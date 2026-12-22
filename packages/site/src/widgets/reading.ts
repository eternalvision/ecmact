/** The words a minute that a `wpm` which is no positive number stands for. */
const usualWpm = 200;

/** How far a visitor is through an element, and how long the rest takes. */
export interface Reading {
  /** The share of the element that was scrolled past, from 0 to 1. */
  share: number;
  /** The minutes left, whole, rounded up. */
  left: number;
  /** The minutes of the whole text, whole, rounded up. */
  total: number;
}

/**
 * Tells how much of an element was scrolled past and how many minutes its text leaves, for `read-meter` and
 * `reader-controls`. An element that is missing, empty or not taller than the window has been read: there is nothing
 * to scroll through.
 *
 * @param element - The element that holds the text.
 * @param wpm - The words a minute; 0, a negative number or no number counts as 200.
 * @returns The share and the minutes.
 */
export const reading = (element: Element | null, wpm: number): Reading => {
  const words = element?.textContent?.match(/\S+/g)?.length ?? 0;
  if (!element || words === 0) return { share: 1, left: 0, total: 0 };
  const speed = Number.isFinite(wpm) && wpm > 0 ? wpm : usualWpm;
  const { top, height } = element.getBoundingClientRect();
  const room = height - window.innerHeight;
  // less than a pixel left to scroll is the end: a fractional height never reaches 1 by itself.
  const share = room > 0 && room + top >= 1 ? Math.min(1, Math.max(0, -top / room)) : 1;
  return { share, left: Math.ceil((words * (1 - share)) / speed), total: Math.ceil(words / speed) };
};
