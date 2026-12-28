import { afterEach, beforeAll, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createJSONStorage, type StateStorage } from '@em/store/persist';
import { createBase, createStore } from '@em/store/store';
import { effect } from '@em/signals/signals';
import { shallow } from '@em/store/shallow';
import { development, loadCopy, tool } from '@tests/devtools/reportsCopy';

interface Counter {
  count: number;
  label: string;
  inc: () => void;
}

const counter = () =>
  createBase<Counter>((set) => ({
    count: 0,
    label: 'a',
    inc: () => set((state) => ({ count: state.count + 1 })),
  }));

describe('createBase', () => {
  it('builds the state from the creator', () => {
    const store = counter();
    expect(store.getState().count).toBe(0);
    expect(store.getInitialState()).toBe(store.getState());
  });

  it('gives the creator set, get and the store', () => {
    let seen: unknown[] = [];
    const store = createBase((set, get, api) => {
      seen = [typeof set, typeof get, api];
      return { a: 1 };
    });
    expect(seen).toEqual(['function', 'function', store]);
  });

  it('merges objects into the state', () => {
    const store = counter();
    store.setState({ count: 5 });
    expect(store.getState().count).toBe(5);
    expect(store.getState().label).toBe('a');
  });

  it('accepts a function of the state', () => {
    const store = counter();
    store.getState().inc();
    store.getState().inc();
    expect(store.getState().count).toBe(2);
  });

  it('replaces the state when asked', () => {
    const store = createBase<Record<string, number>>(() => ({ a: 1, b: 2 }));
    store.setState({ c: 3 }, true);
    expect(store.getState()).toEqual({ c: 3 });
  });

  it('replaces a state that is not an object', () => {
    const store = createBase(() => 1);
    store.setState(5);
    store.setState((value) => value + 1);
    expect(store.getState()).toBe(6);
    const nothing = createBase<{ a: number } | null>(() => null);
    nothing.setState({ a: 1 });
    expect(nothing.getState()).toEqual({ a: 1 });
    nothing.setState(null);
    expect(nothing.getState()).toBeNull();
  });

  it('does not notify when the state is the same value', () => {
    const store = counter();
    const listener = vi.fn();
    store.subscribe(listener);
    store.setState(store.getState());
    store.setState((state) => state);
    expect(listener).not.toHaveBeenCalled();
  });

  it('notifies listeners with the new and the previous state', () => {
    const store = counter();
    const listener = vi.fn();
    const before = store.getState();
    store.subscribe(listener);
    store.setState({ count: 1 });
    expect(listener).toHaveBeenCalledWith(store.getState(), before);
  });

  it('stops notifying after the returned function is called', () => {
    const store = counter();
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    stop();
    store.setState({ count: 1 });
    expect(listener).not.toHaveBeenCalled();
  });

  it('lets a listener stop itself while being notified', () => {
    const store = counter();
    const other = vi.fn();
    const stop = store.subscribe(() => stop());
    store.subscribe(other);
    store.setState({ count: 1 });
    expect(other).toHaveBeenCalledTimes(1);
  });

  it('exposes the state as a signal', () => {
    const store = counter();
    const seen: number[] = [];
    effect(() => {
      seen.push(store.state.value.count);
    });
    store.setState({ count: 3 });
    expect(seen).toEqual([0, 3]);
  });

  it('runs onReady callbacks after creation, and at once afterwards', () => {
    const order: string[] = [];
    const store = createBase((_set, _get, api) => {
      api.onReady(() => order.push('ready'));
      order.push('creator');
      return {};
    });
    expect(order).toEqual(['creator', 'ready']);
    store.onReady(() => order.push('late'));
    expect(order).toEqual(['creator', 'ready', 'late']);
  });
});

