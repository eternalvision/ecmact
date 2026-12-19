import { createStore, type PersistStorage, type StorageValue } from 'ecmact';

/** How the colors are chosen: by the system, or fixed. */
export type ThemeMode = 'system' | 'light' | 'dark';

const order: ThemeMode[] = ['system', 'light', 'dark'];

/** The page colour of each theme: the `theme-color` of the browser bar follows the theme in use. */
export const themeColors = { dark: '#0d0b09', light: '#f3f1ee' } as const;

/**
 * Tells whether a stored value is one of the three modes.
 *
 * @param value - Anything read from the storage.
 * @returns `true` for a mode.
 */
const isMode = (value: unknown): value is ThemeMode => order.includes(value as ThemeMode);

/** The record that the theme keeps in the storage. */
type Persisted = StorageValue<{ mode: ThemeMode }>;

/**
 * Reads the record of the theme. A blocked storage, a missing record and text that is not JSON all read as no
 * record.
 *
 * @param name - The key.
 * @returns The record, or `null`.
 */
const readRecord = (name: string) => {
  try {
    const text = localStorage.getItem(name);
    return text === null ? null : (JSON.parse(text) as Persisted | null);
  } catch {
    return null;
  }
};

/**
 * Writes the record of the theme. A blocked storage ignores it, so the choice lasts for this visit only.
 *
 * @param name - The key.
 * @param value - The record.
 */
const writeRecord = (name: string, value: Persisted) => {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // The choice lasts for this visit only.
  }
};

/**
 * Removes the record of the theme. A blocked storage has nothing to remove.
 *
 * @param name - The key.
 */
const removeRecord = (name: string) => {
  try {
    localStorage.removeItem(name);
  } catch {
    // Nothing to remove from a storage that cannot be reached.
  }
};

/** A storage that never throws, so the control still works for the visit. */
const storage: PersistStorage<{ mode: ThemeMode }> = {
  getItem: readRecord,
  setItem: writeRecord,
  removeItem: removeRecord,
};

/**
 * Merges the stored state into the state of the store. An unknown or broken stored value counts as "system".
 *
 * @param persisted - What the storage held.
 * @param current - The state of the store, with its actions.
 * @returns The state to use.
 */
const mergeMode = <T extends { mode: ThemeMode }>(persisted: unknown, current: T): T => {
  const mode = (persisted as { mode?: unknown } | null)?.mode;
  return { ...current, mode: isMode(mode) ? mode : 'system' };
};

/** The theme of the site, kept in `localStorage` so that the choice survives a reload. */
export const themeStore = createStore(
  { mode: 'system' as ThemeMode },
  (set) => ({
    /**
     * Moves to the next mode.
     */
    cycle: () => {
      set((state) => ({
        mode: order[(order.indexOf(state.mode) + 1) % order.length] as ThemeMode,
      }));
    },
  }),
  {
    persist: {
      name: 'ecmact-site-theme',
      storage,
      merge: mergeMode,
    },
  },
);

/**
 * Puts the mode on the document: the stylesheet reads `data-theme`, and without it follows the system. The
 * `theme-color` metas follow too: a chosen theme sets both to its colour, and the system gives each back the
 * colour of its media.
 *
 * @param mode - The mode.
 */
export const applyTheme = (mode: ThemeMode) => {
  if (mode === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = mode;
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    const own = meta.getAttribute('media')?.includes('light') ? 'light' : 'dark';
    meta.setAttribute('content', themeColors[mode === 'system' ? own : mode]);
  });
};

/**
 * Keeps the document in step with the theme store, starting now.
 *
 * @returns A function that stops it.
 */
export const watchTheme = () =>
  themeStore.watch((state) => state.mode, applyTheme, { fireImmediately: true });
