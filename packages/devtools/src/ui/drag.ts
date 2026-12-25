import type { Corner } from '@dev/shared/corner';

/** The distance under which a pointer that moved is a click and not a drag (I05). */
const least = 4;

/**
 * The corner a point of the viewport belongs to.
 *
 * @param x - From the left.
 * @param y - From the top.
 * @param width - Of the viewport.
 * @param height - Of the viewport.
 * @returns The corner.
 */
export const nearestCorner = (x: number, y: number, width: number, height: number): Corner =>
  `${y < height / 2 ? 'top' : 'bottom'}-${x < width / 2 ? 'left' : 'right'}`;

/**
 * Makes a button draggable: it follows the pointer and on release the corner nearest to its middle is told. A click
 * comes only when the pointer moved under 4 px.
 *
 * @param button - The button.
 * @param options - The window, what a click does and what takes the corner of a drop.
 */
export const draggable = (
  button: HTMLElement,
  { view, click, drop }: { view: Window; click: () => void; drop: (corner: Corner) => void },
): void => {
  let from: { x: number; y: number; pointer: number } | undefined;
  let moved = false;
  let dragged = false;

  /** Puts the button back and forgets the drag. */
  const reset = (): void => {
    from = undefined;
    moved = false;
    button.style.transform = '';
  };

  button.addEventListener('pointerdown', (event) => {
    // a second finger does not take the drag over
    if (event.button !== 0 || from) return;
    from = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (event.pointerId !== from?.pointer) return;
    // the release never arrived: nothing is pressed any more
    if (event.buttons === 0) return reset();
    const x = event.clientX - from.x;
    const y = event.clientY - from.y;
    if (!moved && Math.hypot(x, y) < least) return;
    moved = true;
    button.style.transform = `translate(${x}px, ${y}px)`;
  });
  button.addEventListener('pointerup', (event) => {
    if (event.pointerId !== from?.pointer) return;
    if (moved) {
      const { left, top, width, height } = button.getBoundingClientRect();
      const { clientWidth } = view.document.documentElement;
      drop(nearestCorner(left + width / 2, top + height / 2, clientWidth, view.innerHeight));
      // the click that follows the release belongs to the drag; none may come, so this does not last
      dragged = true;
      setTimeout(() => (dragged = false));
    }
    reset();
  });
  // the menu takes the press over, and so does whatever takes the capture away
  for (const type of ['pointercancel', 'lostpointercapture', 'contextmenu']) {
    button.addEventListener(type, reset);
  }
  button.addEventListener('click', () => {
    if (!dragged) click();
  });
};
