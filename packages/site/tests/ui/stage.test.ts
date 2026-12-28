import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { motionKey } from '@site/lib/motion';
import { paperInks, slotBox } from '@site/lib/stageMath';
import { Stage, type StageCopy, type StageSlot } from '@site/ui/stage';

const copy: StageCopy = {
  crumb: 'ecmact / widgets',
  headline: ['Twelve widgets.', 'Pick one up.'],
  lead: 'Drag the paper.',
  columnLead: 'Scroll through.',
  chip: '↓ the same twelve as a list',
  listHref: '#list',
  listName: 'Twelve widgets',
  toolbar: 'Stage',
  hold: 'Hold still',
  tidy: 'Tidy up',
  replay: 'Replay',
  zoomOut: 'Zoom out',
  zoomIn: 'Zoom in',
  grip: (tag) => `Move ${tag} with the arrow keys`,
  moved: (tag, direction) => `${tag} moved ${direction}`,
  edge: (tag) => `${tag} is at the edge of the field`,
};

const paused = vi.fn<() => void>();
let coarse = false;
let coarseListeners: (() => void)[] = [];

/** Builds a stage of a size, with twelve slots, and puts it in the document. */
const stageOf = (
  { width = 1440, height = 824, count = 12 } = {},
  slot: (tag: string, index: number) => Partial<StageSlot> = () => ({}),
) => {
  const slots: StageSlot[] = Array.from({ length: count }, (_, index) => {
    const tag = `x-card-${index}`;
    return {
      tag,
      element: document.createElement(tag),
      background: '#ffffff',
      ...slot(tag, index),
    };
  });
  const host = Stage(slots, copy);
  const stage = host.querySelector('section')!;
  const size = { width, height };
  Object.defineProperty(stage, 'clientWidth', { configurable: true, get: () => size.width });
  Object.defineProperty(stage, 'clientHeight', { configurable: true, get: () => size.height });
  stage.getBoundingClientRect = () => new DOMRect(0, 76, size.width, size.height);
  stage.setPointerCapture = vi.fn();
  stage.releasePointerCapture = vi.fn();
  stage.hasPointerCapture = () => true;
  stage.style.scrollMarginTop = '76px';
  document.body.append(host);
  const items = [...stage.querySelectorAll<HTMLElement>('.deck-slot')];
  /** Reads a custom property of an element. */
  const read = (element: HTMLElement, name: string) => element.style.getPropertyValue(name);
  return {
    host,
    stage,
    size,
    slots,
    items,
    grips: [...stage.querySelectorAll<HTMLButtonElement>('.deck-grip')],
    button: (name: string) => stage.querySelector<HTMLButtonElement>(`.deck-${name}`)!,
    place: (index: number) => ({
      x: parseFloat(read(items[index]!, '--x')),
      y: parseFloat(read(items[index]!, '--y')),
    }),
    pan: () => ({
      x: parseFloat(read(stage, '--pan-x')),
      y: parseFloat(read(stage, '--pan-y')),
    }),
    zoom: () => parseFloat(read(stage, '--zoom')),
    layer: (index: number) => read(items[index]!, '--z'),
  };
};

/** Sends a pointer event from an element. */
const pointer = (
  target: EventTarget,
  type: string,
  init: PointerEventInit & { clientX?: number; clientY?: number } = {},
) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    cancelable: true,
    pointerId: 1,
    button: 0,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
};

/** Sends a key from an element. */
const press = (target: EventTarget, key: string, shiftKey = false) => {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};

/** Sends a wheel to an element. */
const wheel = (target: EventTarget, init: WheelEventInit) => {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
  // happy-dom's WheelEvent is no MouseEvent, so it has no modifier keys.
  Object.defineProperty(event, 'ctrlKey', { value: init.ctrlKey ?? false });
  target.dispatchEvent(event);
  return event;
};

const said = () => document.querySelector('.sr-status')?.textContent;

