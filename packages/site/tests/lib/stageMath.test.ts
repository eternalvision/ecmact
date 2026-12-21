import { describe, expect, it } from 'vitest';
import { widgetSet } from '@site/content/widgetSet';
import {
  cardSize,
  clampPan,
  clampPlace,
  columnsFor,
  entranceDelays,
  fieldSize,
  focusPan,
  freeRects,
  gripInk,
  homePlaces,
  inView,
  isControl,
  keyMove,
  mapScale,
  overlaps,
  slotBox,
  startPan,
  wheelPan,
  zoomPan,
  zoomStep,
  type Rect,
} from '@site/lib/stageMath';

const layout = (count: number) => {
  const columns = columnsFor(count);
  return { places: homePlaces(count, columns), field: fieldSize(count, columns), columns };
};

describe('the layout (J01)', () => {
  it('lays 28 cards in seven columns and 17 in six, on fields of the sizes of section 7.13', () => {
    expect(layout(28).columns).toBe(7);
    expect(layout(28).field).toEqual({ width: 3165, height: 2150 });
    expect(layout(17).columns).toBe(6);
    expect(layout(17).field).toEqual({ width: 2775, height: 1670 });
  });

  it.each([5, 8, 12, 17, 28])(
    'gives %i cards the same places on every call, none meeting and all inside the field',
    (count) => {
      const { places, field } = layout(count);
      expect(homePlaces(count, columnsFor(count))).toEqual(places);
      const boxes = places.map((place) => slotBox(place));
      boxes.forEach((box, index) => {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.top).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(field.width);
        expect(box.top + box.height).toBeLessThanOrEqual(field.height);
        boxes.slice(index + 1).forEach((other) => expect(overlaps(box, other)).toBe(false));
      });
    },
  );

  it('keeps the slots apart with a switch 20 pixels under the first five of seventeen', () => {
    const boxes = layout(17).places.map((place, index) => slotBox(place, index < 5 ? 64 : 0));
    boxes.forEach((box, index) =>
      boxes.slice(index + 1).forEach((other) => expect(overlaps(box, other)).toBe(false)),
    );
  });

  it('nudges a place by at most 40 and 35 pixels and tilts it by at most 6.5 degrees', () => {
    layout(28).places.forEach((place, index) => {
      const column = index % 7;
      const row = Math.floor(index / 7);
      expect(Math.abs(place.x - (120 + column * 390 + (row % 2) * 195))).toBeLessThanOrEqual(40);
      expect(Math.abs(place.y - (170 + row * 480))).toBeLessThanOrEqual(35);
      expect(Math.abs(place.tilt)).toBeLessThanOrEqual(6.5);
      expect(place.period).toBeGreaterThanOrEqual(5.2);
      expect(place.period).toBeLessThanOrEqual(8.2);
      expect(place.phase).toBeGreaterThanOrEqual(0);
      expect(place.phase).toBeLessThanOrEqual(6);
    });
  });
});

describe('the limits of a card (J04)', () => {
  const field = { width: 1000, height: 800 };

  it('keeps the tilted and the lifted card inside the field', () => {
    const inside = clampPlace({ x: -500, y: 9000 }, 6.5, field);
    const box = slotBox({ ...inside, tilt: 6.5 });
    expect(box.left).toBeGreaterThanOrEqual(-0.001);
    expect(box.top + box.height).toBeLessThanOrEqual(field.height + 0.001);
    expect(inside.x).toBeGreaterThanOrEqual((cardSize.width * 0.05) / 2);
  });

  it('leaves a place inside alone, and counts what stands under the card', () => {
    expect(clampPlace({ x: 300, y: 200 }, 0, field)).toEqual({ x: 300, y: 200 });
    expect(clampPlace({ x: 300, y: 800 }, 0, field, 64).y).toBeLessThan(
      clampPlace({ x: 300, y: 800 }, 0, field).y,
    );
  });
});