describe('watch', () => {
  it('calls the listener when the selected value changes', () => {
    const store = counter();
    const listener = vi.fn();
    store.watch((state) => state.count, listener);
    store.setState({ label: 'b' });
    expect(listener).not.toHaveBeenCalled();
    store.setState({ count: 2 });
    expect(listener).toHaveBeenCalledWith(2, 0);
  });

  it('can call the listener at once', () => {
    const store = counter();
    const listener = vi.fn();
    store.watch((state) => state.count, listener, { fireImmediately: true });
    expect(listener).toHaveBeenCalledWith(0, 0);
  });

  it('compares with equalityFn', () => {
    const store = counter();
    const listener = vi.fn();
    store.watch((state) => ({ count: state.count }), listener, { equalityFn: shallow });
    store.setState({ label: 'b' });
    expect(listener).not.toHaveBeenCalled();
    store.setState({ count: 1 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('can be stopped', () => {
    const store = counter();
    const listener = vi.fn();
    store.watch((state) => state.count, listener)();
    store.setState({ count: 1 });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('select', () => {
  it('follows a part of the state as a signal', () => {
    const store = counter();
    const count = store.select((state) => state.count);
    expect(count.value).toBe(0);
    store.setState({ count: 4 });
    expect(count.value).toBe(4);
  });

  it('does not change when something else does', () => {
    const store = counter();
    const count = store.select((state) => state.count);
    const seen: number[] = [];
    effect(() => {
      seen.push(count.value);
    });
    store.setState({ label: 'b' });
    expect(seen).toEqual([0]);
  });

  it('keeps the previous value while equalityFn says nothing changed', () => {
    const store = counter();
    const pair = store.select((state) => ({ count: state.count }), shallow);
    const first = pair.value;
    store.setState({ label: 'b' });
    expect(pair.value).toBe(first);
    store.setState({ count: 9 });
    expect(pair.value).not.toBe(first);
    expect(pair.value).toEqual({ count: 9 });
  });
});

describe('createStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const cart = () =>
    createStore({ items: [] as string[], note: '' }, (set, get) => ({
      add: (item: string) => set((state) => ({ items: [...state.items, item] })),
      count: () => get().items.length,
    }));

  it('has the values and the actions as properties', () => {
    const store = cart();
    store.add('book');
    expect(store.items).toEqual(['book']);
    expect(store.count()).toBe(1);
    expect(store.getState().items).toEqual(['book']);
    expect(Object.keys(store)).toEqual(expect.arrayContaining(['items', 'note', 'add', 'count']));
  });

  it('works without actions', () => {
    const store = createStore({ count: 1 });
    store.setState({ count: 2 });
    expect(store.count).toBe(2);
  });

  it('follows a value inside an effect, and only that value', () => {
    const store = cart();
    const seen = vi.fn(() => void store.note);
    effect(seen);
    store.add('book');
    expect(seen).toHaveBeenCalledTimes(1);
    store.setState({ note: 'x' });
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('gives the actions the store', () => {
    const store = createStore({ count: 0 }, (_set, _get, api) => ({
      reset: () => api.setState({ count: 0 }),
    }));
    store.setState({ count: 5 });
    store.reset();
    expect(store.count).toBe(0);
  });

  it('keeps things in the actions that are not functions', () => {
    const store = createStore({ count: 0 }, () => ({ limit: 3 }));
    expect(store.limit).toBe(3);
  });

  it('refuses a name that the store uses itself', () => {
    expect(() => createStore({ select: 1 } as never)).toThrow('a store uses "select" itself');
    expect(() => createStore({ count: 0 }, () => ({ subscribe: () => {} }) as never)).toThrow(
      TypeError,
    );
  });

  it('infers the types of the values and the actions', () => {
    const store = cart();
    expectTypeOf(store.items).toEqualTypeOf<string[]>();
    expectTypeOf(store.add).toEqualTypeOf<(item: string) => void>();
    expectTypeOf(store.getState().count).toEqualTypeOf<() => number>();
    const wrong = () => {
      // @ts-expect-error a reserved name
      createStore({ state: 1 });
      // @ts-expect-error values are read only, change them with an action
      store.note = 'x';
    };
    expect(wrong).toThrow(TypeError);
  });

  it('persists the state with the persist option', () => {
    const data = new Map<string, string>();
    const strings: StateStorage = {
      getItem: (name) => data.get(name) ?? null,
      setItem: (name, value) => void data.set(name, value),
      removeItem: (name) => void data.delete(name),
    };
    const make = () =>
      createStore(
        { count: 0 },
        (set) => ({ inc: () => set((state) => ({ count: state.count + 1 })) }),
        { persist: { name: 'counter', storage: createJSONStorage(() => strings) } },
      );
    const first = make();
    first.inc();
    expect(JSON.parse(data.get('counter')!).state.count).toBe(1);
    const second = make();
    expect(second.count).toBe(1);
    expect(second.persist?.hasHydrated()).toBe(true);
    second.inc();
    expect(second.count).toBe(2);
  });

  it('names the changes after the actions for the devtools', () => {
    const send = vi.fn();
    const connect = vi.fn(() => ({ init: vi.fn(), send, subscribe: vi.fn() }));
    vi.stubGlobal('__REDUX_DEVTOOLS_EXTENSION__', { connect });
    const make = (devtools: boolean | { name: string }) =>
      createStore(
        { count: 0 },
        (set) => ({
          inc: () => set((state) => ({ count: state.count + 1 })),
          set: (count: number) => set({ count }, false, 'custom'),
        }),
        { devtools },
      );
    const plain = make(true);
    plain.inc();
    expect(send).toHaveBeenLastCalledWith({ type: 'inc' }, expect.objectContaining({ count: 1 }));
    plain.setState({ count: 5 });
    expect(send).toHaveBeenLastCalledWith({ type: 'anonymous' }, expect.anything());
    const named = make({ name: 'counter' });
    named.inc();
    expect(send).toHaveBeenLastCalledWith({ type: 'counter/inc' }, expect.anything());
    named.set(3);
    expect(send).toHaveBeenLastCalledWith({ type: 'custom' }, expect.anything());
    expect(connect).toHaveBeenLastCalledWith({ name: 'counter' });
  });

  it('does not connect to the devtools unless asked', () => {
    const connect = vi.fn();
    vi.stubGlobal('__REDUX_DEVTOOLS_EXTENSION__', { connect });
    createStore({ count: 0 });
    createStore({ count: 0 }, undefined, { devtools: false });
    expect(connect).not.toHaveBeenCalled();
  });

  it('restores the action name when an action calls another one or throws', () => {
    const send = vi.fn();
    vi.stubGlobal('__REDUX_DEVTOOLS_EXTENSION__', {
      connect: () => ({ init: vi.fn(), send, subscribe: vi.fn() }),
    });
    const store = createStore(
      { count: 0 },
      (set) => ({
        fail: () => {
          throw new Error('x');
        },
        inner: () => set({ count: 1 }),
        outer: () => {
          store.inner();
          set({ count: 2 });
        },
      }),
      { devtools: true },
    );
    expect(() => store.fail()).toThrow('x');
    store.outer();
    expect(send.mock.calls.map(([action]) => action.type)).toEqual(['inner', 'outer']);
    store.setState({ count: 3 });
    expect(send).toHaveBeenLastCalledWith({ type: 'anonymous' }, expect.anything());
  });
});

describe.runIf(development)('the store records', () => {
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

  const counter = (options = {}) =>
    copy.library.createStore(
      { count: 0 },
      (set) => ({ inc: () => set((state) => ({ count: state.count + 1 })) }),
      options,
    );

  // AC-01
  it('tells of a store, then of each change an action makes, with no signal of the store', () => {
    const store = counter({ devtools: { name: 'counter' } });
    const initial = store.getState();
    store.inc();
    expect(tool.records).toStrictEqual([
      ['store', store, { name: 'counter', signals: { state: store.state } }],
      ['storeChange', store, { state: store.getState(), previous: initial }],
    ]);
    expect(store.count).toBe(1);
    expect(tool.records[0]![1]).toBe(store);
    expect((tool.records[0]![2] as { signals: { state: object } }).signals.state).toBe(store.state);
  });

  it('names no store that was given no name, and tells nothing when nothing changes', () => {
    const store = counter({ devtools: true });
    store.setState(store.getState(), true);
    expect(tool.records).toHaveLength(1);
    expect((tool.records[0]![2] as { name?: string }).name).toBeUndefined();
  });

  it('tells a change that a reader makes after the one it answers', () => {
    const store = counter();
    store.subscribe((state) => {
      if (state.count === 1) store.inc();
    });
    store.inc();
    expect(
      tool.records.slice(1).map((entry) => (entry[2] as { state: { count: number } }).state.count),
    ).toEqual([1, 2]);
  });

  // AC-67
  it('tells no change for what `persist` read back while the store was created', () => {
    const storage = {
      getItem: () => ({ state: { count: 7 }, version: 0 }),
      setItem: () => {},
      removeItem: () => {},
    };
    const store = counter({ persist: { name: 'records', storage } });
    expect(store.count).toBe(7);
    expect(tool.records.map((entry) => entry[0])).toEqual(['store']);
    store.setState({ count: 8 });
    expect(tool.records[1]).toStrictEqual([
      'storeChange',
      store,
      { state: store.getState(), previous: expect.objectContaining({ count: 7 }) },
    ]);
  });

  // AC-75
  it('tells of a change whose effect throws, and lets the error leave', () => {
    const store = counter();
    const initial = store.getState();
    const stop = copy.library.effect(() => {
      if (store.count > 0) throw new Error('broken effect');
    });
    expect(() => store.inc()).toThrow('broken effect');
    expect(tool.records[1]).toStrictEqual([
      'storeChange',
      store,
      { state: store.getState(), previous: initial },
    ]);
    stop();
  });

  // AC-73
  it('names the state signal as the source of a node bound to a field', () => {
    const store = counter();
    const text = copy.library.tags.p(() => String(store.count));
    copy.library.mount(document.body, text);
    expect(copy.inspect.sources(text.firstChild!)).toHaveLength(1);
    expect(copy.inspect.sources(text.firstChild!)[0]).toBe(store.state);
    expect(copy.inspect.readers(store.state).nodes).toEqual([text.firstChild]);
  });

  // AC-03
  it('keeps the store working when the members throw, and warns once a member', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = () => {
      throw new Error('broken tool');
    };
    tool.on = { store: broken, storeChange: broken };
    const store = counter();
    counter();
    store.inc();
    store.inc();
    expect(store.count).toBe(2);
    expect(log).toHaveBeenCalledTimes(2);
  });
});
