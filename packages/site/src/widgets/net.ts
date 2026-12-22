import { signal, type Signal } from 'ecmact';

/**
 * The origins that a widget of the site may contact (N01): the four network widgets of today, the two services of the new set (PL18), the status page of the `uptime-bar` of the gallery (D221), and nothing else. This is the
 * one place in `src/widgets` that names an address of another origin; a test keeps every other file free of one.
 */
export const origins = {
  /** The candles of the market chart. */
  market: 'https://api.exchange.coinbase.com',
  /** The posts of the social feed. */
  feed: 'https://public.api.bsky.app',
  /** The pictures that the posts of the social feed name. */
  pictures: 'https://cdn.bsky.app',
  /** The page `/embed` of the player of "now playing". */
  player: 'https://spotify-widget.eternalvision.cc',
  /** The one sample file of the video. */
  film: 'https://interactive-examples.mdn.mozilla.net',
  /** The stars and the weekly commits of `repo-pulse`. */
  github: 'https://api.github.com',
  /** The reference rates of `local-price`. */
  rates: 'https://api.frankfurter.dev',
  /** The incidents of the gallery instance of `uptime-bar`, in the Statuspage format (D221). */
  status: 'https://www.githubstatus.com',
} as const;

/**
 * The directives that a host page with a Content Security Policy has to allow for each network widget, the two of the new set included, with their
 * sources (N08). Without them the widget keeps its sample state. The film is fetched and then played from a `blob:`
 * address, so it needs `media-src blob:` as well as `connect-src`.
 */
export const policies = {
  'market-chart': { 'connect-src': [origins.market] },
  'sky-feed': { 'connect-src': [origins.feed], 'img-src': [origins.pictures] },
  'now-playing': { 'frame-src': [origins.player] },
  'film-strip': { 'connect-src': [origins.film], 'media-src': ['blob:'] },
  'repo-pulse': { 'connect-src': [origins.github] },
  'local-price': { 'connect-src': [origins.rates] },
  'uptime-bar': { 'connect-src': [origins.status] },
} as const satisfies Record<string, Record<string, readonly string[]>>;

/** How long a request may take, in milliseconds, before it is given up as a failure. */
export const requestLimitMs = 8000;

/** How far outside the window a widget counts as near it, so that its data is there when it scrolls in. */
const nearMargin = '200px 0px';

/**
 * Tells whether an address is on a listed origin: `https:`, the exact host and port of an origin of the list, and
 * no user name or password.
 *
 * @param address - The address.
 * @returns Whether a widget may ask for it.
 */
export const isListed = (address: string) => {
  try {
    const url = new URL(address);
    return (
      url.protocol === 'https:' &&
      url.username === '' &&
      url.password === '' &&
      (Object.values(origins) as string[]).includes(url.origin)
    );
  } catch {
    return false;
  }
};

/**
 * Takes an address out of data that is not trusted (N05): only an absolute `https:` address passes.
 *
 * @param value - A field of an answer.
 * @returns The address in its normal form, or `undefined` for anything else, a `javascript:` or `data:` address included.
 */
export const httpsAddress = (value: unknown) => {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/** Why a request failed. */
export type NetFailure = 'unlisted' | 'aborted' | 'timeout' | 'offline' | 'status' | 'shape';

/** The error of a failed request: its message is the reason. */
export class NetError extends Error {
  /**
   * Creates the error.
   *
   * @param reason - Why the request failed.
   */
  constructor(reason: NetFailure) {
    super(reason);
    this.name = 'NetError';
  }
}

/**
 * Asks for an address and reads the answer, within the rules of N04: no credentials, no referrer, no redirect, an
 * address of the list, a time limit, and an abort when the caller aborts. Every failure is a `NetError`.
 *
 * @param address - The address, on a listed origin.
 * @param read - Reads the answer; it runs inside the time limit.
 * @param outer - Cancels the request, when the widget leaves the page.
 * @param allowed - Tells whether the address may be asked; only a listed one unless said otherwise.
 * @returns What `read` made of the answer.
 * @throws {NetError} For any failure: an address that is not listed, an abort, a time out, a request that fails (the
 * policy of the host forbidding it included), an error status such as 429, or an answer that `read` cannot use.
 */
const guarded = async <T>(
  address: string,
  read: (answer: Response) => Promise<T>,
  outer?: AbortSignal,
  allowed: (address: string) => boolean = isListed,
): Promise<T> => {
  if (!allowed(address)) throw new NetError('unlisted');
  if (outer?.aborted) throw new NetError('aborted');
  const inner = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    inner.abort();
  }, requestLimitMs);
  /** Cancels the request when the caller aborts. */
  const cancel = () => {
    inner.abort();
  };
  outer?.addEventListener('abort', cancel, { once: true });
  let answer: Response | undefined;
  try {
    answer = await fetch(address, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      mode: 'cors',
      signal: inner.signal,
    });
    if (!answer.ok) throw new NetError('status');
    return await read(answer);
  } catch (error) {
    if (timedOut) throw new NetError('timeout');
    if (outer?.aborted) throw new NetError('aborted');
    if (error instanceof NetError) throw error;
    throw new NetError(answer ? 'shape' : 'offline');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', cancel);
  }
};

