import { beforeEach, inject } from 'vitest';

/** WebKit throws after 100 calls of `pushState` and `replaceState` by one page in 10 seconds. */
const limit = { calls: 60, span: 10_000 };

/** The window that holds the times of the history calls of every test file: the page the files run in. */
const shared = (() => {
  try {
    return (window.top ?? window) as Window & { __historyCalls?: number[] };
  } catch {
    return window as Window & { __historyCalls?: number[] };
  }
})();
const calls = (shared.__historyCalls ??= []);

for (const name of ['pushState', 'replaceState'] as const) {
  const original = History.prototype[name];
  History.prototype[name] = function (this: History, ...args: Parameters<History[typeof name]>) {
    calls.push(Date.now());
    return original.apply(this, args);
  };
}

/** Waits until the history calls of all the files, in the last 10 seconds, leave room for the next test. */
beforeEach(async () => {
  if (inject('engine') !== 'webkit') return;
  for (;;) {
    const now = Date.now();
    while (calls.length > 0 && now - calls[0]! >= limit.span) calls.shift();
    if (calls.length < limit.calls) return;
    await new Promise((done) => setTimeout(done, calls[0]! + limit.span - now + 50));
  }
}, 30_000);
