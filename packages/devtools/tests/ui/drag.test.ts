// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draggable, nearestCorner } from '@dev/ui/drag';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A button at the bottom left of a viewport of 1000 by 800. */
const setUp = () => {
  const button = document.createElement('button');
  const capture = vi.fn();
  button.setPointerCapture = capture;
  button.getBoundingClientRect = () => {
    const [x = 0, y = 0] = (button.style.transform.match(/-?\d+/g) ?? []).map(Number);
    return { left: 24 + x, top: 732 + y, width: 44, height: 44 } as DOMRect;
  };
  const click = vi.fn();
  const drop = vi.fn();
  draggable(button, {
    view: {
      innerHeight: 800,
      document: { documentElement: { clientWidth: 1000 } },
    } as unknown as Window,
    click,
    drop,
  });
  const point = (type: string, x: number, y: number, more: PointerEventInit = {}) =>
    button.dispatchEvent(
      new PointerEvent(type, { clientX: x, clientY: y, button: 0, pointerId: 1, ...more }),
    );
  return { button, click, drop, capture, point };
};

describe('the nearest corner', () => {
  it.each([
    [0, 0, 'top-left'],
    [999, 0, 'top-right'],
    [0, 799, 'bottom-left'],
    [999, 799, 'bottom-right'],
    [500, 400, 'bottom-right'],
  ])('of %i, %i is %s', (x, y, corner) => {
    expect(nearestCorner(x, y, 1000, 800)).toBe(corner);
  });
});

describe('the button', () => {
  it('is a click while the pointer moves under 4 px', () => {
    const { button, click, drop, capture, point } = setUp();
    point('pointerdown', 40, 750);
    expect(capture).toHaveBeenCalledWith(1);
    point('pointermove', 42, 752);
    point('pointerup', 42, 752);
    button.click();
    expect(button.style.transform).toBe('');
    expect(drop).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledOnce();
  });

  it('follows the pointer and snaps to the nearest corner without a click', () => {
    const { button, click, drop, point } = setUp();
    point('pointerdown', 40, 750);
    point('pointermove', 900, 100);
    expect(button.style.transform).toBe('translate(860px, -650px)');
    point('pointerup', 900, 100);
    button.click();
    expect(button.style.transform).toBe('');
    expect(drop).toHaveBeenCalledWith('top-right');
    expect(click).not.toHaveBeenCalled();
    vi.runAllTimers();
    button.click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('drags by the other button of the mouse not at all', () => {
    const { button, drop, point } = setUp();
    point('pointerdown', 40, 750, { button: 2 });
    point('pointermove', 900, 100);
    point('pointerup', 900, 100);
    expect(button.style.transform).toBe('');
    expect(drop).not.toHaveBeenCalled();
  });

  it('goes back where it was when the drag is cancelled', () => {
    const { button, drop, point } = setUp();
    point('pointerdown', 40, 750);
    point('pointermove', 900, 100);
    point('pointercancel', 900, 100);
    point('pointerup', 900, 100);
    expect(button.style.transform).toBe('');
    expect(drop).not.toHaveBeenCalled();
  });
});
