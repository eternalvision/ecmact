import { trackAttached } from '@em/core/context';
import { bind, isReactive, read } from '@em/render/bindings';
import { fill, toNodes } from '@em/render/children';
import { ownSignal } from '@em/devtools/flag';
import { untracked } from '@em/signals/signals';
import type { Child, Getter } from '@em/types';
import { warn } from '@em/utils/warn';

/**
 * Options of `virtualList`: the height of a row, how many extra rows to keep, how to tell the items apart and
 * what to show when there are none.
 *
 * @template T - The type of an item.
 * @since 3.2.0
 */
export interface VirtualListOptions<T> {
  /** The height of every row in CSS pixels. The library does not measure rows and does not set their height. */
  rowHeight: number;
  /** How many rows to keep before and after the visible area. 5 by default. */
  overscan?: number;
  /**
   * Gives an item its key, which keeps its node while the row stays in the rendered range. Without it, strings
   * and numbers are their own key and anything else is keyed by its position in the whole list.
   *
   * @param item - The item.
   * @param index - Its position in the whole list.
   * @returns The key.
   */
  by?: (item: T, index: number) => string | number;
  /** What to show while the list has no items. */
  empty?: Child;
}

/** A rendered item: the item it was rendered for, and its node. */
interface Row {
  /** The item. */
  item: unknown;
  /** The node that `render` made for it. */
  node: HTMLElement;
}

/**
 * Reads the key of an item when `by` is not given.
 *
 * @param item - The item.
 * @param index - Its position.
 * @returns The item itself if it is a string or a number, the position otherwise.
 */
const defaultKey = (item: unknown, index: number) =>
  typeof item === 'string' || typeof item === 'number' ? item : index;

/**
 * Finds the elements that clip what is inside them: the ancestors of a node, shadow hosts included, whose
 * overflow is not visible, but not the page itself.
 *
 * @param node - The node to start from.
 * @returns The clipping elements, the nearest first.
 */
const clippers = (node: Node | null) => {
  const found: Element[] = [];
  const html = document.documentElement;
  // the viewport clips by itself: `html`, and `body` when `html` leaves its overflow to the viewport
  const viewport = [
    html,
    ...(getComputedStyle(html).overflowY === 'visible' ? [document.body] : []),
  ];
  for (; node; node = node.parentNode ?? (node as ShadowRoot).host) {
    if (
      node.nodeType === 1 &&
      !viewport.includes(node as HTMLElement) &&
      getComputedStyle(node as Element).overflowY !== 'visible'
    ) {
      found.push(node as Element);
    }
  }
  return found;
};

/**
 * Makes a spacer: an empty element that fits the parent of the rows, hidden from assistive technology.
 *
 * @param tag - The tag of the parent of the rows, or `undefined` where the parent is not an element.
 * @returns The spacer.
 */
const makeSpacer = (tag: string | undefined) => {
  const section = /^t(body|head|foot)$/.test(tag as string);
  const spacer = document.createElement(
    section ? 'tr' : /^(ul|ol|menu)$/.test(tag as string) ? 'li' : 'div',
  );
  spacer.setAttribute('aria-hidden', 'true');
  spacer.style.cssText = 'flex:none;list-style:none';
  if (section) {
    (spacer as HTMLTableRowElement).insertCell().style.cssText = 'padding:0;border:0';
  }
  return spacer;
};

