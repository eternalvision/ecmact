import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserHistory } from '@em/router/history';

const start = { address: '' };

beforeEach(() => {
  start.address = location.pathname + location.search + location.hash;
});

afterEach(() => {
  vi.restoreAllMocks();
  history.replaceState(null, '', start.address);
});

describe('browser history', () => {
  it('reads the location of the page relative to the base, and its address', () => {
    history.replaceState(null, '', '/app/users/1?tab=a#top');
    const entries = browserHistory('/app');
    const { path, query, hash } = entries.read();
    expect([path, query.get('tab'), hash]).toEqual(['/users/1', 'a', '#top']);
    expect(entries.address()).toBe('/app/users/1?tab=a#top');
  });

  it('adds, replaces and restores entries with a state and an address, and reads the state back', () => {
    const entries = browserHistory('');
    const pushState = vi.spyOn(history, 'pushState');
    const replaceState = vi.spyOn(history, 'replaceState');
    entries.write(false, { n: 1 }, '/one');
    expect(pushState).toHaveBeenLastCalledWith({ n: 1 }, '', '/one');
    entries.write(true, { n: 2 }, '/two');
    expect(replaceState).toHaveBeenLastCalledWith({ n: 2 }, '', '/two');
    entries.restore({ n: 3 }, '/three');
    expect(replaceState).toHaveBeenLastCalledWith({ n: 3 }, '', '/three');
    expect(entries.state()).toEqual({ n: 3 });
    entries.setState({ n: 4 });
    expect(replaceState).toHaveBeenLastCalledWith({ n: 4 }, '');
    expect(entries.state()).toEqual({ n: 4 });
    expect(location.pathname).toBe('/three');
  });

  it('keeps the target of a link, goes back and forward, and stops listening', () => {
    const entries = browserHistory('');
    expect(entries.href('/a?b#c')).toBe('/a?b#c');
    const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
    const forward = vi.spyOn(history, 'forward').mockImplementation(() => undefined);
    entries.back();
    entries.forward();
    expect([back.mock.calls.length, forward.mock.calls.length]).toEqual([1, 1]);
    const handler = vi.fn();
    const stop = entries.listen(handler);
    window.dispatchEvent(new PopStateEvent('popstate'));
    stop();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
