import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineWidget, signal, tags } from 'ecmact';
import { hostData, sharedWordAttributes, sharedWords, type HostData } from '@site/widgets/hostData';
import { safeHref } from '@site/widgets/kit';
import { requestLimitMs } from '@site/widgets/net';
import { stubFetch } from '@tests/widgets/helpers';

const { a, div } = tags;

/** A fake observer that the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  disconnected = false;
  callback: (entries: { isIntersecting: boolean }[]) => void;

  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }

  observe() {}

  disconnect() {
    this.disconnected = true;
  }

  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

/** Accepts a list of texts, and nothing else. */
const parse = (raw: unknown) =>
  Array.isArray(raw) && raw.every((item) => typeof item === 'string')
    ? (raw as string[])
    : undefined;

const inline = signal('');
const src = signal('');
let data: HostData<string[]>;

defineWidget('x-host-data', ({ host }) => {
  data = hostData(
    host,
    () => inline.value,
    () => src.value,
    parse,
  );
  return div(() => data.state.value);
});

/** One entry of the list of the widget below. */
interface Entry {
  title: string;
  href: string;
}

/** A widget that draws what the loader gives it, the way the widgets of the set do: text as text, and `safeHref`. */
defineWidget('x-host-links', ({ host }) => {
  const list = hostData(
    host,
    () => inline.value,
    () => '',
    (raw) => raw as Entry[],
  );
  return div(() =>
    (list.data.value ?? []).map((entry) => a({ href: safeHref(entry.href) }, entry.title)),
  );
});

/**
 * Puts the widget on the page.
 *
 * @returns The element.
 */
const mount = () => {
  const element = document.createElement('x-host-data');
  document.body.append(element);
  return element;
};

/** Says to the newest observer that the widget is near the window. */
const near = () => FakeObserver.all.at(-1)!.fire(true);