/**
 * Renders a long list with only the rows that the user can see: the rows in the visible area of whatever
 * scrolls the list (the element, an ancestor or the window), and `overscan` rows before and after it. Two
 * spacers hold the height of the other rows, so the list scrolls as if every row were there. Every row must be
 * `rowHeight` tall. Put the result among the children of the element that holds the rows.
 *
 * Limits: the spacers fit the parent (`tr`, `li` or `div`) once the list is in the document; before that they
 * are `div`. A list inside a slot of a component renders more rows than needed, because the element that
 * scrolls the slot is not found. A list that is removed by hand (`remove()`, `replaceChildren()`) and not
 * with its component or a `show` is not paused: it releases its listeners at the next event and is not
 * resumed by putting it back.
 *
 * @example
 * const rows = signal(Array.from({ length: 10_000 }, (_, id) => ({ id })));
 * const list = tags.div(
 *   { style: { height: '300px', overflow: 'auto' } },
 *   virtualList(rows, (row) => tags.div({ style: { height: '30px' } }, row.id), { rowHeight: 30 }),
 * );
 *
 * @template T - The type of an item.
 * @param items - The items, or a signal or a function that returns them. An array that is changed in place is
 * not noticed: make a new array.
 * @param render - Makes the element of a row. It gets the item and its position in the whole list at the time
 * the row is rendered.
 * @param options - `rowHeight` (required), `overscan`, `by` and `empty`.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export const virtualList = <T>(
  items: readonly T[] | Getter<readonly T[]>,
  render: (item: T, index: number) => HTMLElement,
  { rowHeight, overscan = 5, by = defaultKey, empty }: VirtualListOptions<T>,
): DocumentFragment => {
  const fragment = document.createDocumentFragment();
  const start = document.createComment('');
  const end = document.createComment('');
  const fallback = toNodes(empty);
  let list: readonly T[] = [];
  let rows = new Map<unknown, Row>();
  let top = 0;
  let bottom = rowHeight;
  let spacers: HTMLElement[] = [];
  let kind: string | undefined = '';
  let frame = 0;
  let release: () => void;
  const tick = ownSignal(0);
  fragment.append(start, end);

  /** Puts the rows of the rendered range between the two markers, with the spacers that hold the rest. */
  const update = () => {
    untracked(() => {
      const count = list.length;
      const tag = (start.parentNode as Element).localName;
      if (tag !== kind) {
        kind = tag;
        spacers = [makeSpacer(tag), makeSpacer(tag)];
      }
      const last = Math.max(0, Math.min(count, Math.ceil(bottom / rowHeight) + overscan));
      const first = Math.min(last, Math.max(0, Math.floor(top / rowHeight) - overscan));
      const next = new Map<unknown, Row>();
      for (let index = first; index < last; index++) {
        const item = list[index];
        let key: unknown = by(item, index);
        if (next.has(key)) {
          warn(`duplicate key "${String(key)}" in virtualList`);
          key = Symbol();
        }
        const previous = rows.get(key);
        next.set(
          key,
          previous && Object.is(previous.item, item)
            ? previous
            : { item, node: render(item, index) },
        );
      }
      rows = next;
      [first, count - last].forEach((rest, index) => {
        spacers[index].style.height = `${rest * rowHeight}px`;
      });
      fill(
        start,
        end,
        count === 0
          ? fallback
          : [spacers[0], ...Array.from(next.values(), (row) => row.node), spacers[1]],
      );
    });
  };

  /** Asks for a measure of the visible area in the next animation frame, once for any number of events. */
  const schedule = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (!start.isConnected) return release();
      const origin = spacers[0].getBoundingClientRect();
      let low = 0;
      let high = innerHeight;
      clippers(start.parentNode).forEach((clip) => {
        const box = clip.getBoundingClientRect();
        low = Math.max(low, box.top);
        high = Math.min(high, box.bottom);
      });
      const seen = origin.width || origin.height;
      top = seen ? low - origin.top : 0;
      bottom = seen ? high - origin.top : rowHeight;
      tick.value++;
    });
  };

  bind(start, () => {
    list = isReactive(items) ? read(items) : items;
    if (start.isConnected) schedule();
    tick.value = tick.peek() + 1;
  });

  bind(start, () => {
    void tick.value;
    update();
  });

  bind(start, () => {
    if (!start.isConnected) return trackAttached();
    const roots: EventTarget[] = [];
    for (let root = start.getRootNode(); ; root = (root as ShadowRoot).host.getRootNode()) {
      roots.push(root);
      if (!(root as ShadowRoot).host) break;
    }
    const observer = new ResizeObserver(schedule);
    const parent = start.parentNode as ShadowRoot;
    [parent.host ?? parent, ...clippers(parent)].forEach((element) => observer.observe(element));
    roots.forEach((root) => root.addEventListener('scroll', schedule, true));
    addEventListener('resize', schedule);
    schedule();
    /** Stops listening and observing, and drops the frame that is waiting. */
    release = () => {
      observer.disconnect();
      roots.forEach((root) => root.removeEventListener('scroll', schedule, true));
      removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      frame = 0;
    };
    return release;
  });

  return fragment;
};
