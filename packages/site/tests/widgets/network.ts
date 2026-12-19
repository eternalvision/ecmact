import { vi } from 'vitest';

/** A fake observer that a test drives by hand: it says when a widget is near the window. */
export class NearObserver {
  static all: NearObserver[] = [];
  /** Whether the widget is near the window already, so that a new observer reports it at once, as a real one does. */
  static near = false;
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;

  /**
   * Creates the observer and keeps it.
   *
   * @param callback - What the widget gave the observer.
   */
  constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    this.callback = callback;
    NearObserver.all.push(this);
  }

  /** Starts watching an element: the first report comes at once, as with a real observer. */
  observe() {
    if (NearObserver.near) this.callback([{ isIntersecting: true }]);
  }

  /** Stops watching. */
  disconnect() {}

  /**
   * Says that the widget is near the window or far from it.
   *
   * @param near - Whether it is near.
   */
  static say(near: boolean) {
    NearObserver.near = near;
    NearObserver.all.forEach((observer) => observer.callback([{ isIntersecting: near }]));
  }
}

/**
 * Replaces the observer of the window with the fake one, with nothing near yet.
 *
 * @returns Nothing; the test says `NearObserver.say(true)` when the widget comes near.
 */
export const stubNear = () => {
  NearObserver.all = [];
  NearObserver.near = false;
  vi.stubGlobal('IntersectionObserver', NearObserver);
};

/**
 * Makes a fetch that answers from a list in order and records every request.
 *
 * @param answers - One answer for each request: a body, a status number, or a function that throws or never ends.
 * @returns The mock.
 */
export const answerOnce = (...answers: unknown[]) => {
  const queue = [...answers];
  const mock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    const next = queue.shift();
    if (typeof next === 'function')
      return (next as (init?: RequestInit) => Promise<Response>)(init);
    if (typeof next === 'number') return Promise.resolve(new Response('', { status: next }));
    return Promise.resolve(
      new Response(JSON.stringify(next), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
  vi.stubGlobal('fetch', mock);
  return mock;
};

/**
 * A request that never answers, and ends with an abort error when it is aborted, as a real one does.
 *
 * @param init - The options of the request.
 * @returns The promise.
 */
export const hang = (init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new DOMException('aborted', 'AbortError'));
    });
  });

/**
 * Lets the promises of a request settle.
 *
 * @returns A promise that resolves after the microtasks.
 */
export const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(0);
};
