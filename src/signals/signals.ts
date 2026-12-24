import { dev } from '@em/devtools/flag';
import { tap } from '@em/devtools/hook';

/**
 * A value that notifies its readers when it changes, and cannot be written by them.
 *
 * @template T - The type of the value.
 */
export interface ReadonlySignal<T> {
  /** The current value. Reading it inside an effect or a computed value subscribes to changes. */
  readonly value: T;
  /**
   * Reads the value without subscribing to it.
   *
   * @returns The current value.
   */
  peek(): T;
  /**
   * Calls `listener` with the current value now and after every change.
   *
   * @param listener - Receives the value.
   * @returns A function that stops the subscription.
   */
  subscribe(listener: (value: T) => void): () => void;
}

/**
 * A writable signal.
 *
 * @template T - The type of the value.
 */
export interface Signal<T> extends ReadonlySignal<T> {
  /** The current value. Writing it notifies the readers, unless it is the same value. */
  value: T;
}

/** Something that depends on sources and is told when one of them changes: an effect or a computed value. */
interface Listener {
  /** The sources this listener currently reads. */
  readonly deps: Set<Source>;
  /** Called when a source changed. */
  invalidate(): void;
}

/** Something that can be read and has listeners: a signal or a computed value. */
interface Source {
  /** The listeners that read this source. */
  readonly subs: Set<Listener>;
  /**
   * Called when a listener stopped reading this source. A computed value that has no readers left
   * detaches itself from its own sources; a signal has nothing to release.
   */
  release?(): void;
}

const brand = Symbol('ecmact.signal');
const maxRuns = 10000;

let active: Listener | null = null;
let owner: (() => void)[] | null = null;
let batchDepth = 0;
let flushing = false;
const pending = new Set<Effect>();

/**
 * Records the active listener as a reader of `source`, so it is notified when the source changes.
 * Does nothing outside of an effect or a computed value.
 *
 * @param source - The signal or computed value that is being read.
 */
const track = (source: Source) => {
  if (!active) return;
  source.subs.add(active);
  active.deps.add(source);
};

/**
 * Detaches a listener from every source it depends on.
 *
 * @param listener - The effect or computed value to detach.
 */
const unlink = (listener: Listener) => {
  listener.deps.forEach((source) => source.subs.delete(listener));
  listener.deps.clear();
};

/**
 * Lets the sources a listener no longer reads release themselves. Sources that the listener
 * reads again (collected after `previous` was taken) are skipped, so a re-run keeps their cache.
 *
 * @param listener - The effect or computed value that was detached from `previous`.
 * @param previous - The sources the listener read before it was detached.
 */
const releaseUnused = (listener: Listener, previous: Source[]) => {
  previous.forEach((source) => {
    if (!listener.deps.has(source)) source.release?.();
  });
};

/**
 * Runs `fn` with `listener` as the active listener, so every signal read inside is recorded as
 * its dependency. The previous listener is restored afterwards, even if `fn` throws.
 *
 * @template T - The result type of `fn`.
 * @param listener - The effect or computed value collecting dependencies.
 * @param fn - The function to run.
 * @returns The result of `fn`.
 */
const collect = <T>(listener: Listener, fn: () => T) => {
  const previous = active;
  active = listener;
  try {
    return fn();
  } finally {
    active = previous;
  }
};

/**
 * Tells every listener of `source` that it changed.
 *
 * @param source - The signal or computed value that changed.
 */
const notify = (source: Source) => {
  if (dev) tap?.change?.(source);
  [...source.subs].forEach((listener) => listener.invalidate());
};

/**
 * Runs the pending effects, unless a batch is open or a flush is already running.
 * Every effect runs even if another one throws, and the first error is rethrown at the end.
 * An effect set that keeps re-triggering itself is stopped with an error instead of looping forever.
 *
 * @throws {unknown} The first error thrown by an effect, or an error if the effects do not settle.
 */
