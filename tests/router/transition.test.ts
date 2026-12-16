import { afterEach, describe, expect, it, vi } from 'vitest';
import { startTransition, transitionsAvailable } from '@em/router/transition';
import { pageDocument, pageReportError, type PageViewTransition } from '@em/utils/env';

vi.mock('@em/utils/env', { spy: true });

/** A transition whose three promises are settled and watched for handlers. */
const handle = (): PageViewTransition & { catches: ReturnType<typeof vi.fn>[] } => {
  const promises = [Promise.resolve(), Promise.resolve(), Promise.resolve()] as const;
  const catches = promises.map((promise) => vi.spyOn(promise, 'catch'));
  return {
    updateCallbackDone: promises[0],
    ready: promises[1],
    finished: promises[2],
    catches,
  };
};

/** A document whose `startViewTransition` is a spy that keeps the callback and returns a transition. */
const fakeDocument = () => {
  const transition = handle();
  const callbacks: (() => void)[] = [];
  const start = vi.fn(function (this: unknown, callback: () => void) {
    callbacks.push(callback);
    return transition;
  });
  vi.mocked(pageDocument).mockReturnValue({ startViewTransition: start } as unknown as Document);
  return { start, callbacks, transition };
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('transitionsAvailable', () => {
  it('is true where the document has startViewTransition', () => {
    fakeDocument();
    expect(transitionsAvailable()).toBe(true);
  });

  it('is false where the document has not, or there is no document', () => {
    vi.mocked(pageDocument).mockReturnValue({} as Document);
    expect(transitionsAvailable()).toBe(false);
    vi.mocked(pageDocument).mockReturnValue(undefined);
    expect(transitionsAvailable()).toBe(false);
  });
});

describe('startTransition', () => {
  it('calls the method of the document once, and runs nothing before the browser calls back', () => {
    const { start, callbacks } = fakeDocument();
    const steps = vi.fn(() => []);
    const after = vi.fn();
    startTransition(steps, after);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.contexts[0]).toBe(pageDocument());
    expect(callbacks).toHaveLength(1);
    expect(steps).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it('gives the three promises a handler, so that a skipped or failed transition reports nothing', () => {
    const { transition } = fakeDocument();
    startTransition(() => [], vi.fn());
    expect(transition.catches).toHaveLength(3);
    transition.catches.forEach((catcher) => {
      expect(catcher).toHaveBeenCalledTimes(1);
      expect(catcher).toHaveBeenCalledWith(expect.any(Function));
    });
  });

  it('swallows the rejection of a skipped or failed transition', async () => {
    const rejected = [new Error('a'), new Error('b'), new Error('c')].map((error) =>
      Promise.reject(error),
    );
    vi.mocked(pageDocument).mockReturnValue({
      startViewTransition: () => ({
        updateCallbackDone: rejected[0],
        ready: rejected[1],
        finished: rejected[2],
      }),
    } as unknown as Document);
    startTransition(() => [], vi.fn());
    await new Promise((done) => setTimeout(done, 0));
    // an unhandled rejection would fail the run of the file
    expect(rejected).toHaveLength(3);
  });

  it('runs every step in order and then the scroll, inside the callback', () => {
    const { callbacks } = fakeDocument();
    const order: string[] = [];
    startTransition(
      () => [() => order.push('one'), () => order.push('two')],
      () => order.push('after'),
    );
    callbacks[0]!();
    expect(order).toEqual(['one', 'two', 'after']);
  });

  it('catches a step that throws, runs the others and the scroll, and reports the first error once', () => {
    const { callbacks } = fakeDocument();
    const report = vi.fn();
    vi.mocked(pageReportError).mockReturnValue(report);
    const first = new Error('first');
    const order: string[] = [];
    startTransition(
      () => [
        () => {
          throw first;
        },
        () => order.push('second'),
        () => {
          throw new Error('third');
        },
      ],
      () => order.push('after'),
    );
    expect(() => callbacks[0]!()).not.toThrow();
    expect(order).toEqual(['second', 'after']);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(first);
  });

  it('reports an error of the scroll after the steps ran', () => {
    const { callbacks } = fakeDocument();
    const report = vi.fn();
    vi.mocked(pageReportError).mockReturnValue(report);
    const error = new Error('scroll');
    startTransition(
      () => [],
      () => {
        throw error;
      },
    );
    callbacks[0]!();
    expect(report).toHaveBeenCalledWith(error);
  });

  it('reports nothing when nothing throws', () => {
    const { callbacks } = fakeDocument();
    const report = vi.fn();
    vi.mocked(pageReportError).mockReturnValue(report);
    startTransition(() => [() => undefined], vi.fn());
    callbacks[0]!();
    expect(report).not.toHaveBeenCalled();
  });

  it('rethrows from a microtask where the page has no reportError', () => {
    const { callbacks } = fakeDocument();
    vi.mocked(pageReportError).mockReturnValue(undefined);
    const queued: (() => void)[] = [];
    vi.stubGlobal('queueMicrotask', (task: () => void) => queued.push(task));
    const error = new Error('lost');
    startTransition(
      () => [
        () => {
          throw error;
        },
      ],
      vi.fn(),
    );
    expect(() => callbacks[0]!()).not.toThrow();
    expect(queued).toHaveLength(1);
    expect(() => queued[0]!()).toThrow(error);
  });
});
