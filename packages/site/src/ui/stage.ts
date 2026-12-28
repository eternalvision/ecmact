import { effect, em, signal, tags } from 'ecmact';
import { announce } from '@site/lib/announce';
import { readPaused, writePaused } from '@site/lib/motion';
import {
  cardSize,
  clampPan,
  clampPlace,
  columnsFor,
  entranceDelays,
  fieldSize,
  focusPan,
  gripInk,
  homePlaces,
  inView,
  isControl,
  keyMove,
  mapScale,
  mapWidth,
  startPan,
  wheelPan,
  zoomLimits,
  zoomPan,
  zoomStep,
  type Point,
  type Rect,
  type Size,
} from '@site/lib/stageMath';

const { br, button, div, h1, li, p, section, span, ul } = tags;

/** The narrowest stage; a narrower page shows the column (J12, Q23). */
const columnBelow = 760;

/** The pointer of a phone, which gets the column at any width. */
const coarseQuery = '(pointer: coarse)';

/** How far a switch reaches under its card: a gap of 20 pixels and a target of 44. */
const switchReach = 64;

/** The height of the lines of a wheel that counts lines. */
const lineHeight = 16;

/** How long "Tidy up" moves the cards and the field. */
const settleTime = 600;

/**
 * The member of a list at an index that is known to be one of its slots.
 *
 * @param list - The list.
 * @param index - The index.
 * @returns The member.
 */
const at = <T>(list: T[], index: number) => list[index] as T;

/** The namespace of SVG. */
const svgNamespace = 'http://www.w3.org/2000/svg';

/**
 * The six dots of a grip. They are drawn, not written: no font of the page has the braille pattern, and the search
 * for one holds the first layout up.
 *
 * @returns The drawing.
 */
const dots = () => {
  const root = document.createElementNS(svgNamespace, 'svg');
  root.setAttribute('viewBox', '0 0 10 16');
  root.setAttribute('width', '10');
  root.setAttribute('height', '16');
  root.setAttribute('fill', 'currentColor');
  root.setAttribute('aria-hidden', 'true');
  [2, 8, 14].forEach((cy) =>
    [2, 8].forEach((cx) => {
      const dot = document.createElementNS(svgNamespace, 'circle');
      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', String(cy));
      dot.setAttribute('r', '1.6');
      root.append(dot);
    }),
  );
  return root;
};

/** How far above its place a card can stand, in px of the field: the rise of 8 and the top of the bob, 14. */
const lift = 22;

/** A card or a tile of a stage, as the page gives it. */
export interface StageSlot {
  /** The tag of the widget. */
  tag: string;
  /** The element the slot shows. */
  element: Element;
  /** The background that the registry gives, as `#rrggbb`, for the ink of the grip; a tile takes its ground. */
  background: string;
  /** The ground of a tile; a card has none. */
  tile?: 'liquid' | 'editorial';
  /** The switch of a card of the code deck, which stands under it. */
  switch?: Element;
}

/** The texts of a stage, in the language of the page. */
export interface StageCopy {
  /** The crumb of the hero panel. */
  crumb: string;
  /** The two lines of the headline. */
  headline: readonly [string, string];
  /** The second line of the headline in the column, which speaks of no dragging, when it differs. */
  columnLine?: string;
  /** The lead of the stage. */
  lead: string;
  /** The hero text of the column, which speaks of no dragging. */
  columnLead: string;
  /** The button that opens the list of all widgets. */
  all: string;
  /**
   * The name of the button that opens what there is to know about a card.
   *
   * @param tag - The tag of the card.
   * @returns The name.
   */
  about: (tag: string) => string;
  /**
   * Opens what there is to know.
   *
   * @param id - The tag of a card, or `list`.
   */
  open: (id: string) => void;
  /** The name of the list of slots, which says how many cards it holds. */
  listName: string;
  /** The name of the toolbar. */
  toolbar: string;
  /** The button that stops the bob. */
  hold: string;
  /** The button that puts every card back. */
  tidy: string;
  /** The button that runs the entrance again. */
  replay: string;
  /** The name of the zoom out button. */
  zoomOut: string;
  /** The name of the zoom in button. */
  zoomIn: string;
  /**
   * The name of the grip of a card.
   *
   * @param tag - The tag of the card.
   * @returns The name.
   */
  grip: (tag: string) => string;
  /**
   * What is said after a card was moved.
   *
   * @param tag - The tag.
   * @param direction - Where it went.
   * @returns The sentence.
   */
  moved: (tag: string, direction: 'left' | 'right' | 'up' | 'down') => string;
  /**
   * What is said when a card is at the edge of the field.
   *
   * @param tag - The tag.
   * @returns The sentence.
   */
  edge: (tag: string) => string;
}