describe('the pan and the zoom (J02, J03)', () => {
  const stage = { width: 1440, height: 824 };
  const field = { width: 3165, height: 2150 };

  it('stops 160 pixels past an edge', () => {
    expect(clampPan({ x: 999, y: 999 }, stage, field, 100)).toEqual({ x: 160, y: 160 });
    expect(clampPan({ x: -99999, y: -99999 }, stage, field, 100)).toEqual({
      x: 1440 - 3165 - 160,
      y: 824 - 2150 - 160,
    });
  });

  it('centres a field that is smaller than the stage along an axis, at the zoom in use', () => {
    const small = { width: 1000, height: 2000 };
    expect(clampPan({ x: 500, y: 500 }, stage, small, 100)).toEqual({ x: 220, y: 160 });
    expect(clampPan({ x: 0, y: 0 }, stage, small, 40)).toEqual({ x: 520, y: 12 });
  });

  it('starts with the centre of the field in the centre of the stage', () => {
    expect(startPan(stage, field, 100)).toEqual({ x: (1440 - 3165) / 2, y: (824 - 2150) / 2 });
  });

  it('steps from 40 to 120 percent by 10, and stops at both', () => {
    expect(zoomStep(100, 1)).toBe(110);
    expect(zoomStep(100, -1)).toBe(90);
    expect(zoomStep(120, 1)).toBe(120);
    expect(zoomStep(40, -1)).toBe(40);
  });

  it('keeps the point under the centre of the stage where it is when it zooms', () => {
    const pan = startPan(stage, field, 100);
    const next = zoomPan(pan, 100, 120, stage, field);
    expect((720 - next.x) / 1.2).toBeCloseTo(720 - pan.x);
    expect((412 - next.y) / 1.2).toBeCloseTo(412 - pan.y);
  });

  it('moves by the wheel along both axes and gives the wheel back at a limit', () => {
    expect(wheelPan({ x: -500, y: -500 }, { x: 10, y: 100 }, stage, field, 100)).toEqual({
      x: -510,
      y: -600,
    });
    expect(wheelPan({ x: -500, y: 160 }, { x: 0, y: -100 }, stage, field, 100)).toBeNull();
    expect(wheelPan({ x: -500, y: 160 }, { x: 5, y: -100 }, stage, field, 100)).toBeNull();
    expect(wheelPan({ x: 160, y: -500 }, { x: -100, y: 0 }, stage, field, 100)).toBeNull();
    expect(wheelPan({ x: -500, y: 160 }, { x: 100, y: -5 }, stage, field, 100)).toEqual({
      x: -600,
      y: 160,
    });
    expect(wheelPan({ x: -500, y: -500 }, { x: 0, y: 0 }, stage, field, 100)).toBeNull();
  });
});

describe('the entrance (M04)', () => {
  it.each([17, 28])('rises %i cards in the order of their distance from the centre', (count) => {
    const { places, field } = layout(count);
    const delays = entranceDelays(places, field);
    const far = (i: number) =>
      Math.hypot(places[i]!.x + 130 - field.width / 2, places[i]!.y + 180 - field.height / 2);
    const order = places.map((_, i) => i).sort((a, b) => delays[a]! - delays[b]!);
    order.slice(1).forEach((i, k) => expect(far(i)).toBeGreaterThanOrEqual(far(order[k]!)));
    expect([...delays].sort((a, b) => a - b)).toEqual(places.map((_, k) => 180 + 55 * k));
    expect(Math.max(...delays) + 900).toBeLessThanOrEqual(3000);
  });
});

describe('the part in view (M05)', () => {
  const stage = { width: 800, height: 600 };

  it('holds a card that shows in part, and not one outside', () => {
    expect(inView({ x: 700, y: 500 }, { x: 0, y: 0 }, 100, stage)).toBe(true);
    expect(inView({ x: 900, y: 0 }, { x: 0, y: 0 }, 100, stage)).toBe(false);
    expect(inView({ x: 900, y: 0 }, { x: -300, y: 0 }, 100, stage)).toBe(true);
    expect(inView({ x: 900, y: 0 }, { x: 0, y: 0 }, 40, stage)).toBe(true);
    expect(inView({ x: 0, y: 0 }, { x: -400, y: 0 }, 100, stage)).toBe(false);
  });
});

/** Tells whether a box of screen coordinates lies wholly in another. */
const within = (inner: Rect, outer: Rect) =>
  inner.left >= outer.left - 0.01 &&
  inner.top >= outer.top - 0.01 &&
  inner.left + inner.width <= outer.left + outer.width + 0.01 &&
  inner.top + inner.height <= outer.top + outer.height + 0.01;

/** The panels of a stage, as section 7.13 places them. */
const panelsOf = (stage: { width: number; height: number }): Rect[] => [
  { left: 24, top: 24, width: 420, height: 250 },
  { left: 24, top: stage.height - 76, width: 400, height: 52 },
  { left: stage.width / 2 - 150, top: stage.height - 68, width: 300, height: 44 },
  { left: stage.width - 220, top: stage.height - 157, width: 196, height: 133 },
];

