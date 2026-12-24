// @vitest-environment happy-dom
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DevtoolsCopy, DevtoolsHook, DevtoolsTap } from '@em/types/devtools';
import { install } from '@dev/agent/install';
import type { AgentMessage, Overlay } from '@dev/shared/messages';

/** The global object of a page as the agent sees it, with the window events. */
type Scope = EventTarget & { __ECMACT_DEVTOOLS__?: unknown };

/** What the hook holds beside the protocol. */
interface Hook extends DevtoolsHook {
  mark(value: unknown, name?: string, file?: string, line?: number, column?: number): void;
  ecmactOverlay: Overlay;
}

/** A copy of the library that attaches, which answers nothing. */
const copy = (version = '3.3.0'): DevtoolsCopy => ({
  protocol: 1,
  version,
  inspect: {
    read: () => ({ value: undefined, state: 'never' }),
    readers: () => ({ nodes: [], sources: [], effects: 0 }),
    sources: () => [],
  },
});

/** A page with the agent, the copy attached, and what the panel got. */
const page = (scope: Scope = new EventTarget(), script?: HTMLScriptElement) => {
  install(scope, script);
  const hook = scope.__ECMACT_DEVTOOLS__ as Hook;
  const tap = hook.attach(copy()) as DevtoolsTap;
  const got: AgentMessage[] = [];
  // every message must survive the boundary of the panel (P11, AC-38)
  const channel = hook.ecmactOverlay.connect((message) => got.push(structuredClone(message)));
  return { scope, hook, tap, got, channel };
};

/** The last list of errors the panel got. */
const entries = async (got: AgentMessage[]) => {
  await Promise.resolve();
  const list = got.filter((message) => message.type === 'errors').at(-1);
  return list?.type === 'errors' ? list.entries : [];
};

/** An uncaught error, as the window reports it. */
const uncaught = (scope: Scope, error: unknown, extra: object = {}) =>
  scope.dispatchEvent(Object.assign(new Event('error'), { error, message: '', ...extra }));

/** An unhandled rejection, as the window reports it. */
const rejected = (scope: Scope, reason: unknown) =>
  scope.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }));

/** An error with a given stack. */
const thrown = (message: string, stack?: string) =>
  Object.assign(new Error(message), {
    stack: stack ?? `Error: ${message}\n    at f (/src/a.ts:1:2)`,
  });

