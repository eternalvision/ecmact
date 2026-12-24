import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configure, resetConfig } from '@em/core/config';
import { readHook } from '@em/devtools/hook';
import { computed, effect, signal, silentComputed, silentSignal } from '@em/signals/signals';
import type { DevtoolsCopy, DevtoolsHook, DevtoolsTap } from '@em/types/devtools';
import { resetWarnings } from '@em/utils/warn';

/**
 * The development copy, with a tool on the global before the library is evaluated: what it is told is forwarded to
 * `holder`, which each test fills. The factory imports nothing: the flag and the signals module import each other, and
 * a browser never settles a mock that waits for its own importer (D238).
 */
const tool = vi.hoisted(() => {
  const holder: { tap: Record<string, (...args: unknown[]) => void> } = { tap: {} };
  const copies: DevtoolsCopy[] = [];
  vi.stubGlobal('__ECMACT_DEVTOOLS__', {
    protocol: 1,
    attach: (copy: DevtoolsCopy) => {
      copies.push(copy);
      return {
        signal: (...args: unknown[]) => holder.tap.signal?.(...args),
        change: (...args: unknown[]) => holder.tap.change?.(...args),
      };
    },
  });
  return { holder, copies };
});

// `warn` is outside the circle, so the factory may import it.
vi.mock('@em/devtools/flag', async () => ({
  dev: true,
  version: '9.9.9',
  ownWarn: (await import('@em/utils/warn')).warn,
}));

/** Puts a hook on the global and reads it again, as a copy does when it is evaluated (D29). */
const read = (hook: unknown) => {
  vi.stubGlobal('__ECMACT_DEVTOOLS__', hook);
  return readHook();
};

/** A hook of protocol 1 whose `attach` returns the given tap. */
const hookOf = (tap: DevtoolsTap): DevtoolsHook => ({ protocol: 1, attach: () => tap });

/** The names of the members of the tap. */
const members = [
  'signal',
  'change',
  'component',
  'connected',
  'disconnected',
  'mount',
  'error',
  'store',
  'storeChange',
  'router',
  'navigation',
  'routerDisposed',
  'resource',
  'request',
] as const;

beforeEach(() => {
  tool.holder.tap = {};
  resetWarnings();
});

afterEach(() => {
  resetConfig();
  vi.restoreAllMocks();
});

afterAll(() => vi.unstubAllGlobals());

describe('the attach', () => {
  it('leaves the copy unobserved without a hook', () => {
    expect(read(undefined)).toBeUndefined();
  });

  it.each([
    ['is null', null],
    ['is a string', 'devtools'],
    ['is a function', Object.assign(() => {}, { protocol: 1, attach: () => ({}) })],
    ['speaks protocol 2', { protocol: 2, attach: () => ({}) }],
    ['has no function `attach`', { protocol: 1, attach: 'yes' }],
  ])('leaves the copy unobserved when the hook %s', (_, hook) => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(read(hook)).toBeUndefined();
    expect(log).not.toHaveBeenCalled();
  });

  it('leaves the copy unobserved and says so once when `attach` throws', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const hook = {
      protocol: 1,
      attach: () => {
        throw new Error('broken tool');
      },
    };
    expect(read(hook)).toBeUndefined();
    expect(read(hook)).toBeUndefined();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]![0]).toContain('attach');
  });

  it('stays silent when `attach` returns nothing', () => {
    expect(read({ protocol: 1, attach: () => undefined })).toBeUndefined();
  });

  it('calls `attach` on the hook with a copy that names protocol, version and inspect', () => {
    const attach = vi.fn<(copy: DevtoolsCopy) => undefined>();
    const hook = { protocol: 1, attach };
    read(hook);
    expect(attach.mock.contexts[0]).toBe(hook);
    const copy = attach.mock.calls[0]![0];
    expect(copy.protocol).toBe(1);
    expect(copy.version).toBe('9.9.9');
    const node = document.createTextNode('');
    expect(copy.inspect.read({})).toEqual({ value: undefined, state: 'never' });
    expect(copy.inspect.readers({})).toEqual({ nodes: [], sources: [], effects: 0 });
    expect(copy.inspect.sources(node)).toEqual([]);
  });

  it('attached the copy of this file once, when it was evaluated', () => {
    expect(tool.copies).toHaveLength(1);
  });
});

