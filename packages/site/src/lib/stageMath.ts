/*
 * Every calculation of the stage of a deck page, without the document (PL26): the layout, the limits of the pan, of the
 * zoom and of a card, the order of the entrance, what is in view, the pan that follows the focus, and which press holds
 * a control. The numbers are those of section 7.13 of the specification.
 */

/** A point of the field or of the stage, in pixels. */
export interface Point {
  /** The distance from the left edge. */
  x: number;
  /** The distance from the top edge. */
  y: number;
}

/** A width and a height, in pixels. */
export interface Size {
  /** The width. */
  width: number;
  /** The height. */
  height: number;
}

/** A box, in pixels. */
export interface Rect extends Size {
  /** The distance of its left edge. */
  left: number;
  /** The distance of its top edge. */
  top: number;
}

/** The home place of a card and its share of the motion. */
export interface Place extends Point {
  /** The tilt, in degrees. */
  tilt: number;
  /** The period of the bob, in seconds. */
  period: number;
  /** The phase of the bob, in seconds. */
  phase: number;
}

/** The size of a card or a tile. */
export const cardSize: Size = { width: 260, height: 360 };

/** The room that stays free past an edge of the field. */
const margin = 160;

/** The share by which a held card is drawn larger. */
const lift = 0.05;

/** The smallest and the largest zoom, in percent, and the step between them. */
export const zoomLimits = { min: 40, max: 120, step: 10 } as const;

/** The width of the minimap. */
export const mapWidth = 196;

/**
 * A fixed number from 0 to 1 for a card and a purpose, so that the layout is the same at every visit.
 *
 * @param index - The place of the card.
 * @param salt - The purpose.
 * @returns The number.
 */
const noise = (index: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * The number of columns of a field: 28 cards stand in seven and 17 in six.
 *
 * @param count - The number of cards.
 * @returns The number of columns.
 */
export const columnsFor = (count: number) => Math.ceil(Math.sqrt(count * 1.75));

/**
 * The size of the field: staggered rows of cells of 390 by 480 pixels.
 *
 * @param count - The number of cards.
 * @param columns - The number of columns.
 * @returns The size.
 */
export const fieldSize = (count: number, columns: number): Size => ({
  width: 240 + columns * 390 + 195,
  height: 170 + Math.ceil(count / columns) * 480 + 60,
});

/**
 * The home places of the cards: every second row is shifted by half a cell, and each place is nudged and tilted by a
 * fixed rule, one rule for every card.
 *
 * @param count - The number of cards.
 * @param columns - The number of columns.
 * @returns The places, in the order of the cards.
 */
export const homePlaces = (count: number, columns: number): Place[] =>
  Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    return {
      x: 120 + (index % columns) * 390 + (row % 2) * 195 + (noise(index, 1) - 0.5) * 80,
      y: 170 + row * 480 + (noise(index, 2) - 0.5) * 70,
      tilt: (noise(index, 3) - 0.5) * 13,
      period: 5.2 + noise(index, 5) * 3,
      phase: noise(index, 6) * 6,
    };
  });

/**
 * The box that a tilted slot takes on the field.
 *
 * @param place - The place and the tilt of the card.
 * @param below - How far what stands under the card reaches, such as the switch of an example card.
 * @returns The box.
 */