const info = (element: Element) => ({ element, phase: 'mounted', handled: false }) as const;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the object on the global', () => {
  it('speaks protocol 1 and takes attach and mark', () => {
    const { hook } = page();
    expect(hook.protocol).toBe(1);
    expect(typeof hook.attach).toBe('function');
    expect(typeof hook.mark).toBe('function');
  });

  it('tells the panel the version of each copy', async () => {
    const { hook, got } = page();
    hook.attach(copy('3.4.0'));
    await Promise.resolve();
    expect(got.filter((message) => message.type === 'copies').at(-1)).toEqual({
      type: 'copies',
      versions: ['3.3.0', '3.4.0'],
    });
  });

  it('goes on after a copy whose version cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { hook, tap, got } = page();
    hook.attach({
      ...copy(),
      get version(): string {
        throw new Error('version');
      },
    });
    tap.error?.(thrown('a'), info(document.body));
    expect((await entries(got))[0].message).toBe('a');
    tap.error?.(thrown('b'), info(document.body));
    expect((await entries(got))[0].message).toBe('b');
  });

  it('gives a panel that connects later what it has', async () => {
    const { hook, tap } = page();
    tap.error?.(thrown('early'), info(document.body));
    const late: AgentMessage[] = [];
    hook.ecmactOverlay.connect((message) => late.push(message));
    expect((await entries(late))[0].message).toBe('early');
    expect(late[0]).toEqual({ type: 'copies', versions: ['3.3.0'] });
  });

  it('clears the list on the word of the panel', async () => {
    const { tap, got, channel } = page();
    tap.error?.(thrown('a'), info(document.body));
    channel.send({ type: 'clear' });
    expect(await entries(got)).toEqual([]);
  });

  it('stops telling a panel that closed, and goes on when another one throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { hook, tap, got, channel } = page();
    hook.ecmactOverlay.connect(() => {
      throw new Error('panel');
    });
    tap.error?.(thrown('a'), info(document.body));
    expect((await entries(got))[0].message).toBe('a');
    channel.close();
    tap.error?.(thrown('b'), info(document.body));
    expect((await entries(got)).map((entry) => entry.message)).toEqual(['a']);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('leaves an object of another protocol and stays off (AC-65)', () => {
    const other = { protocol: 2, attach: vi.fn() };
    const scope: Scope = new EventTarget();
    scope.__ECMACT_DEVTOOLS__ = other;
    const listen = vi.spyOn(scope, 'addEventListener');
    install(scope);
    expect(scope.__ECMACT_DEVTOOLS__).toBe(other);
    expect(Object.keys(other)).toEqual(['protocol', 'attach']);
    expect(listen).not.toHaveBeenCalled();
  });

  it.each([null, 'hook', { protocol: 1 }])('leaves %j alone', (other) => {
    const scope: Scope = new EventTarget();
    scope.__ECMACT_DEVTOOLS__ = other;
    install(scope);
    expect(scope.__ECMACT_DEVTOOLS__).toBe(other);
  });

  it('installs once, also when the plugin is listed twice', () => {
    const { scope, hook } = page();
    const { attach } = hook;
    install(scope);
    expect(hook.attach).toBe(attach);
  });

  it('never breaks the page when the global refuses it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const scope: Scope = new EventTarget();
    Object.defineProperty(scope, '__ECMACT_DEVTOOLS__', {
      get: () => undefined,
      set: () => {
        throw new Error('frozen');
      },
    });
    expect(() => install(scope)).not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('a second tool (rule 2, AC-65)', () => {
  /** A tool that was there first, with a member the agent does not know. */
  const first = (tap: object | undefined) => {
    const scope: Scope = new EventTarget();
    const hook = { protocol: 1, attach: vi.fn(() => tap), mark: vi.fn() };
    scope.__ECMACT_DEVTOOLS__ = hook;
    return { scope, hook };
  };

  it('gets every record after the first one, each on its own tap', async () => {
    const order: string[] = [];
    const earlier = {
      name: 'first',
      signal: vi.fn(function (this: { name: string }) {
        order.push(this.name);
      }),
      later(this: { name: string }) {
        order.push(this.name);
      },
      error: () => order.push('first'),
    };
    const { scope, hook } = first(earlier);
    const { tap, got } = page(scope);
    expect(hook.attach).toBeInstanceOf(Function);
    tap.signal?.({}, { kind: 'signal' });
    (tap as unknown as { later(): void }).later();
    tap.error?.(thrown('both'), info(document.body));
    expect(order).toEqual(['first', 'first', 'first']);
    expect((await entries(got))[0].message).toBe('both');
  });

  it('keeps a member of a tap that is an instance of a class', () => {
    const seen: unknown[] = [];
    class Tap {
      later(value: unknown) {
        seen.push(value, this.constructor.name);
      }
    }
    const { scope } = first(new Tap());
    const { tap } = page(scope);
    (tap as unknown as { later(value: number): void }).later(1);
    expect(seen).toEqual([1, 'Tap']);
  });

  it('is not silenced by a first tool that throws in every member', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const bad = () => {
      throw new Error('first');
    };
    const { scope } = first({ error: bad, signal: bad, component: bad });
    const { tap, got } = page(scope);
    tap.error?.(thrown('still'), info(document.body));
    tap.error?.(thrown('again'), info(document.body));
    expect((await entries(got)).map((entry) => entry.message)).toEqual(['again', 'still']);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('is not silenced by a first tool that stays silent or whose attach throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const attach of [
      () => undefined,
      () => {
        throw new Error('attach');
      },
    ]) {
      const scope: Scope = new EventTarget();
      scope.__ECMACT_DEVTOOLS__ = { protocol: 1, attach };
      const { tap, got } = page(scope);
      tap.error?.(thrown('mine'), info(document.body));
      expect((await entries(got))[0].message).toBe('mine');
    }
    expect(warn).toHaveBeenCalledOnce();
  });

  it('keeps the first tool going when the agent cannot take the copy', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const earlier = { signal: vi.fn() };
    const { scope } = first(earlier);
    install(scope);
    const hook = scope.__ECMACT_DEVTOOLS__ as Hook;
    hook.ecmactOverlay.connect(() => undefined);
    return Promise.resolve().then(() => {
      vi.spyOn(globalThis, 'queueMicrotask').mockImplementation(() => {
        throw new Error('own');
      });
      expect(hook.attach(copy())).toBe(earlier);
    });
  });

  it('wraps a tool that has a member named overlay', async () => {
    const { scope } = first(undefined);
    Object.assign(scope.__ECMACT_DEVTOOLS__ as object, { overlay: {} });
    const { tap, got } = page(scope);
    tap.error?.(thrown('mine'), info(document.body));
    expect((await entries(got))[0].message).toBe('mine');
  });

  it.each([
    [
      'a tap that cannot be asked',
      () => {
        const { proxy, revoke } = Proxy.revocable({}, {});
        revoke();
        return proxy;
      },
    ],
    [
      'a getter that throws',
      () =>
        Object.defineProperty({}, 'error', {
          enumerable: true,
          get: () => {
            throw new Error('get');
          },
        }),
    ],
  ])('is not silenced by %s', async (_name, make) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { scope } = first(make());
    const { tap, got } = page(scope);
    tap.error?.(thrown('mine'), info(document.body));
    expect((await entries(got))[0].message).toBe('mine');
  });

  it('calls the mark of the first tool too, and takes its throw', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { scope, hook } = first(undefined);
    const earlier = hook.mark;
    earlier.mockImplementationOnce(() => {
      throw new Error('mark');
    });
    const mine = page(scope);
    mine.hook.mark({}, 'n', 'f', 1, 2);
    mine.hook.mark({}, 'n', 'f', 1, 2);
    expect(earlier).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('errors', () => {
  it('lists a reported error with what E08 names', async () => {
    vi.useFakeTimers({ now: 1000 });
    const { tap, got } = page();
    const element = document.createElement('em-todo-list');
    tap.error?.(thrown('boom'), { element, phase: 'event', event: 'click', handled: true });
    expect(await entries(got)).toEqual([
      {
        id: 1,
        name: 'Error',
        message: 'boom',
        stack: '    at f (/src/a.ts:1:2)',
        count: 1,
        time: 1000,
        tag: 'em-todo-list',
        phase: 'event',
        event: 'click',
      },
    ]);
  });

  it('keeps the code and the status of an HttpError', async () => {
    const { scope, got } = page();
    rejected(
      scope,
      Object.assign(thrown('failed'), { isHttpError: true, code: 'ERR_BAD_RESPONSE', status: 503 }),
    );
    rejected(scope, Object.assign(thrown('other'), { code: 'E1', status: 1 }));
    const [other, http] = await entries(got);
    expect(http).toMatchObject({ code: 'ERR_BAD_RESPONSE', status: 503 });
    expect(other).not.toHaveProperty('code');
    expect(other).not.toHaveProperty('status');
  });

  it('never reads config, response, request or cause, nor the keys (AC-68)', async () => {
    const read: string[] = [];
    const { scope, tap, got } = page();
    const error = thrown('Request failed: /api/x?access_token=abc');
    for (const key of ['config', 'response', 'request', 'cause', 'toJSON']) {
      Object.defineProperty(error, key, {
        enumerable: true,
        get: () => {
          read.push(key);
          return { headers: { Authorization: 'Bearer sesame' }, data: 'the body' };
        },
      });
    }
    Object.assign(error, { isHttpError: true, code: 'ERR_NETWORK' });
    const spy = new Proxy(error, {
      ownKeys: (target) => {
        read.push('keys');
        return Reflect.ownKeys(target);
      },
    });
    tap.error?.(spy, info(document.body));
    rejected(scope, spy);
    uncaught(scope, spy);
    await entries(got);
    expect(read).toEqual([]);
    const sent = JSON.stringify(got);
    expect(sent).toContain('access_token=…');
    for (const secret of ['abc', 'sesame', 'the body']) expect(sent).not.toContain(secret);
  });

  it('masks every text it keeps, before it cuts it (P12)', async () => {
    const { scope, got } = page();
    const long = `${'x'.repeat(1990)} http://user:hunter2@host/`;
    const error = thrown(long, `Error: ${long}\n    at f (http://a:pw@host/a.ts?token=t0p:1:2)`);
    error.name = 'Error //n:ame@x';
    uncaught(scope, error);
    const [entry] = await entries(got);
    expect(entry.message).toHaveLength(2000);
    expect(JSON.stringify(entry)).not.toMatch(/hunter2|pw@|t0p|n:ame/);
    expect(entry.stack).toBe('    at f (http://host/a.ts?token=…:1:2)');
  });

  it('keeps no strong reference to the error', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const { tap, got } = page();
    const make = () => {
      const error = thrown('held');
      tap.error?.(error, info(document.body));
      return new WeakRef(error);
    };
    const ref = make();
    await entries(got);
    await new Promise((resolve) => setTimeout(resolve, 10));
    gc();
    expect(ref.deref()).toBeUndefined();
  });

  it('cuts a stack at a whole line and masks the event and the code', async () => {
    const { scope, tap, got } = page();
    const frame = '    at loadTheList (http://localhost:5173/src/a.ts:1234:15)';
    const frames = Array.from({ length: 50 }, () => frame).join('\n');
    uncaught(scope, thrown('long', `Error: long\n${frames}`));
    tap.error?.(Object.assign(thrown('e'), { isHttpError: true, code: '?token=abc' }), {
      element: document.body,
      phase: 'event',
      event: '?sig=abc',
      handled: true,
    });
    const [event, long] = await entries(got);
    expect(long.stack.length).toBeLessThanOrEqual(2000);
    expect(long.stack.split('\n').every((line) => line.endsWith(':1234:15)'))).toBe(true);
    expect(event).toMatchObject({ code: '?token=…', event: '?sig=…' });
  });

  it('keeps no strong reference to the element, to an owner, a source or a marked object', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const scope: Scope = new EventTarget();
    const agent = install(scope)!;
    const hook = scope.__ECMACT_DEVTOOLS__ as Hook;
    const tap = hook.attach(copy()) as DevtoolsTap;
    const make = () => {
      const element = document.createElement('div');
      const [store, state, source, marked] = [{}, {}, {}, {}];
      tap.error?.(thrown('held'), info(element));
      tap.store?.(store, { signals: { state } as never });
      tap.signal?.(source, { kind: 'signal' });
      tap.signal?.(marked, { kind: 'signal' });
      hook.mark(marked, 'm', 'f', 1, 1);
      return [element, store, state, source, marked].map((value) => new WeakRef<object>(value));
    };
    const refs = make();
    expect(agent.markOf({})).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 10));
    gc();
    expect(refs.map((ref) => ref.deref())).toEqual(Array(5).fill(undefined));
  });

  it('keeps no owner alive for a signal the application still holds', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const scope: Scope = new EventTarget();
    const agent = install(scope)!;
    const tap = (scope.__ECMACT_DEVTOOLS__ as Hook).attach(copy()) as DevtoolsTap;
    const state = {};
    const make = () => {
      const store = {};
      tap.store?.(store, { signals: { state } as never });
      return new WeakRef(store);
    };
    const ref = make();
    await new Promise((resolve) => setTimeout(resolve, 10));
    gc();
    expect(ref.deref()).toBeUndefined();
    expect(agent.ownerOf(state)?.name).toBe('store #1');
  });

  it('lists a thrown string once, though the library reported it (AC-27)', async () => {
    const { scope, tap, got } = page();
    const markup = '<img src=x onerror=alert(1)>';
    tap.error?.(markup, info(document.body));
    uncaught(scope, markup);
    const list = await entries(got);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: '', message: markup, stack: '', count: 1 });
  });

  it('lists the same string again in a later task', async () => {
    vi.useFakeTimers();
    const { scope, tap, got } = page();
    tap.error?.('again', info(document.body));
    vi.runAllTimers();
    uncaught(scope, 'again');
    expect((await entries(got))[0].count).toBe(2);
  });

  it('lists a reported object once and an unreported one each time', async () => {
    const { scope, tap, got } = page();
    const shown = thrown('shown');
    tap.error?.(shown, info(document.body));
    uncaught(scope, shown);
    rejected(scope, shown);
    const loose = thrown('loose', 'Error: loose\n    at g (/src/b.ts:3:4)');
    uncaught(scope, loose);
    rejected(scope, loose);
    expect((await entries(got)).map(({ message, count }) => [message, count])).toEqual([
      ['loose', 2],
      ['shown', 1],
    ]);
  });

  it('counts the same message and top frame together, newest first (E02)', async () => {
    const { scope, got } = page();
    uncaught(scope, thrown('a'));
    uncaught(scope, thrown('a', 'Error: a\n    at z (/src/z.ts:9:9)'));
    uncaught(scope, thrown('a'));
    const list = await entries(got);
    expect(list.map(({ count, id }) => [id, count])).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  it('drops the oldest at the 101st (AC-27)', async () => {
    const { scope, got } = page();
    for (let i = 0; i <= 100; i++) uncaught(scope, thrown(`e${i}`));
    const list = await entries(got);
    expect(list).toHaveLength(100);
    expect([list[0].message, list.at(-1)?.message]).toEqual(['e100', 'e1']);
  });

  it('cuts a long message and a long stack, and keeps 50 lines', async () => {
    const { scope, got } = page();
    uncaught(scope, thrown('m'.repeat(10_000)));
    const frames = Array.from({ length: 80 }, (_, i) => `f@/s.ts:${i}:1`).join('\n');
    uncaught(scope, thrown('short', frames));
    uncaught(scope, thrown('wide', `f@/${'p'.repeat(5000)}.ts:1:1`));
    const [wide, short, long] = await entries(got);
    expect(long.message).toHaveLength(2000);
    expect(long.stack).toBe('    at f (/src/a.ts:1:2)');
    expect(short.stack.split('\n')).toHaveLength(50);
    // a line that does not fit is left out, never cut in the middle of its position
    expect(wide.stack).toBe('');
  });

  it('reads the frames of each engine, and no line of the message', async () => {
    const { scope, got } = page();
    uncaught(
      scope,
      thrown(
        'a\n    at fake (/no.ts:1:1)',
        'Error: a\n    at fake (/no.ts:1:1)\n    at real (/r.ts:2:2)',
      ),
    );
    uncaught(
      scope,
      thrown(
        's',
        'g@http://h/s.ts:3:3\n@http://h/t.ts:4:4\nmodule code@http://h/u.ts:5:5\n[native code]',
      ),
    );
    uncaught(scope, thrown('bare', 'Error: bare'));
    const [bare, firefox, v8] = await entries(got);
    expect(v8.stack).toBe('    at real (/r.ts:2:2)');
    expect(firefox.stack).toBe(
      'g@http://h/s.ts:3:3\n@http://h/t.ts:4:4\nmodule code@http://h/u.ts:5:5',
    );
    expect(bare.stack).toBe('');
  });

  it('shows what is not an Error as its text, without a stack (E06)', async () => {
    const { scope, got } = page();
    uncaught(scope, { stack: 'f@/a.ts:1:1' });
    uncaught(scope, 7);
    uncaught(scope, null, { message: 'Uncaught null' });
    uncaught(scope, undefined);
    uncaught(scope, undefined, { message: 'ResizeObserver loop' });
    uncaught(scope, null, { message: 'uncaught exception: nothing' });
    uncaught(scope, null, { message: 'Script error.' });
    rejected(scope, Object.create(null));
    expect((await entries(got)).map(({ name, message, stack }) => [name, message, stack])).toEqual([
      ['', '[unprintable]', ''],
      ['', 'Script error.', ''],
      ['', 'nothing', ''],
      ['', 'ResizeObserver loop', ''],
      ['', 'undefined', ''],
      ['', 'null', ''],
      ['', '7', ''],
      ['', '[object Object]', ''],
    ]);
  });

  it('takes an error whose parts throw', async () => {
    const { scope, tap, got } = page();
    const error = thrown('x');
    for (const key of ['name', 'message', 'stack']) {
      Object.defineProperty(error, key, {
        get: () => {
          throw new Error('getter');
        },
      });
    }
    uncaught(scope, error);
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    tap.error?.(proxy, info(document.body));
    expect((await entries(got)).map(({ message }) => message)).toEqual(['[unprintable]', '']);
  });

  it('leaves the errors of the tools out (E07)', async () => {
    const script = document.createElement('script');
    script.src = 'http://localhost/__ecmact-devtools/agent.js';
    const { scope, got } = page(new EventTarget(), script);
    uncaught(
      scope,
      thrown('ui', 'Error: ui\n    at h (http://localhost/__ecmact-devtools/ui.js:1:1)'),
    );
    rejected(scope, thrown('ui', 'h@http://localhost/__ecmact-devtools/ui.js:1:1'));
    uncaught(scope, 'x', { filename: 'http://localhost/__ecmact-devtools/ui.js' });
    rejected(
      scope,
      thrown(
        'json',
        'Error: json\n    at JSON.parse (<anonymous>)\n    at h (http://localhost/__ecmact-devtools/ui.js:1:1)',
      ),
    );
    uncaught(scope, thrown('app'));
    expect((await entries(got)).map(({ message }) => message)).toEqual(['app']);
  });

  it('never cancels an event of the window', () => {
    const { scope } = page();
    for (const type of ['error', 'unhandledrejection']) {
      const event = new Event(type, { cancelable: true });
      scope.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
  });

  it('warns once and lists nothing when its own code throws (AC-28)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { scope, tap, got } = page();
    uncaught(scope, thrown('before'));
    const before = await entries(got);
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('own');
    });
    expect(() => tap.error?.(thrown('a'), info(document.body))).not.toThrow();
    uncaught(scope, thrown('b'));
    rejected(scope, thrown('c'));
    expect(await entries(got)).toEqual(before);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('does not break when console.warn throws', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {
      throw new Error('warn');
    });
    const { tap } = page();
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('own');
    });
    expect(() => tap.error?.(thrown('a'), info(document.body))).not.toThrow();
  });
});

