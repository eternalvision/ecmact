import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserHistory, createHistory } from '@em/router/history';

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
    const { path, query, hash } = entries.read()!;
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

describe('hash history', () => {
  it('reads the path, query and hash of the fragment, and never the pathname or the search', () => {
    history.replaceState(null, '', '/page?x=1#/users/1?tab=a#top');
    const entries = createHistory('hash', '');
    const { path, query, hash } = entries.read()!;
    expect([path, query.get('tab'), query.get('x'), hash]).toEqual(['/users/1', 'a', null, '#top']);
    expect(entries.address()).toBe('/users/1?tab=a#top');
  });

  it('reads an empty fragment as the root, and a fragment that is not a path as nothing', () => {
    const entries = createHistory('hash', '');
    for (const address of ['/', '/#', '/#/']) {
      history.replaceState(null, '', address);
      expect(entries.read()!.path).toBe('/');
      expect(entries.address()).toBe('/');
    }
    history.replaceState(null, '', '/#top');
    expect(entries.read()).toBeUndefined();
    history.replaceState(null, '', '/#//x');
    expect(entries.read()!.path).toBe('//x');
  });

  it('writes the address after # and keeps the pathname and the search of the page', () => {
    history.replaceState(null, '', '/page?x=1');
    const entries = createHistory('hash', '');
    const pushState = vi.spyOn(history, 'pushState');
    const replaceState = vi.spyOn(history, 'replaceState');
    entries.write(false, { n: 1 }, '/a?b=1#c');
    expect(pushState).toHaveBeenLastCalledWith({ n: 1 }, '', '#/a?b=1#c');
    entries.write(true, { n: 2 }, '/d');
    expect(replaceState).toHaveBeenLastCalledWith({ n: 2 }, '', '#/d');
    entries.restore({ n: 3 }, '/e');
    expect(replaceState).toHaveBeenLastCalledWith({ n: 3 }, '', '#/e');
    expect(location.pathname + location.search + location.hash).toBe('/page?x=1#/e');
    entries.setState({ n: 4 });
    expect(entries.state()).toEqual({ n: 4 });
    expect(location.hash).toBe('#/e');
  });

  it('makes the href of a path with #, and leaves a URL and a protocol-relative URL alone', () => {
    const entries = createHistory('hash', '');
    expect(entries.href('/a?b#c')).toBe('#/a?b#c');
    expect(entries.href('//example.com/a')).toBe('//example.com/a');
    expect(entries.href('https://example.com/a')).toBe('https://example.com/a');
  });

  it('resolves a relative target against the fragment, and makes it a fragment href', () => {
    history.replaceState(null, '', '/page.html#/users/1?tab=a');
    const entries = createHistory('hash', '');
    const path = (to: string) => {
      const { pathname, search, hash } = new URL(entries.resolve(to));
      return pathname + search + hash;
    };
    expect([path('?tab=b'), path('#top'), path('x'), path('/y?z=1#w'), path('../a')]).toEqual([
      '/users/1?tab=b',
      '/users/1?tab=a#top',
      '/users/x',
      '/y?z=1#w',
      '/a',
    ]);
    expect(path(location.href)).toBe('/users/1?tab=a');
    expect(path('/other.html#/x')).toBe('/other.html#/x');
    expect(path('https://example.com/p?q')).toBe('/p?q');
    expect(entries.href('?tab=b')).toBe('#/users/1?tab=b');
    expect(entries.href('#top')).toBe('#/users/1?tab=a#top');
    expect(entries.href('x')).toBe('#/users/x');
    expect(entries.href('mailto:a@b.c')).toBe('mailto:a@b.c');
  });

  it('resolves against a kept route that starts with two slashes on the origin of the page', () => {
    history.replaceState(null, '', '/page.html#//evil.example/x');
    const entries = createHistory('hash', '');
    entries.read();
    history.replaceState(null, '', '#section');
    const { origin, pathname } = new URL(entries.resolve('?tab=b'));
    expect([origin, pathname]).toEqual([location.origin, '//evil.example/x']);
  });

  it('resolves against the route it read or wrote last where the fragment is no route', () => {
    history.replaceState(null, '', '/page.html#section');
    const entries = createHistory('hash', '');
    const path = () => {
      const { pathname, search } = new URL(entries.resolve('?tab=b'));
      return pathname + search;
    };
    expect(path()).toBe('/?tab=b');
    history.replaceState(null, '', '#/users/1');
    entries.read();
    history.replaceState(null, '', '#section');
    expect(path()).toBe('/users/1?tab=b');
    entries.write(false, null, '/a');
    history.replaceState(null, '', '#section');
    expect(path()).toBe('/a?tab=b');
    entries.restore(null, '/b');
    history.replaceState(null, '', '#section');
    expect(path()).toBe('/b?tab=b');
  });

  it('follows popstate, and stops', () => {
    const entries = createHistory('hash', '');
    const handler = vi.fn();
    const stop = entries.listen(handler);
    window.dispatchEvent(new PopStateEvent('popstate'));
    stop();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('memory history', () => {
  it('starts on the root with one entry, and calls no History API', () => {
    const pushState = vi.spyOn(history, 'pushState');
    const replaceState = vi.spyOn(history, 'replaceState');
    const addListener = vi.spyOn(window, 'addEventListener');
    const entries = createHistory('memory', '');
    const { path, query, hash } = entries.read()!;
    expect([path, query.toString(), hash, entries.address(), entries.state()]).toEqual([
      '/',
      '',
      '',
      '/',
      null,
    ]);
    entries.write(false, 1, '/a?b=1#c');
    entries.write(true, 2, '/d');
    entries.setState(3);
    entries.listen(() => undefined)();
    expect(entries.href('/d')).toBe('/d');
    expect(entries.href('?x')).toBe('?x');
    expect([pushState, replaceState, addListener].map((spy) => spy.mock.calls.length)).toEqual([
      0, 0, 0,
    ]);
  });

  it('adds entries after the current one and drops the ones it left, and replaces', () => {
    const entries = createHistory('memory', '');
    entries.write(false, 'a', '/a');
    entries.write(false, 'b', '/b');
    entries.back();
    expect(entries.address()).toBe('/a');
    entries.write(false, 'c', '/c');
    entries.forward();
    expect(entries.address()).toBe('/c');
    entries.write(true, 'd', '/d?x=1#y');
    expect(entries.state()).toBe('d');
    const { path, query, hash } = entries.read()!;
    expect([path, query.get('x'), hash]).toEqual(['/d', '1', '#y']);
    entries.back();
    entries.back();
    expect(entries.address()).toBe('/');
    entries.back();
    expect(entries.address()).toBe('/');
  });

  it('resolves a relative target against the entry', () => {
    const entries = createHistory('memory', '');
    entries.write(false, null, '/users/1?tab=a#t');
    const path = (to: string) => {
      const { pathname, search, hash } = new URL(entries.resolve(to));
      return pathname + search + hash;
    };
    expect([path('?tab=b'), path('#top'), path('x'), path('/y')]).toEqual([
      '/users/1?tab=b',
      '/users/1?tab=a#top',
      '/users/x',
      '/y',
    ]);
  });

  it('calls the listener after it has moved, and not at the ends', () => {
    const entries = createHistory('memory', '');
    const seen: string[] = [];
    const stop = entries.listen(() => seen.push(entries.address()));
    entries.back();
    entries.forward();
    entries.write(false, null, '/a');
    entries.write(false, null, '/b');
    entries.back();
    entries.forward();
    entries.forward();
    stop();
    entries.back();
    expect(seen).toEqual(['/a', '/b']);
  });

  it('puts the position back after a traversal that is cancelled', () => {
    const entries = createHistory('memory', '');
    entries.write(false, null, '/a');
    entries.write(false, null, '/b');
    entries.back();
    entries.restore(null, '/b');
    expect(entries.address()).toBe('/b');
    entries.forward();
    expect(entries.address()).toBe('/b');
  });
});