beforeEach(() => {
  vi.useFakeTimers();
  coarse = false;
  coarseListeners = [];
  localStorage.clear();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return query === '(pointer: coarse)' && coarse;
      },
      addEventListener: (_: string, listener: () => void) => coarseListeners.push(listener),
      removeEventListener: () => {},
    })),
  );
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
  vi.stubGlobal('scrollTo', vi.fn(paused));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the outline (J07, J08, G02)', () => {
  it('holds the hero, the chip, the toolbar, the list and the minimap, in this order', () => {
    const { stage } = stageOf();
    expect([...stage.children].map((part) => part.className)).toEqual([
      'deck-hero',
      'deck-chip',
      'deck-tools',
      'deck-field',
      'deck-map',
    ]);
    expect(stage.getAttribute('aria-labelledby')).toBe('deck-title');
    expect(stage.querySelectorAll('h1')).toHaveLength(1);
    expect(stage.querySelector('.deck-field')!.getAttribute('aria-label')).toBe('Twelve widgets');
    expect(stage.querySelector('.deck-map')!.getAttribute('aria-hidden')).toBe('true');
    expect(stage.querySelector('.deck-chip')!.getAttribute('href')).toBe('#list');
    expect([...stage.querySelector('.deck-tools')!.children].map((e) => e.textContent)).toEqual([
      'Hold still',
      'Tidy up',
      'Replay',
      '−',
      '100%',
      '+',
    ]);
    expect(stage.querySelector('.deck-tools')!.getAttribute('role')).toBe('group');
  });

  it('has a second line of its own for the column where the copy gives one (US6.1 AC-02)', () => {
    const plain = stageOf();
    expect(plain.stage.querySelector('.deck-line-column')).toBeNull();
    plain.host.remove();
    const host = Stage([], { ...copy, columnLine: 'Scroll through.' });
    expect(host.querySelector('.deck-line-column')?.textContent).toBe('Scroll through.');
    expect(host.querySelector('.deck-line')?.textContent).toBe(copy.headline[1]);
  });

  it('puts the grip before the card in each slot, with nothing after the card (D186)', () => {
    const { items, grips } = stageOf();
    expect(grips).toHaveLength(12);
    const rise = items[0]!.querySelector('.deck-rise')!;
    expect([...rise.children].map((e) => e.className)).toEqual(['deck-grip', 'deck-card']);
    expect(grips[0]!.getAttribute('aria-label')).toBe('Move x-card-0 with the arrow keys');
    expect(rise.querySelector('.deck-card > x-card-0')!.getAttribute('data-tag')).toBe('x-card-0');
    expect(items[0]!.querySelector('a')).toBeNull();
    expect([...items[0]!.children].map((e) => e.className)).toEqual(['deck-floor', 'deck-bob']);
  });

  it('draws a tile with its tag, the ink of the grip by the ground, and the switch under a card', () => {
    const choice = document.createElement('div');
    const { items, grips } = stageOf({}, (_, index) => {
      if (index === 0) return { tile: 'liquid' as const };
      if (index === 1) return { tile: 'editorial' as const };
      if (index === 2) return { switch: choice };
      return { background: index === 3 ? '#05080a' : '#ffffff' };
    });
    expect(items[0]!.querySelector('.deck-tile-liquid > .deck-tile-tag')!.textContent).toBe(
      'x-card-0',
    );
    expect(items[1]!.querySelector('.deck-tile-editorial > x-card-1')).not.toBeNull();
    expect(items[2]!.querySelector('.deck-rise > .deck-switch')!.firstChild).toBe(choice);
    expect(grips[0]!.style.color).toBe('var(--paper)');
    expect(grips[3]!.style.color).toBe('var(--paper)');
    expect(grips[4]!.style.color).toBe('var(--paper-ink)');
  });

  it('gives each slot its own tilt, period, phase and delay, the same every time (J13)', () => {
    const first = stageOf().items.map((item) => item.getAttribute('style'));
    document.body.replaceChildren();
    expect(stageOf().items.map((item) => item.getAttribute('style'))).toEqual(first);
    expect(first[0]).toContain('--tilt');
    expect(first[0]).toContain('--delay');
  });
});

describe('the start (J02, M04, M06)', () => {
  it('starts with the field centred, at 100%, with every card in its place and in view marked', () => {
    const { stage, pan, zoom, place, items } = stageOf();
    expect(zoom()).toBe(1);
    expect(pan().x).toBeLessThan(0);
    expect(place(0).x).toBeGreaterThan(50);
    expect(stage.hasAttribute('data-column')).toBe(false);
    expect(stage.hasAttribute('data-arrived')).toBe(false);
    expect(items.some((item) => item.hasAttribute('data-view'))).toBe(true);
    expect(items.some((item) => !item.hasAttribute('data-view'))).toBe(true);
  });

  it('shows no entrance while the pause of the site is on, until Replay (D188)', () => {
    localStorage.setItem(motionKey, 'paused');
    const { stage, button } = stageOf();
    expect(stage.hasAttribute('data-arrived')).toBe(true);
    expect(stage.hasAttribute('data-still')).toBe(true);
    expect(button('hold').getAttribute('aria-pressed')).toBe('true');
    button('replay').click();
    expect(stage.hasAttribute('data-arrived')).toBe(false);
  });

  it('reads and writes the pause of the site by "Hold still"', () => {
    const { stage, button } = stageOf();
    button('hold').click();
    expect(localStorage.getItem(motionKey)).toBe('paused');
    expect(stage.hasAttribute('data-still')).toBe(true);
    button('hold').click();
    expect(localStorage.getItem(motionKey)).toBeNull();
    expect(stage.hasAttribute('data-still')).toBe(false);
  });
});

