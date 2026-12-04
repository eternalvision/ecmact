import { CanceledError } from '@em/http/error';
import type { HttpErrorLike, HttpRequestConfig, RetryOptions } from '@em/http/types';

const idempotent = new Set(['get', 'head', 'options', 'put', 'delete']);

/**
 * Tells whether a failure is worth another attempt: no answer from the server, a timeout, or a 5xx status,
 * for a method that can be repeated safely.
 *
 * @param error - The failure.
 * @returns `true` to retry.
 */
const defaultRetryOn = (error: HttpErrorLike) =>
  idempotent.has((error.config.method ?? 'get').toLowerCase()) &&
  (error.code === 'ERR_NETWORK' ||
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT' ||
    (error.status !== undefined && error.status >= 500));

/**
 * Waits for a number of milliseconds, and stops waiting when the signal aborts.
 *
 * @param ms - How long to wait.
 * @param config - The request config, whose `signal` cancels the wait.
 * @returns A promise that resolves after the wait.
 * @throws {CanceledError} If the signal is aborted before or during the wait.
 */
const sleep = (ms: number, config: HttpRequestConfig): Promise<void> => {
  return new Promise<void>((resolve, reject) => {
    const { signal } = config;
    if (signal?.aborted) {
      reject(new CanceledError(config));
      return;
    }
    /** Ends the wait when the signal aborts. */
    const abort = () => {
      clearTimeout(timer);
      reject(new CanceledError(config));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', abort, { once: true });
  });
};

/**
 * Runs an attempt, and runs it again after a failure while the retry options allow it. A cancellation is never retried, and an abort of `config.signal` during the pause ends the call at once.
 *
 * @template R - The type of the result.
 * @param config - The request config, with the `retry` option.
 * @param attempt - Makes one attempt.
 * @returns The result of the first attempt that succeeds.
 * @throws {unknown} The error of the last attempt, or a `CanceledError` if the signal aborted during a pause.
 */
export const withRetry = async <R>(
  config: HttpRequestConfig,
  attempt: () => Promise<R>,
): Promise<R> => {
  const options: RetryOptions =
    typeof config.retry === 'number' ? { retries: config.retry } : (config.retry ?? {});
  const retries = options.retries ?? 0;
  for (let count = 0; ; count++) {
    try {
      return await attempt();
    } catch (error) {
      const like = error as HttpErrorLike;
      const retry =
        count < retries &&
        like.code !== 'ERR_CANCELED' &&
        (options.retryOn ?? defaultRetryOn)(like, count);
      if (!retry) throw error;
      const delay = options.delay ?? 300 * 2 ** count;
      await sleep(typeof delay === 'function' ? delay(count, like) : delay, config);
    }
  }
};