describe('the free part of the stage (J06)', () => {
  it('gives rectangles that meet no panel, the largest first', () => {
    const stage = { width: 1440, height: 824 };
    const panels = panelsOf(stage);
    const rects = freeRects(stage, panels);
    expect(rects.length).toBeGreaterThan(1);
    rects.forEach((rect) => panels.forEach((panel) => expect(overlaps(rect, panel)).toBe(false)));
    const areas = rects.map((rect) => rect.width * rect.height);
    expect(areas).toEqual([...areas].sort((a, b) => b - a));
    expect(freeRects(stage, [])).toEqual([{ left: 0, top: 0, width: 1440, height: 824 }]);
  });

  /** Runs the pan for one card and returns the card and the focused box on the screen. */
  const run = (
    stage: { width: number; height: number },
    zoom: number,
    index: number,
    from = { x: -900, y: -600 },
  ) => {
    const { places, field } = layout(28);
    const place = places[index]!;
    const slot = { left: place.x, top: place.y - 8, width: 260, height: 360 };
    const grip = { left: place.x + 216, top: place.y - 8, width: 44, height: 44 };
    const panels = panelsOf(stage);
    const result = focusPan({ pan: from, zoom, stage, field, panels, slot, focused: grip });
    const shown = (box: Rect) => ({
      left: result.pan.x + (box.left * zoom) / 100,
      top: result.pan.y + (box.top * zoom) / 100,
      width: (box.width * zoom) / 100,
      height: (box.height * zoom) / 100,
    });
    return { result, card: shown(slot), grip: shown(grip), panels };
  };

  it.each([
    [{ width: 1440, height: 824 }, 100],
    [{ width: 1440, height: 824 }, 120],
    [{ width: 1280, height: 524 }, 100],
    [{ width: 1280, height: 524 }, 120],
  ])(
    'brings the focused element of every one of 28 cards into the free part on %o at %i percent',
    (stage, zoom) => {
      for (let index = 0; index < 28; index++) {
        const { result, card, grip, panels } = run(stage, zoom, index);
        expect(within(grip, { left: 0, top: 0, ...stage }), `grip ${index}`).toBe(true);
        panels.forEach((panel) => expect(overlaps(grip, panel), `grip ${index}`).toBe(false));
        if (result.fits) expect(within(card, result.free), `card ${index}`).toBe(true);
      }
    },
  );

  it('does not move when the card already stands free', () => {
    const stage = { width: 1440, height: 824 };
    const { places, field } = layout(28);
    const slot = { left: places[10]!.x, top: places[10]!.y, width: 260, height: 360 };
    const pan = clampPan({ x: 600 - slot.left, y: 100 - slot.top }, stage, field, 100);
    const result = focusPan({
      pan,
      zoom: 100,
      stage,
      field,
      panels: panelsOf(stage),
      slot,
      focused: slot,
    });
    expect(result.fits).toBe(true);
    expect(result.pan).toEqual(pan);
  });
});

describe('a press on a control (J04)', () => {
  const slot = document.createElement('li');
  const card = document.createElement('div');
  slot.append(card);
  const host = document.createElement('x-host');
  card.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<div id="body">text<button id="b"><span id="in">go</span></button></div><input id="f"><a id="a" href="#x">x</a><div id="t" tabindex="0">scroll</div><div contenteditable="true" id="e"></div><label id="l">n</label><select id="s"></select>';

  const path = (start: Element): EventTarget[] => {
    const out: EventTarget[] = [];
    let node: Node | null = start;
    while (node) {
      out.push(node);
      node = node.parentNode ?? (node as ShadowRoot).host ?? null;
    }
    return out;
  };

  it.each(['#b', '#in', '#f', '#a', '#t', '#e', '#l', '#s'])('is one for %s', (selector) => {
    expect(isControl(path(root.querySelector(selector)!), slot)).toBe(true);
  });

  it('is none on the body of a card, and looks no further than the slot', () => {
    const outer = document.createElement('a');
    outer.href = '#y';
    outer.append(slot);
    expect(isControl(path(root.querySelector('#body')!), slot)).toBe(false);
    expect(isControl(path(card), slot)).toBe(false);
  });
});

describe('the grip (J05)', () => {
  const grounds = ['#000000', '#ffffff', '#808080', '#ffe600', '#05080a', '#dde5cf', '#2533d9'];

  it('draws the grip as faint as the prototype where that reads, and stronger on a middle ground', () => {
    expect(gripInk('#ffffff').alpha).toBe(0.55);
    expect(gripInk('#808080').alpha).toBeGreaterThan(0.55);
  });

  it('takes the ink of the paper that stands out more, at 3:1 at least as drawn at rest', () => {
    expect(gripInk('#ffffff').token).toBe('--paper-ink');
    expect(gripInk('#000000').token).toBe('--paper');
    for (const ground of [...grounds, ...widgetSet.map((row) => row.background)]) {
      expect(gripInk(ground).contrast, ground).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('the arrow keys (J05)', () => {
  it('moves by 24 pixels and with Shift by 96, and no other key moves', () => {
    expect(keyMove('ArrowLeft', false)).toEqual({ x: -24, y: 0 });
    expect(keyMove('ArrowRight', true)).toEqual({ x: 96, y: 0 });
    expect(keyMove('ArrowUp', false)).toEqual({ x: 0, y: -24 });
    expect(keyMove('ArrowDown', true)).toEqual({ x: 0, y: 96 });
    expect(keyMove('Enter', false)).toBeNull();
  });
});

describe('the minimap (J11)', () => {
  it('is 196 pixels wide with the proportions of the field', () => {
    expect(mapScale({ width: 3165, height: 2150 })).toBeCloseTo(196 / 3165);
  });
});

describe('the focus where no free rectangle takes the whole slot (J06)', () => {
  it('leaves as little of the slot under the panels as the limit of the pan allows', () => {
    const stage = { width: 1440, height: 824 };
    const panels = [{ left: 24, top: 24, width: 420, height: 253 }];
    const slot = { left: 95, top: 115, width: 260, height: 446 };
    const result = focusPan({
      pan: { x: -95, y: 111 },
      zoom: 100,
      stage,
      field: { width: 2175, height: 1670 },
      panels,
      slot,
      focused: { left: 95, top: 517, width: 64, height: 44 },
    });
    expect(result.pan.y).toBe(160);
    expect(result.fits).toBe(false);
  });
});