describe('a card (J04, J14)', () => {
  it('is picked up by a press on its body, moves by the distance on the field and stays, in front', () => {
    const view = stageOf();
    const before = view.place(3);
    const order = view.items.slice();
    const card = view.items[3]!.querySelector('x-card-3')!;
    const down = pointer(card, 'pointerdown', { clientX: 10, clientY: 20 });
    expect(down.defaultPrevented).toBe(true);
    expect(view.items[3]!.hasAttribute('data-held')).toBe(true);
    expect(view.layer(3)).toBe('1');
    expect(view.stage.setPointerCapture).toHaveBeenCalledWith(1);
    pointer(view.stage, 'pointermove', { clientX: 40, clientY: 60 });
    expect(view.place(3)).toEqual({ x: before.x + 30, y: before.y + 40 });
    pointer(view.stage, 'pointerup', {});
    expect(view.items[3]!.hasAttribute('data-held')).toBe(false);
    expect(view.place(3)).toEqual({ x: before.x + 30, y: before.y + 40 });
    expect([...view.stage.querySelectorAll('.deck-slot')]).toEqual(order);
    expect(view.stage.releasePointerCapture).toHaveBeenCalledWith(1);
  });

  it('follows the pointer by the distance on the field at a zoom', () => {
    const view = stageOf();
    for (let i = 0; i < 4; i++) view.button('out').click();
    expect(view.zoom()).toBe(0.6);
    const before = view.place(3);
    pointer(view.items[3]!.firstElementChild!, 'pointerdown', { clientX: 0, clientY: 0 });
    pointer(view.stage, 'pointermove', { clientX: 30, clientY: 0 });
    expect(view.place(3).x).toBeCloseTo(before.x + 50);
  });

  it('cannot leave the field', () => {
    const view = stageOf();
    pointer(view.items[0]!.querySelector('.deck-card')!, 'pointerdown', { clientX: 0, clientY: 0 });
    pointer(view.stage, 'pointermove', { clientX: -9999, clientY: -9999 });
    const box = slotBox({ ...view.place(0), tilt: 0 });
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
  });

  it('is not picked up by a press on a control, but by the grip', () => {
    const view = stageOf();
    const host = view.items[2]!.querySelector('x-card-2')!;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<button>go</button><input>';
    pointer(root.querySelector('button')!, 'pointerdown');
    expect(view.items[2]!.hasAttribute('data-held')).toBe(false);
    expect(view.items[2]!.hasAttribute('data-pressed')).toBe(true);
    pointer(window, 'pointerup');
    expect(view.items[2]!.hasAttribute('data-pressed')).toBe(false);
    pointer(view.grips[2]!, 'pointerdown');
    expect(view.items[2]!.hasAttribute('data-held')).toBe(true);
  });

  it.each([
    ['the secondary button', { button: 2 }],
    ['Control', { ctrlKey: true }],
    ['Meta', { metaKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
  ])('is not picked up with %s', (_, init) => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', init);
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
  });

  it('is picked up by a pen', () => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', { pointerType: 'pen' });
    expect(view.items[1]!.hasAttribute('data-held')).toBe(true);
  });

  it('keeps no press of another button, which a menu can leave without a release', () => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', { button: 2 });
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', { ctrlKey: true });
    expect(view.items[1]!.hasAttribute('data-pressed')).toBe(false);
  });

  it('keeps its press at the release of another pointer, and loses it when the window does', () => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown');
    pointer(window, 'pointerup', { pointerId: 2 });
    expect(view.items[1]!.hasAttribute('data-pressed')).toBe(true);
    window.dispatchEvent(new Event('blur'));
    expect(view.items[1]!.hasAttribute('data-pressed')).toBe(false);
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
  });

  it('leaves the pointer to a part of a widget that captured it', () => {
    const view = stageOf();
    const part = view.items[2]!.querySelector('x-card-2')!;
    part.hasPointerCapture = () => true;
    pointer(part, 'pointerdown', { pointerType: 'mouse' });
    expect(view.items[2]!.hasAttribute('data-held')).toBe(false);
    expect(view.stage.setPointerCapture).not.toHaveBeenCalled();
  });

  it('does not take the capture that a finger has by itself for one that the widget took', () => {
    const view = stageOf();
    const part = view.items[2]!.querySelector('x-card-2')!;
    part.hasPointerCapture = () => true;
    pointer(part, 'pointerdown', { pointerType: 'touch' });
    expect(view.items[2]!.hasAttribute('data-held')).toBe(true);
  });

  it.each(['pointercancel', 'lostpointercapture'])('is let go where it stands at a %s', (type) => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', { clientX: 0, clientY: 0 });
    pointer(view.stage, 'pointermove', { clientX: 10, clientY: 10 });
    const at = view.place(1);
    pointer(type === 'pointercancel' ? window : view.stage, type);
    pointer(view.stage, 'pointermove', { clientX: 90, clientY: 90 });
    expect(view.place(1)).toEqual(at);
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
  });

  it('keeps to one pointer, and goes back at Escape', () => {
    const view = stageOf();
    const before = view.place(1);
    const card = view.items[1]!.querySelector('.deck-card')!;
    pointer(card, 'pointerdown', { clientX: 0, clientY: 0 });
    pointer(view.items[2]!.querySelector('.deck-card')!, 'pointerdown', { pointerId: 2 });
    pointer(view.stage, 'pointermove', { pointerId: 2, clientX: 50 });
    pointer(view.stage, 'pointerup', { pointerId: 2 });
    expect(view.items[1]!.hasAttribute('data-held')).toBe(true);
    pointer(view.stage, 'pointermove', { clientX: 25 });
    press(window, 'a');
    press(window, 'Escape');
    expect(view.place(1)).toEqual(before);
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
    press(window, 'Escape');
  });

  it('is let go when the stage leaves the document, and the stage stops listening', () => {
    const view = stageOf();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown');
    view.host.remove();
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
    const scroll = vi.mocked(window.scrollTo);
    press(window, 'Escape');
    window.dispatchEvent(new Event('resize'));
    expect(scroll).not.toHaveBeenCalled();
  });
});

