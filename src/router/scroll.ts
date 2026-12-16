import { browserHistory, type RouterHistory } from '@em/router/history';
import { pageDocument, pageSessionStorage } from '@em/utils/env';

/** A position of the window: the horizontal and the vertical offset. */
export type Position = [x: number, y: number];

/** What the router needs for scroll restoration. It exists only while the option is on. */
export interface Scroller {
  /**
   * Takes over the entry the history is on: sets the mode of scroll restoration, gives the entry a key when it has
   * none, and tells where the window belongs. An entry whose state is not a plain object is left alone.
   *
   * @param back - `true` after back or forward, where an entry with a key and no position goes to the top.
   * @returns The position to restore, or `undefined` when nothing is to be scrolled.
   */
  enter(back: boolean): Position | undefined;
  /**
   * Makes the key of an entry the router is about to write, and makes it the current one.
   *
   * @returns The state to write: an object with the key.
   */
  fresh(): { ecmact: string };
  /**
   * Remembers where the window was when the current entry is left, or forgets the entry when it is replaced.
   *
   * @param replaced - `true` when the entry is replaced by the next one.
   * @param exact - `true` to read the window, `false` to use the position last seen by a scroll event, which is
   * what the entry had before the browser followed an anchor.
   */
  leave(replaced: boolean, exact: boolean): void;
  /**
   * Scrolls the window, and notes the position it reached.
   *
   * @param target - A position, or the hash of the URL: the element with that id is scrolled into view.
   */
  place(target: Position | string): void;
  /**
   * Notes the position of the window after the router has scrolled it.
   */
  mark(): void;
  /**
   * Removes the listeners and puts the mode of scroll restoration back.
   */
  dispose(): void;
}

/** How many entries are remembered. */
const limit = 100;
/** Makes the keys of the routers of one page unique, also when they are made in one millisecond. */
let counter = 0;
/** The positions of the entries left, for every router of the page: an entry belongs to the page, not to a router. */
const positions = new Map<string, Position>();
/** The key of the entry the page is on, for every router of the page, so that a router that did not write it still knows it. */
let key: string | undefined;

/**
 * Tells whether the state of an entry can carry the key: `null`, or an object that nobody has given a class to.
 *
 * @param state - The state of a history entry.
 * @returns `true` for `null` and a plain object.
 */
const isPlain = (state: unknown): state is Record<string, unknown> | null =>
  state === null ||
  (typeof state === 'object' && Object.getPrototypeOf(state) === Object.prototype);

/**
 * Finds the element a hash points to.
 *
 * @param hash - The hash of a URL, with the `#`.
 * @returns The element with the percent-decoded text as its id, or nothing.
 */
const target = (hash: string) => {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // a malformed escape: look for the text as it is
  }
  return pageDocument()?.getElementById(id);
};

/**
 * Creates the scroll restoration of one router: keys in `history.state`, the positions of the entries left, and the
 * session storage that keeps them over a reload.
 *
 * @param base - The base of the router, which names the storage key, so that routers with other bases do not share.
 * @param entries - Where the key of an entry is read and written: the history of the router. Defaults to the one of the browser.
 * @returns The scroller.
 */
export const createScroller = (
  base: string,
  entries: RouterHistory = browserHistory(base),
): Scroller => {
  const storage = pageSessionStorage();
  const name = `ecmact:scroll:${base}`;
  const earlier = history.scrollRestoration;
  const mine = new Set<string>();
  try {
    const saved = JSON.parse(storage?.getItem(name) ?? '[]') as [string, number, number][];
    for (const [id, x, y] of saved) {
      positions.set(id, [x, y]);
      mine.add(id);
    }
  } catch {
    // the storage is missing, throws, or holds something else: the positions live in memory
  }
  /**
   * Reads the position of the window.
   *
   * @returns The position.
   */
  const read = (): Position => [window.scrollX, window.scrollY];
  let seen = read();

  /**
   * Gives the router a key for the entry it writes.
   *
   * @returns The new key.
   */
  const renew = () => {
    key = `${Date.now().toString(36)}-${(counter++).toString(36)}`;
    mine.add(key);
    return key;
  };

  /**
   * Remembers or forgets the position of the current entry.
   *
   * @param replaced - `true` to forget it.
   * @param exact - `true` to read the window.
   */
  const leave = (replaced: boolean, exact: boolean) => {
    // after a traversal another router of the page may already have taken the new entry: the key is then not the one left
    if (!key || (!exact && key === (entries.state() as { ecmact?: string } | null)?.ecmact)) return;
    mine.add(key);
    positions.delete(key);
    if (replaced) return;
    positions.set(key, exact ? read() : seen);
    if (positions.size > limit) positions.delete(positions.keys().next().value as string);
  };

  /**
   * Notes the position the window has now.
   */
  const mark = () => {
    seen = read();
  };

  /**
   * Remembers the current entry and writes the positions to the session storage.
   */
  const hide = () => {
    leave(false, true);
    try {
      storage?.setItem(
        name,
        JSON.stringify(
          Array.from(positions)
            .filter(([id]) => mine.has(id))
            .map(([id, [x, y]]) => [id, x, y] as const),
        ),
      );
    } catch {
      // the storage throws: the positions stay in memory
    }
  };

  window.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('pagehide', hide);

  return {
    /**
     * Takes over the entry the history is on.
     *
     * @param back - `true` after back or forward.
     * @returns The position to restore, if any.
     */
    enter: (back) => {
      const state = entries.state();
      key = undefined;
      if (!isPlain(state)) return undefined;
      history.scrollRestoration = 'manual';
      const had = state?.ecmact;
      if (typeof had !== 'string') {
        entries.setState({ ...state, ecmact: renew() });
        return undefined;
      }
      key = had;
      mine.add(had);
      return positions.get(had) ?? (back ? [0, 0] : undefined);
    },
    /**
     * Makes the state of an entry the router writes.
     *
     * @returns The state with a new key.
     */
    fresh: () => ({ ecmact: renew() }),
    leave,
    /**
     * Scrolls the window or an element of the page into view.
     *
     * @param to - A position, or a hash.
     */
    place: (to) => {
      if (typeof to === 'string') target(to)?.scrollIntoView();
      else window.scrollTo(to[0], to[1]);
      mark();
    },
    mark,
    /**
     * Removes the listeners and puts the mode back.
     */
    dispose: () => {
      window.removeEventListener('scroll', mark);
      window.removeEventListener('pagehide', hide);
      history.scrollRestoration = earlier;
    },
  };
};
