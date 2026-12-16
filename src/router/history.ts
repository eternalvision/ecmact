import type { RouterLocation } from '@em/router/router';

/**
 * What the router does with the address and the entries of the history. One implementation per mode; the router
 * and the scroll restoration use nothing else, so a mode is a place to keep the location.
 */
export interface RouterHistory {
  /**
   * Reads the location the history is on.
   *
   * @returns The path (without the base), the query and the hash.
   */
  read(): RouterLocation;
  /**
   * Tells where the history is on, in the form that `write` takes.
   *
   * @returns The base, the path, the query and the hash as one string.
   */
  address(): string;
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
 * Makes the history of the browser: the address of the page and its entries, through the History API.
 *
 * @param base - The base path without a trailing slash, or an empty string.
 * @returns The history.
 */
export const browserHistory = (base: string): RouterHistory => ({
  /**
   * Reads the location of the page.
   *
   * @returns The path, query and hash.
   */
  read: () => toLocation(window.location, base),
  /**
   * Tells the address of the page.
   *
   * @returns The pathname, the search and the hash.
   */
  address: () => window.location.pathname + window.location.search + window.location.hash,
  /**
   * Adds or replaces an entry.
   *
   * @param replace - `true` to replace.
   * @param state - The state of the entry.
   * @param address - The new address.
   */
  write: (replace, state, address) => {
    window.history[replace ? 'replaceState' : 'pushState'](state, '', address);
  },
  /**
   * Overwrites the address and the state of the entry the browser is on.
   *
   * @param state - The state of the entry.
   * @param address - The address.
   */
  restore: (state, address) => {
    window.history.replaceState(state, '', address);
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
   * Makes the `href` of a link.
   *
   * @param to - The target.
   * @returns The same text.
   */
  href: (to) => to,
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
});