describe('the wrapped tap', () => {
  it('calls each member on the tap itself with the arguments, and has no member the tap lacks', () => {
    const seen: unknown[][] = [];
    const tap = Object.fromEntries(
      members.map((name) => [
        name,
        function (this: unknown, ...args: unknown[]) {
          seen.push([name, this, ...args]);
        },
      ]),
    ) as DevtoolsTap;
    const wrapped = read(hookOf(tap))! as Record<string, (a: number, b: number) => void>;
    for (const name of members) wrapped[name]!(1, 2);
    expect(seen).toEqual(members.map((name) => [name, tap, 1, 2]));
    expect(Object.keys(read(hookOf({ change: () => {} }))!)).toEqual(['change']);
  });

  it('reports a member that throws once and goes on calling it', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calls = vi.fn(() => {
      throw new Error('broken tool');
    });
    const wrapped = read(hookOf(Object.fromEntries(members.map((name) => [name, calls]))))!;
    for (const name of members) {
      const member = wrapped[name] as () => void;
      expect(member).not.toThrow();
      expect(member).not.toThrow();
    }
    expect(calls).toHaveBeenCalledTimes(members.length * 2);
    expect(log).toHaveBeenCalledTimes(members.length);
    members.forEach((name, index) => expect(log.mock.calls[index]![0]).toContain(`"${name}"`));
  });

  it('says nothing when warnings are off', () => {
    configure({ warnings: false });
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    read(
      hookOf({
        change: () => {
          throw new Error('broken tool');
        },
      }),
    )!.change!({});
    expect(log).not.toHaveBeenCalled();
  });
});

describe('the signal records', () => {
  it('tells of a signal and a computed value that the public factories make, and of their changes', () => {
    const signals = vi.fn();
    const changes = vi.fn();
    tool.holder.tap = { signal: signals, change: changes };
    const count = signal(1);
    const double = computed(() => count.value * 2);
    expect(signals.mock.calls).toEqual([
      [count, { kind: 'signal' }],
      [double, { kind: 'computed' }],
    ]);
    // the objects themselves (7.1), which `toEqual` cannot tell apart
    expect(signals.mock.calls[0]![0]).toBe(count);
    expect(signals.mock.calls[1]![0]).toBe(double);
    const stop = effect(() => void double.value);
    count.value = 2;
    expect(changes.mock.calls).toEqual([[count], [double]]);
    count.value = 2;
    expect(changes).toHaveBeenCalledTimes(2);
    stop();
  });

  it('tells of a computed value with `equals` only when its value changed', () => {
    const changes = vi.fn();
    tool.holder.tap = { change: changes };
    const count = signal(1);
    const odd = computed(
      () => count.value % 2,
      (a, b) => a === b,
    );
    const stop = effect(() => void odd.value);
    count.value = 3;
    expect(changes.mock.calls).toEqual([[count]]);
    count.value = 4;
    expect(changes.mock.calls).toEqual([[count], [count], [odd]]);
    stop();
  });

  // `flagOn` hands this pair out as `ownSignal` and `ownComputed` (checked in `flagOn.test.ts`)
  it('tells nothing of the creation of the silent pair, but of its changes', () => {
    const signals = vi.fn();
    const changes = vi.fn();
    tool.holder.tap = { signal: signals, change: changes };
    const count = silentSignal(1);
    const double = silentComputed(() => count.value * 2);
    expect(double.value).toBe(2);
    count.value = 2;
    expect(signals).not.toHaveBeenCalled();
    expect(changes.mock.calls).toEqual([[count], [double]]);
  });

  it('keeps the application working when every member throws', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = () => {
      throw new Error('broken tool');
    };
    tool.holder.tap = { signal: broken, change: broken };
    const count = signal(1);
    const double = computed(() => count.value * 2);
    const seen: number[] = [];
    const stop = effect(() => void seen.push(double.value));
    count.value = 2;
    count.value = 3;
    expect(seen).toEqual([2, 4, 6]);
    expect(log).toHaveBeenCalledTimes(2);
    stop();
  });

  // AC-66
  it('charges no effect with what the tap reads', () => {
    const other = signal(0);
    tool.holder.tap = { signal: () => void other.value, change: () => void other.value };
    const source = signal(0);
    let runs = 0;
    const stop = effect(() => {
      runs++;
      signal(0);
      source.value = 1;
    });
    other.value = 1;
    expect(runs).toBe(1);
    stop();
  });
});