export const slotBox = (place: Point & { tilt: number }, below = 0): Rect => {
  const angle = (place.tilt * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const centreX = cardSize.width / 2;
  const centreY = cardSize.height / 2;
  const upright: [number, number][] = [
    [-centreX, -centreY],
    [centreX, -centreY],
    [centreX, centreY + below],
    [-centreX, centreY + below],
  ];
  const xs = upright.map(([x, y]) => x * cos - y * sin);
  const ys = upright.map(([x, y]) => x * sin + y * cos);
  return {
    left: place.x + centreX + Math.min(...xs),
    top: place.y + centreY + Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
};

/**
 * Tells whether two boxes meet.
 *
 * @param a - One box.
 * @param b - The other.
 * @returns `true` when they share an area.
 */
export const overlaps = (a: Rect, b: Rect) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/**
 * The area that two boxes share.
 *
 * @param a - One box.
 * @param b - The other.
 * @returns The area, 0 when they share none.
 */
const shared = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

/**
 * Holds a number between two others.
 *
 * @param value - The number.
 * @param low - The smallest.
 * @param high - The largest.
 * @returns The number inside.
 */
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Keeps a card inside the field, tilted at rest and lifted while it is held.
 *
 * @param point - Where the card would go.
 * @param tilt - Its tilt, in degrees.
 * @param field - The size of the field.
 * @param below - How far what stands under the card reaches.
 * @returns The place.
 */
export const clampPlace = (point: Point, tilt: number, field: Size, below = 0): Point => {
  const box = slotBox({ x: 0, y: 0, tilt }, below);
  const lifted = { x: (cardSize.width * lift) / 2, y: (cardSize.height * lift) / 2 };
  const left = Math.max(-box.left, lifted.x);
  const top = Math.max(-box.top, lifted.y);
  const right = Math.max(box.left + box.width - cardSize.width, lifted.x);
  const bottom = Math.max(box.top + box.height - cardSize.height, lifted.y + below);
  return {
    x: between(point.x, left, field.width - cardSize.width - right),
    y: between(point.y, top, field.height - cardSize.height - bottom),
  };
};

/**
 * Keeps the field within its limits: at most 160 pixels past an edge of the stage, and centred along an axis where it
 * is smaller than the stage.
 *
 * @param pan - Where the top left corner of the field would be on the stage.
 * @param stage - The size of the stage.
 * @param field - The size of the field.
 * @param zoom - The zoom, in percent.
 * @returns The pan.
 */
export const clampPan = (pan: Point, stage: Size, field: Size, zoom: number): Point => {
  /**
   * Holds one axis.
   *
   * @param value - The pan along the axis.
   * @param room - The length of the stage.
   * @param length - The length of the field at the zoom.
   * @returns The pan.
   */
  const axis = (value: number, room: number, length: number) =>
    length <= room ? (room - length) / 2 : between(value, room - length - margin, margin);
  return {
    x: axis(pan.x, stage.width, (field.width * zoom) / 100),
    y: axis(pan.y, stage.height, (field.height * zoom) / 100),
  };
};

/**
 * The pan of a stage that has not been moved: the centre of the field in the centre of the stage.
 *
 * @param stage - The size of the stage.
 * @param field - The size of the field.
 * @param zoom - The zoom, in percent.
 * @returns The pan.
 */
export const startPan = (stage: Size, field: Size, zoom: number): Point =>
  clampPan(
    {
      x: (stage.width - (field.width * zoom) / 100) / 2,
      y: (stage.height - (field.height * zoom) / 100) / 2,
    },
    stage,
    field,
    zoom,
  );

/**
 * The zoom one step further.
 *
 * @param zoom - The zoom, in percent.
 * @param direction - 1 to zoom in, -1 to zoom out.
 * @returns The new zoom, inside the limits.
 */
export const zoomStep = (zoom: number, direction: 1 | -1) =>
  between(zoom + direction * zoomLimits.step, zoomLimits.min, zoomLimits.max);

/**
 * The pan after a zoom around the centre of the stage.
 *
 * @param pan - The pan.
 * @param from - The zoom before, in percent.
 * @param to - The zoom after, in percent.
 * @param stage - The size of the stage.
 * @param field - The size of the field.
 * @returns The new pan.
 */
export const zoomPan = (pan: Point, from: number, to: number, stage: Size, field: Size): Point => {
  const x = stage.width / 2;
  const y = stage.height / 2;
  return clampPan(
    { x: x - ((x - pan.x) * to) / from, y: y - ((y - pan.y) * to) / from },
    stage,
    field,
    to,
  );
};

/**
 * The pan after a turn of the wheel, or nothing when the field has reached its limit in the direction that the wheel
 * goes mostly, so that the page scrolls from there.
 *
 * @param pan - The pan.
 * @param delta - The distance of the wheel, in pixels.
 * @param stage - The size of the stage.
 * @param field - The size of the field.
 * @param zoom - The zoom, in percent.
 * @returns The new pan, or `null` when the wheel is left to the page.
 */
export const wheelPan = (
  pan: Point,
  delta: Point,
  stage: Size,
  field: Size,
  zoom: number,
): Point | null => {
  const next = clampPan({ x: pan.x - delta.x, y: pan.y - delta.y }, stage, field, zoom);
  const main = Math.abs(delta.x) > Math.abs(delta.y) ? 'x' : 'y';
  return next[main] === pan[main] ? null : next;
};

/**
 * The delay of each card in the entrance: 180 ms for the card nearest the centre of the field, and 55 ms more for
 * each next one in the order of its distance.
 *
 * @param places - The home places.
 * @param field - The size of the field.
 * @returns The delays in milliseconds, in the order of the cards.
 */
export const entranceDelays = (places: Point[], field: Size) => {
  const far = places.map((place) =>
    Math.hypot(
      place.x + cardSize.width / 2 - field.width / 2,
      place.y + cardSize.height / 2 - field.height / 2,
    ),
  );
  const order = far
    .map((distance, index) => ({ distance, index }))
    .sort((a, b) => a.distance - b.distance)
    .map(({ index }) => index);
  return far.map((_, index) => 180 + 55 * order.indexOf(index));
};

/**
 * Tells whether a card shows in the part of the field that the stage shows.
 *
 * @param place - Where the card stands.
 * @param pan - The pan.
 * @param zoom - The zoom, in percent.
 * @param stage - The size of the stage.
 * @returns `true` when any of it shows.
 */
export const inView = (place: Point, pan: Point, zoom: number, stage: Size) =>
  overlaps(
    {
      left: pan.x + (place.x * zoom) / 100,
      top: pan.y + (place.y * zoom) / 100,
      width: (cardSize.width * zoom) / 100,
      height: (cardSize.height * zoom) / 100,
    },
    { left: 0, top: 0, ...stage },
  );

/**
 * The largest rectangles of the stage that meet no panel, the largest first.
 *
 * @param stage - The size of the stage.
 * @param panels - The boxes of the panels that show, on the stage.
 * @returns The rectangles.
 */
export const freeRects = (stage: Size, panels: Rect[]): Rect[] => {
  /**
   * The edges at which a free rectangle may begin or end along an axis.
   *
   * @param length - The length of the stage.
   * @param edges - The edges of the panels.
   * @returns The edges, sorted.
   */
  const cuts = (length: number, edges: number[]) =>
    [...new Set([0, length, ...edges.map((edge) => between(edge, 0, length))])].sort(
      (a, b) => a - b,
    );
  const xs = cuts(
    stage.width,
    panels.flatMap((panel) => [panel.left, panel.left + panel.width]),
  );
  const ys = cuts(
    stage.height,
    panels.flatMap((panel) => [panel.top, panel.top + panel.height]),
  );
  const free: Rect[] = [];
  xs.forEach((left, i) =>
    xs.slice(i + 1).forEach((right) =>
      ys.forEach((top, j) =>
        ys.slice(j + 1).forEach((bottom) => {
          const rect = { left, top, width: right - left, height: bottom - top };
          if (!panels.some((panel) => overlaps(rect, panel))) free.push(rect);
        }),
      ),
    ),
  );
  return free
    .filter(
      (rect) =>
        !free.some(
          (other) =>
            other !== rect &&
            other.left <= rect.left &&
            other.top <= rect.top &&
            other.left + other.width >= rect.left + rect.width &&
            other.top + other.height >= rect.top + rect.height,
        ),
    )
    .sort((a, b) => b.width * b.height - a.width * a.height);
};

/**
 * The least distance that brings a span into a room; a span that is longer than the room starts at its start.
 *
 * @param start - The start of the span.
 * @param length - The length of the span.
 * @param from - The start of the room.
 * @param room - The length of the room.
 * @returns The distance.
 */
const shift = (start: number, length: number, from: number, room: number) => {
  if (start < from || length > room) return from - start;
  return Math.min(0, from + room - start - length);
};

/** What the pan that follows the focus is computed from. */
export interface FocusInput {
  /** The pan now. */
  pan: Point;
  /** The zoom, in percent. */
  zoom: number;
  /** The size of the stage. */
  stage: Size;
  /** The size of the field. */
  field: Size;
  /** The panels that show, on the stage. */
  panels: Rect[];
  /** The slot that took the focus, upright, on the field. */
  slot: Rect;
  /** The element that holds the focus, on the field. */
  focused: Rect;
}

/**
 * The pan that brings the focused element, and the whole slot where it fits, into the free part of the stage, by the
 * least distance (J06). The largest free rectangle is tried first; where the limits of the pan do not let it be
 * reached, the next.
 *
 * @param input - The stage, the slot and the focused element.
 * @returns The pan, the free rectangle it was computed for, and whether the slot fits it.
 */
export const focusPan = ({ pan, zoom, stage, field, panels, slot, focused }: FocusInput) => {
  const scale = zoom / 100;
  /**
   * The box of a field box on the stage.
   *
   * @param box - The box on the field.
   * @param at - The pan.
   * @returns The box.
   */
  const shown = (box: Rect, at: Point): Rect => ({
    left: at.x + box.left * scale,
    top: at.y + box.top * scale,
    width: box.width * scale,
    height: box.height * scale,
  });
  const tries = freeRects(stage, panels).map((free) => {
    const card = shown(slot, pan);
    const held = shown(focused, pan);
    const fits = card.width <= free.width && card.height <= free.height;
    let x = shift(card.left, card.width, free.left, free.width);
    let y = fits ? shift(card.top, card.height, free.top, free.height) : free.top - card.top;
    if (!fits) {
      x += shift(held.left + x, held.width, free.left, free.width);
      y += shift(held.top + y, held.height, free.top, free.height);
    }
    const next = clampPan({ x: pan.x + x, y: pan.y + y }, stage, field, zoom);
    const box = shown(focused, next);
    const whole = shown(slot, next);
    const seen =
      box.left >= 0 &&
      box.top >= 0 &&
      box.left + box.width <= stage.width &&
      box.top + box.height <= stage.height &&
      !panels.some((panel) => overlaps(box, panel));
    const inside =
      !fits ||
      (whole.left >= free.left - 0.5 &&
        whole.top >= free.top - 0.5 &&
        whole.left + whole.width <= free.left + free.width + 0.5 &&
        whole.top + whole.height <= free.top + free.height + 0.5);
    const covered = panels.reduce((sum, panel) => sum + shared(whole, panel), 0);
    return { pan: next, free, fits, seen, inside, covered };
  });
  // a slot that fits a rectangle goes into it. A slot too large for every one has the largest that shows the
  // focused element. A slot that fits one the pan cannot reach leaves as little of it under the panels as it can.
  const seen = tries.filter((one) => one.seen);
  const best =
    seen.find((one) => one.fits && one.inside) ??
    (tries.some((one) => one.fits) ? seen.sort((a, b) => a.covered - b.covered)[0] : seen[0]) ??
    (tries[0] as (typeof tries)[number]);
  return { pan: best.pan, free: best.free, fits: best.fits && best.inside };
};

/** What takes the focus, and the label of a field (J04). */
const controls =
  'a[href],button,input,select,textarea,summary,label,[tabindex],[contenteditable]:not([contenteditable="false"]),audio[controls],video[controls]';

/**
 * Tells whether a press landed on a control of a slot, or inside one: the composed path of the event, which goes
 * through the open shadow roots of the widgets, up to the slot.
 *
 * @param path - The composed path of the press.
 * @param slot - The slot.
 * @returns `true` when the press is the control's.
 */
export const isControl = (path: EventTarget[], slot: Element) => {
  const end = path.indexOf(slot);
  return path.slice(0, end).some((target) => target instanceof Element && target.matches(controls));
};

/** The inks of the paper, as `site.css` declares them; a test holds them equal. */
export const paperInks = { '--paper': '#f1f0ec', '--paper-ink': '#18140f' } as const;

/**
 * The channels of a hex colour.
 *
 * @param hex - The colour, as `#rrggbb`.
 * @returns Red, green and blue, 0 to 255.
 */
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/**
 * The relative luminance of a colour.
 *
 * @param rgb - The channels, 0 to 255.
 * @returns The luminance.
 */
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * The contrast of two colours.
 *
 * @param one - One colour.
 * @param other - The other.
 * @returns The ratio.
 */
const contrastOf = (one: number[], other: number[]) => {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

/** One of the two inks and the contrast it has drawn in full. */
interface Ink {
  /** The token of the paper. */
  token: keyof typeof paperInks;
  /** The contrast drawn in full. */
  full: number;
}

/** The strength of the grip at rest in the prototype, in twentieths: 0.55. */
const restSteps = 11;

/**
 * The ink of the grip over a background: the ink of the paper that stands out more, and how strong it is drawn at
 * rest, which is as faint as the prototype draws it where that still gives 3:1 and stronger where it does not (J05).
 *
 * @param background - The background of the widget, as `#rrggbb`.
 * @returns The token, the opacity at rest and the contrast ratio that the grip has with it.
 */
export const gripInk = (background: string) => {
  const under = channels(background);
  const [dark, light] = (['--paper-ink', '--paper'] as const).map((token) => ({
    token,
    full: contrastOf(channels(paperInks[token]), under),
  })) as [Ink, Ink];
  const best = dark.full >= light.full ? dark : light;
  const ink = channels(paperInks[best.token]);
  /**
   * The contrast of the ink drawn at an opacity over the background.
   *
   * @param alpha - The opacity.
   * @returns The ratio.
   */
  const at = (alpha: number) =>
    contrastOf(
      ink.map((channel, i) => channel * alpha + (under[i] as number) * (1 - alpha)),
      under,
    );
  let steps = restSteps;
  while (steps < 20 && at(steps / 20) < 3) steps += 1;
  const alpha = steps / 20;
  return { token: best.token, alpha, contrast: at(alpha) };
};

/**
 * The move of an arrow key on a grip.
 *
 * @param key - The key.
 * @param shifted - Whether Shift is held.
 * @returns The move in pixels of the field, or `null` for another key.
 */
export const keyMove = (key: string, shifted: boolean): Point | null => {
  const step = shifted ? 96 : 24;
  const moves: Record<string, Point> = {
    ArrowLeft: { x: -step, y: 0 },
    ArrowRight: { x: step, y: 0 },
    ArrowUp: { x: 0, y: -step },
    ArrowDown: { x: 0, y: step },
  };
  return moves[key] ?? null;
};

/**
 * The scale of the minimap.
 *
 * @param field - The size of the field.
 * @returns The pixels of the minimap for one pixel of the field.
 */
export const mapScale = (field: Size) => mapWidth / field.width;
