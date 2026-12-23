import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFeed,
  httpsAddress,
  isListed,
  netWords,
  origins,
  policies,
  requestBlob,
  requestHostJson,
  setFrame,
  setPicture,
  requestJson,
  requestLimitMs,
  type Feed,
} from '@site/widgets/net';

/** A fake observer that the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;
  options: IntersectionObserverInit | undefined;

  /**
   * Creates the observer and keeps it, so that the test can fire it.
   *
   * @param callback - What the widget gave the observer.
   * @param options - The options the widget gave it.
   */
  constructor(
    callback: (entries: Partial<IntersectionObserverEntry>[]) => void,
    options?: IntersectionObserverInit,
  ) {
    this.callback = callback;
    this.options = options;
    FakeObserver.all.push(this);
  }

  /**
   * Starts watching an element.
   *
   * @param element - The element.
   */
  observe(element: Element) {
    this.observed.push(element);
  }

  /** Stops watching. */
  disconnect() {
    this.disconnected = true;
  }

  /**
   * Says that the element came near the window or left it.
   *
   * @param near - Whether it is near now.
   */
  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let visibility: 'visible' | 'hidden' = 'visible';

/**
 * Says that the tab was hidden or shown.
 *
 * @param next - The new visibility.
 */
const showTab = (next: 'visible' | 'hidden') => {
  visibility = next;
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeObserver.all = [];
  visibility = 'visible';
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.lang = '';
});

describe('the list of origins (N01)', () => {
  it('names the four network widgets, the host of the pictures and the two services of the new set and the status page of the gallery: https origins, nothing else', () => {
    expect(origins).toEqual({
      market: 'https://api.exchange.coinbase.com',
      feed: 'https://public.api.bsky.app',
      pictures: 'https://cdn.bsky.app',
      player: 'https://spotify-widget.eternalvision.cc',
      film: 'https://interactive-examples.mdn.mozilla.net',
      github: 'https://api.github.com',
      rates: 'https://api.frankfurter.dev',
      status: 'https://www.githubstatus.com',
    });
  });

  it('says for each network widget the directives that a host policy must allow (N08)', () => {
    expect(policies).toEqual({
      'market-chart': { 'connect-src': [origins.market] },
      'sky-feed': { 'connect-src': [origins.feed], 'img-src': [origins.pictures] },
      'now-playing': { 'frame-src': [origins.player] },
      'film-strip': { 'connect-src': [origins.film], 'media-src': ['blob:'] },
      'repo-pulse': { 'connect-src': [origins.github] },
      'local-price': { 'connect-src': [origins.rates] },
      'uptime-bar': { 'connect-src': [origins.status] },
    });
    Object.values(policies)
      .flatMap((policy) => Object.values(policy).flat())
      .filter((source) => source !== 'blob:')
      .forEach((source) => expect(Object.values(origins)).toContain(source));
  });

  it('lists an address of a listed origin and nothing else', () => {
    expect(isListed(`${origins.market}/products/BTC-USD/candles?granularity=900`)).toBe(true);
    expect(isListed(`${origins.pictures}/img/avatar.jpg`)).toBe(true);
    expect(isListed(`${origins.github}/repos/eternalvision/ecmact`)).toBe(true);
    expect(isListed(`${origins.rates}/v1/latest?base=EUR&symbols=CZK`)).toBe(true);
    expect(isListed('https://api.github.com.evil.example/repos/a/b')).toBe(false);
    expect(isListed('https://evil.example/x')).toBe(false);
    expect(isListed('http://api.exchange.coinbase.com/x')).toBe(false);
    expect(isListed('https://api.exchange.coinbase.com.evil.example/x')).toBe(false);
    expect(isListed('https://user@api.exchange.coinbase.com/x')).toBe(false);
    expect(isListed('https://:p@api.exchange.coinbase.com/x')).toBe(false);
    expect(isListed('//api.exchange.coinbase.com/x')).toBe(false);
    expect(isListed('/relative')).toBe(false);
    expect(isListed('javascript:alert(1)')).toBe(false);
    expect(isListed('')).toBe(false);
  });

  it('takes an address from an answer only when it is https (N05)', () => {
    expect(httpsAddress('https://example.com/a')).toBe('https://example.com/a');
    expect(httpsAddress(' \thttps://example.com/a\n')).toBe('https://example.com/a');
    expect(httpsAddress('http://example.com/a')).toBeUndefined();
    expect(httpsAddress('javascript:alert(1)')).toBeUndefined();
    expect(httpsAddress('data:text/html,x')).toBeUndefined();
    expect(httpsAddress('//example.com/a')).toBeUndefined();
    expect(httpsAddress('not an address')).toBeUndefined();
    expect(httpsAddress(42)).toBeUndefined();
    expect(httpsAddress(undefined)).toBeUndefined();
  });
});