const flush = () => {
  if (batchDepth > 0 || flushing) return;
  flushing = true;
  const errors: unknown[] = [];
  let runs = 0;
  try {
    for (const effect of pending) {
      pending.delete(effect);
      if (++runs > maxRuns) {
        pending.clear();
        errors.push(new Error('ecmact: effect did not settle, it keeps triggering itself'));
        break;
      }
      try {
        effect.run();
      } catch (error) {
        errors.push(error);
      }
    }
  } finally {
    flushing = false;
  }
  if (errors.length > 0) throw errors[0];
};

/**
 * A writable signal.
 *
 * @template T - The type of the value.
 */
class SignalImpl<T> implements Signal<T>, Source {
  readonly [brand] = true;
  readonly subs = new Set<Listener>();
  #value: T;

  /**
   * @param value - The initial value.
   */
  constructor(value: T) {
    this.#value = value;
  }

  /**
   * Reads the value and subscribes the active effect or computed value to changes.
   *
   * @returns The current value.
   */
  get value() {
    track(this);
    return this.#value;
  }

  /**
   * Writes the value. Writing the value the signal already holds (`Object.is`) does nothing;
   * otherwise the readers are notified and effects run, unless inside a batch.
   *
   * @param next - The new value.
   */
  set value(next: T) {
    if (Object.is(next, this.#value)) return;
    this.#value = next;
    notify(this);
    flush();
  }

  /**
   * Reads the value without subscribing to it.
   *
   * @returns The current value.
   */
  peek() {
    return this.#value;
  }

  /**
   * Calls `listener` with the current value now and again after every change.
   * Signals read inside `listener` are not tracked.
   *
   * @param listener - Receives the value.
   * @returns A function that stops the subscription.
   */
  subscribe(listener: (value: T) => void) {
    return effect(() => {
      const value = this.value;
      untracked(() => listener(value));
    });
  }
}

/**
 * A read-only signal derived from other signals. It is lazy and memoized.
 *
 * @template T - The type of the derived value.
 */
class ComputedImpl<T> implements ReadonlySignal<T>, Source, Listener {
  readonly [brand] = true;
  readonly subs = new Set<Listener>();
  readonly deps = new Set<Source>();
  readonly #fn: () => T;
  readonly #equals: ((a: T, b: T) => boolean) | undefined;
  #value!: T;
  #dirty = true;
  #hasValue = false;
  #computing = 0;
  #releasePending = false;

  /**
   * @param fn - Computes the value from other signals.
   * @param equals - Tells whether a recomputed value is the same as the previous one.
   */
  constructor(fn: () => T, equals?: (a: T, b: T) => boolean) {
    this.#fn = fn;
    this.#equals = equals;
  }

  /**
   * Reads the derived value, recomputing it first if a dependency changed,
   * and subscribes the active effect or computed value to it.
   *
   * @returns The current value.
   */
  get value() {
    track(this);
    return this.#read();
  }

  /**
   * Reads the derived value without subscribing to it.
   *
   * @returns The current value.
   */
  peek() {
    return this.#read();
  }

  /**
   * Detaches the computed value from its sources and marks it stale when nothing reads it any more.
   * The sources that are computed values and have no other readers release themselves in turn.
   * The next read relinks it. While the value is being computed the release waits until the computation ends.
   */
  release() {
    if (this.subs.size > 0) return;
    if (this.#computing > 0) {
      this.#releasePending = true;
      return;
    }
    const previous = [...this.deps];
    unlink(this);
    this.#dirty = true;
    releaseUnused(this, previous);
  }

  /**
   * Marks the value as stale and notifies its readers. Called when a dependency changes.
   */
  invalidate() {
    if (this.#dirty) return;
    if (!this.#equals) {
      this.#dirty = true;
      notify(this);
      return;
    }
    this.#dirty = true;
    if (!this.#compute()) notify(this);
  }

  /**
   * Calls `listener` with the current value now and again after every change.
   * Signals read inside `listener` are not tracked.
   *
   * @param listener - Receives the value.
   * @returns A function that stops the subscription.
   */
  subscribe(listener: (value: T) => void) {
    return effect(() => {
      const value = this.value;
      untracked(() => listener(value));
    });
  }

  /**
   * Recomputes the value if it is stale, tracking its dependencies anew.
   *
   * @returns The current value.
   */
  #read() {
    if (this.#dirty) this.#compute();
    return this.#value;
  }

  /**
   * Recomputes the value and tracks its dependencies anew. With `equals`, a result equal to the previous
   * value keeps the previous value. A release requested during the computation runs when it ends.
   *
   * @returns Whether the previous value was kept.
   */
  #compute() {
    const previous = [...this.deps];
    unlink(this);
    this.#computing++;
    try {
      const old = this.#value;
      const had = this.#hasValue;
      const next = collect(this, this.#fn);
      this.#value = next;
      this.#hasValue = true;
      this.#dirty = false;
      if (this.#equals !== undefined && had && this.#equals(old, next)) {
        this.#value = old;
        return true;
      }
      return false;
    } finally {
      this.#computing--;
      releaseUnused(this, previous);
      if (this.#computing === 0 && this.#releasePending) {
        this.#releasePending = false;
        this.release();
      }
    }
  }
}

/**
 * A function that runs again whenever a signal it read changes.
 */
class Effect implements Listener {
  readonly deps = new Set<Source>();
  readonly #fn: () => void | (() => void);
  #cleanup: (() => void) | void = undefined;
  #disposed = false;

  /**
   * @param fn - The effect body. It may return a cleanup function.
   */
  constructor(fn: () => void | (() => void)) {
    this.#fn = fn;
  }

  /**
   * Queues the effect to run again. Called when a dependency changes.
   */
  invalidate() {
    pending.add(this);
  }

  /**
   * Runs the previous cleanup, then the effect body, tracking its dependencies anew
   * and keeping the cleanup it returns.
   */
  run() {
    this.#cleanup?.();
    const previous = [...this.deps];
    unlink(this);
    try {
      this.#cleanup = collect(this, this.#fn);
    } finally {
      releaseUnused(this, previous);
    }
  }

  /**
   * Stops the effect: runs the last cleanup, detaches from its dependencies, lets the computed values it alone
   * read release themselves, and leaves the queue.
   * Safe to call more than once.
   */
  dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#cleanup?.();
    this.#cleanup = undefined;
    const previous = [...this.deps];
    unlink(this);
    releaseUnused(this, previous);
    pending.delete(this);
  }
}

/**
 * Tells the tool of a development copy about a signal or computed value that the application created.
 *
 * @template T - The type of the source.
 * @param source - The new signal or computed value.
 * @param kind - Which of the two it is.
 * @returns The source.
 */
const told = <T extends object>(source: T, kind: 'signal' | 'computed') => {
  tap?.signal?.(source, { kind });
  return source;
};

/**
 * Creates a writable signal.
 *
 * @example
 * const count = signal(0);
 * count.value++;
 *
 * @template T - The type of the value.
 * @param value - The initial value.
 * @returns The signal.
 */
export const signal = <T>(value: T): Signal<T> =>
  dev ? told(new SignalImpl(value), 'signal') : new SignalImpl(value);

/**
 * Creates a read-only signal derived from other signals. It recomputes lazily when a dependency
 * changed and is memoized in between. When the last effect or computed value that reads it is stopped or stops
 * reading it, it is no longer subscribed to its dependencies and computes again on the next read.
 *
 * @example
 * const double = computed(() => count.value * 2);
 *
 * @template T - The type of the derived value.
 * @param fn - Computes the value from other signals.
 * @param equals - Makes the signal ignore a recomputed value that it considers the same as the previous one: readers
 * are not notified, and the previous value is kept. While an effect or a computed value reads it, such a signal recomputes as
 * soon as a dependency changes, not when it is read.
 * @returns The computed signal.
 */
export const computed = <T>(fn: () => T, equals?: (a: T, b: T) => boolean): ReadonlySignal<T> =>
  dev ? told(new ComputedImpl(fn, equals), 'computed') : new ComputedImpl(fn, equals);

/**
 * The `signal` of the library itself (DO20): a tool is not told about it. The nine modules of the library that need one
 * import it as `ownSignal` from the flag, which in a production build is the public `signal`.
 *
 * @template T - The type of the value.
 * @param value - The initial value.
 * @returns The signal.
 */
export const silentSignal = <T>(value: T): Signal<T> => new SignalImpl(value);

/**
 * The `computed` of the library itself (DO20): a tool is not told about it.
 *
 * @template T - The type of the derived value.
 * @param fn - Computes the value from other signals.
 * @param equals - Makes the signal ignore a recomputed value that it considers the same as the previous one.
 * @returns The computed signal.
 */
export const silentComputed = <T>(
  fn: () => T,
  equals?: (a: T, b: T) => boolean,
): ReadonlySignal<T> => new ComputedImpl(fn, equals);

/**
 * Runs `fn` now and again whenever a signal it read changes, without handing the effect to an owner.
 * This is what the library uses for its own bindings, which it stops by itself.
 *
 * @param fn - The effect body.
 * @returns A function that stops the effect.
 */
export const watch = (fn: () => void | (() => void)) => {
  const instance = new Effect(fn);
  instance.run();
  return () => instance.dispose();
};

/**
 * Registers a function to run when the current owner is disposed. Does nothing without an owner.
 *
 * @param cleanup - The function to run.
 */
export const onCleanup = (cleanup: () => void) => {
  owner?.push(cleanup);
};

/**
 * Runs `fn` as an owner: every effect and resource created while it runs is collected, so that they can be
 * stopped together. The `mounted` hook of a component runs this way.
 *
 * @template T - The result type of `fn`.
 * @param fn - The function to run.
 * @returns The result of `fn`, and a function that stops everything that was created.
 */
export const owned = <T>(fn: () => T): [T, () => void] => {
  const previous = owner;
  const cleanups: (() => void)[] = [];
  owner = cleanups;
  try {
    return [fn(), () => cleanups.splice(0).forEach((cleanup) => cleanup())];
  } finally {
    owner = previous;
  }
};

/**
 * Runs `fn` now and again whenever a signal it read changes. Dependencies are tracked anew on every run.
 * `fn` may return a cleanup that runs before the next run and when the effect is stopped. An effect created
 * in the `mounted` hook of a component is stopped when the component leaves the document.
 *
 * @example
 * const stop = effect(() => console.log(count.value));
 *
 * @param fn - The effect body.
 * @returns A function that stops the effect.
 */
export const effect = (fn: () => void | (() => void)) => {
  const stop = watch(fn);
  onCleanup(stop);
  return stop;
};

/**
 * Groups signal writes: effects run once, after the outermost `batch` returns.
 *
 * @template T - The result type of `fn`.
 * @param fn - The function that performs the writes.
 * @returns The result of `fn`.
 */
export const batch = <T>(fn: () => T): T => {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    flush();
  }
};

/**
 * Runs `fn` without subscribing the active effect or computed value to the signals it reads.
 *
 * @template T - The result type of `fn`.
 * @param fn - The function to run.
 * @returns The result of `fn`.
 */
export const untracked = <T>(fn: () => T): T => {
  const previous = active;
  active = null;
  try {
    return fn();
  } finally {
    active = previous;
  }
};

/**
 * Tells whether a value is a signal or a computed signal.
 *
 * @param value - The value to check.
 * @returns `true` for signals and computed signals.
 */
export const isSignal = (value: unknown): value is ReadonlySignal<unknown> =>
  typeof value === 'object' && value !== null && brand in value;
