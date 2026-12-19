import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { highlighted } from '@site/ui/codeBlock';
import { tipId, watchCodeTips } from '@site/ui/codeTip';
import { resetLocale, useLocale } from '@tests/helpers';

const open = new Set<Element>();
let stop: (() => void) | undefined;
let fine = true;

/** The rectangles that the stubbed layout answers with, by element. */
const rects = new Map<Element, { left: number; top: number; width: number; height: number }[]>();

/**
 * Makes a rectangle for the stubbed layout.
 *
 * @param left - The left edge.
 * @param top - The top edge.
 * @param width - The width.
 * @param height - The height.
 * @returns The rectangle, with the edges `DOMRect` has.
 */
const rect = (left: number, top: number, width = 60, height = 20) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
  toJSON: () => ({}),
});

/**
 * Puts a piece of code in the page.
 *
 * @param code - The source.
 * @returns The links in it, by name.
 */
const page = (code = 'signal(1); mount(app);') => {
  document.body.append(highlighted(code, 'ts'));
  return new Map(
    [...document.querySelectorAll<HTMLAnchorElement>('a.code-link')].map((link) => [
      link.textContent,
      link,
    ]),
  );
};

/**
 * Finds the tooltip.
 *
 * @returns The element.
 */
const tip = () => document.getElementById(tipId) as HTMLElement;

/**
 * Sends a pointer event to an element.
 *
 * @param target - The element.
 * @param type - The event type.
 * @param init - The pointer type and the position.
 */
const point = (
  target: Element,
  type: string,
  init: { pointerType?: string; clientX?: number; clientY?: number } = {},
) => {
  const event = new Event(type, { bubbles: true }) as Event & Record<string, unknown>;
  event.pointerType = init.pointerType ?? 'mouse';
  event.clientX = init.clientX ?? 0;
  event.clientY = init.clientY ?? 0;
  target.dispatchEvent(event);
};

beforeEach(() => {
  vi.useFakeTimers();
  fine = true;
  window.matchMedia = ((query: string) => ({
    matches: query === '(pointer: fine)' ? fine : false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      open.add(this);
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      open.delete(this);
    },
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.id === tipId) return rect(0, 0, 200, 80) as DOMRect;
    const own = rects.get(this)?.[0];
    return (own ? rect(own.left, own.top, own.width, own.height) : rect(0, 0, 0, 0)) as DOMRect;
  });
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    return (rects.get(this) ?? []).map((own) =>
      rect(own.left, own.top, own.width, own.height),
    ) as unknown as DOMRectList;
  });
  // A classic scrollbar makes `innerWidth` wider than the space the tooltip can use: the script must read `clientWidth`.
  vi.stubGlobal('innerWidth', 1015);
  vi.stubGlobal('innerHeight', 715);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700);
  document.documentElement.style.setProperty('--header', '76px');
});

afterEach(async () => {
  stop?.();
  stop = undefined;
  open.clear();
  rects.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  document.documentElement.style.removeProperty('--header');
  localStorage.clear();
  await resetLocale();
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
});

