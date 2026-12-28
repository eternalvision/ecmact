/** The two places of the browser the overlay keeps values in (DO13). */
export type Area = 'local' | 'session';

/** The keys the overlay keeps, under its prefix (7.5 of the specification). */
export type Key = 'corner' | 'theme' | 'hidden' | 'reload' | 'panel';

/** What keeps the values of the overlay. It never throws: a refused storage leaves the value in memory. */
export interface Kept {
  /** The value of a key, or `null`. */
  get(area: Area, key: Key): string | null;
  /** Keeps a value. */
  set(area: Area, key: Key, value: string): void;
  /** Forgets a value. */
  remove(area: Area, key: Key): void;
}

/** What holds the two storages: the window. Reading either may throw. */
export interface Storages {
  /** Kept over restarts of the browser. */
  readonly localStorage: Storage;
  /** Kept over reloads of the tab. */
  readonly sessionStorage: Storage;
}

const prefix = 'ecmact:devtools:';

/**
 * The storage of the overlay.
 *
 * @param view - The window.
 * @returns The storage.
 */
export const createStorage = (view: Storages): Kept => {
  /** What the browser did not take. */
  const memory = new Map<string, string>();

  /**
   * Works on the storage of an area, when the browser allows it.
   *
   * @param area - The area.
   * @param work - What to do.
   * @returns What the work gave, or `undefined` when the storage is refused.
   */
  const attempt = <T>(area: Area, work: (storage: Storage) => T): T | undefined => {
    try {
      return work(area === 'local' ? view.localStorage : view.sessionStorage);
    } catch {
      return undefined;
    }
  };

  return {
    /**
     * Reads a value: from memory when the browser did not take it.
     *
     * @param area - The area.
     * @param key - The key.
     * @returns The value, or `null`.
     */
    get: (area, key) =>
      memory.get(`${area}:${key}`) ??
      attempt(area, (storage) => storage.getItem(prefix + key)) ??
      null,
    /**
     * Keeps a value, in memory when the storage is refused.
     *
     * @param area - The area.
     * @param key - The key.
     * @param value - The value.
     */
    set(area, key, value) {
      const done = attempt(area, (storage) => {
        storage.setItem(prefix + key, value);
        return true;
      });
      if (done) memory.delete(`${area}:${key}`);
      else memory.set(`${area}:${key}`, value);
    },
    /**
     * Forgets a value in both places.
     *
     * @param area - The area.
     * @param key - The key.
     */
    remove(area, key) {
      memory.delete(`${area}:${key}`);
      attempt(area, (storage) => storage.removeItem(prefix + key));
    },
  };
};
