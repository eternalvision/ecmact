import type { RouterLocation } from '@em/router/router';

/**
 * What the router does with the address and the entries of the history. One implementation per mode; the router
 * and the scroll restoration use nothing else, so a mode is a place to keep the location.
 */
export interface RouterHistory {
  /**
   * Reads the location the history is on.
   *
   * @returns The path (without the base), the query and the hash; nothing where the address holds no route.
   */
  read(): RouterLocation | undefined;
  /**
   * Tells where the history is on, in the form that `write` takes.
   *
   * @returns The base, the path, the query and the hash as one string.
   */
  address(): string;
  /**
   * Resolves a target against the address the application is on: a relative target (`?tab=b`, `#top`, `x`) is read
   * from the location of the router, and not from the address of the document, where the mode keeps it elsewhere.
   * In the hash mode this also holds while the fragment is no route.
   *
   * @param to - The target: a path with the base, a relative reference or a URL.
   * @returns The absolute URL. For a page URL that holds the location of the router, its path, query and hash are those of the router.
   */
  resolve(to: string): string;
  /**
   * Writes the entry of a navigation.
   *
   * @param replace - `true` to replace the current entry, `false` to add one.
   * @param state - The state of the entry.
   * @param address - The base, the path, the query and the hash as one string.
   */
  write(replace: boolean, state: unknown, address: string): void;
  /**
   * Puts the old location back after a back or forward that a guard cancelled.
   *
   * @param state - The state of the entry.
   * @param address - The base, the path, the query and the hash of the location that stays.
   */
  restore(state: unknown, address: string): void;
  /**
   * Reads the state of the current entry.
   *
   * @returns The state.
   */
  state(): unknown;
  /**
   * Replaces the state of the current entry and keeps its address.
   *
   * @param state - The new state.
   */
  setState(state: unknown): void;
  /**
   * Makes the `href` of a link.
   *
   * @param to - The base and the target of the link, or a URL.
   * @returns The `href` that opens the same place.
   */
  href(to: string): string;
  /**
   * Goes one entry back.
   */
  back(): void;
  /**
   * Goes one entry forward.
   */
  forward(): void;
  /**
   * Follows back and forward, a change of the address by hand and a link to another entry.
   *
   * @param handler - Called after the history has moved.
   * @returns The function that stops following.
   */
  listen(handler: () => void): () => void;
}

/**
 * Removes the base path from a pathname. Paths outside the base are returned as they are.
 *
 * @param pathname - The pathname of a URL.
 * @param base - The base path without a trailing slash, or an empty string.
 * @returns The pathname relative to the base, `/` for the base itself.
 */
const stripBase = (pathname: string, base: string) =>
  base !== '' && (pathname === base || pathname.startsWith(`${base}/`))
    ? pathname.slice(base.length) || '/'
    : pathname;

/**
 * Reads the path, query and hash of a URL, relative to the base.
 *
 * @param url - The URL or `window.location`.
 * @param base - The base path without a trailing slash, or an empty string.
 * @returns The path, query and hash.
 */
export const toLocation = (
  url: { pathname: string; search: string; hash: string },
  base: string,
): RouterLocation => ({
  path: stripBase(url.pathname, base),
  query: new URLSearchParams(url.search),
  hash: url.hash,
});

/**
 * Reads the location of an address that is not a URL of the page: a fragment or an entry of the memory.
 *
 * @param address - The path, the query and the hash, starting with `/`.
 * @returns The path, query and hash.
 */
const parse = (address: string) => toLocation(new URL(`http://app${address}`), '');

/**
 * Makes an address safe to resolve against a URL: one that starts with two slashes, or a slash and a backslash,
 * would name a host there, so a fragment such as `#//example.com` could move the target to another origin.
 *
 * @param address - The path, the query and the hash, starting with `/`.
 * @returns A reference that is read as a path, the same text for every other address.
 */
const asPath = (address: string) => address.replace(/^(?=\/[/\\])/, '/.');

/**
 * Resolves a target against the location of the router, which a mode keeps apart from the address of the document.
 *
 * @param to - The target.
 * @param address - The path, the query and the hash of the router's location.
 * @returns The absolute URL.
 */
const resolveIn = (to: string, address: string) =>
  new URL(to, new URL(asPath(address), window.location.href)).href;

/**
 * Makes a history that keeps its location in the address of the page, with the History API.
 *
 * @param base - The base path without a trailing slash, or an empty string.
 * @param prefix - What goes before the address that is written: nothing for the pathname, `#` for the fragment.
 * @returns The history.
 */
