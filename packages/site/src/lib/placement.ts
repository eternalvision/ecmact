/** A rectangle in window coordinates, as `getBoundingClientRect` and `getClientRects` give it. */
export interface Box {
  /** The left edge. */
  left: number;
  /** The top edge. */
  top: number;
  /** The right edge. */
  right: number;
  /** The bottom edge. */
  bottom: number;
}

/** The least room, in pixels, on the chosen side for a tooltip that does not fit: below it the name and a line of text would not show, so there is no tooltip. */
export const minRoom = 48;

/** What `placeTip` needs to know. */
export interface PlaceInput {
  /** The rectangle of the thing the tooltip points at. */
  anchor: Box;
  /** The size of the tooltip as it is drawn. */
  size: { width: number; height: number };
  /** The size of the window. */
  viewport: { width: number; height: number };
  /** The height of what covers the top of the window, such as the sticky header. */
  inset: number;
  /** The space kept between the tooltip and the edges of the window; 8 by default. */
  margin?: number;
  /** The space between the anchor and the tooltip, where the arrow sits; 10 by default. */
  gap?: number;
  /** How far the arrow stays from the ends of the tooltip, so that it does not sit on a rounded corner; 14 by default. */
  corner?: number;
}

/** Where the tooltip goes. */
export interface Placement {
  /** The left edge, in window coordinates. */
  left: number;
  /** The top edge, in window coordinates. */
  top: number;
  /** Which side of the anchor the tooltip is on. */
  side: 'above' | 'below';
  /** The distance of the centre of the arrow from the left edge of the tooltip. */
  arrow: number;
  /** Set only when the tooltip fits on neither side: the room on the chosen side, which the tooltip must not outgrow. */
  maxHeight?: number;
}

/**
 * Keeps a number between two bounds. When the bounds cross, the lower one wins.
 *
 * @param value - The number.
 * @param low - The lower bound.
 * @param high - The upper bound.
 * @returns The number inside the bounds.
 */
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/**
 * Places a tooltip next to an anchor. It prefers the space above the anchor, centred on it; when the tooltip does not
 * fit there (the top of the window and what covers it come first) it goes below if it fits there. When it fits on
 * neither side it takes the larger side and gets a maximum height equal to that room, so that it never covers the
 * anchor. It never leaves the window, and the arrow keeps pointing at the middle of the anchor.
 *
 * @param input - The anchor, the size of the tooltip, the window and the top inset.
 * @returns The position, the side, the place of the arrow and, when nothing fits, the maximum height.
 */
export const placeTip = ({
  anchor,
  size,
  viewport,
  inset,
  margin = 8,
  gap = 10,
  corner = 14,
}: PlaceInput): Placement => {
  const floor = inset + margin;
  const ceiling = viewport.height - margin;
  const roomAbove = anchor.top - gap - floor;
  const roomBelow = ceiling - (anchor.bottom + gap);
  const side =
    roomAbove >= size.height || (roomBelow < size.height && roomAbove >= roomBelow)
      ? 'above'
      : 'below';
  const room = Math.max(0, side === 'above' ? roomAbove : roomBelow);
  const fits = size.height <= room;
  const height = fits ? size.height : room;
  const center = (anchor.left + anchor.right) / 2;
  const left = clamp(center - size.width / 2, margin, viewport.width - margin - size.width);
  const placed: Placement = {
    left,
    top: side === 'above' ? anchor.top - gap - height : anchor.bottom + gap,
    side,
    arrow: clamp(center - left, corner, size.width - corner),
  };
  if (!fits) placed.maxHeight = room;
  return placed;
};
