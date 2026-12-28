import { afterEach, beforeAll, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { effect, signal, tags } from '@em';
import { resource, type Resource } from '@em/data/resource';
import { owned } from '@em/signals/signals';
import { development, loadCopy, tool } from '@tests/devtools/reportsCopy';

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

const flush = () => new Promise((done) => setTimeout(done, 0));

describe('resource', () => {
  it('starts loading right away and exposes the result', async () => {
    const pending = deferred<string>();
    const user = resource(() => pending.promise);
    expect(user.loading).toBe(true);
    expect(user.data).toBeUndefined();
    pending.resolve('Ada');
    await flush();
    expect(user.data).toBe('Ada');
    expect(user.loading).toBe(false);
    expect(user.error).toBeUndefined();
  });

  it('accepts a synchronous fetcher', async () => {
    const user = resource(() => 42);
    await flush();
    expect(user.data).toBe(42);
    expect(user.loading).toBe(false);
  });

  it('exposes a rejection as the error', async () => {
    const boom = new Error('boom');
    const user = resource(() => Promise.reject(boom));
    await flush();
    expect(user.error).toBe(boom);
    expect(user.loading).toBe(false);
  });

  it('turns a synchronous throw into the error', async () => {
    const boom = new Error('sync');
    const user = resource((): string => {
      throw boom;
    });
    await flush();
    expect(user.error).toBe(boom);
  });

  it('uses the initial value until data arrives', () => {
    const user = resource(() => new Promise<string>(() => {}), { initial: 'cached' });
    expect(user.data).toBe('cached');
  });

  it('passes an abort signal to the fetcher', () => {
    const fetcher = vi.fn((context: { signal: AbortSignal }) => context.signal.aborted);
    resource(fetcher);
    expect(fetcher.mock.calls[0]![0].signal).toBeInstanceOf(AbortSignal);
  });

  it('refetches when a signal read by the fetcher changes', async () => {
    const id = signal(1);
    const fetcher = vi.fn(async () => `user ${id.value}`);
    const user = resource(fetcher);
    await flush();
    expect(user.data).toBe('user 1');
    id.value = 2;
    expect(fetcher).toHaveBeenCalledTimes(2);
    await flush();
    expect(user.data).toBe('user 2');
  });

  it('aborts the previous request when it refetches', () => {
    const id = signal(1);
    const signals: AbortSignal[] = [];
    resource(({ signal: abort }) => {
      signals.push(abort);
      return new Promise<string>(() => void id.value);
    });
    id.value = 2;
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
  });

  it('ignores the result of a request that was superseded', async () => {
    const id = signal(1);
    const first = deferred<string>();
    const second = deferred<string>();
    const user = resource(() => (id.value === 1 ? first.promise : second.promise));
    id.value = 2;
    second.resolve('second');
    await flush();
    first.resolve('first');
    await flush();
    expect(user.data).toBe('second');
  });

  it('ignores the error of a request that was superseded', async () => {
    const id = signal(1);
    const first = deferred<string>();
    const user = resource(() => (id.value === 1 ? first.promise : Promise.resolve('ok')));
    id.value = 2;
    await flush();
    first.reject(new Error('stale'));
    await flush();
    expect(user.error).toBeUndefined();
    expect(user.data).toBe('ok');
  });

  it('keeps the previous data while reloading and clears the error', async () => {
    const id = signal(1);
    const user = resource(async () => {
      if (id.value === 2) throw new Error('fail');
      return `user ${id.value}`;
    });
    await flush();
    id.value = 2;
    await flush();
    expect(user.error).toBeInstanceOf(Error);
    expect(user.data).toBe('user 1');
    id.value = 3;
    expect(user.error).toBeUndefined();
    expect(user.loading).toBe(true);
    expect(user.data).toBe('user 1');
  });

  it('refetch runs the fetcher again', async () => {
    let calls = 0;
    const user = resource(async () => ++calls);
    await flush();
    user.refetch();
    await flush();
    expect(user.data).toBe(2);
  });

  it('does not track the abort listeners of the previous request', async () => {
    const source = signal('a');
    const aborted = signal(0);
    let runs = 0;
    const user = resource(({ signal: abort }) => {
      void source.value;
      runs++;
      // the guard keeps the failure of the broken code a short count, not 10000 runs and a thrown error
      if (runs < 20) abort.addEventListener('abort', () => aborted.value++);
      return new Promise<string>(() => {});
    });
    expect(runs).toBe(1);
    source.value = 'b';
    await flush();
    expect(runs).toBe(2);
    expect(aborted.value).toBe(1);
    user.dispose();
  });

  it('does not track the abort listeners of a resource disposed inside an effect', async () => {
    const trigger = signal(0);
    const aborted = signal(0);
    let runs = 0;
    let previous: Resource<string> | undefined;
    effect(() => {
      void trigger.value;
      previous?.dispose();
      runs++;
      previous = resource(({ signal: abort }) => {
        // the guard keeps the failure of the broken code a short count, not 10000 runs and a thrown error
        if (runs < 20) abort.addEventListener('abort', () => aborted.value++);
        return new Promise<string>(() => {});
      });
    });
    expect(runs).toBe(1);
    trigger.value = 1;
    await flush();
    expect(runs).toBe(2);
    expect(aborted.value).toBe(1);
    previous?.dispose();
  });

  it('refetch does not subscribe the caller to the fetcher signals', async () => {
    const id = signal(1);
    const user = resource(async () => id.value);
    await flush();
    const run = vi.fn(() => user.refetch());
    effect(run);
    id.value = 2;
    await flush();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('mutate sets the data and clears the error', async () => {
    const user = resource(() => Promise.reject(new Error('x')));
    await flush();
    user.mutate('manual' as never);
    expect(user.data).toBe('manual');
    expect(user.error).toBeUndefined();
  });

  it('dispose stops reacting, aborts and ignores late results', async () => {
    const id = signal(1);
    const pending = deferred<string>();
    const fetcher = vi.fn(({ signal: abort }: { signal: AbortSignal }) => {
      void id.value;
      void abort;
      return pending.promise;
    });
    const user = resource(fetcher);
    user.dispose();
    expect(user.loading).toBe(false);
    id.value = 2;
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]![0].signal.aborted).toBe(true);
    pending.resolve('late');
    await flush();
    expect(user.data).toBeUndefined();
  });

  it('dispose works before anything was fetched twice', () => {
    const user = resource(() => 1);
    user.dispose();
    expect(() => user.dispose()).not.toThrow();
  });

  it('can drive a component', async () => {
    const user = resource(async () => ({ name: 'Ada' }));
    const card = tags.div(() => (user.loading ? 'Loading...' : (user.data?.name ?? 'none')));
    document.body.append(card);
    expect(card.textContent).toBe('Loading...');
    await flush();
    expect(card.textContent).toBe('Ada');
    card.remove();
  });

  it('is disposed with the owner it was created in', async () => {
    const id = signal(1);
    const fetcher = vi.fn(async () => id.value);
    const [, dispose] = owned(() => resource(fetcher));
    await flush();
    dispose();
    id.value = 2;
    await flush();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('is typed from the fetcher', () => {
    const user = resource(async () => ({ id: 1 }));
    expectTypeOf(user).toEqualTypeOf<Resource<{ id: number }>>();
    expectTypeOf(user.data).toEqualTypeOf<{ id: number } | undefined>();
  });
});

describe.runIf(development)('the resource records', () => {
  let copy: Awaited<ReturnType<typeof loadCopy>>;
  beforeAll(async () => {
    if (development) copy = await loadCopy();
  });
  beforeEach(() => {
    tool.reset();
    copy.warnings.resetWarnings();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  // AC-01
  it('tells of a resource with its three signals, and of none of them as a signal of the application', () => {
    const user = copy.library.resource(() => 'Ada');
    expect(tool.records).toHaveLength(1);
    const [member, told, info] = tool.records[0] as [string, object, { signals: object }];
    expect(member).toBe('resource');
    expect(told).toBe(user);
    expect(Object.keys(info)).toEqual(['signals']);
    expect(Object.keys(info.signals)).toEqual(['data', 'error', 'loading']);
  });

  // AC-73
  it('names the data signal as the source of a node bound to `user.data`', async () => {
    const user = copy.library.resource(() => 'Ada');
    const { data } = (tool.records[0]![2] as { signals: { data: object } }).signals;
    const text = copy.library.tags.p(() => String(user.data));
    copy.library.mount(document.body, text);
    await flush();
    expect(copy.inspect.sources(text.firstChild!)).toHaveLength(1);
    expect(copy.inspect.sources(text.firstChild!)[0]).toBe(data);
    expect(copy.inspect.read(data)).toEqual({ value: 'Ada', state: 'fresh' });
  });

  // AC-03
  it('keeps the resource working when the member throws', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    tool.on.resource = () => {
      throw new Error('broken tool');
    };
    const user = copy.library.resource(() => 'Ada');
    copy.library.resource(() => 'Grace');
    await flush();
    expect(user.data).toBe('Ada');
    expect(log).toHaveBeenCalledTimes(1);
  });
});