const windowHistory = (base: string, prefix: '' | '#'): RouterHistory => {
  /** The route the hash mode read or wrote last: relative targets start from it while the fragment is no route. */
  let last = '/';
  /**
   * Tells the route the fragment holds, and keeps it.
   *
   * @returns The path, the query and the hash; nothing for a fragment that is not a path.
   */
  const route = () => {
    const fragment = window.location.hash.slice(1);
    if (fragment !== '' && !fragment.startsWith('/')) return undefined;
    last = fragment || '/';
    return last;
  };
  /**
   * Resolves a target against the address of the page, or against the fragment, where the location is one. Where
   * the fragment is no route, the route read or written last stands for it.
   *
   * @param to - The target.
   * @returns The absolute URL; the URL of the page itself is read as the fragment it holds.
   */
  const resolve = (to: string) => {
    if (!prefix) return new URL(to, window.location.href).href;
    const url = new URL(resolveIn(to, route() ?? last));
    const fragment = url.hash.slice(1);
    return url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      fragment.startsWith('/')
      ? new URL(asPath(fragment), url).href
      : url.href;
  };
  return {
    /**
     * Reads the location of the page: the pathname with the search and the hash, or the fragment.
     *
     * @returns The path, query and hash; nothing for a fragment that is not a path.
     */
    read: () => {
      if (!prefix) return toLocation(window.location, base);
      const address = route();
      return address === undefined ? undefined : parse(address);
    },
    /**
     * Tells the address of the page.
     *
     * @returns The pathname, the search and the hash, or the fragment.
     */
    address: () =>
      prefix
        ? window.location.hash.slice(1) || '/'
        : window.location.pathname + window.location.search + window.location.hash,
    resolve,
    /**
     * Adds or replaces an entry.
     *
     * @param replace - `true` to replace.
     * @param state - The state of the entry.
     * @param address - The new address.
     */
    write: (replace, state, address) => {
      window.history[replace ? 'replaceState' : 'pushState'](state, '', prefix + address);
      last = address;
    },
    /**
     * Overwrites the address and the state of the entry the browser is on.
     *
     * @param state - The state of the entry.
     * @param address - The address.
     */
    restore: (state, address) => {
      window.history.replaceState(state, '', prefix + address);
      last = address;
    },
    /**
     * Reads the state of the entry.
     *
     * @returns The state.
     */
    state: () => window.history.state as unknown,
    /**
     * Replaces the state of the entry.
     *
     * @param state - The new state.
     */
    setState: (state) => {
      window.history.replaceState(state, '');
    },
    /**
     * Makes the `href` of a link: a path or a relative target of the application becomes a fragment where the location is one.
     *
     * @param to - The target.
     * @returns The `href`.
     */
    href: (to) => {
      if (!prefix || /^(\/\/|[a-z][a-z\d+.-]*:)/i.test(to)) return to;
      const { pathname, search, hash } = new URL(resolve(to));
      return prefix + pathname + search + hash;
    },
    /**
     * Goes one entry back.
     */
    back: () => {
      window.history.back();
    },
    /**
     * Goes one entry forward.
     */
    forward: () => {
      window.history.forward();
    },
    /**
     * Listens to `popstate`.
     *
     * @param handler - Called on every `popstate`.
     * @returns The function that removes the listener.
     */
    listen: (handler) => {
      window.addEventListener('popstate', handler);
      return () => window.removeEventListener('popstate', handler);
    },
  };
};

/**
 * Makes the history of the browser: the address of the page and its entries, through the History API.
 *
 * @param base - The base path without a trailing slash, or an empty string.
 * @returns The history.
 */
export const browserHistory = (base: string): RouterHistory => windowHistory(base, '');

/**
 * Makes a history that lives inside the router: a list of entries that starts with the root, and no use of the
 * address, the History API or the `popstate` event.
 *
 * @returns The history.
 */
const memoryHistory = (): RouterHistory => {
  const entries: { address: string; state: unknown }[] = [{ address: '/', state: null }];
  let index = 0;
  let before = 0;
  let handler: (() => void) | undefined;

  /**
   * Moves along the list and tells the router, unless the move would leave the list.
   *
   * @param step - `-1` for back, `1` for forward.
   */
  const move = (step: number) => {
    if (index + step < 0 || index + step >= entries.length) return;
    before = index;
    index += step;
    handler?.();
  };

  return {
    /**
     * Reads the entry the position is on.
     *
     * @returns The path, query and hash.
     */
    read: () => parse(entries[index].address),
    /**
     * Tells the address of the entry.
     *
     * @returns The path, the query and the hash.
     */
    address: () => entries[index].address,
    /**
     * Resolves a target against the entry the position is on.
     *
     * @param to - The target.
     * @returns The absolute URL.
     */
    resolve: (to) => resolveIn(to, entries[index].address),
    /**
     * Adds an entry after the current one, and drops the entries after it, or replaces the current one.
     *
     * @param replace - `true` to replace.
     * @param state - The state of the entry.
     * @param address - The new address.
     */
    write: (replace, state, address) => {
      entries.splice(replace ? index : ++index, replace ? 1 : entries.length, { address, state });
    },
    /**
     * Moves the position back to where it was before the traversal that a guard cancelled.
     */
    restore: () => {
      index = before;
    },
    /**
     * Reads the state of the entry.
     *
     * @returns The state.
     */
    state: () => entries[index].state,
    /**
     * Replaces the state of the entry.
     *
     * @param state - The new state.
     */
    setState: (state) => {
      entries[index].state = state;
    },
    /**
     * Makes the `href` of a link: the path of the application.
     *
     * @param to - The target.
     * @returns The same text.
     */
    href: (to) => to,
    /**
     * Goes one entry back, and does nothing at the first one.
     */
    back: () => {
      move(-1);
    },
    /**
     * Goes one entry forward, and does nothing at the last one.
     */
    forward: () => {
      move(1);
    },
    /**
     * Follows back and forward.
     *
     * @param next - Called after the position has moved.
     * @returns The function that stops following.
     */
    listen: (next) => {
      handler = next;
      return () => {
        handler = undefined;
      };
    },
  };
};

/**
 * Makes the history of a mode.
 *
 * @param mode - `browser` for the pathname of the page, `hash` for its fragment, `memory` for a list inside the router.
 * @param base - The base path without a trailing slash, or an empty string; the other modes have none.
 * @returns The history.
 */
export const createHistory = (mode: 'browser' | 'hash' | 'memory', base: string): RouterHistory =>
  mode === 'memory' ? memoryHistory() : windowHistory(base, mode === 'hash' ? '#' : '');
