/** What the address of the page names (S02). */
export interface Address {
  /** The value after `#code=`, as it stands, or `undefined` when the address has none. */
  code: string | undefined;
  /** The id after `?example=`, or `undefined` when it is absent or empty. */
  example: string | undefined;
}

/**
 * Reads what the address names: a share link and an example (S02).
 *
 * @param win - The window of the shell.
 * @returns The two names; nothing is decoded.
 */
export const readAddress = (win: Window): Address => ({
  code: new URLSearchParams(win.location.hash.slice(1)).get('code') ?? undefined,
  example: new URLSearchParams(win.location.search).get('example') || undefined,
});

/**
 * Makes the link of a value: the address of the page without `?example`, with the value after `#code=`. The other
 * parts stay, so the language the sharer chose travels with the link.
 *
 * @param win - The window of the shell.
 * @param value - The value of `encode` (`v1.…`).
 * @returns The link.
 */
export const shareLink = (win: Window, value: string): string => {
  const url = new URL(win.location.href);
  url.searchParams.delete('example');
  url.hash = `code=${value}`;
  return url.href;
};

/**
 * Puts a link in the address with `history.replaceState` (S01); the page does not reload.
 *
 * @param win - The window of the shell.
 * @param link - The link of `shareLink`.
 */
export const showLink = (win: Window, link: string): void => {
  win.history.replaceState(win.history.state, '', link);
};

/**
 * Drops `#code` and `?example` from the address, because the code in the editor is no longer what they name (S06).
 * Nothing is written when neither is there.
 *
 * @param win - The window of the shell.
 * @returns Whether the address changed.
 */
export const dropSource = (win: Window): boolean => {
  const url = new URL(win.location.href);
  const named = url.searchParams.has('example');
  const shared = new URLSearchParams(url.hash.slice(1)).has('code');
  if (!named && !shared) return false;
  url.searchParams.delete('example');
  url.hash = '';
  win.history.replaceState(win.history.state, '', url);
  return true;
};