describe('the field (J02, J03, J11)', () => {
  it('pans by a drag of the paper, inside its limits', () => {
    const view = stageOf();
    const before = view.pan();
    pointer(view.stage, 'pointerdown', { clientX: 0, clientY: 0 });
    expect(view.stage.hasAttribute('data-panning')).toBe(true);
    pointer(view.stage, 'pointermove', { clientX: 100, clientY: 50 });
    expect(view.pan()).toEqual({ x: before.x + 100, y: before.y + 50 });
    pointer(view.stage, 'pointermove', { clientX: 99999, clientY: 99999 });
    expect(view.pan()).toEqual({ x: 160, y: 160 });
    pointer(view.stage, 'pointerup');
    expect(view.stage.hasAttribute('data-panning')).toBe(false);
  });

  it('takes no press on a panel for a drag', () => {
    const view = stageOf();
    for (const part of ['.deck-hero', '.deck-chip', '.deck-tools']) {
      pointer(view.stage.querySelector(part)!, 'pointerdown');
      expect(view.stage.hasAttribute('data-panning')).toBe(false);
    }
  });

  it('lets go of a pointer that it no longer captures', () => {
    const view = stageOf();
    view.stage.hasPointerCapture = () => false;
    pointer(view.stage, 'pointerdown');
    pointer(view.stage, 'pointerup');
    expect(view.stage.releasePointerCapture).not.toHaveBeenCalled();
  });

  it('pans by the wheel, along both axes, and gives it back at a limit', () => {
    const view = stageOf({ height: 800 });
    const before = view.pan();
    expect(wheel(view.stage, { deltaX: 10, deltaY: 40 }).defaultPrevented).toBe(true);
    expect(view.pan()).toEqual({ x: before.x - 10, y: before.y - 40 });
    wheel(view.stage, { deltaY: -99999 });
    expect(wheel(view.stage, { deltaY: -40 }).defaultPrevented).toBe(false);
  });

  it('counts the lines and pages of a wheel', () => {
    const view = stageOf({ height: 800 });
    const before = view.pan();
    wheel(view.stage, { deltaY: 2, deltaMode: 1 });
    expect(view.pan().y).toBe(before.y - 32);
    wheel(view.stage, { deltaY: 0.1, deltaMode: 2 });
    expect(view.pan().y).toBe(before.y - 112);
  });

  it('leaves the wheel with Control, and a wheel over a stage partly out of the window', () => {
    const view = stageOf({ height: 800 });
    const before = view.pan();
    expect(wheel(view.stage, { deltaY: 40, ctrlKey: true }).defaultPrevented).toBe(false);
    view.stage.getBoundingClientRect = () => new DOMRect(0, 20, 1440, 800);
    expect(wheel(view.stage, { deltaY: 40 }).defaultPrevented).toBe(false);
    view.stage.getBoundingClientRect = () => new DOMRect(0, 200, 1440, 800);
    expect(wheel(view.stage, { deltaY: 40 }).defaultPrevented).toBe(false);
    expect(view.pan()).toEqual(before);
  });

  it('does not move the field by a wheel during a drag', () => {
    const view = stageOf({ height: 800 });
    const before = view.pan();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown');
    expect(wheel(view.stage, { deltaY: 40 }).defaultPrevented).toBe(true);
    expect(view.pan()).toEqual(before);
  });

  it('leaves the wheel to a list inside a card that can still scroll', () => {
    const view = stageOf({ height: 800 });
    const inner = document.createElement('div');
    inner.style.overflowY = 'auto';
    view.items[1]!.querySelector('x-card-1')!.append(inner);
    Object.defineProperties(inner, {
      scrollHeight: { value: 300 },
      clientHeight: { value: 100 },
      scrollTop: { value: 50, writable: true },
    });
    expect(wheel(inner, { deltaY: 40 }).defaultPrevented).toBe(false);
    expect(wheel(inner, { deltaY: -40 }).defaultPrevented).toBe(false);
    inner.scrollTop = 200;
    expect(wheel(inner, { deltaY: 40 }).defaultPrevented).toBe(true);
    inner.scrollTop = 0;
    expect(wheel(inner, { deltaY: -40 }).defaultPrevented).toBe(true);
    expect(wheel(inner, { deltaX: 40 }).defaultPrevented).toBe(true);
  });

  it('zooms by the buttons from 40 to 120, says it, and names a limit', () => {
    const view = stageOf();
    view.button('in').click();
    view.button('in').click();
    expect(view.zoom()).toBe(1.2);
    expect(view.stage.querySelector('.deck-percent')!.textContent).toBe('120%');
    expect(view.stage.querySelector('.deck-percent')!.getAttribute('role')).toBe('status');
    expect(view.button('in').getAttribute('aria-disabled')).toBe('true');
    view.button('in').click();
    vi.advanceTimersByTime(20);
    expect(said()).toBe('120%');
    for (let i = 0; i < 9; i++) view.button('out').click();
    expect(view.zoom()).toBe(0.4);
    expect(view.button('out').getAttribute('aria-disabled')).toBe('true');
  });

  it('centres the stage where the minimap is pressed, and draws the marks and the frame', () => {
    const view = stageOf();
    const map = view.stage.querySelector<HTMLElement>('.deck-map')!;
    map.getBoundingClientRect = () => new DOMRect(1220, 700, 196, 100);
    const before = view.pan();
    pointer(map, 'pointerdown', { clientX: 1220, clientY: 700 });
    expect(view.pan()).not.toEqual(before);
    expect(view.pan()).toEqual({ x: 160, y: 160 });
    const marks = [...map.querySelectorAll<HTMLElement>('.deck-mark')];
    expect(marks).toHaveLength(12);
    pointer(view.items[0]!.querySelector('.deck-card')!, 'pointerdown', { clientX: 0 });
    expect(marks[0]!.hasAttribute('data-held')).toBe(true);
    const left = marks[0]!.style.left;
    pointer(view.stage, 'pointermove', { clientX: 200 });
    expect(marks[0]!.style.left).not.toBe(left);
    expect(map.querySelector<HTMLElement>('.deck-frame')!.style.width).not.toBe('');
  });

  it('restores the places, the layers, the zoom and the pan by "Tidy up" (J13)', () => {
    const view = stageOf();
    const start = { pan: view.pan(), place: view.place(1) };
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown', { clientX: 0 });
    pointer(view.stage, 'pointermove', { clientX: 99 });
    view.button('out').click();
    view.button('tidy').click();
    expect(view.place(1)).toEqual(start.place);
    expect(view.pan()).toEqual(start.pan);
    expect(view.zoom()).toBe(1);
    expect(view.layer(1)).toBe('0');
    expect(view.stage.hasAttribute('data-settle')).toBe(true);
    vi.advanceTimersByTime(600);
    expect(view.stage.hasAttribute('data-settle')).toBe(false);
  });
});