/**
 * Reads an answer as JSON and checks it.
 *
 * @param parse - Checks the shape.
 * @returns The reader of an answer.
 */
const readJson =
  <T>(parse: (raw: unknown) => T | undefined) =>
  async (answer: Response) => {
    const parsed = parse(await answer.json());
    if (parsed === undefined) throw new NetError('shape');
    return parsed;
  };

/**
 * Asks for an address and returns its JSON, checked by a parser.
 *
 * @param address - The address, on a listed origin.
 * @param parse - Checks the shape of the JSON and returns what the widget uses, or `undefined` for a shape that does
 * not fit. A parser that throws is the same as one that returns `undefined`.
 * @param signal - Cancels the request.
 * @returns What the parser returned.
 */
export const requestJson = <T>(
  address: string,
  parse: (raw: unknown) => T | undefined,
  signal?: AbortSignal,
) => guarded(address, readJson(parse), signal);

/**
 * Tells whether an address of the host page may be asked (B02): `https:`, or `http:` of the origin of the page
 * itself, and no user name or password.
 *
 * @param address - The absolute address.
 * @returns Whether it may be asked.
 */
const isOfHost = (address: string) => {
  try {
    const url = new URL(address);
    return (
      url.username === '' &&
      url.password === '' &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin))
    );
  } catch {
    return false;
  }
};

/**
 * Asks for the JSON of an address that the host page gave, under the same rules as the services of the widgets: no
 * credentials, no referrer, no redirect, the time limit and the abort. The list of origins is neither read nor
 * changed (N01). A path is resolved against the page.
 *
 * @param address - The address or the path, from an attribute.
 * @param parse - Checks the shape of the JSON and returns what the widget uses, or `undefined` for another shape.
 * @param signal - Cancels the request.
 * @returns What the parser returned.
 */
export const requestHostJson = async <T>(
  address: string,
  parse: (raw: unknown) => T | undefined,
  signal?: AbortSignal,
) => {
  let absolute = '';
  try {
    // An empty address would resolve to the page itself.
    if (address.trim() !== '') absolute = new URL(address, document.baseURI).href;
  } catch {
    // An address that does not parse stays empty and is refused below.
  }
  return guarded(absolute, readJson(parse), signal, isOfHost);
};

/**
 * Asks for an address and returns its body as a blob, for a media element that cannot drop the referrer itself (PL21):
 * the film is fetched here and played from a blob address. The body is read inside the time limit.
 *
 * @param address - The address, on a listed origin.
 * @param signal - Cancels the request.
 * @returns The blob.
 */
export const requestBlob = (address: string, signal?: AbortSignal) =>
  guarded(address, (answer) => answer.blob(), signal);

/**
 * Gives a picture its address under the rules of N04 and N05: only a listed `https:` address is set, the referrer is
 * dropped, and the picture asks with CORS only when its host answers with CORS headers (the host of the Bluesky
 * pictures does not, so there it must stay off).
 *
 * @param picture - The `img` element.
 * @param address - The address, from an answer that is not trusted.
 * @param cors - Whether the host of the picture answers with CORS headers.
 * @returns Whether the address was set.
 */
export const setPicture = (picture: HTMLImageElement, address: unknown, cors = false) => {
  const checked = httpsAddress(address);
  if (checked === undefined || !isListed(checked)) return false;
  picture.referrerPolicy = 'no-referrer';
  if (cors) picture.crossOrigin = 'anonymous';
  picture.src = checked;
  return true;
};

/**
 * Puts a page into a frame under the rules of N04 and N07: only a listed `https:` address, the referrer dropped, and
 * the `sandbox` set before the address so that the page never loads without it.
 *
 * @param frame - The `iframe` element.
 * @param address - The address.
 * @param sandbox - The grants of the sandbox, the smallest set that the page needs (PL14).
 * @returns Whether the address was set.
 */
export const setFrame = (frame: HTMLIFrameElement, address: string, sandbox: string) => {
  if (!isListed(address)) return false;
  frame.setAttribute('sandbox', sandbox);
  frame.referrerPolicy = 'no-referrer';
  frame.src = address;
  return true;
};

