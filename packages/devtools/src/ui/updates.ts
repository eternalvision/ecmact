import type { Kept } from '@dev/shared/storage';

/** What the indicator knows of the hot updates (I04). */
export interface UpdateState {
  /** An update is in flight. */
  updating: boolean;
  /** An update just arrived: how many modules it replaced, unless the page was reloaded. */
  updated?: { count?: number };
}

/** The part of a payload of the client the indicator reads. */
interface Payload {
  /** The modules of a hot update. */
  updates?: unknown[];
  /** The page a full reload is for. */
  path?: string;
}

/** The part of `/@vite/client` the indicator uses: the context Vite gives every module for `import.meta.hot`. */
interface Client {
  /** Makes the context of one owner. */
  createHotContext(owner: string): {
    on(event: string, listener: (payload: Payload) => void): void;
  };
}

/** How long "updated" shows. */
const shown = 1500;
/** Vite says an update arrived also when it failed, and the error right after: "updated" waits for that. */
const settled = 50;

/**
 * The address of the client of Vite: it lies where the services lie, under the `base` of the dev server.
 *
 * @param script - The address of this script.
 * @returns The address of `/@vite/client`.
 */
export const clientAddress = (script: string): string =>
  script.replace(/__ecmact-devtools\/.*$/, '@vite/client');

/**
 * Whether a full reload is for this page: the client of Vite reloads only for its own page or for every page.
 *
 * @param path - The path of the payload.
 * @param address - The address of the client, which starts with the `base`.
 * @param page - The path of the page.
 * @returns Whether the page reloads.
 */
const reloads = (path: string | undefined, address: string, page: string): boolean => {
  if (!path?.endsWith('.html')) return true;
  const target = new URL(address).pathname.replace(/@vite\/client$/, '') + path.slice(1);
  const here = decodeURI(page);
  return (
    here === target ||
    path === '/index.html' ||
    (here.endsWith('/') && `${here}index.html` === target)
  );
};

/**
 * Follows the hot updates through the client of Vite and tells the indicator what to show.
 *
 * @param options - The address of the client, how to load it, the storage that carries a full reload over, the path of
 *   the page and what takes the states.
 * @returns A promise that never rejects: without the client the indicator stays at rest.
 */
export const watchUpdates = async ({
  address,
  load,
  storage,
  path,
  set,
}: {
  address: string;
  load: (address: string) => Promise<unknown>;
  storage: Kept;
  path: () => string;
  set: (state: UpdateState) => void;
}): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Shows "updated" for a while.
   *
   * @param updated - What the update says.
   */
  const announce = (updated: { count?: number }): void => {
    clearTimeout(timer);
    set({ updating: false, updated });
    timer = setTimeout(() => set({ updating: false }), shown);
  };

  if (storage.get('session', 'reload') !== null) {
    storage.remove('session', 'reload');
    // after the indicator is on the page, so the live region is there before it gets its words
    timer = setTimeout(() => announce({}), settled);
  }

  try {
    const { createHotContext } = (await load(address)) as Client;
    const hot = createHotContext('/__ecmact-devtools/ui');
    hot.on('vite:beforeUpdate', () => {
      clearTimeout(timer);
      // the client may reload by itself here, when its error overlay was open
      storage.set('session', 'reload', '1');
      set({ updating: true });
    });
    hot.on('vite:afterUpdate', ({ updates }) => {
      clearTimeout(timer);
      storage.remove('session', 'reload');
      timer = setTimeout(() => announce({ count: updates?.length }), settled);
    });
    hot.on('vite:beforeFullReload', ({ path: target }) => {
      if (!reloads(target, address, path())) return;
      clearTimeout(timer);
      storage.set('session', 'reload', '1');
      set({ updating: true });
    });
    hot.on('vite:error', () => {
      clearTimeout(timer);
      storage.remove('session', 'reload');
      set({ updating: false });
    });
  } catch {
    // the client could not be loaded, so there are no updates to show
  }
};