describe('the keyboard (J05, J06)', () => {
  it('moves a card by the arrows and says where, to the edge of the field and no further', () => {
    const view = stageOf();
    const before = view.place(0);
    expect(press(view.grips[0]!, 'ArrowRight').defaultPrevented).toBe(true);
    vi.advanceTimersByTime(20);
    expect(said()).toBe('x-card-0 moved right');
    expect(view.place(0).x).toBe(before.x + 24);
    press(view.grips[0]!, 'ArrowDown', true);
    vi.advanceTimersByTime(20);
    expect(said()).toBe('x-card-0 moved down');
    expect(view.place(0).y).toBe(before.y + 96);
    expect(view.layer(0)).toBe('2');
    for (let i = 0; i < 20; i++) press(view.grips[0]!, 'ArrowLeft', true);
    vi.advanceTimersByTime(20);
    expect(said()).toBe('x-card-0 is at the edge of the field');
    expect(press(view.grips[0]!, 'Enter').defaultPrevented).toBe(false);
  });

  it('brings a focused slot to the front, keeps the scroll and pans the field to it', () => {
    const view = stageOf();
    window.scrollTo = vi.fn() as typeof window.scrollTo;
    const last = view.items[11]!.querySelector<HTMLButtonElement>('.deck-grip')!;
    last.getBoundingClientRect = () => new DOMRect(3000, 1500, 44, 44);
    const before = view.pan();
    last.focus();
    expect(view.layer(11)).toBe('1');
    expect(view.pan()).not.toEqual(before);
    expect(window.scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'instant' });
  });

  it('keeps the focused element out from under the panels that show', () => {
    const view = stageOf();
    const hero = view.stage.querySelector<HTMLElement>('.deck-hero')!;
    hero.getBoundingClientRect = () => new DOMRect(24, 100, 420, 250);
    view.grips[0]!.getBoundingClientRect = () => new DOMRect(30, 120, 44, 44);
    const before = view.pan();
    view.grips[0]!.focus();
    expect(view.pan()).not.toEqual(before);
  });

  it('takes a header of no height where none is declared', () => {
    const view = stageOf();
    view.stage.style.scrollMarginTop = '';
    view.stage.getBoundingClientRect = () => new DOMRect(0, 0, 1440, 824);
    window.scrollTo = vi.fn() as typeof window.scrollTo;
    view.grips[1]!.focus();
    expect(window.scrollTo).toHaveBeenCalledWith({ left: 0, top: 0, behavior: 'instant' });
  });

  it('brings the top of a half shown stage to the header first', () => {
    const view = stageOf();
    window.scrollTo = vi.fn() as typeof window.scrollTo;
    view.stage.getBoundingClientRect = () => new DOMRect(0, 500, 1440, 824);
    view.grips[1]!.focus();
    expect(window.scrollTo).toHaveBeenCalledWith({ left: 0, top: 424, behavior: 'instant' });
  });

  it('pans when the focus moves between two elements of one shadow root', () => {
    const view = stageOf({ height: 524 });
    const host = view.items[0]!.querySelector('x-card-0')!;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<button></button><button></button>';
    const [first, second] = [...root.querySelectorAll('button')] as HTMLButtonElement[];
    /** Where a control stands on the screen: a field point, moved by the pan of the stage. */
    const at = (y: number) => () => new DOMRect(300, 76 + view.pan().y + y, 100, 44);
    // a panel over the whole upper part, so that the slot does not fit what is free.
    view.stage.querySelector('.deck-hero')!.getBoundingClientRect = () =>
      new DOMRect(0, 76, 1440, 250);
    first!.getBoundingClientRect = at(150);
    second!.getBoundingClientRect = at(470);
    first!.focus();
    const before = view.pan();
    second!.focus();
    expect(view.pan().y).toBeLessThan(before.y);
    // back from outside the shadow root: the stage itself hears this one.
    view.button('tidy').focus();
    first!.focus();
    second!.focus();
    view.host.remove();
    const left = view.pan();
    first!.focus();
    expect(view.pan()).toEqual(left);
  });

  it('takes the part of the stage below the window as not free', () => {
    const view = stageOf({ height: 480 });
    const card = view.items[0]!.querySelector('x-card-0')!;
    card.setAttribute('tabindex', '0');
    card.getBoundingClientRect = () => new DOMRect(600, 76 + view.pan().y + 440, 100, 44);
    vi.stubGlobal('innerHeight', 470);
    (card as HTMLElement).focus();
    // the window ends 394 px into the stage.
    expect(view.pan().y + 440 + 44).toBeLessThanOrEqual(394);
    vi.unstubAllGlobals();
  });

  it('does not pan for a focus that a press gives', () => {
    const view = stageOf();
    const host = view.items[11]!.querySelector('x-card-11')!;
    const inner = document.createElement('button');
    host.append(inner);
    const before = view.pan();
    pointer(inner, 'pointerdown');
    inner.focus();
    expect(view.pan()).toEqual(before);
    expect(view.layer(11)).toBe('1');
  });

  it('keeps off its own scroll offsets', () => {
    const view = stageOf();
    view.stage.scrollTop = 40;
    view.stage.scrollLeft = 30;
    view.stage.dispatchEvent(new Event('scroll'));
    expect(view.stage.scrollTop).toBe(0);
    expect(view.stage.scrollLeft).toBe(0);
  });

  it('takes the focus from outside its slots as none of its own', () => {
    const view = stageOf();
    view.button('tidy').focus();
    expect(view.items.every((_, index) => view.layer(index) === '0')).toBe(true);
  });

  it('moves the focus to the list by the chip', () => {
    const list = document.createElement('section');
    list.id = 'list';
    list.scrollIntoView = vi.fn();
    document.body.append(list);
    const view = stageOf();
    const chip = view.stage.querySelector<HTMLAnchorElement>('.deck-chip')!;
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    chip.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(list);
    list.setAttribute('tabindex', '0');
    chip.click();
    expect(list.getAttribute('tabindex')).toBe('0');
    list.remove();
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
    chip.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(false);
  });

  it('stands the lower panels at the edge of the window and never over the hero', () => {
    const view = stageOf({ height: 480 });
    view.stage.getBoundingClientRect = () => new DOMRect(0, 476, 1440, 480);
    window.dispatchEvent(new Event('scroll'));
    expect(view.stage.style.getPropertyValue('--below')).toBe('56px');
    view.stage.getBoundingClientRect = () => new DOMRect(0, 4000, 1440, 480);
    window.dispatchEvent(new Event('scroll'));
    expect(view.stage.style.getPropertyValue('--below')).toBe('320px');
  });
});