/** The three strings of the states of a network widget. */
export interface NetWords {
  /** The words that mark the sample state. */
  sample: string;
  /** The line of the unavailable state. */
  unavailable: string;
  /** The label of the retry button. */
  retry: string;
}

/**
 * The strings of the three states, in the language of the page (PL15): Russian when the page is in Russian,
 * English for every other language.
 *
 * @returns The strings.
 */
export const netWords = (): NetWords =>
  document.documentElement.lang.toLowerCase().startsWith('ru')
    ? {
        sample: 'Пример данных',
        unavailable: 'Живые данные недоступны',
        retry: 'Повторить',
      }
    : { sample: 'Sample data', unavailable: 'Live data is unavailable', retry: 'Try again' };

/** The state of a network widget: its sample, live data, or the line that says live data is unavailable. */
export type NetState = 'sample' | 'live' | 'unavailable';

/** What `createFeed` returns. */
export interface Feed<T> {
  /** The state; it is `sample` from the first frame. */
  state: Signal<NetState>;
  /** The live data, once it has arrived whole. */
  data: Signal<T | undefined>;
  /** When the live data arrived, as a time in milliseconds, for the line that shows the time of the data (PL20). */
  at: Signal<number | undefined>;
  /** Starts watching the widget; the request goes out when it is near the window and the tab is visible. */
  start: () => void;
  /** Stops for good: the request is aborted and no state is set afterwards. */
  stop: () => void;
  /** The "Try again" of the visitor: asks once more, after a failure only. */
  retry: () => void;
}

/**
 * Makes the three states of a network widget, once for all of them (N02, N03, N06). The widget asks its service by
 * itself only when it is near the window and the tab is visible; the request is aborted when it leaves or the tab
 * hides; after live data or a failure it asks nothing more until the visitor retries (PL20). A failure of any kind
 * leaves the sample state with the unavailable line: nothing is thrown and nothing is logged.
 *
 * @param host - The element that the widget watches for coming near the window.
 * @param load - Asks for the data: it should resolve with the data, and reject, or resolve with `undefined`, for a
 * failure. It receives the signal that cancels the request.
 * @returns The state, the data and the controls.
 */
export const createFeed = <T>(
  host: Element,
  load: (signal: AbortSignal) => Promise<T | undefined>,
): Feed<T> => {
  const state = signal<NetState>('sample');
  const data = signal<T | undefined>(undefined);
  const at = signal<number | undefined>(undefined);
  let running: AbortController | undefined;
  let observer: IntersectionObserver | undefined;
  let started = false;
  let near = false;
  let generation = 0;

  /**
   * Tells whether the tab shows.
   *
   * @returns Whether it does.
   */
  const visible = () => document.visibilityState === 'visible';

  /**
   * Asks the service once, and sets the state when the answer comes, unless the widget has been stopped or the
   * request aborted since.
   *
   * @returns A promise that settles when the request has ended.
   */
  const run = async () => {
    const mine = ++generation;
    const controller = new AbortController();
    running = controller;
    try {
      const result = await load(controller.signal);
      if (mine !== generation) return;
      running = undefined;
      if (result === undefined) {
        state.value = 'unavailable';
        return;
      }
      data.value = result;
      at.value = Date.now();
      state.value = 'live';
    } catch {
      if (mine !== generation) return;
      running = undefined;
      state.value = 'unavailable';
    }
  };

  /** Asks when the widget should, and aborts when it should not. */
  const sync = () => {
    if (!started) return;
    const wanted = near && visible();
    if (wanted && !running && state.value === 'sample') {
      void run();
    } else if (!wanted && running) {
      generation++;
      running.abort();
      running = undefined;
    }
  };

  /**
   * Takes the report of the observer.
   *
   * @param entries - What the observer saw.
   */
  const watch = (entries: IntersectionObserverEntry[]) => {
    near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
    sync();
  };

  /** Starts watching the widget. */
  const start = () => {
    if (started) return;
    started = true;
    document.addEventListener('visibilitychange', sync);
    if (typeof IntersectionObserver === 'undefined') {
      near = true;
      sync();
      return;
    }
    observer = new IntersectionObserver(watch, { rootMargin: nearMargin });
    observer.observe(host);
  };

  /** Stops for good. */
  const stop = () => {
    started = false;
    near = false;
    generation++;
    running?.abort();
    running = undefined;
    observer?.disconnect();
    observer = undefined;
    document.removeEventListener('visibilitychange', sync);
  };

  /** Asks again after a failure. */
  const retry = () => {
    if (!started || state.value !== 'unavailable') return;
    state.value = 'sample';
    sync();
  };

  return { state, data, at, start, stop, retry };
};
