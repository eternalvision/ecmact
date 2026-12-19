import { describe, expect, it } from 'vitest';
import { minRoom, placeTip, type Box } from '@site/lib/placement';

const viewport = { width: 1000, height: 700 };
const size = { width: 200, height: 80 };
const inset = 76;

/**
 * Makes a box from a corner and a size.
 *
 * @param left - The left edge.
 * @param top - The top edge.
 * @param width - The width.
 * @param height - The height.
 * @returns The box.
 */
const box = (left: number, top: number, width = 60, height = 20): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe('placeTip', () => {
  it('goes above the name and is centred on it', () => {
    const place = placeTip({ anchor: box(470, 400), size, viewport, inset });
    expect(place).toEqual({ left: 400, top: 310, side: 'above', arrow: 100 });
  });

  it('flips below when there is no room above the header', () => {
    const place = placeTip({ anchor: box(470, 120), size, viewport, inset });
    expect(place.side).toBe('below');
    expect(place.top).toBe(150);
  });

  it('stays above when it fits exactly below the header and the margin', () => {
    const place = placeTip({ anchor: box(470, 76 + 8 + 10 + 80), size, viewport, inset });
    expect(place.side).toBe('above');
    expect(place.top).toBe(84);
  });

  it('keeps the margin under the header, not only the window edge', () => {
    const place = placeTip({ anchor: box(470, 170), size, viewport, inset });
    expect(place.side).toBe('below');
  });

  it('takes the larger side and caps the height to its room when neither side fits: above', () => {
    const place = placeTip({
      anchor: box(470, 380),
      size: { width: 200, height: 900 },
      viewport,
      inset,
    });
    expect(place.side).toBe('above');
    expect(place.maxHeight).toBe(286);
    expect(place.top).toBe(84);
    expect(place.top + (place.maxHeight as number) + 10).toBe(380);
  });

  it('takes the larger side and caps the height to its room when neither side fits: below', () => {
    const place = placeTip({
      anchor: box(470, 100),
      size: { width: 200, height: 900 },
      viewport,
      inset,
    });
    expect(place.side).toBe('below');
    expect(place.maxHeight).toBe(562);
    expect(place.top).toBe(130);
    expect(place.top + (place.maxHeight as number)).toBe(692);
  });

  it('never overlaps the anchor, and goes above on a tie', () => {
    const place = placeTip({
      anchor: box(470, 414, 60, 20),
      size: { width: 200, height: 900 },
      viewport: { width: 1000, height: 764 },
      inset,
    });
    expect(place.side).toBe('above');
    expect(place.top + (place.maxHeight as number) + 10).toBe(414);
  });

  it('gives no maximum height when it fits, and goes below when only below fits', () => {
    const place = placeTip({
      anchor: box(470, 120),
      size: { width: 200, height: 500 },
      viewport,
      inset,
    });
    expect(place.side).toBe('below');
    expect(place.maxHeight).toBeUndefined();
    expect(place.top + 500).toBeLessThanOrEqual(692);
    expect(placeTip({ anchor: box(470, 400), size, viewport, inset }).maxHeight).toBeUndefined();
  });

  it('gives a room of zero, not a negative one, for an anchor with no room on its side', () => {
    const place = placeTip({
      anchor: box(470, 20),
      size: { width: 200, height: 900 },
      viewport: { width: 1000, height: 40 },
      inset,
    });
    expect(place.maxHeight).toBe(0);
  });

  it('names the least room for a tooltip that does not fit as 48 px', () => {
    expect(minRoom).toBe(48);
  });

  it('clamps to the left edge and points the arrow at the name', () => {
    const place = placeTip({ anchor: box(10, 400, 40), size, viewport, inset });
    expect(place.left).toBe(8);
    expect(place.arrow).toBe(22);
  });

  it('clamps to the right edge and points the arrow at the name', () => {
    const place = placeTip({ anchor: box(940, 400, 40), size, viewport, inset });
    expect(place.left).toBe(792);
    expect(place.arrow).toBe(168);
  });

  it('keeps the arrow off the rounded corners', () => {
    const left = placeTip({ anchor: box(-30, 400, 20), size, viewport, inset });
    const right = placeTip({ anchor: box(1010, 400, 20), size, viewport, inset });
    expect(left.arrow).toBe(14);
    expect(right.arrow).toBe(186);
  });

  it('fits a narrow window: the tooltip fills it between the margins', () => {
    const place = placeTip({
      anchor: box(100, 400),
      size: { width: 344, height: 80 },
      viewport: { width: 360, height: 640 },
      inset,
    });
    expect(place.left).toBe(8);
    expect(place.arrow).toBe(122);
  });

  it('prefers the left margin when the tooltip is wider than the window', () => {
    const place = placeTip({
      anchor: box(100, 400),
      size: { width: 500, height: 80 },
      viewport: { width: 360, height: 640 },
      inset,
    });
    expect(place.left).toBe(8);
  });

  it('takes the margin, the gap and the corner from the input', () => {
    const place = placeTip({
      anchor: box(470, 400),
      size,
      viewport,
      inset: 0,
      margin: 20,
      gap: 4,
      corner: 30,
    });
    expect(place.top).toBe(316);
    const edge = placeTip({
      anchor: box(0, 400, 10),
      size,
      viewport,
      inset: 0,
      margin: 20,
      corner: 30,
    });
    expect(edge.left).toBe(20);
    expect(edge.arrow).toBe(30);
  });
});
