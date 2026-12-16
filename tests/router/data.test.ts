import { describe, expect, it, vi } from 'vitest';
import { createRouteData, defineRoute } from '@em/router/data';
import type { LoadContext, RouteContext, Router } from '@em/router/router';
import { signal } from '@em/signals/signals';

const context: RouteContext = {
  path: '/users/1',
  query: new URLSearchParams('tab=a'),
  hash: '',
  params: { id: '1' },
  router: {} as Router,
};

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

const flush = () => new Promise((done) => setTimeout(done, 0));

describe('defineRoute', () => {
  it('returns the route it is given', () => {
    const route = { path: '/', load: () => 1, view: () => document.createElement('p') };
    expect(defineRoute(route)).toBe(route);
  });
});

describe('createRouteData', () => {
  it('calls load at once with the context and a signal of its own', async () => {
    const load = vi.fn((_: LoadContext) => 'ready');
    const route = createRouteData(load, context);
    expect(load).toHaveBeenCalledTimes(1);
    const given = load.mock.calls[0]![0];
    expect(given.params).toEqual({ id: '1' });
    expect(given.path).toBe('/users/1');
    expect(given.query.get('tab')).toBe('a');
    expect(given.router).toBe(context.router);
    expect(given.signal.aborted).toBe(false);
    expect(route.facade.loading).toBe(true);
    await flush();
    expect(route.facade.data).toBe('ready');
    expect(route.facade.loading).toBe(false);
    route.dispose();
  });

  it('exposes the error of a load that throws or rejects', async () => {
    const thrown = createRouteData(() => {
      throw new Error('sync');
    }, context);
    const rejected = createRouteData(() => Promise.reject(new Error('async')), context);
    await flush();
    expect((thrown.facade.error as Error).message).toBe('sync');
    expect((rejected.facade.error as Error).message).toBe('async');
    expect(thrown.facade.loading).toBe(false);
    expect(rejected.facade.loading).toBe(false);
    thrown.dispose();
    rejected.dispose();
  });

  it('follows a signal that load reads, and a refetch, with a new signal each time', () => {
    const id = signal(1);
    const signals: AbortSignal[] = [];
    const route = createRouteData((given) => {
      signals.push(given.signal);
      return id.value;
    }, context);
    id.value = 2;
    expect(signals).toHaveLength(2);
    expect(signals[0]!.aborted).toBe(true);
    route.facade.refetch();
    expect(signals).toHaveLength(3);
    expect(signals[1]!.aborted).toBe(true);
    route.dispose();
  });

  it('lets the view set the data by hand', () => {
    const route = createRouteData(() => new Promise(() => {}), context);
    route.facade.mutate('by hand');
    expect(route.facade.data).toBe('by hand');
    route.dispose();
  });

  it('keeps data, error and loading of a route that was left, and ignores the view after that', async () => {
    const id = signal(1);
    const pending = deferred<string>();
    const calls = vi.fn();
    const route = createRouteData((given) => {
      calls(given.signal);
      return id.value === 1 ? pending.promise : 'again';
    }, context);
    expect(route.facade.loading).toBe(true);
    route.leave();
    expect(calls.mock.calls[0]![0].aborted).toBe(true);
    pending.resolve('late');
    await flush();
    expect(route.facade.data).toBeUndefined();
    expect(route.facade.loading).toBe(true);
    route.facade.refetch();
    route.facade.mutate('by hand');
    id.value = 2;
    expect(calls).toHaveBeenCalledTimes(1);
    expect(route.facade.data).toBeUndefined();
    expect(route.facade.loading).toBe(true);
    route.dispose();
  });

  it('shows the values it had when the route was left', async () => {
    const route = createRouteData(() => 'first', context);
    await flush();
    route.leave();
    route.leave();
    expect(route.facade.data).toBe('first');
    expect(route.facade.loading).toBe(false);
    expect(route.facade.error).toBeUndefined();
    route.dispose();
    expect(route.facade.data).toBe('first');
  });

  it('stops following signals once disposed, also when it was not left first', () => {
    const id = signal(1);
    const load = vi.fn(() => id.value);
    const route = createRouteData(load, context);
    route.dispose();
    route.dispose();
    id.value = 2;
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('stops the fetcher when the view disposes the resource it was given', () => {
    const id = signal(1);
    const load = vi.fn(() => id.value);
    const route = createRouteData(load, context);
    route.facade.dispose();
    id.value = 2;
    expect(load).toHaveBeenCalledTimes(1);
    route.dispose();
  });
});