describe('the records and the marks', () => {
  it('names the owner of a signal of a store, a router and a resource', () => {
    const scope: Scope = new EventTarget();
    const agent = install(scope)!;
    const hook = scope.__ECMACT_DEVTOOLS__ as Hook;
    const tap = hook.attach(copy()) as DevtoolsTap;
    const [state, location, match, data, error, loading] = [{}, {}, {}, {}, {}, {}];
    const [store, router, resource] = [{}, {}, {}];
    const signals = <T>(value: object) => value as T;
    tap.store?.(store, { signals: signals({ state }) });
    tap.router?.(router, { signals: signals({ location, match }) });
    tap.resource?.(resource, { signals: signals({ data, error, loading }) });
    hook.mark(store, 'prefs', 'src/a.ts', 1, 1);
    expect(agent.ownerOf(state)).toEqual({ kind: 'store', name: 'prefs', member: 'state' });
    expect(agent.ownerOf(match)).toEqual({ kind: 'router', name: 'router #1', member: 'match' });
    expect(agent.ownerOf(loading)).toEqual({
      kind: 'resource',
      name: 'resource #1',
      member: 'loading',
    });
    expect(agent.ownerOf({})).toBeUndefined();
    tap.routerDisposed?.(router);
    tap.routerDisposed?.({});
    expect(agent.ownerOf(location)).toBeUndefined();
  });

  it('keeps the first mark of an object a copy told of, and of an element', () => {
    const scope: Scope = new EventTarget();
    const agent = install(scope)!;
    const hook = scope.__ECMACT_DEVTOOLS__ as Hook;
    const tap = hook.attach(copy()) as DevtoolsTap;
    const [source, stranger] = [() => undefined, {}];
    const element = document.createElement('div');
    const reported = document.createTextNode('');
    tap.signal?.(source, { kind: 'signal' });
    tap.component?.(reported as unknown as Element, { kind: 'component' });
    hook.mark(source, 'count', 'src/a.ts', 3, 5);
    hook.mark(source, 'again', 'src/b.ts', 1, 1);
    hook.mark(element, undefined, 'src/c.ts', 2, 1);
    hook.mark(reported, 'r', 'src/d.ts', 2, 1);
    hook.mark(stranger, 'no', 'src/a.ts', 1, 1);
    expect(agent.markOf(source)).toEqual({ name: 'count', file: 'src/a.ts', line: 3, column: 5 });
    expect(agent.markOf(element)).toMatchObject({ file: 'src/c.ts' });
    expect(agent.markOf(reported)).toMatchObject({ name: 'r' });
    expect(agent.markOf(stranger)).toBeUndefined();
  });

  it('never throws from mark', () => {
    const { hook } = page();
    const hostile = {
      get nodeType(): number {
        throw new Error('own');
      },
    };
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const value of [undefined, null, 1, 'a', true, hostile]) {
      expect(() => hook.mark(value, 'n', 'f', 1, 1)).not.toThrow();
    }
  });

  it('adds the root of the project for the editor (D240)', () => {
    const script = document.createElement('script');
    script.src = 'http://localhost/__ecmact-devtools/agent.js';
    script.dataset.root = '/home/me/app';
    const scope: Scope = new EventTarget();
    const agent = install(scope, script)!;
    expect(agent.editorFile('src/a.ts')).toBe('/home/me/app/src/a.ts');
    expect(install(new EventTarget())!.editorFile('src/a.ts')).toBe('src/a.ts');
  });
});
