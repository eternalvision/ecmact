import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineBeforeAfter, readSplit } from '@site/widgets/beforeAfter';
import { mountWidget } from '@tests/widgets/helpers';

defineBeforeAfter();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('before-after must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Finds the range input that carries the value.
 *
 * @param root - The shadow root.
 * @returns The input.
 */
const range = (root: ShadowRoot) => root.querySelector('input') as HTMLInputElement;

/**
 * Reads where the divider stands, as the picture has it.
 *
 * @param root - The shadow root.
 * @returns The value of the custom property of the picture.
 */
const split = (root: ShadowRoot) =>
  (root.querySelector('.cmp') as HTMLElement).style.getPropertyValue('--split');

/**
 * Mounts the widget with a listener of `change`, and gives the picture a box of 200 pixels from 100.
 *
 * @param attributes - The attributes.
 * @returns The widget and the details of the events.
 */
const mount = async (attributes: Record<string, string> = {}) => {
  const seen: unknown[] = [];
  const widget = await mountWidget('before-after', attributes, {
    change: (event) => seen.push(event.detail),
  });
  const picture = widget.root.querySelector('.cmp') as HTMLElement;
  vi.spyOn(picture, 'getBoundingClientRect').mockReturnValue({ left: 100, width: 200 } as DOMRect);
  return { ...widget, seen, picture };
};

/**
 * Sends a pointer event to the picture.
 *
 * @param target - The picture.
 * @param type - The type.
 * @param clientX - Where the pointer is.
 * @param init - More of the event.
 * @returns The event.
 */
const pointer = (target: Element, type: string, clientX: number, init: PointerEventInit = {}) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerId: 1,
    isPrimary: true,
    clientX,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
};

describe('the readers', () => {
  it('holds a split to 10 and 90, and takes 50 for what is no number (AC-05)', () => {
    expect(readSplit('35')).toBe(35);
    expect(readSplit(' 62.4 ')).toBe(62);
    expect(readSplit('-5')).toBe(10);
    expect(readSplit('140')).toBe(90);
    ['', 'half', 'Infinity'].forEach((text) => expect(readSplit(text), text).toBe(50));
  });
});

describe('<before-after>', () => {
  it('draws the card of the board without attributes and pictures', async () => {
    const { root, text } = await mountWidget('before-after');
    expect(text()).toContain('before-after');
    expect(text()).toContain('BEFORE');
    expect(text()).toContain('AFTER');
    expect(text()).toContain('drag to compare');
    expect(text()).toContain('‹ ›');
    expect(split(root)).toBe('50%');
    expect([...root.querySelectorAll('slot')].map((slot) => slot.name)).toEqual([
      'before',
      'after',
    ]);
  });

  it('carries the value in a range that draws nothing, with a spoken value (AC-01)', async () => {
    const { root } = await mount({ split: '30' });
    const input = range(root);
    expect([input.type, input.min, input.max, input.value]).toEqual(['range', '10', '90', '30']);
    expect(input.getAttribute('aria-label')).toBe('Move the divider');
    expect(input.getAttribute('aria-valuetext')).toBe('Before 30 percent');
  });

  it('moves with the value of the range, which the keys set, and sends `change` (AC-01)', async () => {
    const { root, seen } = await mount();
    const input = range(root);
    input.value = '90';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(split(root)).toBe('90%');
    expect(input.getAttribute('aria-valuetext')).toBe('Before 90 percent');
    expect(seen).toEqual([{ split: 90 }]);
  });

  it('moves with a drag anywhere on the picture, and keeps the focus on the range (AC-01)', async () => {
    const { root, seen, picture } = await mount();
    const captured = vi.fn();
    picture.setPointerCapture = captured;
    const down = pointer(picture, 'pointerdown', 150);
    expect(down.defaultPrevented).toBe(true);
    expect(captured).toHaveBeenCalledWith(1);
    expect(root.activeElement).toBe(range(root));
    expect(split(root)).toBe('25%');
    pointer(picture, 'pointermove', 250);
    expect(split(root)).toBe('75%');
    pointer(picture, 'pointerup', 250);
    pointer(picture, 'pointermove', 120);
    expect(split(root)).toBe('75%');
    expect(seen).toEqual([{ split: 25 }, { split: 75 }]);
  });

  it('goes back where it was when the browser takes the touch to scroll', async () => {
    const { root, picture } = await mount();
    pointer(picture, 'pointerdown', 150);
    pointer(picture, 'pointercancel', 150);
    expect(split(root)).toBe('50%');
    pointer(picture, 'pointermove', 250);
    expect(split(root)).toBe('50%');
  });

  it('follows `split` from the page without sending `change`', async () => {
    const { element, root, seen } = await mount({ split: '20' });
    element.setAttribute('split', '140');
    expect(split(root)).toBe('90%');
    element.removeAttribute('split');
    expect(split(root)).toBe('50%');
    expect(seen).toEqual([]);
  });

  it('sets its words as text and follows a change of them', async () => {
    const { element, root, text } = await mountWidget('before-after', {
      'top-label': 'compare',
      'before-label': '<b>old</b>',
      'after-label': 'new',
      hint: 'move it',
      'divider-name': 'Divider',
      'spoken-text': '{n}% old',
    });
    expect(text()).toContain('compare');
    expect(text()).toContain('<b>old</b>');
    expect(text()).toContain('move it');
    expect(range(root).getAttribute('aria-label')).toBe('Divider');
    expect(range(root).getAttribute('aria-valuetext')).toBe('50% old');
    element.setAttribute('divider-name', 'Edge');
    element.setAttribute('after-label', 'now');
    expect(range(root).getAttribute('aria-label')).toBe('Edge');
    expect(text()).toContain('now');
  });
});
