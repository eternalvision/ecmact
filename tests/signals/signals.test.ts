import { describe, expect, expectTypeOf, inject, it, vi } from 'vitest';
import {
  batch,
  computed,
  effect,
  isSignal,
  onCleanup,
  owned,
  signal,
  untracked,
  watch,
  type ReadonlySignal,
  type Signal,
} from '@em/signals/signals';
import { bind } from '@em/render/bindings';
import type { DevtoolsCopy } from '@em/types/devtools';

describe('signal', () => {
  it('holds a value', () => {
    const count = signal(1);
    expect(count.value).toBe(1);
    count.value = 2;
    expect(count.value).toBe(2);
    expect(count.peek()).toBe(2);
  });

  it('does not notify when the value is the same', () => {
    const count = signal(1);
    const run = vi.fn(() => void count.value);
    effect(run);
    count.value = 1;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('treats NaN as equal to NaN', () => {
    const value = signal(NaN);
    const run = vi.fn(() => void value.value);
    effect(run);
    value.value = NaN;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('peek does not subscribe', () => {
    const count = signal(1);
    const run = vi.fn(() => void count.peek());
    effect(run);
    count.value = 2;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('is typed as writable', () => {
    expectTypeOf(signal(1)).toEqualTypeOf<Signal<number>>();
    expectTypeOf(signal('a').value).toEqualTypeOf<string>();
  });
});

describe('effect', () => {
  it('runs immediately and again when a dependency changes', () => {
    const count = signal(0);
    const seen: number[] = [];
    effect(() => void seen.push(count.value));
    count.value = 1;
    count.value = 2;
    expect(seen).toEqual([0, 1, 2]);
  });

  it('stops after dispose and ignores a second dispose', () => {
    const count = signal(0);
    const run = vi.fn(() => void count.value);
    const dispose = effect(run);
    dispose();
    dispose();
    count.value = 1;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs the returned cleanup before each rerun and on dispose', () => {
    const count = signal(0);
    const cleanup = vi.fn();
    const dispose = effect(() => {
      void count.value;
      return cleanup;
    });
    expect(cleanup).not.toHaveBeenCalled();
    count.value = 1;
    expect(cleanup).toHaveBeenCalledTimes(1);
    dispose();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });

  it('works when the effect returns nothing', () => {
    const count = signal(0);
    const dispose = effect(() => void count.value);
    count.value = 1;
    expect(() => dispose()).not.toThrow();
  });

  it('tracks dependencies dynamically', () => {
    const flag = signal(true);
    const a = signal('a');
    const b = signal('b');
    const run = vi.fn(() => void (flag.value ? a.value : b.value));
    effect(run);
    b.value = 'b2';
    expect(run).toHaveBeenCalledTimes(1);
    flag.value = false;
    expect(run).toHaveBeenCalledTimes(2);
    a.value = 'a2';
    expect(run).toHaveBeenCalledTimes(2);
    b.value = 'b3';
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('can be nested without leaking tracking to the outer effect', () => {
    const outer = signal(0);
    const inner = signal(0);
    const innerRun = vi.fn(() => void inner.value);
    const outerRun = vi.fn(() => {
      void outer.value;
      effect(innerRun);
    });
    effect(outerRun);
    inner.value = 1;
    expect(outerRun).toHaveBeenCalledTimes(1);
    expect(innerRun).toHaveBeenCalledTimes(2);
  });

  it('runs every effect and rethrows the first error', () => {
    const count = signal(0);
    const later = vi.fn(() => void count.value);
    effect(() => {
      if (count.value > 0) throw new Error('first');
    });
    effect(() => {
      if (count.value > 0) throw new Error('second');
    });
    effect(later);
    expect(() => (count.value = 1)).toThrow('first');
    expect(later).toHaveBeenCalledTimes(2);
  });

  it('can still run after an error', () => {
    const count = signal(0);
    const seen: number[] = [];
    effect(() => {
      seen.push(count.value);
      if (count.value === 1) throw new Error('boom');
    });
    expect(() => (count.value = 1)).toThrow('boom');
    count.value = 2;
    expect(seen).toEqual([0, 1, 2]);
  });

  it('stops an effect that keeps triggering itself', () => {
    const count = signal(0);
    expect(() =>
      effect(() => {
        void count.value;
        count.value = count.peek() + 1;
      }),
    ).toThrow('did not settle');
  });

  it('lets an effect update other signals', () => {
    const source = signal(1);
    const target = signal(0);
    effect(() => {
      target.value = source.value * 2;
    });
    source.value = 5;
    expect(target.value).toBe(10);
  });
});

describe('computed', () => {
  it('derives a value lazily and memoizes it', () => {
    const count = signal(2);
    const fn = vi.fn(() => count.value * 2);
    const double = computed(fn);
    expect(fn).not.toHaveBeenCalled();
    expect(double.value).toBe(4);
    expect(double.value).toBe(4);
    expect(fn).toHaveBeenCalledTimes(1);
    count.value = 3;
    expect(double.value).toBe(6);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('peek reads without subscribing', () => {
    const count = signal(1);
    const double = computed(() => count.value * 2);
    const run = vi.fn(() => void double.peek());
    effect(run);
    count.value = 2;
    expect(run).toHaveBeenCalledTimes(1);
    expect(double.peek()).toBe(4);
  });

  it('chains', () => {
    const count = signal(1);
    const double = computed(() => count.value * 2);
    const label = computed(() => `value ${double.value}`);
    expect(label.value).toBe('value 2');
    count.value = 2;
    expect(label.value).toBe('value 4');
  });

  it('notifies effects once for a diamond', () => {
    const source = signal(1);
    const left = computed(() => source.value + 1);
    const right = computed(() => source.value * 2);
    const run = vi.fn(() => void (left.value + right.value));
    effect(run);
    source.value = 2;
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('does not notify again while it is already dirty', () => {
    const a = signal(1);
    const b = signal(1);
    const sum = computed(() => a.value + b.value);
    const run = vi.fn(() => void sum.value);
    effect(run);
    batch(() => {
      a.value = 2;
      b.value = 2;
    });
    expect(run).toHaveBeenCalledTimes(2);
    expect(sum.value).toBe(4);
  });

  it('drops dependencies it no longer reads', () => {
    const flag = signal(true);
    const a = signal(1);
    const b = signal(2);
    const fn = vi.fn(() => (flag.value ? a.value : b.value));
    const picked = computed(fn);
    expect(picked.value).toBe(1);
    flag.value = false;
    expect(picked.value).toBe(2);
    a.value = 10;
    expect(picked.value).toBe(2);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('is typed as read only', () => {
    expectTypeOf(computed(() => 1)).toEqualTypeOf<ReadonlySignal<number>>();
  });
});

describe('subscribe', () => {
  it('calls the listener immediately and on changes', () => {
    const count = signal(0);
    const listener = vi.fn();
    count.subscribe(listener);
    count.value = 1;
    expect(listener.mock.calls).toEqual([[0], [1]]);
  });

  it('stops after unsubscribe', () => {
    const count = signal(0);
    const listener = vi.fn();
    const unsubscribe = count.subscribe(listener);
    unsubscribe();
    count.value = 1;
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not track signals read inside the listener', () => {
    const count = signal(0);
    const other = signal(0);
    const listener = vi.fn(() => void other.value);
    count.subscribe(listener);
    other.value = 1;
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('works on computed signals', () => {
    const count = signal(1);
    const double = computed(() => count.value * 2);
    const listener = vi.fn();
    double.subscribe(listener);
    count.value = 2;
    expect(listener.mock.calls).toEqual([[2], [4]]);
  });

  it('does not track signals read inside a computed listener', () => {
    const count = signal(1);
    const other = signal(0);
    const double = computed(() => count.value * 2);
    const listener = vi.fn(() => void other.value);
    double.subscribe(listener);
    other.value = 1;
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('batch', () => {
  it('runs effects once after the batch', () => {
    const a = signal(1);
    const b = signal(1);
    const run = vi.fn(() => void (a.value + b.value));
    effect(run);
    batch(() => {
      a.value = 2;
      b.value = 2;
      expect(run).toHaveBeenCalledTimes(1);
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('returns the result of the callback', () => {
    expect(batch(() => 42)).toBe(42);
  });

  it('flushes only when the outermost batch ends', () => {
    const count = signal(0);
    const run = vi.fn(() => void count.value);
    effect(run);
    batch(() => {
      batch(() => {
        count.value = 1;
      });
      expect(run).toHaveBeenCalledTimes(1);
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('flushes even when the callback throws', () => {
    const count = signal(0);
    const run = vi.fn(() => void count.value);
    effect(run);
    expect(() =>
      batch(() => {
        count.value = 1;
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('untracked', () => {
  it('reads without subscribing', () => {
    const count = signal(0);
    const run = vi.fn(() => void untracked(() => count.value));
    effect(run);
    count.value = 1;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('returns the result and restores tracking', () => {
    const a = signal(0);
    const b = signal(0);
    const run = vi.fn(() => {
      expect(untracked(() => 7)).toBe(7);
      void b.value;
      void a.value;
    });
    effect(run);
    b.value = 1;
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('restores tracking when the callback throws', () => {
    const count = signal(0);
    const run = vi.fn(() => {
      expect(() =>
        untracked(() => {
          throw new Error('boom');
        }),
      ).toThrow('boom');
      void count.value;
    });
    effect(run);
    count.value = 1;
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('isSignal', () => {
  it('recognizes signals and computed signals', () => {
    expect(isSignal(signal(1))).toBe(true);
    expect(isSignal(computed(() => 1))).toBe(true);
  });

  it('rejects everything else', () => {
    expect(isSignal(null)).toBe(false);
    expect(isSignal(undefined)).toBe(false);
    expect(isSignal(1)).toBe(false);
    expect(isSignal('a')).toBe(false);
    expect(isSignal({ value: 1 })).toBe(false);
    expect(isSignal(() => 1)).toBe(false);
  });
});

describe('computed with equals', () => {
  it('keeps the previous value and does not notify readers while values are equal', () => {
    const source = signal({ a: 1, b: 1 });
    const a = computed(
      () => ({ a: source.value.a }),
      (x, y) => x.a === y.a,
    );
    const first = a.value;
    const seen: number[] = [];
    effect(() => {
      seen.push(a.value.a);
    });
    source.value = { a: 1, b: 2 };
    expect(a.value).toBe(first);
    expect(seen).toEqual([1]);
  });

  it('notifies readers when the value differs', () => {
    const source = signal(1);
    const parity = computed(
      () => source.value % 2,
      (x, y) => x === y,
    );
    const seen: number[] = [];
    effect(() => {
      seen.push(parity.value);
    });
    source.value = 3;
    source.value = 4;
    expect(seen).toEqual([1, 0]);
  });

  it('does nothing while it is stale and has not been read', () => {
    const source = signal(1);
    const parity = computed(
      () => source.value % 2,
      (x, y) => x === y,
    );
    source.value = 2;
    expect(parity.value).toBe(0);
  });
});

describe('computed released by its last reader', () => {
  const same = (x: number, y: number) => x === y;

  it('stops running its function after its readers are disposed (equals)', () => {
    const source = signal(0);
    const fn = vi.fn(() => source.value * 2);
    const derived = computed(fn, same);
    const [, dispose] = owned(() => {
      effect(() => void derived.value);
    });
    expect(fn).toHaveBeenCalledTimes(1);
    source.value = 1;
    expect(fn).toHaveBeenCalledTimes(2);
    dispose();
    source.value = 2;
    source.value = 3;
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('relinks on the next read and returns the current value', () => {
    const source = signal(1);
    const fn = vi.fn(() => source.value * 2);
    const derived = computed(fn, same);
    const stop = effect(() => void derived.value);
    stop();
    source.value = 5;
    expect(derived.value).toBe(10);
    expect(fn).toHaveBeenCalledTimes(2);
    const seen: number[] = [];
    effect(() => {
      seen.push(derived.value);
    });
    source.value = 6;
    expect(seen).toEqual([10, 12]);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('stops the function once the last of several readers is gone', () => {
    const source = signal(0);
    const fn = vi.fn(() => source.value);
    const derived = computed(fn, same);
    const stopA = effect(() => void derived.value);
    const stopB = effect(() => void derived.value);
    stopA();
    source.value = 1;
    expect(fn).toHaveBeenCalledTimes(2);
    stopB();
    source.value = 2;
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('releases a chain of computed values', () => {
    const source = signal(0);
    const first = vi.fn(() => source.value + 1);
    const second = vi.fn(() => a.value + 1);
    const a = computed(first, same);
    const b = computed(second, same);
    const stop = effect(() => void b.value);
    source.value = 1;
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    stop();
    source.value = 2;
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);
    expect(b.value).toBe(4);
  });

  it('keeps a computed value that another computed value still reads', () => {
    const source = signal(0);
    const shared = vi.fn(() => source.value);
    const base = computed(shared, same);
    const other = computed(() => base.value + 1);
    const stopBase = effect(() => void base.value);
    const stopOther = effect(() => void other.value);
    stopBase();
    source.value = 1;
    expect(shared).toHaveBeenCalledTimes(2);
    stopOther();
    source.value = 2;
    expect(shared).toHaveBeenCalledTimes(2);
  });

  it('keeps the cache when a reader runs again and reads it again', () => {
    const source = signal(0);
    const trigger = signal(0);
    const fn = vi.fn(() => source.value);
    const derived = computed(fn, same);
    const stop = effect(() => {
      void trigger.value;
      void derived.value;
    });
    trigger.value = 1;
    trigger.value = 2;
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });

  it('keeps the cache when a computed reader recomputes and reads it again', () => {
    const trigger = signal(0);
    const fn = vi.fn(() => 1);
    const inner = computed(fn, same);
    const outer = computed(() => trigger.value + inner.value);
    const stop = effect(() => void outer.value);
    trigger.value = 1;
    expect(outer.value).toBe(2);
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });

  it('releases a computed value that a reader stops reading', () => {
    const useIt = signal(true);
    const source = signal(0);
    const fn = vi.fn(() => source.value);
    const derived = computed(fn, same);
    const stop = effect(() => {
      if (useIt.value) void derived.value;
    });
    useIt.value = false;
    source.value = 1;
    source.value = 2;
    expect(fn).toHaveBeenCalledTimes(1);
    useIt.value = true;
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
  });

  it('releases a computed value that a computed reader stops reading', () => {
    const useIt = signal(true);
    const source = signal(0);
    const fn = vi.fn(() => source.value);
    const inner = computed(fn, same);
    const outer = computed(() => (useIt.value ? inner.value : -1));
    const stop = effect(() => void outer.value);
    useIt.value = false;
    source.value = 1;
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });

  it('releases the computed values that the readers dropped when an effect throws', () => {
    const source = signal(0);
    const boom = signal(false);
    const fn = vi.fn(() => source.value);
    const derived = computed(fn, same);
    const stop = effect(() => {
      if (boom.value) throw new Error('boom');
      void derived.value;
    });
    expect(() => {
      boom.value = true;
    }).toThrow('boom');
    source.value = 1;
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });

  it('releases when a reader is disposed while effects are flushing', () => {
    const source = signal(0);
    const fn = vi.fn(() => source.value);
    const derived = computed(fn, same);
    const stopReader = effect(() => void derived.value);
    const stopper = effect(() => {
      if (source.value === 1) stopReader();
    });
    source.value = 1;
    source.value = 2;
    expect(fn).toHaveBeenCalledTimes(2);
    stopper();
  });
});

describe('computed release edge cases', () => {
  it('finishes a computation that its own write released halfway', () => {
    const a = signal(1);
    const b = signal(10);
    const show = signal(true);
    const c = computed(() => {
      const x = a.value;
      if (x > 5) untracked(() => (show.value = false));
      return x + b.value;
    }, Object.is);
    const stop = effect(() => {
      if (show.value) void c.value;
    });
    a.value = 6;
    expect(c.value).toBe(16);
    a.value = 7;
    expect(c.value).toBe(17);
    b.value = 20;
    expect(c.value).toBe(27);
    stop();
  });

  it('finishes a computation whose function stops its only reader', () => {
    const a = signal(1);
    const b = signal(10);
    const trigger = signal(0);
    let stopReader = () => {};
    let arm = false;
    const c = computed(() => {
      const x = a.value;
      if (arm) {
        arm = false;
        stopReader();
      }
      return x + b.value;
    });
    stopReader = effect(() => {
      void trigger.value;
      void c.value;
    });
    batch(() => {
      a.value = 2;
      arm = true;
      expect(c.peek()).toBe(12);
    });
    a.value = 100;
    expect(c.value).toBe(110);
    b.value = 20;
    expect(c.value).toBe(120);
  });

  it('does not run its function after a release in the middle of a computation', () => {
    const a = signal(1);
    const b = signal(10);
    const show = signal(true);
    const fn = vi.fn(() => {
      const x = a.value;
      if (x > 5) untracked(() => (show.value = false));
      return x + b.value;
    });
    const c = computed(fn, Object.is);
    effect(() => {
      if (show.value) void c.value;
    });
    a.value = 6;
    const runs = fn.mock.calls.length;
    b.value = 20;
    b.value = 30;
    a.value = 7;
    expect(fn).toHaveBeenCalledTimes(runs);
  });

  it('finishes a computation that is read again by a flush it started', () => {
    const a = signal(1);
    const b = signal(10);
    const mode = signal('idle');
    const fn = vi.fn(() => {
      const x = a.value;
      if (x > 5) {
        untracked(() => (mode.value = 'read'));
        untracked(() => (mode.value = 'drop'));
      }
      return x + b.value;
    });
    const c = computed(fn, Object.is);
    effect(() => {
      if (mode.value !== 'drop') void c.value;
    });
    a.value = 6;
    const runs = fn.mock.calls.length;
    b.value = 20;
    b.value = 30;
    expect(fn).toHaveBeenCalledTimes(runs);
    a.value = 7;
    expect(c.peek()).toBe(37);
  });

  it('compares with the value from before a computation that was read again inside it', () => {
    const s = signal(0);
    const gate = signal(false);
    const mid = computed(() => {
      const v = s.value;
      untracked(() => (gate.value = v > 0));
      return v;
    });
    const c = computed(() => mid.value * 10, Object.is);
    let a = -1;
    let b = -1;
    effect(() => {
      a = c.value;
    });
    effect(() => {
      if (gate.value) b = c.value;
    });
    s.value = 1;
    expect(a).toBe(10);
    expect(b).toBe(10);
  });

  it('keeps notifying readers after an equals function threw', () => {
    const source = signal(0);
    const seen: (number | string)[] = [];
    const c = computed(
      () => source.value,
      (x, y) => {
        if (y === 3) throw new Error('equals');
        return x === y;
      },
    );
    effect(() => {
      seen.push(c.value);
    });
    expect(() => {
      source.value = 3;
    }).toThrow('equals');
    source.value = 4;
    source.value = 5;
    expect(seen).toEqual([0, 4, 5]);
  });

  it('keeps the previous reference after a release when the result is equal', () => {
    const source = signal(1);
    const shallow = (x: { n: number }, y: { n: number }) => x.n === y.n;
    const c = computed(() => ({ n: source.value % 2 }), shallow);
    let seen: { n: number } | undefined;
    const stop = effect(() => {
      seen = c.value;
    });
    const before = seen;
    stop();
    source.value = 3;
    expect(c.value).toBe(before);
    source.value = 4;
    expect(c.value).not.toBe(before);
  });

  it('computes again on the next read after a release without equals', () => {
    const source = signal(1);
    const fn = vi.fn(() => source.value);
    const c = computed(fn);
    const stop = effect(() => void c.value);
    stop();
    expect(c.value).toBe(1);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('releases a dependency that a computed reader dropped before it threw', () => {
    const mode = signal(0);
    const source = signal(0);
    const fn = vi.fn(() => source.value);
    const inner = computed(fn, Object.is);
    const outer = computed(() => {
      if (mode.value === 1) throw new Error('boom');
      return inner.value;
    });
    const stop = effect(() => {
      try {
        void outer.value;
      } catch {
        // the error is the point of the test
      }
    });
    mode.value = 1;
    source.value = 1;
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe('owned', () => {
  it('returns the result and stops the effects that were created inside', () => {
    const count = signal(0);
    const run = vi.fn(() => void count.value);
    const [result, dispose] = owned(() => {
      effect(run);
      return 'done';
    });
    expect(result).toBe('done');
    count.value = 1;
    expect(run).toHaveBeenCalledTimes(2);
    dispose();
    count.value = 2;
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('runs the registered cleanups once', () => {
    const cleanup = vi.fn();
    const [, dispose] = owned(() => onCleanup(cleanup));
    dispose();
    dispose();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('does not collect watch, nor effects created outside', () => {
    const count = signal(0);
    const inside = vi.fn(() => void count.value);
    const outside = vi.fn(() => void count.value);
    const [stop, dispose] = owned(() => watch(inside));
    const stopOutside = effect(outside);
    dispose();
    count.value = 1;
    expect(inside).toHaveBeenCalledTimes(2);
    expect(outside).toHaveBeenCalledTimes(2);
    stop();
    stopOutside();
  });

  it('nests, and restores the owner when the function throws', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const [, dispose] = owned(() => {
      const [, disposeInner] = owned(() => onCleanup(inner));
      expect(() =>
        owned(() => {
          throw new Error('x');
        }),
      ).toThrow('x');
      onCleanup(outer);
      disposeInner();
    });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    dispose();
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('onCleanup does nothing without an owner', () => {
    expect(() => onCleanup(() => {})).not.toThrow();
  });
});

// AC-02: a development copy only, where the tool of `tests/devTap.ts` holds the copy
describe.runIf(inject('copy') === 'development')('what a development copy answers', () => {
  it('reads a computed value that never ran as `never`, without running it', () => {
    const { copy } = (globalThis as unknown as { __ECMACT_DEVTOOLS__: { copy: DevtoolsCopy } })
      .__ECMACT_DEVTOOLS__;
    const source = signal<number | undefined>(1);
    const compute = vi.fn(() => source.value);
    const derived = computed(compute);
    expect(copy.inspect.read(derived)).toEqual({ value: undefined, state: 'never' });
    expect(compute).not.toHaveBeenCalled();
    void derived.value;
    source.value = undefined;
    void derived.value;
    source.value = 2;
    expect(copy.inspect.read(derived)).toEqual({ value: undefined, state: 'stale' });
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it('answers the node of a binding for its signal, and the signal for the node', () => {
    const { copy } = (globalThis as unknown as { __ECMACT_DEVTOOLS__: { copy: DevtoolsCopy } })
      .__ECMACT_DEVTOOLS__;
    const source = signal(1);
    const node = document.createTextNode('');
    bind(node, () => void (node.data = String(source.value)));
    expect(copy.inspect.readers(source)).toEqual({ nodes: [node], sources: [], effects: 0 });
    expect(copy.inspect.sources(node)).toEqual([source]);
  });
});