const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  inline.value = '';
  src.value = '';
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the data of the host page (B02, B08)', () => {
  it('stays on the sample with neither an inline text nor an address', async () => {
    const fetched = stubFetch(() => []);
    mount();
    await settle();
    expect(data.state.value).toBe('sample');
    expect(data.data.value).toBeUndefined();
    expect(data.failure.value).toBeUndefined();
    expect(FakeObserver.all).toHaveLength(0);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('reads an inline list at once, without a request, and follows the attribute', async () => {
    const fetched = stubFetch(() => []);
    inline.value = '["a","b"]';
    src.value = '/list.json';
    mount();
    expect(data.state.value).toBe('live');
    expect(data.data.value).toEqual(['a', 'b']);
    inline.value = '["c"]';
    expect(data.data.value).toEqual(['c']);
    await settle();
    expect(fetched).not.toHaveBeenCalled();
  });

  it('names the shape of an inline text that is no JSON or another shape', () => {
    inline.value = 'not json';
    mount();
    expect(data.state.value).toBe('unavailable');
    expect(data.failure.value).toBe('shape');
    inline.value = '{"a":1}';
    expect(data.failure.value).toBe('shape');
    data.retry();
    expect(data.state.value).toBe('unavailable');
  });

  it('hands over markup and a script address as plain data, which draws as text without a link', () => {
    inline.value = JSON.stringify([
      { title: '<img src=x onerror=alert(1)>', href: 'javascript:alert(1)' },
      { title: 'data', href: 'data:text/html,x' },
    ]);
    const element = document.createElement('x-host-links');
    document.body.append(element);
    const root = element.shadowRoot!;
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('a')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect([...root.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      null,
      null,
    ]);
  });

  it('falls back to the address when the inline text goes', async () => {
    stubFetch(() => ['from the address']);
    inline.value = '["own"]';
    src.value = '/list.json';
    mount();
    expect(data.data.value).toEqual(['own']);
    inline.value = '';
    near();
    await settle();
    expect(data.data.value).toEqual(['from the address']);
  });

  it('asks the address only when the widget is near the window', async () => {
    const fetched = stubFetch(() => ['a']);
    src.value = '/list.json';
    mount();
    await settle();
    expect(fetched).not.toHaveBeenCalled();
    near();
    await settle();
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(fetched.mock.calls[0]![0]).toBe(new URL('/list.json', document.baseURI).href);
    expect(data.state.value).toBe('live');
    expect(data.data.value).toEqual(['a']);
  });

  it('aborts the request when the widget leaves', async () => {
    let signalled: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_: string, init: RequestInit) => {
        signalled = init.signal!;
        return new Promise(() => {});
      }),
    );
    src.value = '/list.json';
    const element = mount();
    near();
    element.remove();
    await settle();
    expect(signalled!.aborted).toBe(true);
    expect(FakeObserver.all[0]!.disconnected).toBe(true);
  });

  it('asks the new address when `src` changes, and returns to the sample when it goes', async () => {
    const fetched = stubFetch((url) => [url.split('/').pop()]);
    src.value = '/one.json';
    mount();
    near();
    await settle();
    src.value = '/two.json';
    near();
    await settle();
    expect(data.data.value).toEqual(['two.json']);
    expect(fetched).toHaveBeenCalledTimes(2);
    src.value = '';
    expect(data.state.value).toBe('sample');
    expect(data.data.value).toBeUndefined();
  });

  it.each([
    ['missing', () => 404, 'status'],
    ['of another shape', () => ({ a: 1 }), 'shape'],
  ])('names the failure of data that is %s, and a retry asks again', async (_, answer, reason) => {
    const fetched = stubFetch(answer);
    src.value = '/list.json';
    mount();
    near();
    await settle();
    expect(data.state.value).toBe('unavailable');
    expect(data.failure.value).toBe(reason);
    expect(data.data.value).toBeUndefined();
    data.retry();
    await settle();
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('names a timeout, and a refusal of the policy of the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_: string, init: RequestInit) =>
          new Promise((_resolve, reject) =>
            init.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      ),
    );
    src.value = '/list.json';
    mount();
    near();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    expect(data.failure.value).toBe('timeout');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('blocked'))),
    );
    data.retry();
    expect(data.failure.value).toBeUndefined();
    await settle();
    expect(data.failure.value).toBe('offline');
  });

  it('gives no name to the failure of a request that was aborted', async () => {
    const first = vi.fn(
      (_: string, init: RequestInit) =>
        new Promise((_resolve, reject) =>
          // The old request is rejected late, after the new one has failed.
          init.signal!.addEventListener('abort', () =>
            setTimeout(() => reject(new Error('aborted')), 50),
          ),
        ),
    );
    vi.stubGlobal('fetch', first);
    src.value = '/one.json';
    mount();
    near();
    stubFetch(() => 404);
    src.value = '/two.json';
    near();
    await settle();
    await vi.advanceTimersByTimeAsync(100);
    expect(data.failure.value).toBe('status');
  });

  it('refuses an address that is not https: before a request', async () => {
    const fetched = stubFetch(() => []);
    src.value = 'http://other.example/list.json';
    mount();
    near();
    await settle();
    expect(data.failure.value).toBe('unlisted');
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe('the three shared words of a widget that may not import `net.ts` (S08, D203)', () => {
  const none = { sampleText: '', unavailableText: '', retryLabel: '' };

  afterEach(() => {
    document.documentElement.lang = '';
  });

  it('are three empty attributes, so that the default follows the language of the page', () => {
    expect(sharedWordAttributes).toEqual(none);
  });

  it('say the words of the page language when the host page set none', () => {
    expect(sharedWords(none)).toEqual({
      sample: 'Sample data',
      unavailable: 'Live data is unavailable',
      retry: 'Try again',
    });
    document.documentElement.lang = 'ru-RU';
    expect(sharedWords(none)).toEqual({
      sample: 'Пример данных',
      unavailable: 'Живые данные недоступны',
      retry: 'Повторить',
    });
  });

  it('say the text that the host page set, for each word alone, and read a blank one as none', () => {
    expect(sharedWords({ ...none, sampleText: 'DEMO' }).sample).toBe('DEMO');
    expect(sharedWords({ ...none, unavailableText: 'Offline' }).unavailable).toBe('Offline');
    expect(sharedWords({ ...none, retryLabel: 'Again' }).retry).toBe('Again');
    expect(sharedWords({ sampleText: '  ', unavailableText: ' ', retryLabel: '\n' })).toEqual(
      sharedWords(none),
    );
  });
});
