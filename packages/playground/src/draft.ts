/** The key under which the shell keeps the draft in its own `localStorage` (D174, S06). */
export const draftKey = 'ecmact-play:draft';

/** How long the typing must pause before the draft is written, in milliseconds (PG13). */
export const draftPause = 500;

/** The draft of the code, in the storage of the shell. */
export interface Draft {
  /** Reads the draft; `undefined` when there is none or the storage cannot be read. */
  read: () => string | undefined;
  /** Writes the draft; a storage that refuses is not an error of the page. */
  write: (code: string) => void;
  /** Removes the draft. */
  clear: () => void;
}

/**
 * Opens the draft of a window. It is one slot, written as plain text; the frame of a run has another origin and
 * cannot reach it (H03).
 *
 * @param win - The window of the shell.
 * @returns The draft.
 */
export const createDraft = (win: Window): Draft => ({
  /** @returns The code, or `undefined`. */
  read: () => {
    try {
      return win.localStorage.getItem(draftKey) ?? undefined;
    } catch {
      return undefined;
    }
  },
  /** @param code - The code to keep. */
  write: (code) => {
    try {
      win.localStorage.setItem(draftKey, code);
    } catch {
      // the draft then lasts until the page closes, which is not at all
    }
  },
  /** Removes it. */
  clear: () => {
    try {
      win.localStorage.removeItem(draftKey);
    } catch {
      // nothing to remove from a storage that cannot be read
    }
  },
});