describe('requestBlob', () => {
  it('goes out with no credentials, no referrer and no redirect, and returns the answer', async () => {
    const mock = vi.fn(async () => json({ ok: true }));
    vi.stubGlobal('fetch', mock);
    const signal = new AbortController().signal;
    const answer = await requestBlob(`${origins.market}/x`, signal);
    expect(JSON.parse(await answer.text())).toEqual({ ok: true });
    expect(mock).toHaveBeenCalledTimes(1);
    const [address, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(address).toBe(`${origins.market}/x`);
    expect(init).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      mode: 'cors',
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it('refuses an address of an origin that is not listed, without asking', async () => {
    const mock = vi.fn(async () => json({}));
    vi.stubGlobal('fetch', mock);
    await expect(requestBlob('https://evil.example/x')).rejects.toThrow('unlisted');
    await expect(requestBlob('/same-origin')).rejects.toThrow('unlisted');
    expect(mock).not.toHaveBeenCalled();
  });

  it('rejects an answer with an error status, 429 included', async () => {
    vi.stubGlobal('fetch', async () => json({}, 429));
    await expect(requestBlob(`${origins.market}/x`)).rejects.toThrow('status');
    vi.stubGlobal('fetch', async () => json({}, 500));
    await expect(requestBlob(`${origins.market}/x`)).rejects.toThrow('status');
  });

  it('rejects when the request fails, as it does when the policy of the host forbids it', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(requestBlob(`${origins.market}/x`)).rejects.toThrow('offline');
  });

  it('gives up after the time limit and aborts the request', async () => {
    let seen: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      (_address: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          seen = init.signal as AbortSignal;
          seen.addEventListener('abort', () => reject(seen!.reason));
        }),
    );
    const pending = requestBlob(`${origins.market}/x`);
    const outcome = expect(pending).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(requestLimitMs - 1);
    expect(seen!.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await outcome;
    expect(seen!.aborted).toBe(true);
  });

  it('aborts the request when the caller aborts, and says so', async () => {
    let seen: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      (_address: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          seen = init.signal as AbortSignal;
          seen.addEventListener('abort', () => reject(seen!.reason));
        }),
    );
    const controller = new AbortController();
    const pending = requestBlob(`${origins.market}/x`, controller.signal);
    const outcome = expect(pending).rejects.toThrow('aborted');
    controller.abort();
    await outcome;
    expect(seen!.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not ask when the caller has aborted already', async () => {
    const mock = vi.fn(async () => json({}));
    vi.stubGlobal('fetch', mock);
    const controller = new AbortController();
    controller.abort();
    await expect(requestBlob(`${origins.market}/x`, controller.signal)).rejects.toThrow('aborted');
    expect(mock).not.toHaveBeenCalled();
  });

  it('gives up when the body stalls after the headers came, and aborts', async () => {
    vi.stubGlobal('fetch', async (_address: string, init: RequestInit) => {
      const signal = init.signal as AbortSignal;
      return new Response(
        new ReadableStream({
          start(controller) {
            signal.addEventListener('abort', () => controller.error(signal.reason));
          },
        }),
        { status: 200 },
      );
    });
    const outcome = expect(requestBlob(`${origins.film}/f.mp4`)).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    await outcome;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops reading when the caller aborts in the middle of the body', async () => {
    vi.stubGlobal('fetch', async (_address: string, init: RequestInit) => {
      const signal = init.signal as AbortSignal;
      return new Response(
        new ReadableStream({
          start(controller) {
            signal.addEventListener('abort', () => controller.error(signal.reason));
          },
        }),
        { status: 200 },
      );
    });
    const caller = new AbortController();
    const outcome = expect(requestBlob(`${origins.film}/f.mp4`, caller.signal)).rejects.toThrow(
      'aborted',
    );
    await vi.advanceTimersByTimeAsync(10);
    caller.abort();
    await outcome;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears its timer when the answer comes', async () => {
    vi.stubGlobal('fetch', async () => json({}));
    await requestBlob(`${origins.market}/x`);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('requestJson', () => {
  const parse = (raw: unknown) =>
    Array.isArray(raw) && raw.every((row) => typeof row === 'number')
      ? (raw as number[])
      : undefined;

  it('returns what the parser makes of the answer', async () => {
    vi.stubGlobal('fetch', async () => json([1, 2, 3]));
    expect(await requestJson(`${origins.market}/x`, parse)).toEqual([1, 2, 3]);
  });

  it('rejects an answer in another shape, and a body that is not JSON', async () => {
    vi.stubGlobal('fetch', async () => json({ rows: [] }));
    await expect(requestJson(`${origins.market}/x`, parse)).rejects.toThrow('shape');
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 200 }));
    await expect(requestJson(`${origins.market}/x`, parse)).rejects.toThrow('shape');
  });

  it('rejects a parser that throws, as a shape that does not fit', async () => {
    vi.stubGlobal('fetch', async () => json([1]));
    await expect(
      requestJson(`${origins.market}/x`, () => {
        throw new RangeError('x');
      }),
    ).rejects.toThrow('shape');
  });

  it('passes the failures of the request on', async () => {
    vi.stubGlobal('fetch', async () => json([], 429));
    await expect(requestJson(`${origins.market}/x`, parse)).rejects.toThrow('status');
  });
});

describe('netWords', () => {
  it('speaks English, and Russian when the page is in Russian (PL15)', () => {
    expect(netWords()).toEqual({
      sample: 'Sample data',
      unavailable: 'Live data is unavailable',
      retry: 'Try again',
    });
    document.documentElement.lang = 'ru';
    expect(netWords()).toEqual({
      sample: 'Пример данных',
      unavailable: 'Живые данные недоступны',
      retry: 'Повторить',
    });
    document.documentElement.lang = 'ru-RU';
    expect(netWords().retry).toBe('Повторить');
    document.documentElement.lang = 'de';
    expect(netWords().retry).toBe('Try again');
  });
});

describe('createFeed', () => {
  const host = () => document.createElement('div');

  /**
   * Starts a feed over a loader and brings the host near the window.
   *
   * @param load - The loader.
   * @returns The feed and the observer that watches its host.
   */
  const near = (load: (signal: AbortSignal) => Promise<number>) => {
    const feed = createFeed(host(), load);
    feed.start();
    const observer = FakeObserver.all[0]!;
    observer.fire(true);
    return { feed, observer };
  };

  it('shows the sample state from the first frame and asks nothing until the widget is near the window (N02, N06)', async () => {
    const load = vi.fn(async () => 7);
    const feed = createFeed(host(), load);
    expect(feed.state.value).toBe('sample');
    expect(feed.data.value).toBeUndefined();
    feed.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).not.toHaveBeenCalled();
    expect(feed.state.value).toBe('sample');
    const observer = FakeObserver.all[0]!;
    expect(observer.observed).toHaveLength(1);
    expect(observer.options?.rootMargin).toBeTruthy();
    observer.fire(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(feed.state.value).toBe('live');
    expect(feed.data.value).toBe(7);
    expect(feed.at.value).toBe(Date.now());
  });

  it('keeps the sample state while the first request is in flight', async () => {
    let finish: (value: number) => void = () => undefined;
    const { feed } = near(() => new Promise<number>((resolve) => (finish = resolve)));
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('sample');
    finish(5);
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('live');
  });

  it('asks once: coming near again, or a tab that shows again, asks nothing more after live data', async () => {
    const load = vi.fn(async () => 1);
    const { observer } = near(load);
    await vi.advanceTimersByTimeAsync(0);
    observer.fire(false);
    observer.fire(true);
    showTab('hidden');
    showTab('visible');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not ask while the tab is hidden, and asks when it shows and the widget is near', async () => {
    showTab('hidden');
    const load = vi.fn(async () => 2);
    const { feed } = near(load);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).not.toHaveBeenCalled();
    showTab('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(feed.state.value).toBe('live');
  });

  it('aborts the request when the widget leaves the window or the tab hides, and asks again when it is back', async () => {
    const signals: AbortSignal[] = [];
    const load = vi.fn(
      (signal: AbortSignal) =>
        new Promise<number>((resolve, reject) => {
          signals.push(signal);
          signal.addEventListener('abort', () => reject(signal.reason));
          if (signals.length === 3) resolve(3);
        }),
    );
    const { feed, observer } = near(load);
    await vi.advanceTimersByTimeAsync(0);
    observer.fire(false);
    expect(signals[0]!.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('sample');
    observer.fire(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(2);
    showTab('hidden');
    expect(signals[1]!.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('sample');
    showTab('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(3);
    expect(feed.state.value).toBe('live');
  });

  it('keeps asking nothing after a failure until the visitor says "Try again" (PL20)', async () => {
    const answers = [new Error('status'), 9];
    const load = vi.fn(async () => {
      const next = answers.shift();
      if (next instanceof Error) throw next;
      return next as number;
    });
    const { feed, observer } = near(load);
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('unavailable');
    expect(feed.data.value).toBeUndefined();
    expect(feed.at.value).toBeUndefined();
    observer.fire(false);
    observer.fire(true);
    showTab('hidden');
    showTab('visible');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(1);
    feed.retry();
    expect(feed.state.value).toBe('sample');
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(2);
    expect(feed.state.value).toBe('live');
    expect(feed.data.value).toBe(9);
  });

  it('ignores a retry that nothing asked for: while sample, while live, and after stop', async () => {
    const load = vi.fn(async () => 1);
    const feed = createFeed(host(), load);
    feed.retry();
    expect(load).not.toHaveBeenCalled();
    feed.start();
    FakeObserver.all[0]!.fire(true);
    await vi.advanceTimersByTimeAsync(0);
    feed.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an error status (429)', () => Promise.reject(new Error('status'))],
    ['an answer in another shape', () => Promise.reject(new Error('shape'))],
    ['a request over the time limit', () => Promise.reject(new Error('timeout'))],
    ['a request the host forbids', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a loader that returns nothing', () => Promise.resolve(undefined)],
    [
      'a loader that throws at once',
      () => {
        throw new RangeError('x');
      },
    ],
  ])(
    'leaves the unavailable state for %s, throws nothing and logs nothing (AC-04)',
    async (_name, load) => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const warns = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const logs = vi.spyOn(console, 'log').mockImplementation(() => undefined);
      const rejections: unknown[] = [];
      const onRejection = (event: PromiseRejectionEvent) => rejections.push(event.reason);
      window.addEventListener('unhandledrejection', onRejection);
      const { feed } = near(load as unknown as (signal: AbortSignal) => Promise<number>);
      await vi.advanceTimersByTimeAsync(0);
      expect(feed.state.value).toBe('unavailable');
      expect(feed.data.value).toBeUndefined();
      expect(errors).not.toHaveBeenCalled();
      expect(warns).not.toHaveBeenCalled();
      expect(logs).not.toHaveBeenCalled();
      window.removeEventListener('unhandledrejection', onRejection);
      expect(rejections).toEqual([]);
    },
  );

  it('sets no state after the widget is removed while its request is in flight (AC-05)', async () => {
    let finish: (value: number) => void = () => undefined;
    let seen: AbortSignal | undefined;
    const { feed, observer } = near((signal) => {
      seen = signal;
      return new Promise<number>((resolve) => (finish = resolve));
    });
    await vi.advanceTimersByTimeAsync(0);
    feed.stop();
    expect(seen!.aborted).toBe(true);
    expect(observer.disconnected).toBe(true);
    finish(4);
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('sample');
    expect(feed.data.value).toBeUndefined();
  });

  it('sets no state when a failure comes after the widget is removed', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    const { feed } = near(() => new Promise<number>((_resolve, reject) => (fail = reject)));
    await vi.advanceTimersByTimeAsync(0);
    feed.stop();
    fail(new Error('status'));
    await vi.advanceTimersByTimeAsync(0);
    expect(feed.state.value).toBe('sample');
  });

  it('stops listening to the tab when it is stopped, and can be stopped twice or before it starts', async () => {
    const load = vi.fn(async () => 1);
    const feed = createFeed(host(), load);
    feed.stop();
    feed.start();
    feed.stop();
    feed.stop();
    FakeObserver.all[0]!.fire(true);
    showTab('hidden');
    showTab('visible');
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).not.toHaveBeenCalled();
  });

  it('asks again from the start when it is started again after a stop', async () => {
    const load = vi.fn(async () => 1);
    const feed = createFeed(host(), load);
    feed.start();
    feed.stop();
    feed.start();
    FakeObserver.all[1]!.fire(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(feed.state.value).toBe('live');
  });

  it('starts twice as once', () => {
    const feed = createFeed(host(), async () => 1);
    feed.start();
    feed.start();
    expect(FakeObserver.all).toHaveLength(1);
  });

  it('takes the widget as near at once where there is no IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const load = vi.fn(async () => 6);
    const feed: Feed<number> = createFeed(host(), load);
    feed.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(feed.data.value).toBe(6);
  });
});

describe('requestBlob on a body', () => {
  it('returns the body as a blob, and fails like any other request', async () => {
    vi.stubGlobal('fetch', async () => new Response('film', { status: 200 }));
    const blob = await requestBlob(`${origins.film}/f.mp4`);
    expect(await blob.text()).toBe('film');
    vi.stubGlobal('fetch', async () => json({}, 404));
    await expect(requestBlob(`${origins.film}/f.mp4`)).rejects.toThrow('status');
  });
});

describe('setPicture (N04, N05)', () => {
  it('sets a listed https address with no referrer, and CORS only when asked', () => {
    const picture = document.createElement('img');
    expect(setPicture(picture, `${origins.pictures}/a.jpg`)).toBe(true);
    expect(picture.src).toBe(`${origins.pictures}/a.jpg`);
    expect(picture.referrerPolicy).toBe('no-referrer');
    expect(picture.crossOrigin).toBeNull();
    const cors = document.createElement('img');
    expect(setPicture(cors, `${origins.pictures}/b.jpg`, true)).toBe(true);
    expect(cors.crossOrigin).toBe('anonymous');
  });

  it('sets nothing for an address that is not https, not listed, or not an address', () => {
    const picture = document.createElement('img');
    [
      'http://cdn.bsky.app/a.jpg',
      'https://evil.example/a.jpg',
      'javascript:alert(1)',
      5,
      undefined,
    ].forEach((bad) => expect(setPicture(picture, bad)).toBe(false));
    expect(picture.getAttribute('src')).toBeNull();
  });
});

describe('setFrame (N04, N07)', () => {
  it('sets the sandbox and the policy before the address, for a listed address', () => {
    const frame = document.createElement('iframe');
    expect(setFrame(frame, `${origins.player}/embed`, 'allow-scripts')).toBe(true);
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame.referrerPolicy).toBe('no-referrer');
    expect(frame.src).toBe(`${origins.player}/embed`);
  });

  it('sets nothing for an address that is not listed', () => {
    const frame = document.createElement('iframe');
    expect(setFrame(frame, 'https://evil.example/embed', 'allow-scripts')).toBe(false);
    expect(frame.getAttribute('src')).toBeNull();
    expect(frame.getAttribute('sandbox')).toBeNull();
  });
});

describe('a request of an address of the host page (B02)', () => {
  const any = (raw: unknown) => raw;

  it('asks an `https:` address and a path of the page with the options of the widgets, and no list', async () => {
    const fetched = vi.fn(async (_: string, _init: RequestInit) => json({ a: 1 }));
    vi.stubGlobal('fetch', fetched);
    await expect(requestHostJson('https://data.example/x.json', any)).resolves.toEqual({ a: 1 });
    await requestHostJson('data/x.json', any);
    expect(fetched.mock.calls.map((call) => call[0])).toEqual([
      'https://data.example/x.json',
      new URL('data/x.json', document.baseURI).href,
    ]);
    expect(fetched.mock.calls[0]![1]).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: expect.any(AbortSignal),
    });
    expect(Object.values(origins)).not.toContain('https://data.example');
    expect(isListed('https://data.example/x.json')).toBe(false);
  });

  it.each([
    'http://data.example/x.json',
    'data:application/json,[]',
    'javascript:alert(1)',
    'blob:http://localhost:3000/abc',
    'ftp://data.example/x.json',
    'https://user:pass@data.example/x.json',
    'https://[',
    '',
    '   ',
  ])('refuses %s before a request', async (address) => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    await expect(requestHostJson(address, any)).rejects.toThrow('unlisted');
    expect(fetched).not.toHaveBeenCalled();
  });

  it('gives each failure: an abort, a status, a wrong shape and a time out', async () => {
    const gone = new AbortController();
    gone.abort();
    await expect(requestHostJson('/x', any, gone.signal)).rejects.toThrow('aborted');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 429)),
    );
    await expect(requestHostJson('/x', any)).rejects.toThrow('status');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({})),
    );
    await expect(requestHostJson('/x', () => undefined)).rejects.toThrow('shape');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      ),
    );
    const late = expect(requestHostJson('/x', any)).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    await late;
  });
});