describe('watchCodeTips', () => {
  it('opens after a rest of 300 ms on a name, and not before', () => {
    const links = page();
    stop = watchCodeTips();
    point(links.get('signal')!, 'pointerover');
    vi.advanceTimersByTime(299);
    expect(open.size).toBe(0);
    vi.advanceTimersByTime(1);
    expect(open.has(tip())).toBe(true);
    expect(tip().getAttribute('popover')).toBe('manual');
    expect(tip().getAttribute('role')).toBe('tooltip');
  });

  it('shows the name, the area and the summary of that very name', () => {
    const links = page();
    stop = watchCodeTips();
    point(links.get('mount')!, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(tip().querySelector('.tip-name')?.textContent).toBe('mount');
    expect(tip().querySelector('.tip-area')?.textContent).toBe('Components');
    expect(tip().querySelector('.tip-text')?.textContent).toMatch(
      /^Appends children to a container/,
    );
  });

  it('draws the code spans of the summary as code, and nothing as HTML', () => {
    const links = page('em(1);');
    stop = watchCodeTips();
    point(links.get('em')!, 'pointerover');
    vi.advanceTimersByTime(300);
    const spans = [...tip().querySelectorAll('.tip-text code')].map((node) => node.textContent);
    expect(spans).toContain('em.Name(props, ...children)');
    expect(tip().querySelector('.tip-text')?.textContent).not.toContain('`');
    expect(tip().querySelectorAll('.tip-text *:not(code)')).toHaveLength(0);
  });

  it('writes the area and the summary in Russian on a Russian page', async () => {
    await useLocale('ru');
    const links = page();
    stop = watchCodeTips();
    point(links.get('mount')!, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(tip().querySelector('.tip-name')?.textContent).toBe('mount');
    expect(tip().querySelector('.tip-area')?.textContent).toBe('Компоненты');
    expect(tip().querySelector('.tip-text')?.textContent).toMatch(/[а-яё]/i);
    expect(tip().querySelector('.tip-text')?.textContent).not.toMatch(/^Appends/);
  });

  it('opens at once on keyboard focus', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.has(tip())).toBe(true);
  });

  it('does not open for a name that a press focused, and does again after the keyboard is used', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    point(link, 'pointerdown');
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(1);
  });

  it('closes on Escape, and only on Escape', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(open.size).toBe(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(open.size).toBe(0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(open.size).toBe(0);
  });

  it('closes 120 ms after the pointer leaves the name, and not before', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    point(link, 'pointerout');
    vi.advanceTimersByTime(119);
    expect(open.size).toBe(1);
    vi.advanceTimersByTime(1);
    expect(open.size).toBe(0);
  });

  it('does not open when the pointer leaves before the rest is over', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    point(link, 'pointerover');
    vi.advanceTimersByTime(200);
    point(link, 'pointerout');
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(0);
  });

  it('stays open while the pointer is on the tooltip, and closes when it leaves it', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    point(link, 'pointerout');
    vi.advanceTimersByTime(60);
    point(tip().querySelector('.tip-text')!, 'pointerover');
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(1);
    point(tip().querySelector('.tip-text')!, 'pointerout');
    vi.advanceTimersByTime(120);
    expect(open.size).toBe(0);
  });

  it('switches to the next name at once, with its own text', () => {
    const links = page();
    stop = watchCodeTips();
    point(links.get('signal')!, 'pointerover');
    vi.advanceTimersByTime(300);
    const first = tip().querySelector('.tip-text')?.textContent;
    point(links.get('signal')!, 'pointerout');
    vi.advanceTimersByTime(50);
    point(links.get('mount')!, 'pointerover');
    expect(tip().querySelector('.tip-name')?.textContent).toBe('mount');
    expect(tip().querySelector('.tip-text')?.textContent).not.toBe(first);
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(1);
  });

  it('sets aria-describedby on the name while it is open and removes it after', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(link.getAttribute('aria-describedby')).toBe(tipId);
    point(link, 'pointerout');
    vi.advanceTimersByTime(120);
    expect(link.hasAttribute('aria-describedby')).toBe(false);
  });

  it('moves aria-describedby from one name to the next and gives back what a name had', () => {
    const links = page();
    stop = watchCodeTips();
    const one = links.get('signal')!;
    const two = links.get('mount')!;
    two.setAttribute('aria-describedby', 'note');
    point(one, 'pointerover');
    vi.advanceTimersByTime(300);
    point(two, 'pointerover');
    expect(one.hasAttribute('aria-describedby')).toBe(false);
    expect(two.getAttribute('aria-describedby')).toBe(tipId);
    point(one, 'pointerover');
    expect(two.getAttribute('aria-describedby')).toBe('note');
    point(one, 'pointerover');
    expect(one.getAttribute('aria-describedby')).toBe(tipId);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(one.hasAttribute('aria-describedby')).toBe(false);
    two.focus();
    two.dispatchEvent(new Event('focusin', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(two.getAttribute('aria-describedby')).toBe('note');
  });

  it('does nothing for a touch pointer', () => {
    const links = page();
    stop = watchCodeTips();
    point(links.get('signal')!, 'pointerover', { pointerType: 'touch' });
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(0);
    expect(document.getElementById(tipId)).toBeNull();
  });

  it('does nothing without a fine pointer', () => {
    fine = false;
    const links = page();
    stop = watchCodeTips();
    point(links.get('signal')!, 'pointerover');
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(0);
  });

  it('ignores what is not a name in code', () => {
    page();
    const other = document.createElement('a');
    other.textContent = 'signal';
    other.href = '/x';
    document.body.append(other);
    stop = watchCodeTips();
    point(other, 'pointerover');
    point(other, 'pointerout');
    other.dispatchEvent(new Event('focusin', { bubbles: true }));
    other.dispatchEvent(new Event('focusout', { bubbles: true }));
    document.dispatchEvent(new Event('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(0);
  });

  it('shows nothing for a name that has no entry', () => {
    const links = page();
    const link = links.get('signal')!;
    link.textContent = 'notAnExport';
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
    expect(link.hasAttribute('aria-describedby')).toBe(false);
  });

  it('closes an open tooltip when the name it was on has no entry any more', () => {
    const links = page();
    const link = links.get('signal')!;
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(1);
    link.textContent = 'notAnExport';
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
  });

  it('closes when the focus leaves the name', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    link.dispatchEvent(new Event('focusout', { bubbles: true }));
    vi.advanceTimersByTime(120);
    expect(open.size).toBe(0);
  });

  it('closes on a press outside it, and stays on a press inside it', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    point(tip().querySelector('.tip-text')!, 'pointerdown');
    expect(open.size).toBe(1);
    point(document.body, 'pointerdown');
    expect(open.size).toBe(0);
  });

  it('closes when the window is resized', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    window.dispatchEvent(new Event('resize'));
    expect(open.size).toBe(0);
  });

  it('closes on a scroll when the pointer opened it, whatever the last input was', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    point(link, 'pointerover');
    document.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(0);
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(open.size).toBe(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
  });

  it('keeps following the name on a scroll when the keyboard opened it, whatever pointer events came before', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    point(document.body, 'pointerdown');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    point(document.body, 'pointermove');
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(1);
  });

  it('closes on a scroll when the name has been removed from the page', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    link.remove();
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
    expect(link.hasAttribute('aria-describedby')).toBe(false);
  });

  it('closes when the name is followed with the keyboard (a click), and for no other click', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    document.body.dispatchEvent(new Event('click', { bubbles: true }));
    expect(open.size).toBe(1);
    links.get('signal')!.dispatchEvent(new Event('click', { bubbles: true }));
    expect(open.size).toBe(0);
  });

  it('closes when the focus moves to something that is not a name (a heading after a navigation)', () => {
    const links = page();
    const heading = document.createElement('h1');
    heading.tabIndex = -1;
    document.body.append(heading);
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    link.remove();
    heading.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
    heading.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
  });

  it('does not close on a focus elsewhere while nothing is open, and does not open', () => {
    page();
    stop = watchCodeTips();
    document.body.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
    expect(document.getElementById(tipId)).toBeNull();
  });

  it('stays open while the pointer is on the tooltip, even when the focus leaves the name', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    point(tip().querySelector('.tip-text')!, 'pointerover');
    link.dispatchEvent(new Event('focusout', { bubbles: true }));
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(1);
    point(tip().querySelector('.tip-text')!, 'pointerout');
    vi.advanceTimersByTime(120);
    expect(open.size).toBe(0);
  });

  it('stays open while the name that the keyboard opened it for still has the focus, when the pointer leaves', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.focus();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    point(link, 'pointerover');
    point(link, 'pointerout');
    point(tip().querySelector('.tip-text')!, 'pointerover');
    point(tip().querySelector('.tip-text')!, 'pointerout');
    vi.advanceTimersByTime(1000);
    expect(open.size).toBe(1);
    link.blur();
    link.dispatchEvent(new Event('focusout', { bubbles: true }));
    vi.advanceTimersByTime(120);
    expect(open.size).toBe(0);
  });

  it('closes after the pointer leaves a name that the pointer opened, though the name has the focus', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(open.size).toBe(1);
    point(link, 'pointerout');
    vi.advanceTimersByTime(120);
    expect(open.size).toBe(0);
  });

  it('follows the name on a scroll that the keyboard caused, and closes when the name leaves the window', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().style.top).toBe('210px');
    rects.set(link, [{ left: 100, top: 400, width: 60, height: 20 }]);
    document.dispatchEvent(new Event('scroll'));
    expect(tip().style.top).toBe('310px');
    rects.set(link, [{ left: 100, top: 20, width: 60, height: 20 }]);
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    rects.set(link, [{ left: 100, top: 900, width: 60, height: 20 }]);
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
  });

  it('places the tooltip above the name, centred, with the arrow at the name', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 470, top: 400, width: 60, height: 20 }]);
    stop = watchCodeTips();
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(tip().dataset.side).toBe('above');
    expect(tip().style.left).toBe('400px');
    expect(tip().style.top).toBe('310px');
    expect(tip().style.getPropertyValue('--tip-arrow')).toBe('100px');
  });

  it('clamps to the width that a classic scrollbar leaves, not to the whole window', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 960, top: 400, width: 30, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().style.left).toBe('792px');
  });

  it('gives the tooltip the room as its maximum height when neither side fits, and clears it after', () => {
    const links = page();
    const link = links.get('signal')!;
    const tall = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    tall.mockImplementation(function (this: Element) {
      if (this.id === tipId) return rect(0, 0, 200, 900) as DOMRect;
      return rect(470, 380, 60, 20) as DOMRect;
    });
    rects.set(link, [{ left: 470, top: 380, width: 60, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().dataset.side).toBe('above');
    expect(tip().style.maxHeight).toBe('286px');
    expect(tip().style.top).toBe('84px');
    tall.mockImplementation(function (this: Element) {
      return (this.id === tipId ? rect(0, 0, 200, 80) : rect(470, 380, 60, 20)) as DOMRect;
    });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().style.maxHeight).toBe('');
  });

  it('ignores a scroll inside the tooltip: it stays open and keeps its content', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    const text = tip().querySelector('.tip-text') as HTMLElement;
    text.dispatchEvent(new Event('scroll'));
    expect(open.has(tip())).toBe(true);
    expect(tip().querySelector('.tip-text')).toBe(text);
    link.dispatchEvent(new Event('pointerout', { bubbles: true }));
    vi.advanceTimersByTime(120);
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    const kept = tip().querySelector('.tip-text') as HTMLElement;
    kept.dispatchEvent(new Event('scroll'));
    expect(tip().querySelector('.tip-text')).toBe(kept);
    expect(open.has(tip())).toBe(true);
  });

  it('repositions on a scroll without rebuilding the content or cancelling a close', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    const text = tip().querySelector('.tip-text');
    rects.set(link, [{ left: 100, top: 400, width: 60, height: 20 }]);
    document.dispatchEvent(new Event('scroll'));
    expect(tip().style.top).toBe('310px');
    expect(tip().querySelector('.tip-text')).toBe(text);
    link.dispatchEvent(new Event('focusout', { bubbles: true }));
    vi.advanceTimersByTime(60);
    document.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(60);
    expect(open.size).toBe(0);
  });

  it('opens nothing when the room on its side is below 48 px, and opens at 48', () => {
    const links = page();
    const link = links.get('signal')!;
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(150);
    stop = watchCodeTips();
    rects.set(link, [{ left: 100, top: 141, width: 60, height: 20 }]);
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(0);
    expect(link.hasAttribute('aria-describedby')).toBe(false);
    rects.set(link, [{ left: 100, top: 142, width: 60, height: 20 }]);
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(1);
    expect(tip().style.maxHeight).toBe('48px');
  });

  it('closes on a scroll that leaves less than 48 px of room', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 100, top: 300, width: 60, height: 20 }]);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(1);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(150);
    rects.set(link, [{ left: 100, top: 100, width: 60, height: 20 }]);
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
    expect(link.hasAttribute('aria-describedby')).toBe(false);
  });

  it('places the tooltip below a name under the header', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 470, top: 100, width: 60, height: 20 }]);
    stop = watchCodeTips();
    point(link, 'pointerover');
    vi.advanceTimersByTime(300);
    expect(tip().dataset.side).toBe('below');
    expect(tip().style.top).toBe('130px');
  });

  it('reads the height of the header from --header, with 76 px when it says nothing', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [{ left: 470, top: 190, width: 60, height: 20 }]);
    stop = watchCodeTips();
    document.documentElement.style.setProperty('--header', '120px');
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().dataset.side).toBe('below');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.documentElement.style.removeProperty('--header');
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().dataset.side).toBe('above');
  });

  it('points at the line of a wrapped name that is under the pointer, and at the first for the keyboard', () => {
    const links = page();
    const link = links.get('signal')!;
    rects.set(link, [
      { left: 800, top: 300, width: 100, height: 20 },
      { left: 20, top: 322, width: 40, height: 20 },
    ]);
    stop = watchCodeTips();
    point(link, 'pointerover', { clientX: 30, clientY: 330 });
    vi.advanceTimersByTime(300);
    expect(tip().style.left).toBe('8px');
    expect(tip().dataset.side).toBe('above');
    expect(tip().style.top).toBe('232px');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().style.left).toBe('750px');
    point(link, 'pointerover', { clientX: 500, clientY: 500 });
    expect(tip().style.left).toBe('750px');
  });

  it('marks itself still while the motion is paused', () => {
    const links = page();
    stop = watchCodeTips();
    localStorage.setItem('ecmact-site-motion', 'paused');
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().hasAttribute('data-still')).toBe(true);
    localStorage.removeItem('ecmact-site-motion');
    links.get('mount')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(tip().hasAttribute('data-still')).toBe(false);
  });

  it('puts the tooltip back when the page was replaced under it', () => {
    const links = page();
    stop = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    document.body.replaceChildren();
    const next = page().get('mount')!;
    next.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(document.getElementById(tipId)).not.toBeNull();
    expect(tip().querySelector('.tip-name')?.textContent).toBe('mount');
  });

  it('is started once, however many times it is asked', () => {
    page();
    stop = watchCodeTips();
    expect(watchCodeTips()).toBe(stop);
  });

  it('stops: closes, removes the tooltip and the listeners, and can start again', () => {
    const links = page();
    stop = watchCodeTips();
    const link = links.get('signal')!;
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    stop();
    expect(open.size).toBe(0);
    expect(document.getElementById(tipId)).toBeNull();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    document.dispatchEvent(new Event('scroll'));
    expect(open.size).toBe(0);
    stop = watchCodeTips();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
    expect(open.size).toBe(1);
  });

  it('does nothing where the browser has no popovers', () => {
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    const links = page();
    const off = watchCodeTips();
    links.get('signal')!.dispatchEvent(new Event('focusin', { bubbles: true }));
    point(links.get('signal')!, 'pointerover');
    vi.advanceTimersByTime(1000);
    expect(document.getElementById(tipId)).toBeNull();
    expect(off()).toBeUndefined();
    expect(links.get('signal')!.hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('the style of the tooltip', () => {
  const css = readFileSync(resolve(import.meta.dirname, '../../src/styles/site.css')).toString();

  it('is fixed, sized to its text and at most 22rem or its container less 16px wide', () => {
    expect(css).toMatch(/\.tip \{[^}]*position: fixed;[^}]*inset: auto;[^}]*margin: 0;/);
    expect(css).toMatch(/\.tip \{[^}]*width: max-content;/);
    expect(css).toMatch(/\.tip \{[^}]*max-width: min\(22rem, calc\(100% - 16px\)\);/);
  });

  it('keeps its arrow inside the box, on the side that faces the name', () => {
    expect(css).toMatch(/\.tip \{[^}]*overflow: visible;/);
    expect(css).toMatch(/\.tip::before \{[^}]*left: var\(--tip-arrow/);
    expect(css).toMatch(/\.tip\[data-side='above'\]::before/);
    expect(css).toMatch(/\.tip\[data-side='below'\]::before/);
  });

  it('lets the text scroll inside a tooltip that was given a maximum height, and lays out only while open', () => {
    expect(css).toMatch(/\.tip-text \{[^}]*min-height: 0;[^}]*overflow: auto;/);
    expect(css).toMatch(/\.tip:popover-open \{\s*display: flex;\s*flex-direction: column;/);
    expect(css).not.toMatch(/\.tip \{[^}]*display:/);
  });

  it('uses the tokens of the theme, and no colour of its own', () => {
    const block = css.slice(css.indexOf('.tip {'));
    expect(block).toMatch(/color: var\(--text\);/);
    expect(block).toMatch(/background: var\(--panel\);/);
    expect(block.slice(0, block.indexOf('@media'))).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });

  it('fades and rises for 120 ms only with no motion preference, and not while paused', () => {
    const media = css.slice(
      css.indexOf('@media (prefers-reduced-motion: no-preference) {\n  .tip'),
    );
    expect(media).toMatch(/\.tip:popover-open:not\(\[data-still\]\) \{\s*animation: tip-in 0\.12s/);
    expect(css).toMatch(
      /@keyframes tip-in \{\s*from \{\s*opacity: 0;\s*transform: translateY\(var\(--rise, 4px\)\);/,
    );
    expect(css.replace(media, '')).not.toMatch(/animation: tip-in/);
  });
});
