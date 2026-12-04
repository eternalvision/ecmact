import { describe, expect, it, vi } from 'vitest';
import { withRetry } from '@em/http/retry';
import { CanceledError, HttpError, isCancel } from '@em/http/error';
import { createHttp } from '@em/http/http';
import { fake } from '@tests/http/helpers';

const failure = (code: HttpError['code'], status?: number, method = 'get') =>
  new HttpError(
    'x',
    code,
    { method: method as 'get' },
    status === undefined ? undefined : ({ status } as never),
  );

const flaky = (errors: unknown[]) => {
  let calls = 0;
  const attempt = vi.fn(async () => {
    const error = errors[calls++];
    if (error) throw error;
    return 'ok';
  });
  return attempt;
};

describe('withRetry', () => {
  it('does not retry by default', async () => {
    const attempt = flaky([failure('ERR_NETWORK')]);
    await expect(withRetry({}, attempt)).rejects.toMatchObject({ code: 'ERR_NETWORK' });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('returns the result of the first attempt that works', async () => {
    const attempt = flaky([failure('ERR_NETWORK'), failure('ERR_NETWORK')]);
    expect(await withRetry({ retry: { retries: 3, delay: 0 } }, attempt)).toBe('ok');
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it('accepts a number of retries', async () => {
    const attempt = flaky([failure('ECONNABORTED')]);
    expect(await withRetry({ retry: 1 }, attempt)).toBe('ok');
  }, 2000);

  it('gives up after the retries and throws the last error', async () => {
    const attempt = flaky([failure('ERR_NETWORK'), failure('ETIMEDOUT'), failure('ERR_NETWORK')]);
    await expect(withRetry({ retry: { retries: 1, delay: 0 } }, attempt)).rejects.toMatchObject({
      code: 'ETIMEDOUT',
    });
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('retries 5xx but not 4xx', async () => {
    expect(
      await withRetry(
        { retry: { retries: 1, delay: 0 } },
        flaky([failure('ERR_BAD_RESPONSE', 503)]),
      ),
    ).toBe('ok');
    const attempt = flaky([failure('ERR_BAD_REQUEST', 404)]);
    await expect(withRetry({ retry: { retries: 1, delay: 0 } }, attempt)).rejects.toMatchObject({
      status: 404,
    });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('does not repeat a method that is not idempotent', async () => {
    const attempt = flaky([failure('ERR_NETWORK', undefined, 'post')]);
    await expect(withRetry({ retry: { retries: 1, delay: 0 } }, attempt)).rejects.toBeInstanceOf(
      HttpError,
    );
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('treats a config without a method as GET', async () => {
    const error = new HttpError('x', 'ERR_NETWORK', {});
    expect(await withRetry({ retry: { retries: 1, delay: 0 } }, flaky([error]))).toBe('ok');
  });

  it('never retries a cancellation', async () => {
    const attempt = flaky([failure('ERR_CANCELED')]);
    await expect(
      withRetry({ retry: { retries: 3, delay: 0, retryOn: () => true } }, attempt),
    ).rejects.toMatchObject({
      code: 'ERR_CANCELED',
    });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('asks retryOn, with the error and the attempt', async () => {
    const retryOn = vi.fn(() => true);
    await withRetry(
      { retry: { retries: 1, delay: 0, retryOn } },
      flaky([failure('ERR_BAD_REQUEST', 400, 'post')]),
    );
    expect(retryOn).toHaveBeenCalledWith(expect.objectContaining({ code: 'ERR_BAD_REQUEST' }), 0);
  });

  it('waits for a delay that is a number, or a function of the attempt and the error', async () => {
    vi.useFakeTimers();
    const delay = vi.fn(() => 50);
    const pending = withRetry({ retry: { retries: 1, delay } }, flaky([failure('ERR_NETWORK')]));
    await vi.advanceTimersByTimeAsync(50);
    expect(await pending).toBe('ok');
    expect(delay).toHaveBeenCalledWith(0, expect.objectContaining({ code: 'ERR_NETWORK' }));
    const second = withRetry(
      { retry: { retries: 2 } },
      flaky([failure('ERR_NETWORK'), failure('ERR_NETWORK')]),
    );
    await vi.advanceTimersByTimeAsync(300);
    await vi.advanceTimersByTimeAsync(600);
    expect(await second).toBe('ok');
    vi.useRealTimers();
  });

  it('ends a pause at once when the signal aborts, and makes no further attempt (AC-01)', async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      const attempt = flaky([failure('ERR_NETWORK')]);
      const config = { signal: controller.signal, retry: { retries: 2, delay: 1000 } };
      const caught = withRetry(config, attempt).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(10);
      expect(vi.getTimerCount()).toBe(1);
      controller.abort();
      const error = await caught;
      expect(error).toBeInstanceOf(CanceledError);
      expect(isCancel(error)).toBe(true);
      expect(error).toMatchObject({ code: 'ERR_CANCELED', config });
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(5000);
      expect(attempt).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts no pause and no attempt for a signal that is already aborted (AC-02)', async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      controller.abort();
      const attempt = flaky([failure('ERR_NETWORK')]);
      const config = { signal: controller.signal, retry: { retries: 2, delay: 1000 } };
      const error = await withRetry(config, attempt).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(CanceledError);
      expect(error).toMatchObject({ code: 'ERR_CANCELED', config });
      expect(vi.getTimerCount()).toBe(0);
      expect(attempt).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the pause and takes its listener off when the signal does not abort (AC-03)', async () => {
    vi.useFakeTimers();
    try {
      const controller = new AbortController();
      const remove = vi.spyOn(controller.signal, 'removeEventListener');
      const attempt = flaky([failure('ERR_NETWORK')]);
      const pending = withRetry(
        { signal: controller.signal, retry: { retries: 1, delay: 50 } },
        attempt,
      );
      await vi.advanceTimersByTimeAsync(49);
      expect(attempt).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(await pending).toBe('ok');
      expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ends the pause of a createHttp call at once when the signal aborts', async () => {
    vi.useFakeTimers();
    try {
      const { fetch: fetcher } = fake(() => {
        throw new TypeError('Failed to fetch');
      });
      const http = createHttp({ fetch: fetcher, retry: { retries: 2, delay: 1000 } });
      const controller = new AbortController();
      const caught = http.get('/x', { signal: controller.signal }).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(10);
      expect(vi.getTimerCount()).toBe(1);
      controller.abort();
      expect(isCancel(await caught)).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(5000);
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