/** A held card or a dragged field. */
interface Drag {
  /** The pointer that holds it. */
  pointer: number;
  /** The held card, or `null` for the field. */
  card: number | null;
  /** Where the pointer went down. */
  from: Point;
  /** The place of the card or the pan when it did. */
  origin: Point;
}

/**
 * Builds the stage of a deck page (section 7.13 of the specification): the hero panel, the toolbar, the
 * field of slots and the minimap. It keeps its state in signals, writes it to the document as custom properties and
 * attributes, and answers the pointer and the keys (PL26 to PL29). The order of the nodes never changes.
 *
 * @param slots - The cards and tiles, in the order of the page.
 * @param copy - The texts, in the language of the page.
 * @returns The element of the stage; it lives while it is in the document and forgets all when it is left.
 */
export const Stage = (slots: StageSlot[], copy: StageCopy) => {
  const count = slots.length;
  const columns = columnsFor(count);
  const field: Size = fieldSize(count, columns);
  const home = homePlaces(count, columns);
  const delays = entranceDelays(home, field);
  const below = slots.map((slot) => (slot.switch ? switchReach : 0));

  const places = home.map((place) => signal<Point>({ x: place.x, y: place.y }));
  const layers = slots.map(() => signal(0));
  const pan = signal<Point>({ x: 0, y: 0 });
  const zoom = signal(100);
  const size = signal<Size>({ width: 0, height: 0 });
  const held = signal<number | null>(null);
  const column = signal(false);
  const still = signal(readPaused());
  let top = 0;
  let drag: Drag | null = null;
  let pressed: { item: HTMLElement; pointer: number } | null = null;
  /** Whether the field has had its start pan: a stage that begins as the column has none yet. */
  let started = false;
  let lastScroll: Point = { x: 0, y: 0 };

  /**
   * Makes a button of a panel.
   *
   * @param className - Its class.
   * @param name - Its accessible name, when its text is not it.
   * @param text - Its text.
   * @returns The button.
   */
  const tool = (className: string, name: string | undefined, text: string) =>
    button({ type: 'button', class: `deck-tool ${className}`, 'aria-label': name }, text);

  const allButton = tool('deck-all', undefined, copy.all);
  const holdButton = tool('deck-hold', undefined, copy.hold);
  const tidyButton = tool('deck-tidy', undefined, copy.tidy);
  const replayButton = tool('deck-replay', undefined, copy.replay);
  const outButton = tool('deck-out', copy.zoomOut, '−');
  const inButton = tool('deck-in', copy.zoomIn, '+');
  const percent = span({ class: 'deck-percent', role: 'status' }, '100%');

  const grips = slots.map((slot) => {
    const { token, alpha } = gripInk(slot.tile ? '#18140f' : slot.background);
    return button(
      {
        type: 'button',
        class: 'deck-grip',
        'aria-label': copy.grip(slot.tag),
        style: { color: `var(${token})`, '--grip-rest': String(alpha) },
      },
      dots(),
    );
  });

  const items = slots.map((slot, index) => {
    slot.element.setAttribute('data-tag', slot.tag);
    const body = slot.tile
      ? div(
          { class: `deck-tile deck-tile-${slot.tile}` },
          span({ class: 'deck-tile-tag' }, slot.tag),
          slot.element,
        )
      : div({ class: 'deck-card' }, slot.element);
    const place = at(home, index);
    return li(
      {
        class: 'deck-slot',
        style: {
          '--tilt': `${place.tilt.toFixed(2)}deg`,
          '--period': `${place.period.toFixed(2)}s`,
          '--phase': `${place.phase.toFixed(2)}s`,
          '--delay': `${delays[index]}ms`,
        },
      },
      span({ class: 'deck-floor', 'aria-hidden': 'true' }),
      div(
        { class: 'deck-bob' },
        div(
          { class: 'deck-rise' },
          at(grips, index),
          body,
          button(
            {
              type: 'button',
              class: 'deck-info',
              'aria-label': copy.about(slot.tag),
              'aria-haspopup': 'dialog',
              /**
               * Opens the reference of the card.
               *
               * @returns Nothing.
               */
              onclick: () => copy.open(slot.tag),
            },
            span({ 'aria-hidden': 'true' }, '</>'),
          ),
          slot.switch ? div({ class: 'deck-switch' }, slot.switch) : null,
        ),
      ),
    );
  });

  const list = ul({ class: 'deck-field', 'aria-label': copy.listName }, items);
  const marks = slots.map(() => span({ class: 'deck-mark' }));
  const frame = span({ class: 'deck-frame' });
  const map = div(
    {
      class: 'deck-map',
      'aria-hidden': 'true',
      style: { width: `${mapWidth}px`, height: `${Math.round(field.height * mapScale(field))}px` },
    },
    marks,
    frame,
  );
  const hero = div(
    { class: 'deck-hero' },
    p({ class: 'deck-crumb' }, copy.crumb),
    h1(
      { id: 'deck-title' },
      copy.headline[0],
      br(),
      span({ class: 'deck-line' }, copy.headline[1]),
      copy.columnLine ? span({ class: 'deck-line-column' }, copy.columnLine) : null,
    ),
    p({ class: 'deck-lead' }, copy.lead),
    p({ class: 'deck-lead-column' }, copy.columnLead),
  );
  const tools = div(
    { class: 'deck-tools', role: 'group', 'aria-label': copy.toolbar },
    allButton,
    holdButton,
    tidyButton,
    replayButton,
    outButton,
    percent,
    inButton,
  );
  const stage: HTMLElement = section(
    { class: 'deck-stage', 'aria-labelledby': 'deck-title' },
    hero,
    tools,
    list,
    map,
  );

  /** The panels that show at the lower edge, which follow the edge of the window. */
  const lower = [tools, map];

  /**
   * Reads the size of the stage now.
   */
  const measure = () => {
    size.value = { width: stage.clientWidth, height: stage.clientHeight };
  };

  /**
   * Brings a card in front of every other.
   *
   * @param index - The card.
   */
  const front = (index: number) => {
    top += 1;
    at(layers, index).value = top;
  };

  /**
   * Puts a card at a place, held inside the field.
   *
   * @param index - The card.
   * @param point - Where it would go.
   * @returns Where it went.
   */
  const put = (index: number, point: Point) => {
    const next = clampPlace(point, at(home, index).tilt, field, below[index]);
    at(places, index).value = next;
    return next;
  };

  /**
   * The box of an element on the field, from where it is drawn.
   *
   * @param element - The element.
   * @returns The box.
   */
  const onField = (element: Element): Rect => {
    const box = element.getBoundingClientRect();
    const own = stage.getBoundingClientRect();
    const scale = zoom.value / 100;
    return {
      left: (box.left - own.left - pan.value.x) / scale,
      top: (box.top - own.top - pan.value.y) / scale,
      width: box.width / scale,
      height: box.height / scale,
    };
  };

  /**
   * The boxes of the panels that show, on the stage.
   *
   * @returns The boxes.
   */
  const panels = (): Rect[] => {
    const own = stage.getBoundingClientRect();
    return [hero, ...lower]
      .map((panel) => panel.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0)
      .map((box) => ({
        left: box.left - own.left,
        top: box.top - own.top,
        width: box.width,
        height: box.height,
      }));
  };

  /**
   * Pans by the least distance that shows the focused element of a slot free of the panels (J06).
   *
   * @param index - The slot.
   * @param element - What holds the focus.
   */
  const follow = (index: number, element: Element) => {
    const place = at(places, index).value;
    // what of the stage lies below the window is as taken as a panel.
    const own = stage.getBoundingClientRect();
    const under = own.bottom - window.innerHeight;
    const off =
      under > 0 ? [{ left: 0, top: own.height - under, width: own.width, height: under }] : [];
    pan.value = focusPan({
      pan: pan.value,
      zoom: zoom.value,
      stage: size.value,
      field,
      panels: [...panels(), ...off],
      // the card can stand above its place: the rise of the slot and, stopped where it is, the bob.
      slot: {
        left: place.x,
        top: place.y - lift,
        width: cardSize.width,
        height: cardSize.height + at(below, index) + lift,
      },
      focused: onField(element),
    }).pan;
  };

  /**
   * The height of the header over the stage, from the scroll margin that the stylesheet gives it.
   *
   * @returns The height.
   */
  const header = () => parseFloat(getComputedStyle(stage).scrollMarginTop) || 0;

  /**
   * Tells whether the whole stage is inside the window at a scroll position of the document.
   *
   * @param moved - How far the document is scrolled from the position to ask about.
   * @returns `true` when it is.
   */
  const whole = (moved = 0) => {
    const box = stage.getBoundingClientRect();
    return box.top + moved >= header() - 1 && box.bottom + moved <= window.innerHeight + 1;
  };

  /** Keeps the lower panels in the part of the stage that the window shows, and never over the hero panel. */
  const dock = () => {
    const own = stage.getBoundingClientRect();
    const room = own.height - hero.offsetHeight - 160;
    const under = Math.max(0, Math.min(own.bottom - window.innerHeight, room));
    stage.style.setProperty('--below', `${column.value ? 0 : under}px`);
  };

  /** Decides between the stage and the column (J12) and holds the pan inside its limits (J15). */
  const layout = () => {
    const narrow = stage.clientWidth < columnBelow || window.matchMedia(coarseQuery).matches;
    if (narrow !== column.value) {
      release(true);
      stage.setAttribute('data-arrived', '');
      column.value = narrow;
    }
    measure();
    if (!narrow) {
      pan.value = started
        ? clampPan(pan.value, size.value, field, zoom.value)
        : startPan(size.value, field, zoom.value);
      started = true;
    }
    dock();
  };

  /**
   * Lets the held card or the dragged field go.
   *
   * @param restore - Whether to put a held card back where the drag began.
   */
  const release = (restore = false) => {
    if (!drag) return;
    const { card, origin, pointer } = drag;
    drag = null;
    if (card !== null && restore) at(places, card).value = origin;
    held.value = null;
    stage.removeAttribute('data-panning');
    if (stage.hasPointerCapture?.(pointer)) stage.releasePointerCapture(pointer);
  };

  /**
   * Centres the stage on the point of the field that a press on the minimap names.
   *
   * @param event - The press.
   */
  const centre = (event: PointerEvent) => {
    const box = map.getBoundingClientRect();
    const scale = mapScale(field);
    pan.value = clampPan(
      {
        x: size.value.width / 2 - (((event.clientX - box.left) / scale) * zoom.value) / 100,
        y: size.value.height / 2 - (((event.clientY - box.top) / scale) * zoom.value) / 100,
      },
      size.value,
      field,
      zoom.value,
    );
  };

  /**
   * Tells whether an element of the widget has taken the pointer of a press for itself (J14).
   *
   * @param path - The composed path of the press.
   * @param event - The `pointerdown`.
   * @param index - The slot.
   * @returns `true` when one has.
   */
  const captured = (path: EventTarget[], event: PointerEvent, index: number) =>
    path
      // a finger and a pen are captured by their target without being asked, so that one says nothing.
      .slice(event.pointerType === 'mouse' ? 0 : 1, path.indexOf(at(items, index)))
      .some((node) => node instanceof Element && node.hasPointerCapture?.(event.pointerId));

  /**
   * Picks a card up, or takes the field to drag it, for a press that nothing else takes (J04, J14).
   *
   * @param event - The `pointerdown`.
   */
  const down = (event: PointerEvent) => {
    const path = event.composedPath();
    const index = items.findIndex((item) => path.includes(item));
    // a press of another button or with a modifier opens a menu that can swallow its release.
    const plain = !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
    if (event.button !== 0 || !plain) return;
    if (index >= 0 && !pressed) {
      pressed = { item: at(items, index), pointer: event.pointerId };
      pressed.item.setAttribute('data-pressed', '');
    }
    if (column.value || drag) return;
    if (path.includes(map)) {
      centre(event);
      return;
    }
    if ([hero, tools].some((panel) => path.includes(panel))) return;
    let origin = pan.value;
    let card: number | null = null;
    if (index >= 0) {
      const gripped = path.includes(at(grips, index));
      if (!gripped && (isControl(path, at(items, index)) || captured(path, event, index))) return;
      card = index;
      origin = at(places, index).value;
      front(index);
      held.value = index;
    } else {
      stage.setAttribute('data-panning', '');
    }
    drag = {
      pointer: event.pointerId,
      card,
      origin,
      from: { x: event.clientX, y: event.clientY },
    };
    event.preventDefault();
    stage.setPointerCapture?.(event.pointerId);
  };

  /**
   * Moves the held card or the field with its pointer.
   *
   * @param event - The `pointermove`.
   */
  const move = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const x = event.clientX - drag.from.x;
    const y = event.clientY - drag.from.y;
    if (drag.card === null) {
      pan.value = clampPan(
        { x: drag.origin.x + x, y: drag.origin.y + y },
        size.value,
        field,
        zoom.value,
      );
      return;
    }
    const scale = zoom.value / 100;
    put(drag.card, { x: drag.origin.x + x / scale, y: drag.origin.y + y / scale });
  };

  /**
   * Ends the drag of its pointer, where it was last drawn.
   *
   * @param event - The `pointerup`, the `pointercancel` or the loss of the capture.
   */
  const up = (event: PointerEvent) => {
    if (drag && event.pointerId === drag.pointer) release();
  };

  /**
   * Ends a press anywhere, also one whose widget keeps the event to itself.
   *
   * @param event - The event.
   */
  const lifted = (event: PointerEvent) => {
    up(event);
    if (pressed?.pointer === event.pointerId) unpress();
  };

  /** Forgets the press that lasts. */
  const unpress = () => {
    pressed?.item.removeAttribute('data-pressed');
    pressed = null;
  };

  /**
   * Tells whether an element under the wheel can still scroll the way it turns, such as a list inside a card.
   *
   * @param event - The wheel.
   * @param delta - Its distance.
   * @returns `true` when the wheel is that element's.
   */
  const scrolls = (event: WheelEvent, delta: Point) =>
    event
      .composedPath()
      .slice(0, Math.max(0, event.composedPath().indexOf(list)))
      .some((target) => {
        if (!(target instanceof Element) || !delta.y) return false;
        const { overflowY } = getComputedStyle(target);
        if (overflowY !== 'auto' && overflowY !== 'scroll') return false;
        return delta.y < 0
          ? target.scrollTop > 0
          : target.scrollTop + target.clientHeight < target.scrollHeight - 1;
      });

  /**
   * Pans by the wheel; Control with the wheel stays with the browser (D187).
   *
   * @param event - The wheel.
   */
  const wheel = (event: WheelEvent) => {
    if (event.ctrlKey || column.value) return;
    if (drag) {
      event.preventDefault();
      return;
    }
    const unit = at([1, lineHeight, size.value.height], event.deltaMode);
    const delta = { x: event.deltaX * unit, y: event.deltaY * unit };
    if (!whole() || scrolls(event, delta)) return;
    const next = wheelPan(pan.value, delta, size.value, field, zoom.value);
    if (!next) return;
    event.preventDefault();
    pan.value = next;
  };

  /**
   * Moves a card by the arrow keys on its grip and says what happened (J05).
   *
   * @param event - The key.
   * @param index - The card.
   */
  const key = (event: KeyboardEvent, index: number) => {
    const by = keyMove(event.key, event.shiftKey);
    if (!by || column.value) return;
    event.preventDefault();
    front(index);
    const from = at(places, index).value;
    const to = put(index, { x: from.x + by.x, y: from.y + by.y });
    const whole = to.x === from.x + by.x && to.y === from.y + by.y;
    const direction = event.key.slice(5).toLowerCase() as 'left' | 'right' | 'up' | 'down';
    const tag = at(slots, index).tag;
    announce(whole ? copy.moved(tag, direction) : copy.edge(tag));
    follow(index, at(grips, index));
  };

  /**
   * Answers the focus that arrives in a slot: the card comes to the front and the field pans to it. The page keeps
   * its scroll, unless the stage was not wholly in the window.
   *
   * @param index - The slot.
   * @param element - What holds the focus.
   */
  const arrive = (index: number, element: Element) => {
    front(index);
    if (column.value || pressed) return;
    if (whole(window.scrollY - lastScroll.y)) {
      window.scrollTo({ left: lastScroll.x, top: lastScroll.y, behavior: 'instant' });
    } else {
      const at = window.scrollY + stage.getBoundingClientRect().top - header();
      window.scrollTo({ left: window.scrollX, top: at, behavior: 'instant' });
      lastScroll = { x: window.scrollX, y: at };
    }
    follow(index, element);
  };

  /** The shadow roots in the slots that the stage already listens to. */
  let roots = new WeakSet<ShadowRoot>();

  /**
   * Answers the focus that enters a slot, and begins to listen to the shadow roots it passed: a move of the focus
   * between two elements of one shadow root is not heard outside that root.
   *
   * @param event - The `focusin`.
   * @param until - Aborted when the stage leaves the document.
   */
  const focus = (event: FocusEvent, until: AbortSignal) => {
    const path = event.composedPath();
    const index = items.findIndex((item) => path.includes(item));
    if (index < 0) return;
    for (const node of path) {
      if (node === items[index]) break;
      const root = node as ShadowRoot;
      if (root.nodeType !== 11 || roots.has(root)) continue;
      roots.add(root);
      root.addEventListener(
        'focusin',
        (inner) => {
          const from = (inner as FocusEvent).relatedTarget as Node | null;
          if (root.contains(from)) arrive(index, inner.composedPath()[0] as Element);
        },
        { signal: until },
      );
    }
    arrive(index, path[0] as Element);
  };

  /**
   * Zooms one step, or says that the limit is reached.
   *
   * @param direction - In or out.
   */
  const step = (direction: 1 | -1) => {
    const next = zoomStep(zoom.value, direction);
    if (next === zoom.value) {
      announce(`${zoom.value}%`);
      return;
    }
    pan.value = zoomPan(pan.value, zoom.value, next, size.value, field);
    zoom.value = next;
  };

  /** Runs the entrance again, from the places the cards have now. */
  const replay = () => {
    stage.setAttribute('data-arrived', '');
    void stage.offsetWidth;
    stage.removeAttribute('data-arrived');
  };

  /** Puts every card home, the zoom back and the field to its start, and takes the layers down. */
  const tidy = () => {
    release();
    stage.setAttribute('data-settle', '');
    top = 0;
    home.forEach((place, index) => {
      at(places, index).value = { x: place.x, y: place.y };
      at(layers, index).value = 0;
    });
    zoom.value = 100;
    pan.value = startPan(size.value, field, 100);
    setTimeout(() => stage.removeAttribute('data-settle'), settleTime);
  };

  /**
   * Draws the state, listens, and returns the function that stops listening.
   *
   * @returns The cleanup.
   */
  const mounted = () => {
    const listening = new AbortController();
    const { signal: until } = listening;
    /**
     * Listens on a target until the stage leaves the document.
     *
     * @param target - The target.
     * @param type - The event.
     * @param listener - What answers it.
     * @param options - Capture and passive.
     */
    const on = <E extends Event>(
      target: EventTarget,
      type: string,
      listener: (event: E) => void,
      options: AddEventListenerOptions = {},
    ) => {
      target.addEventListener(type, listener as EventListener, { ...options, signal: until });
    };

    column.value = stage.clientWidth < columnBelow || window.matchMedia(coarseQuery).matches;
    if (still.value) stage.setAttribute('data-arrived', '');
    measure();
    if (!column.value) {
      pan.value = startPan(size.value, field, zoom.value);
      started = true;
    }
    lastScroll = { x: window.scrollX, y: window.scrollY };

    effect(() => {
      stage.toggleAttribute('data-column', column.value);
    });
    effect(() => {
      stage.toggleAttribute('data-still', still.value);
      holdButton.setAttribute('aria-pressed', String(still.value));
    });
    effect(() => {
      const { x, y } = pan.value;
      stage.style.setProperty('--pan-x', `${x}px`);
      stage.style.setProperty('--pan-y', `${y}px`);
      stage.style.setProperty('--zoom', String(zoom.value / 100));
    });
    effect(() => {
      percent.textContent = `${zoom.value}%`;
      outButton.setAttribute('aria-disabled', String(zoom.value === zoomLimits.min));
      inButton.setAttribute('aria-disabled', String(zoom.value === zoomLimits.max));
    });
    items.forEach((item, index) => {
      effect(() => {
        const { x, y } = at(places, index).value;
        item.style.setProperty('--x', `${x}px`);
        item.style.setProperty('--y', `${y}px`);
        item.style.setProperty('--z', String(at(layers, index).value));
        item.toggleAttribute('data-held', held.value === index);
      });
      effect(() => {
        const seen =
          !column.value && inView(at(places, index).value, pan.value, zoom.value, size.value);
        item.toggleAttribute('data-view', seen);
      });
      const mark = at(marks, index);
      const scale = mapScale(field);
      effect(() => {
        const { x, y } = at(places, index).value;
        mark.style.left = `${x * scale}px`;
        mark.style.top = `${y * scale}px`;
        mark.style.width = `${cardSize.width * scale}px`;
        mark.style.height = `${cardSize.height * scale}px`;
        mark.toggleAttribute('data-held', held.value === index);
      });
    });
    effect(() => {
      const scale = mapScale(field);
      const by = scale / (zoom.value / 100);
      const height = field.height * scale;
      const left = Math.max(0, -pan.value.x * by);
      const topEdge = Math.max(0, -pan.value.y * by);
      frame.style.left = `${left}px`;
      frame.style.top = `${topEdge}px`;
      frame.style.width = `${Math.min(mapWidth - left, size.value.width * by)}px`;
      frame.style.height = `${Math.min(height - topEdge, size.value.height * by)}px`;
    });

    on(stage, 'pointerdown', down);
    on(stage, 'pointermove', move);
    on(stage, 'lostpointercapture', up);
    on(window, 'pointerup', lifted, { capture: true });
    on(window, 'pointercancel', lifted, { capture: true });
    on(window, 'keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape' && drag && drag.card !== null) release(true);
    });
    on(stage, 'wheel', wheel, { passive: false });
    on(stage, 'focusin', (event: FocusEvent) => focus(event, until));
    on(stage, 'scroll', () => {
      stage.scrollTop = 0;
      stage.scrollLeft = 0;
    });
    on(
      window,
      'scroll',
      () => {
        lastScroll = { x: window.scrollX, y: window.scrollY };
        dock();
      },
      { passive: true },
    );
    on(window, 'resize', layout);
    // a window that loses the focus may never hear the release.
    on(window, 'blur', () => {
      release();
      unpress();
    });
    on(window.matchMedia(coarseQuery), 'change', layout);
    grips.forEach((grip, index) =>
      on(grip, 'keydown', (event: KeyboardEvent) => key(event, index)),
    );
    on(holdButton, 'click', () => {
      still.value = !still.value;
      writePaused(still.value);
    });
    on(tidyButton, 'click', tidy);
    on(replayButton, 'click', replay);
    on(outButton, 'click', () => step(-1));
    on(inButton, 'click', () => step(1));
    on(allButton, 'click', () => copy.open('list'));
    dock();

    let seen: IntersectionObserver | undefined;
    if (column.value && typeof IntersectionObserver === 'function') {
      const watcher = new IntersectionObserver((entries) =>
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry) => {
            entry.target.setAttribute('data-seen', '');
            watcher.unobserve(entry.target);
          }),
      );
      seen = watcher;
      items.forEach((item) => {
        item.setAttribute('data-wait', '');
        watcher.observe(item);
      });
    }

    return () => {
      release();
      unpress();
      roots = new WeakSet();
      listening.abort();
      seen?.disconnect();
    };
  };

  return em.DeckStage({ shadow: false, mounted }, stage);
};