describe('the column (J12, J15)', () => {
  it.each([
    [759, false],
    [1024, true],
  ])('is shown at %i pixels, with a coarse pointer %s', (width, isCoarse) => {
    coarse = isCoarse;
    const view = stageOf({ width });
    expect(view.stage.hasAttribute('data-column')).toBe(true);
    expect(view.stage.hasAttribute('data-arrived')).toBe(false);
    const before = view.pan();
    pointer(view.items[1]!.querySelector('.deck-card')!, 'pointerdown');
    pointer(view.stage, 'pointermove', { clientX: 90 });
    expect(view.items[1]!.hasAttribute('data-held')).toBe(false);
    expect(wheel(view.stage, { deltaY: 40 }).defaultPrevented).toBe(false);
    press(view.grips[1]!, 'ArrowLeft');
    view.grips[1]!.focus();
    expect(view.pan()).toEqual(before);
    expect(view.items.every((item) => !item.hasAttribute('data-view'))).toBe(true);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('takes the start pan when a page that began as the column is widened', () => {
    const view = stageOf({ width: 640 });
    view.size.width = 1440;
    window.dispatchEvent(new Event('resize'));
    const widened = view.pan();
    expect(widened).toEqual(stageOf().pan());
  });

  it('keeps its nodes and state across the threshold, letting a held card go', () => {
    const view = stageOf();
    const nodes = view.items.slice();
    press(view.grips[1]!, 'ArrowRight');
    const at = view.place(1);
    pointer(view.items[2]!.querySelector('.deck-card')!, 'pointerdown');
    view.size.width = 640;
    window.dispatchEvent(new Event('resize'));
    expect(view.stage.hasAttribute('data-column')).toBe(true);
    expect(view.items[2]!.hasAttribute('data-held')).toBe(false);
    view.size.width = 1000;
    coarseListeners.forEach((listener) => listener());
    window.dispatchEvent(new Event('resize'));
    expect(view.stage.hasAttribute('data-column')).toBe(false);
    expect(view.stage.hasAttribute('data-arrived')).toBe(true);
    expect([...view.stage.querySelectorAll('.deck-slot')]).toEqual(nodes);
    expect(view.place(1)).toEqual(at);
    expect(view.pan().x).toBeGreaterThanOrEqual(1000 - 2000 * 3);
  });

  it('raises a card once, when it comes into view', () => {
    const observed: Element[] = [];
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    let see: (entries: Partial<IntersectionObserverEntry>[]) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        /** Keeps the callback. */
        constructor(callback: typeof see) {
          see = callback;
        }
        observe = (element: Element) => observed.push(element);
        unobserve = unobserve;
        disconnect = disconnect;
      },
    );
    const view = stageOf({ width: 390 });
    expect(observed).toHaveLength(12);
    expect(view.items[0]!.hasAttribute('data-wait')).toBe(true);
    see([
      { isIntersecting: true, target: view.items[0]! },
      { isIntersecting: false, target: view.items[1]! },
    ]);
    expect(view.items[0]!.hasAttribute('data-seen')).toBe(true);
    expect(view.items[1]!.hasAttribute('data-seen')).toBe(false);
    expect(unobserve).toHaveBeenCalledOnce();
    view.host.remove();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('shows the cards plainly where there is no observer', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const view = stageOf({ width: 390 });
    expect(view.items[0]!.hasAttribute('data-wait')).toBe(false);
  });
});

describe('deck.css', () => {
  const raw = readFileSync(resolve(import.meta.dirname, '../../src/styles/deck.css')).toString();
  const sheet = raw.replace(/\/\*[\s\S]*?\*\//g, '');
  /** The rules inside the blocks of a media query. */
  const inside = (query: string) => {
    const at = sheet.indexOf(`@media (${query})`);
    let depth = 0;
    for (let i = sheet.indexOf('{', at); i < sheet.length; i++) {
      depth += sheet[i] === '{' ? 1 : sheet[i] === '}' ? -1 : 0;
      if (depth === 0) return sheet.slice(at, i + 1);
    }
    return '';
  };

  it('holds no colour literal and reads only the tokens of the paper (G08)', () => {
    const plain = sheet.replace(/url\("data:[^"]*"\)/g, '');
    expect(plain.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(plain.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi) ?? []).toEqual([]);
    expect(
      plain.match(
        /[:\s](?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|brown|silver|gold|navy|teal)\b\s*[;,)]/gi,
      ) ?? [],
    ).toEqual([]);
    const tokens = new Set(plain.match(/var\(--paper[\w-]*/g));
    expect([...tokens].sort()).toEqual([
      'var(--paper',
      'var(--paper-focus',
      'var(--paper-ink',
      'var(--paper-line',
      'var(--paper-muted',
    ]);
  });

  it('keeps the inks of the grip equal to the tokens of the site (J05)', () => {
    const site = readFileSync(resolve(import.meta.dirname, '../../src/styles/site.css')).toString();
    Object.entries(paperInks).forEach(([name, value]) =>
      expect(site).toContain(`${name}: ${value};`),
    );
  });

  it('animates only the transform and the opacity at rest, and only where motion is allowed (M01, M05)', () => {
    const allowed = inside('prefers-reduced-motion: no-preference');
    expect(sheet.replace(allowed, '')).not.toMatch(/\banimation(?:-[\w-]+)?\s*:|\btransition\s*:/);
    expect(sheet).toMatch(/@keyframes deck-bob \{\s*50% \{\s*transform:[^;]+;\s*\}\s*\}/);
    expect(sheet).toMatch(
      /@keyframes deck-floor \{\s*50% \{\s*transform:[^;]+;\s*opacity:[^;]+;\s*\}\s*\}/,
    );
    expect([...sheet.matchAll(/@keyframes ([\w-]+)/g)].map(([, name]) => name)).toEqual([
      'deck-rise',
      'deck-arrive',
      'deck-bob',
      'deck-floor',
    ]);
  });

  it('bobs only a card in view that nothing holds still (M05)', () => {
    expect(sheet).toContain('infinite paused');
    expect(sheet.replace(/\s+/g, ' ')).toContain(
      '.deck-stage:not([data-column], [data-still]) .deck-slot[data-view]:not(:hover, :focus-within, [data-pressed], [data-held]) .deck-bob',
    );
  });

  it('hides "Hold still" and "Replay" under reduced motion (M03)', () => {
    expect(inside('prefers-reduced-motion: reduce')).toMatch(
      /\.deck-hold,\s*\.deck-replay \{\s*display: none;/,
    );
  });

  it('draws the panels opaque outside @supports and where less transparency is asked (J09)', () => {
    expect(sheet).toContain('@supports (backdrop-filter: blur(1px))');
    expect(inside('prefers-reduced-transparency: reduce')).toContain('background: var(--paper);');
  });

  it('is no scroll container, and its field orbs and grain stand still (J06, E14)', () => {
    expect(sheet).toMatch(/overflow: hidden;\s*overflow: clip;/);
    expect(sheet).not.toMatch(/\.deck-tile[^{]*\{[^}]*animation/);
    expect(sheet.replace(/url\("data:[^"]*"\)/g, '')).not.toMatch(/url\(/);
  });

  it('draws a box of the final size for an element that is not defined (G09)', () => {
    expect(sheet).toContain('.deck-card > :not(:defined)');
    expect(sheet).toContain('content: attr(data-tag);');
  });
});

describe('the sources of the stage', () => {
  it('call no storage but the pause of the site (J13)', () => {
    for (const file of ['ui/stage.ts', 'lib/stageMath.ts']) {
      const source = readFileSync(resolve(import.meta.dirname, '../../src', file)).toString();
      expect(source, file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    }
  });
});
