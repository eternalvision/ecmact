// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStorage } from '@dev/shared/storage';
import { clientAddress, watchUpdates, type UpdateState } from '@dev/ui/updates';

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A stand-in for `/@vite/client`, with what the listeners do when told. */
const client = () => {
  const listeners = new Map<string, (payload: unknown) => void>();
  return {
    tell: (event: string, payload: unknown = {}) => listeners.get(event)?.(payload),
    load: vi.fn(async (_address: string) => ({
      createHotContext: (_owner: string) => ({
        on: (event: string, listener: (payload: unknown) => void) =>
          void listeners.set(event, listener),
      }),
    })),
  };
};

const watch = async (path = '/index.html') => {
  const hot = client();
  const states: UpdateState[] = [];
  const storage = createStorage(window);
  await watchUpdates({
    address: 'http://localhost:5173/app/@vite/client',
    load: hot.load,
    storage,
    path: () => path,
    set: (state) => states.push(state),
  });
  return { ...hot, states, storage, last: () => states.at(-1) };
};

describe('the address of the client of Vite', () => {
  it('lies beside the services, under the base of the server', () => {
    expect(clientAddress('http://h:1/app/__ecmact-devtools/ui.js?x=1')).toBe(
      'http://h:1/app/@vite/client',
    );
    expect(clientAddress('http://h:1/__ecmact-devtools/ui.js')).toBe('http://h:1/@vite/client');
  });
});

describe('the updates of the dev server', () => {
  it('turns while an update is in flight and then says how many modules changed', async () => {
    const { tell, last, load } = await watch();
    expect(load).toHaveBeenCalledWith('http://localhost:5173/app/@vite/client');
    tell('vite:beforeUpdate');
    expect(last()).toEqual({ updating: true });
    tell('vite:afterUpdate', { updates: [1, 2, 3] });
    vi.advanceTimersByTime(50);
    expect(last()).toEqual({ updating: false, updated: { count: 3 } });
    vi.advanceTimersByTime(1499);
    expect(last()?.updated).toBeDefined();
    vi.advanceTimersByTime(1);
    expect(last()).toEqual({ updating: false });
  });

  it('keeps the newest of two updates on screen for the whole time', async () => {
    const { tell, last } = await watch();
    tell('vite:afterUpdate', { updates: [1] });
    vi.advanceTimersByTime(1000);
    tell('vite:afterUpdate', { updates: [1, 2] });
    vi.advanceTimersByTime(1050);
    expect(last()).toEqual({ updating: false, updated: { count: 2 } });
    vi.advanceTimersByTime(500);
    expect(last()).toEqual({ updating: false });
  });

  it('never says "updated" for an update that failed', async () => {
    const { tell, states } = await watch();
    tell('vite:beforeUpdate');
    tell('vite:afterUpdate', { updates: [1] });
    tell('vite:error');
    await vi.runAllTimersAsync();
    expect(states).toEqual([{ updating: true }, { updating: false }]);
  });

  it('carries the reload the client does by itself during an update, and no other update', async () => {
    const { tell, storage } = await watch();
    tell('vite:beforeUpdate');
    expect(storage.get('session', 'reload')).toBe('1');
    tell('vite:afterUpdate', { updates: [1] });
    expect(storage.get('session', 'reload')).toBeNull();
  });

  it('is at rest when a file does not compile', async () => {
    const { tell, last, storage } = await watch();
    tell('vite:beforeFullReload');
    tell('vite:error');
    expect(last()).toEqual({ updating: false });
    expect(storage.get('session', 'reload')).toBeNull();
  });

  it('keeps a full reload over the reload and then says "updated" without a number', async () => {
    const before = await watch();
    before.tell('vite:beforeFullReload', { path: '*' });
    expect(before.last()).toEqual({ updating: true });
    expect(before.storage.get('session', 'reload')).toBe('1');

    const after = await watch();
    expect(after.storage.get('session', 'reload')).toBeNull();
    await vi.advanceTimersByTimeAsync(50);
    expect(after.last()).toEqual({ updating: false, updated: {} });
    await vi.advanceTimersByTimeAsync(1500);
    expect(after.last()).toEqual({ updating: false });
  });

  it('is at rest at the start when there was no reload', async () => {
    const { states } = await watch();
    await vi.runAllTimersAsync();
    expect(states).toEqual([]);
  });

  it('ignores the reload of a page that is another one, as the client does', async () => {
    const { tell, states } = await watch('/index.html');
    tell('vite:beforeFullReload', { path: '/other.html' });
    expect(states).toEqual([]);
  });

  it.each([
    ['/app/other.html', '/other.html'],
    ['/app/sub/index.html', '/index.html'],
    ['/app/sub/', '/sub/index.html'],
  ])('takes the reload of %s for %s', async (page, path) => {
    const { tell, last } = await watch(page);
    tell('vite:beforeFullReload', { path });
    expect(last()).toEqual({ updating: true });
  });

  it('stays quiet when the client cannot be loaded', async () => {
    await expect(
      watchUpdates({
        address: 'http://x/@vite/client',
        load: () => Promise.reject(new Error('refused')),
        storage: createStorage(window),
        path: () => '/',
        set: () => {
          throw new Error('nothing to show');
        },
      }),
    ).resolves.toBeUndefined();
  });
});
