import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  inject,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { em } from '@em/core/em';
import { tags } from '@em/core/tags';
import type { Resource } from '@em/data/resource';
import { defineRoute } from '@em/router/data';
import {
  createRouter,
  type DataContext,
  type DataRoute,
  type LoadContext,
  type Route,
  type RouteContext,
  type Router,
  type RouterOptions,
} from '@em/router/router';
import { signal } from '@em/signals/signals';
import { leavePage, pageDocument, pageReportError, pageSessionStorage } from '@em/utils/env';
import { resetWarnings } from '@em/utils/warn';

vi.mock('@em/utils/env', { spy: true });

const created: Router[] = [];

/** The history mode the shared tests run in; the tests of route data and of view transitions run in all three. */
type Mode = 'browser' | 'hash' | 'memory';
let mode: Mode = 'browser';
/** The router made last, which `traverse` of the `memory` mode moves. */
let last: Router | undefined;

const make = (options: RouterOptions) => {
  const router = createRouter(mode === 'browser' ? options : { history: mode, ...options });
  created.push(router);
  last = router;
  return router;
};

const page = (text: string) => {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
};

/** The part of the Node `process` that the tests use; the test files have no Node types. */
interface NodeEvents {
  listeners: (name: string) => ((reason: unknown) => void)[];
  removeAllListeners: (name: string) => void;
  on: (name: string, listener: (reason: unknown) => void) => void;
  off: (name: string, listener: (reason: unknown) => void) => void;
}

/**
 * Takes over the reporting of unhandled rejections for one test, so that a rejection the test causes on purpose is
 * collected instead of failing the run. The listener of the runner is put back by `release`.
 *
 * @returns The collected reasons and the function that gives the reporting back.
 */
const collectRejections = () => {
  const reasons: unknown[] = [];
  if (inject('engine') === undefined) {
    const process = (globalThis as unknown as { process: NodeEvents }).process;
    const saved = process.listeners('unhandledRejection');
    process.removeAllListeners('unhandledRejection');
    const onNode = (reason: unknown) => reasons.push(reason);
    process.on('unhandledRejection', onNode);
    return {
      reasons,
      release: () => {
        process.off('unhandledRejection', onNode);
        saved.forEach((listener) => process.on('unhandledRejection', listener));
      },
    };
  }
  const onBrowser = (event: PromiseRejectionEvent) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    reasons.push(event.reason);
  };
  window.addEventListener('unhandledrejection', onBrowser, true);
  return {
    reasons,
    release: () => window.removeEventListener('unhandledrejection', onBrowser, true),
  };
};

const flush = () => new Promise((done) => setTimeout(done, 0));

const click = (target: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  const stop = (nativeEvent: Event) => nativeEvent.preventDefault();
  document.addEventListener('click', stop);
  target.dispatchEvent(event);
  document.removeEventListener('click', stop);
  return event;
};

/** WebKit throws after 100 calls of `pushState` and `replaceState` by one page in 10 seconds. */
const historyLimit = { calls: 60, span: 10_000 };
/** The times of the history calls of this file, for the limit of WebKit. */
const historyCalls: number[] = [];
let pushState: MockInstance<History['pushState']>;
let replaceState: MockInstance<History['replaceState']>;

/**
 * In WebKit, waits until the next test cannot exceed the limit of history calls: 10 seconds after the last
 * call, when the page has made close to 100 calls since its count started.
 */
const historyBudget = async () => {
  const now = Date.now();
  const recent = historyCalls.filter((time) => now - time < historyLimit.span);
  if (inject('engine') !== 'webkit' || recent.length < historyLimit.calls) return;
  await new Promise((done) =>
    setTimeout(done, recent[recent.length - 1] + historyLimit.span - now),
  );
  historyCalls.splice(0);
};

beforeEach(async () => {
  await historyBudget();
  if (window.location.pathname + window.location.search + window.location.hash !== '/') {
    window.history.replaceState(null, '', '/');
    historyCalls.push(Date.now());
  }
  pushState = vi.spyOn(window.history, 'pushState');
  replaceState = vi.spyOn(window.history, 'replaceState');
}, 15_000);

afterEach(() => {
  const count = pushState.mock.calls.length + replaceState.mock.calls.length;
  historyCalls.push(...Array.from({ length: count }, () => Date.now()));
  created.splice(0).forEach((router) => router.dispose());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('location', () => {
  it('reads the path, query and hash', () => {
    window.history.replaceState(null, '', '/users/1?tab=posts#top');
    const router = make({ routes: [] });
    expect(router.location.value.path).toBe('/users/1');
    expect(router.location.value.query.get('tab')).toBe('posts');
    expect(router.location.value.hash).toBe('#top');
  });

  it('removes the base from the path', () => {
    window.history.replaceState(null, '', '/app/users/1');
    expect(make({ routes: [], base: '/app' }).location.value.path).toBe('/users/1');
  });

  it('trims any number of trailing slashes from the base, and stays fast', () => {
    window.history.replaceState(null, '', '/app/users/1');
    const started = Date.now();
    const router = make({ routes: [], base: `/app${'/'.repeat(50000)}` });
    expect(router.location.value.path).toBe('/users/1');
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('stays fast when a long run of slashes is not at the end of the base', () => {
    window.history.replaceState(null, '', '/other');
    const started = Date.now();
    make({ routes: [], base: `${'/'.repeat(100000)}x` });
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('maps the base itself to the root', () => {
    window.history.replaceState(null, '', '/app');
    expect(make({ routes: [], base: '/app/' }).location.value.path).toBe('/');
  });

  it('keeps paths outside the base as they are', () => {
    window.history.replaceState(null, '', '/other');
    expect(make({ routes: [], base: '/app' }).location.value.path).toBe('/other');
  });

  it('follows popstate events', () => {
    const router = make({ routes: [] });
    window.history.pushState(null, '', '/back');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(router.location.value.path).toBe('/back');
  });

  it('stops following popstate after dispose', () => {
    const router = make({ routes: [] });
    router.dispose();
    window.history.pushState(null, '', '/ignored');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(router.location.value.path).toBe('/');
  });
});

describe('navigate', () => {
  it('pushes a history entry and updates the location', () => {
    const router = make({ routes: [] });
    router.navigate('/users/2?tab=a#x');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/users/2?tab=a#x',
    );
    expect(pushState).toHaveBeenCalledTimes(1);
    expect(replaceState).not.toHaveBeenCalled();
    expect(router.location.value.path).toBe('/users/2');
    expect(router.location.value.query.get('tab')).toBe('a');
    expect(router.location.value.hash).toBe('#x');
  });

  it('replaces the entry when asked to', () => {
    const router = make({ routes: [] });
    router.navigate('/replaced', { replace: true });
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe('/replaced');
  });

  it('replaces the entry when the url does not change', () => {
    const router = make({ routes: [] });
    router.navigate('/same');
    expect(pushState).toHaveBeenCalledTimes(1);
    router.navigate('/same');
    expect(pushState).toHaveBeenCalledTimes(1);
    expect(replaceState).toHaveBeenCalledTimes(1);
  });

  it('prefixes absolute paths with the base', () => {
    const router = make({ routes: [], base: '/app' });
    router.navigate('/users/3');
    expect(window.location.pathname).toBe('/app/users/3');
    expect(router.location.value.path).toBe('/users/3');
  });

  it('resolves relative targets against the current url', () => {
    const router = make({ routes: [] });
    router.navigate('/a/b');
    router.navigate('c');
    expect(window.location.pathname).toBe('/a/c');
  });

  it('hands other origins to the browser', () => {
    const router = make({ routes: [] });
    vi.mocked(leavePage).mockImplementationOnce(() => {});
    router.navigate('https://example.com/x');
    expect(leavePage).toHaveBeenCalledWith('https://example.com/x');
  });

  it('does not run guards for another origin and still leaves the page', async () => {
    const beforeEach = vi.fn(() => false);
    const beforeEnter = vi.fn(() => false);
    const router = make({
      routes: [{ path: '*', view: () => page('any'), beforeEnter }],
      beforeEach,
    });
    beforeEach.mockClear();
    beforeEnter.mockClear();
    vi.mocked(leavePage).mockImplementationOnce(() => {});
    await expect(router.navigate('https://example.com/x')).resolves.toBe(true);
    expect(beforeEach).not.toHaveBeenCalled();
    expect(beforeEnter).not.toHaveBeenCalled();
    expect(leavePage).toHaveBeenCalledWith('https://example.com/x');
  });

  it.each(['javascript:void(0)', 'data:text/plain,hi'])(
    'does not run guards for the opaque origin of %s',
    async (target) => {
      const beforeEach = vi.fn(() => false);
      const router = make({ routes: [], beforeEach });
      beforeEach.mockClear();
      vi.mocked(leavePage).mockImplementationOnce(() => {});
      await expect(router.navigate(target)).resolves.toBe(true);
      expect(beforeEach).not.toHaveBeenCalled();
      expect(leavePage).toHaveBeenCalledWith(target);
    },
  );

  it('scrolls to the top by default and can skip it', () => {
    const router = make({ routes: [] });
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    router.navigate('/one');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    router.navigate('/two', { scroll: false });
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('goes back and forward through the history', () => {
    const router = make({ routes: [] });
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const forward = vi.spyOn(window.history, 'forward').mockImplementation(() => {});
    router.back();
    router.forward();
    expect(back).toHaveBeenCalledTimes(1);
    expect(forward).toHaveBeenCalledTimes(1);
  });
});

describe('match', () => {
  const routes = [
    { path: '/users/new', view: () => page('new') },
    { path: '/users/:id', view: () => page('user') },
    { path: '*', view: () => page('fallback') },
  ];

  it('picks the first route that matches', () => {
    const router = make({ routes });
    router.navigate('/users/new');
    expect(router.match.value?.route).toBe(routes[0]);
    router.navigate('/users/7');
    expect(router.match.value?.route).toBe(routes[1]);
    expect(router.match.value?.params).toEqual({ id: '7' });
  });

  it('is undefined when nothing matches', () => {
    const router = make({ routes: [{ path: '/only', view: () => page('only') }] });
    expect(router.match.value).toBeUndefined();
  });
});

describe('outlet', () => {
  it('renders the view of the current route', () => {
    const router = make({ routes: [{ path: '/', view: () => page('home') }] });
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('home');
  });

  it('passes the context to the view', () => {
    window.history.replaceState(null, '', '/users/9?tab=a#top');
    const view = vi.fn((_context: RouteContext) => page('user'));
    const router = make({ routes: [{ path: '/users/:id', view }] });
    document.body.append(router.outlet());
    const context = view.mock.calls[0]![0];
    expect(context.path).toBe('/users/9');
    expect(context.params).toEqual({ id: '9' });
    expect(context.query.get('tab')).toBe('a');
    expect(context.hash).toBe('#top');
    expect(context.router).toBe(router);
  });

  it('switches views on navigation', () => {
    const router = make({
      routes: [
        { path: '/', view: () => page('home') },
        { path: '/about', view: () => page('about') },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    router.navigate('/about');
    expect(outlet.textContent).toBe('about');
  });

  it('re-renders when only the query changes, not when only the hash changes', () => {
    const view = vi.fn(() => page('x'));
    const router = make({ routes: [{ path: '/', view }] });
    document.body.append(router.outlet());
    router.navigate('/#section');
    expect(view).toHaveBeenCalledTimes(1);
    router.navigate('/?page=2');
    expect(view).toHaveBeenCalledTimes(2);
  });

  it('uses notFound when no route matches', () => {
    const router = make({
      routes: [{ path: '/', view: () => page('home') }],
      notFound: ({ path }) => page(`missing ${path}`),
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    router.navigate('/nope');
    expect(outlet.textContent).toBe('missing /nope');
  });

  it('renders nothing when no route matches and there is no notFound', () => {
    const router = make({ routes: [{ path: '/', view: () => page('home') }] });
    const outlet = router.outlet();
    document.body.append(outlet);
    router.navigate('/nope');
    expect(outlet.children).toHaveLength(0);
  });

  it('renders asynchronous views when they resolve', async () => {
    const router = make({ routes: [{ path: '/', view: async () => page('lazy') }] });
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('');
    await flush();
    expect(outlet.textContent).toBe('lazy');
  });

  it('ignores an asynchronous view that resolves after the route changed', async () => {
    let finish!: (node: Node) => void;
    const router = make({
      routes: [
        { path: '/slow', view: () => new Promise<Node>((done) => (finish = done)) },
        { path: '/fast', view: () => page('fast') },
      ],
    });
    router.navigate('/slow');
    const outlet = router.outlet();
    document.body.append(outlet);
    router.navigate('/fast');
    finish(page('slow'));
    await flush();
    expect(outlet.textContent).toBe('fast');
  });

  it('does not render a pending view after the outlet is removed', async () => {
    let finish!: (node: Node) => void;
    const router = make({
      routes: [{ path: '/', view: () => new Promise<Node>((done) => (finish = done)) }],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    outlet.remove();
    finish(page('late'));
    await flush();
    expect(outlet.textContent).toBe('');
  });

  it('does not depend on the signals read inside a view', () => {
    const view = vi.fn(() => page('x'));
    const router = make({ routes: [{ path: '/', view }] });
    document.body.append(router.outlet());
    router.location.peek();
    expect(view).toHaveBeenCalledTimes(1);
  });

  it('stops following the router once removed', () => {
    const view = vi.fn(() => page('x'));
    const router = make({
      routes: [
        { path: '/', view },
        { path: '/b', view },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    outlet.remove();
    router.navigate('/b');
    expect(view).toHaveBeenCalledTimes(1);
  });

  it('passes props to the outlet element', () => {
    const router = make({ routes: [] });
    expect(router.outlet({ class: 'view' }).className).toBe('view');
  });
});

describe('link', () => {
  const routes = [
    { path: '/', view: () => page('home') },
    { path: '/about', view: () => page('about') },
  ];

  it('renders an anchor with the target as href', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about' }, 'About');
    expect(link.localName).toBe('a');
    expect(link.getAttribute('href')).toBe('/about');
    expect(link.textContent).toBe('About');
  });

  it('prefixes the href with the base', () => {
    const router = make({ routes, base: '/app' });
    expect(router.link({ to: '/about' }).getAttribute('href')).toBe('/app/about');
  });

  it('keeps relative and absolute urls as written', () => {
    const router = make({ routes });
    expect(router.link({ to: 'https://example.com' }).getAttribute('href')).toBe(
      'https://example.com',
    );
  });

  it('navigates on a plain click', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about' });
    document.body.append(link);
    const event = click(link);
    expect(event.defaultPrevented).toBe(true);
    expect(router.location.value.path).toBe('/about');
  });

  it('replaces the entry when asked to', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about', replace: true });
    document.body.append(link);
    click(link);
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(router.location.value.path).toBe('/about');
  });

  it('leaves clicks with modifiers to the browser', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about' });
    document.body.append(link);
    for (const init of [
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
    ]) {
      click(link, init);
    }
    click(link, { button: 1 });
    expect(router.location.value.path).toBe('/');
  });

  it('leaves links with another target or a download alone', () => {
    const router = make({ routes });
    const blank = router.link({ to: '/about', target: '_blank' });
    const download = router.link({ to: '/about', download: true });
    document.body.append(blank, download);
    click(blank);
    click(download);
    expect(router.location.value.path).toBe('/');
  });

  it('intercepts links with target _self', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about', target: '_self' });
    document.body.append(link);
    click(link);
    expect(router.location.value.path).toBe('/about');
  });

  it('leaves links to other origins alone', () => {
    const router = make({ routes });
    const link = router.link({ to: 'https://example.com/x' });
    document.body.append(link);
    click(link);
    expect(router.location.value.path).toBe('/');
  });

  it('runs a custom onclick first and respects preventDefault', () => {
    const router = make({ routes });
    const onclick = vi.fn((event: Event) => event.preventDefault());
    const link = router.link({ to: '/about', onclick });
    document.body.append(link);
    click(link);
    expect(onclick).toHaveBeenCalledTimes(1);
    expect(router.location.value.path).toBe('/');
  });

  it('accepts a custom onclick given with options', () => {
    const router = make({ routes });
    const handler = vi.fn((event: Event) => event.preventDefault());
    const link = router.link({ to: '/about', onclick: { handler } });
    document.body.append(link);
    click(link);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(router.location.value.path).toBe('/');
  });

  it('works without a custom onclick', () => {
    const router = make({ routes });
    const link = router.link({ to: '/about' });
    document.body.append(link);
    expect(() => click(link)).not.toThrow();
  });

  it('marks the current page with aria-current', () => {
    const router = make({ routes });
    const home = router.link({ to: '/' });
    const about = router.link({ to: '/about?x=1#y' });
    document.body.append(home, about);
    expect(home.getAttribute('aria-current')).toBe('page');
    expect(about.hasAttribute('aria-current')).toBe(false);
    router.navigate('/about');
    expect(home.hasAttribute('aria-current')).toBe(false);
    expect(about.getAttribute('aria-current')).toBe('page');
  });

  it('treats an empty path as the root for aria-current', () => {
    const router = make({ routes });
    const link = router.link({ to: '?tab=1' });
    document.body.append(link);
    expect(link.getAttribute('aria-current')).toBe('page');
  });
});

describe('guards', () => {
  const routes = [
    { path: '/', view: () => page('home') },
    { path: '/about', view: () => page('about') },
    { path: '/login', view: () => page('login') },
  ];

  it('runs beforeEach before navigating and can cancel', async () => {
    const beforeEach = vi.fn(() => false);
    const router = make({ routes, beforeEach });
    expect(await router.navigate('/about')).toBe(false);
    expect(router.location.value.path).toBe('/');
    expect(window.location.pathname).toBe('/');
  });

  it('passes the destination, with its parameters, and the origin', async () => {
    const seen: [string, Record<string, string>, string][] = [];
    const router = make({
      routes: [{ path: '/users/:id', view: () => page('user') }, ...routes],
      beforeEach: (to, from) => {
        seen.push([to.path, to.params, from.path]);
      },
    });
    await router.navigate('/users/7');
    expect(seen).toContainEqual(['/users/7', { id: '7' }, '/']);
  });

  it('completes a navigation without async guards before it returns', () => {
    const router = make({ routes, beforeEach: () => true });
    void router.navigate('/about');
    expect(router.location.value.path).toBe('/about');
  });

  it('runs beforeEnter of the matched route, and of its layouts, after beforeEach', async () => {
    const order: string[] = [];
    const router = make({
      routes: [
        {
          path: '/admin',
          view: () => page('admin'),
          beforeEnter: () => {
            order.push('layout');
          },
          children: [
            {
              path: 'users',
              view: () => page('users'),
              beforeEnter: () => {
                order.push('leaf');
              },
            },
          ],
        },
      ],
      beforeEach: () => {
        order.push('each');
      },
    });
    order.length = 0;
    await router.navigate('/admin/users');
    expect(order).toEqual(['each', 'layout', 'leaf']);
  });

  it('redirects with a path, replacing the entry', async () => {
    const router = make({
      routes: [
        { path: '/', view: () => page('home') },
        { path: '/private', view: () => page('private'), beforeEnter: () => '/login' },
        { path: '/login', view: () => page('login') },
      ],
    });
    expect(await router.navigate('/private')).toBe(true);
    expect(router.location.value.path).toBe('/login');
    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledTimes(1);
  });

  it('waits for async guards', async () => {
    const router = make({
      routes,
      beforeEach: async (to) => {
        await flush();
        return to.path !== '/about';
      },
    });
    const result = router.navigate('/about');
    expect(router.location.value.path).toBe('/');
    expect(await result).toBe(false);
    expect(await router.navigate('/login')).toBe(true);
    expect(router.location.value.path).toBe('/login');
  });

  it('drops a navigation that a newer one overtook', async () => {
    const router = make({
      routes,
      beforeEach: async (to) => {
        if (to.path === '/about') await flush();
      },
    });
    const slow = router.navigate('/about');
    const fast = router.navigate('/login');
    expect(await fast).toBe(true);
    expect(await slow).toBe(false);
    expect(router.location.value.path).toBe('/login');
  });

  it('throws on a redirect loop', () => {
    const router = make({
      routes: [{ path: '/a', view: () => page('a') }, ...routes],
      beforeEach: (to) => (to.path === '/a' ? '/b' : to.path === '/b' ? '/a' : undefined),
    });
    expect(() => router.navigate('/a')).toThrow(/redirects/);
  });

  it('guards the first location and follows its redirect', () => {
    window.history.replaceState(null, '', '/private');
    const router = make({
      routes: [
        { path: '/private', view: () => page('private'), beforeEnter: () => '/login' },
        { path: '/login', view: () => page('login') },
      ],
    });
    expect(router.location.value.path).toBe('/login');
  });

  it('follows the redirect of an async guard of the first location', async () => {
    window.history.replaceState(null, '', '/private');
    const router = make({
      routes: [
        { path: '/private', view: () => page('private') },
        { path: '/login', view: () => page('login') },
      ],
      beforeEach: async (to) => (to.path === '/private' ? '/login' : undefined),
    });
    await flush();
    expect(router.location.value.path).toBe('/login');
  });

  it('ignores a cancel of the first location', () => {
    window.history.replaceState(null, '', '/about');
    const router = make({ routes, beforeEach: () => false });
    expect(router.location.value.path).toBe('/about');
  });

  it('guards back and forward and restores the old url when cancelled', () => {
    const router = make({ routes, beforeEach: (to) => to.path !== '/about' });
    window.history.replaceState(null, '', '/about?x=1#y');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(router.location.value.path).toBe('/');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/');
  });

  it('restores the url with the base and the query of the location', () => {
    window.history.replaceState(null, '', '/app/login?a=1#h');
    const router = make({
      routes,
      base: '/app',
      beforeEach: (to) => to.path !== '/about',
    });
    window.history.replaceState(null, '', '/app/about');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/app/login?a=1#h',
    );
    expect(router.location.value.path).toBe('/login');
  });

  it('redirects from a guard on back and forward', () => {
    const router = make({
      routes,
      beforeEach: (to) => (to.path === '/about' ? '/login' : undefined),
    });
    window.history.replaceState(null, '', '/about');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(router.location.value.path).toBe('/login');
  });

  it('waits for async guards on back and forward, and ignores stale ones', async () => {
    const router = make({
      routes,
      beforeEach: async (to) => {
        await flush();
        return to.path !== '/login';
      },
    });
    window.history.replaceState(null, '', '/about');
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.history.replaceState(null, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await flush();
    await flush();
    expect(router.location.value.path).toBe('/');
  });
});

describe('nested routes', () => {
  const build = () => {
    const calls = { layout: 0, index: 0, detail: 0 };
    const router = make({
      routes: [
        {
          path: '/users',
          view: () => {
            calls.layout++;
            const wrapper = document.createElement('section');
            wrapper.append(page('layout'), router.outlet({ id: 'inner' }));
            return wrapper;
          },
          children: [
            {
              path: '',
              view: () => {
                calls.index++;
                return page('list');
              },
            },
            {
              path: ':id',
              view: ({ params }) => {
                calls.detail++;
                return page(`user ${params.id}`);
              },
            },
          ],
        },
        { path: '/other', view: () => page('other') },
      ],
      notFound: () => page('missing'),
    });
    return { router, calls };
  };

  const text = (outlet: Element) => outlet.textContent;

  it('renders the layout and the child in a nested outlet', async () => {
    const { router } = build();
    window.history.replaceState(null, '', '/users/5');
    router.navigate('/users/5');
    const outlet = router.outlet();
    document.body.append(outlet);
    await flush();
    expect(text(outlet)).toContain('layout');
    const nested = outlet.querySelector('section')!.lastElementChild!;
    expect(nested.textContent).toBe('user 5');
  });

  it('keeps the layout while the child changes', async () => {
    const { router, calls } = build();
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/users');
    await router.navigate('/users/1');
    await router.navigate('/users/2');
    expect(calls.layout).toBe(1);
    expect(calls.index).toBe(1);
    expect(calls.detail).toBe(2);
    const nested = outlet.querySelector('section')!.lastElementChild!;
    expect(nested.textContent).toBe('user 2');
  });

  it('rebuilds the layout when the route outside it changes', async () => {
    const { router, calls } = build();
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/users');
    await router.navigate('/other');
    await router.navigate('/users');
    expect(calls.layout).toBe(2);
    expect(text(outlet)).toContain('layout');
  });

  it('rebuilds a layout whose own parameters changed and keeps one whose did not', async () => {
    const calls = { layout: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: () => {
            calls.layout++;
            return router.outlet();
          },
          children: [{ path: 'members/:member', view: () => page('member') }],
        },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/teams/a/members/1');
    await router.navigate('/teams/a/members/2');
    expect(calls.layout).toBe(1);
    await router.navigate('/teams/b/members/2');
    expect(calls.layout).toBe(2);
  });

  it('renders nothing in an outlet deeper than the matched chain', async () => {
    const router = make({
      routes: [{ path: '/', view: () => router.outlet() }],
      notFound: () => page('missing'),
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await flush();
    const nested = outlet.firstElementChild!;
    expect(nested.children).toHaveLength(0);
  });

  it('exposes the chain in match', async () => {
    const { router } = build();
    await router.navigate('/users/3');
    const match = router.match.value!;
    expect(match.routes).toHaveLength(2);
    expect(match.route).toBe(match.routes[1]);
    expect(match.params).toEqual({ id: '3' });
  });

  it('shows notFound when no route matches', async () => {
    const { router } = build();
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/nowhere');
    expect(text(outlet)).toBe('missing');
  });
});

describe('a view runs once per rendered route', () => {
  it('calls the child and the layout once when the layout parameter changes', async () => {
    const calls = { layout: 0, child: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: () => {
            calls.layout++;
            return router.outlet();
          },
          children: [
            {
              path: 'm',
              view: () => {
                calls.child++;
                return page('m');
              },
            },
          ],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/teams/a/m');
    expect(calls).toEqual({ layout: 1, child: 1 });
    await router.navigate('/teams/b/m');
    expect(calls).toEqual({ layout: 2, child: 2 });
  });

  it('calls every view of three levels once', async () => {
    const calls = { top: 0, middle: 0, leaf: 0 };
    const router = make({
      routes: [
        {
          path: '/a/:a',
          view: () => {
            calls.top++;
            return router.outlet();
          },
          children: [
            {
              path: 'b',
              view: () => {
                calls.middle++;
                return router.outlet();
              },
              children: [
                {
                  path: 'c',
                  view: () => {
                    calls.leaf++;
                    return page('c');
                  },
                },
              ],
            },
          ],
        },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/a/1/b/c');
    await router.navigate('/a/2/b/c');
    expect(calls).toEqual({ top: 2, middle: 2, leaf: 2 });
  });

  it('calls a child once when its own layout parameter changes under a kept layout', async () => {
    const calls = { root: 0, layout: 0, child: 0 };
    const router = make({
      routes: [
        {
          path: '/r',
          view: () => {
            calls.root++;
            return router.outlet();
          },
          children: [
            {
              path: ':team',
              view: () => {
                calls.layout++;
                return router.outlet();
              },
              children: [
                {
                  path: 'm',
                  view: () => {
                    calls.child++;
                    return page('m');
                  },
                },
              ],
            },
          ],
        },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/r/a/m');
    await router.navigate('/r/b/m');
    expect(calls).toEqual({ root: 1, layout: 2, child: 2 });
  });

  it('calls only the child when a kept layout moves between two children', async () => {
    const calls = { layout: 0, one: 0, two: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: () => {
            calls.layout++;
            return router.outlet();
          },
          children: [
            {
              path: 'one',
              view: () => {
                calls.one++;
                return page('one');
              },
            },
            {
              path: 'two',
              view: () => {
                calls.two++;
                return page('two');
              },
            },
          ],
        },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/teams/a/one');
    await router.navigate('/teams/a/two');
    expect(calls).toEqual({ layout: 1, one: 1, two: 1 });
  });

  it('leaves one new layout with one child and calls the child once on a later navigation', async () => {
    const calls = { child: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: ({ params }) => {
            const layout = document.createElement('section');
            layout.id = `team-${params.team}`;
            layout.append(router.outlet({ id: `outlet-${params.team}` }));
            return layout;
          },
          children: [
            {
              path: ':page',
              view: ({ params }) => {
                calls.child++;
                return page(`${params.team}/${params.page}`);
              },
            },
          ],
        },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/teams/a/m');
    calls.child = 0;
    await router.navigate('/teams/b/m');
    expect(calls.child).toBe(1);
    expect(document.querySelectorAll('section')).toHaveLength(1);
    expect(document.querySelector('#team-a')).toBeNull();
    expect(document.querySelector('#outlet-a')).toBeNull();
    expect(document.querySelectorAll('#outlet-b p')).toHaveLength(1);
    expect(document.querySelector('#outlet-b')!.textContent).toBe('b/m');
    calls.child = 0;
    await router.navigate('/teams/b/n');
    expect(calls.child).toBe(1);
    expect(document.querySelector('#outlet-b')!.textContent).toBe('b/n');
  });

  it('drops a pending view of an outlet that steps aside', async () => {
    const pending: Record<string, (node: Node) => void> = {};
    const lazy = (name: string) => new Promise<Node>((done) => (pending[name] = done));
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: ({ params }) => (params.team === 'b' ? lazy('b') : router.outlet()),
          children: [
            {
              path: ':page',
              view: ({ params }) => (params.page === 'n' ? lazy('n') : page(`${params.team}/m`)),
            },
          ],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/teams/a/m');
    await router.navigate('/teams/a/n');
    await router.navigate('/teams/b/m');
    pending.n(page('stale'));
    await flush();
    expect(outlet.textContent).toBe('a/m');
    pending.b(router.outlet());
    await flush();
    expect(outlet.textContent).toBe('b/m');
  });

  it('keeps following a layout that returns the same node every time', async () => {
    let shell: Node | undefined;
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: () => (shell ??= router.outlet()),
          children: [
            { path: ':page', view: ({ params }) => page(`${params.team}/${params.page}`) },
          ],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/teams/a/m');
    expect(outlet.textContent).toBe('a/m');
    await router.navigate('/teams/b/m');
    expect(outlet.textContent).toBe('b/m');
    await router.navigate('/teams/b/n');
    expect(outlet.textContent).toBe('b/n');
  });

  it('calls a layout again after its lazy view rejected', async () => {
    let fail = true;
    const calls = { layout: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: ({ params }) => {
            calls.layout++;
            if (params.team === 'b' && fail) return Promise.reject(new Error('chunk'));
            return router.outlet();
          },
          children: [
            { path: ':page', view: ({ params }) => page(`${params.team}/${params.page}`) },
          ],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    const { reasons, release } = collectRejections();
    await router.navigate('/teams/a/m');
    await router.navigate('/teams/b/m');
    await flush();
    await flush();
    release();
    expect(reasons).toHaveLength(1);
    expect((reasons[0] as Error).message).toBe('chunk');
    fail = false;
    const before = calls.layout;
    await router.navigate('/teams/b/n');
    await flush();
    expect(calls.layout).toBe(before + 1);
    expect(outlet.textContent).toBe('b/n');
  });
  it('ignores the rejection of a lazy layout that a later navigation replaced', async () => {
    let reject: (error: Error) => void = () => {};
    const calls = { layout: 0 };
    const router = make({
      routes: [
        {
          path: '/teams/:team',
          view: ({ params }) => {
            calls.layout++;
            if (params.team === 'b') return new Promise<Node>((_, no) => (reject = no));
            return router.outlet();
          },
          children: [
            { path: ':page', view: ({ params }) => page(`${params.team}/${params.page}`) },
          ],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    const { reasons, release } = collectRejections();
    await router.navigate('/teams/b/m');
    await router.navigate('/teams/c/m');
    reject(new Error('chunk'));
    await flush();
    await flush();
    release();
    expect(reasons).toHaveLength(1);
    const before = calls.layout;
    await router.navigate('/teams/c/n');
    expect(calls.layout).toBe(before);
    expect(outlet.textContent).toBe('c/n');
  });
});

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

/** A paragraph that shows what a resource holds. */
const status = (data: Resource<string>) =>
  tags.p(() => (data.loading ? 'loading' : data.error ? 'error' : `data ${data.data}`));

describe('route data types', () => {
  interface User {
    name: string;
  }
  const fetchUser = (): Promise<User> => Promise.resolve({ name: 'Ada' });

  it('gives the view the type that load returns', () => {
    const asValue = defineRoute({
      path: '/a',
      load: () => 42,
      view: ({ data, params }) => {
        expectTypeOf(data).toEqualTypeOf<Resource<number>>();
        expectTypeOf(data.data).toEqualTypeOf<number | undefined>();
        expectTypeOf(params).toEqualTypeOf<Record<string, string>>();
        return page('a');
      },
    });
    const asPromise = defineRoute({
      path: '/b',
      load: ({ params, signal: given }) => {
        expectTypeOf(given).toEqualTypeOf<AbortSignal>();
        expectTypeOf(params).toEqualTypeOf<Record<string, string>>();
        return fetchUser();
      },
      view: ({ data }) => {
        expectTypeOf(data.data).toEqualTypeOf<User | undefined>();
        return page(data.data?.name ?? '');
      },
    });
    expectTypeOf(asValue).toEqualTypeOf<Route>();
    expectTypeOf(asPromise).toEqualTypeOf<Route>();
  });

  it('gives the view of a child the type that its own load returns', () => {
    const routes: Route[] = [
      {
        path: '/teams',
        view: () => page('layout'),
        children: [
          defineRoute({
            path: ':id',
            load: () => ['x'],
            view: ({ data }) => {
              expectTypeOf(data.data).toEqualTypeOf<string[] | undefined>();
              return page('child');
            },
          }),
        ],
      },
    ];
    expect(routes).toHaveLength(1);
  });

  it('refuses a route without load and a view that reads data from a plain route', () => {
    // @ts-expect-error -- defineRoute needs load
    defineRoute({ path: '/', view: () => page('x') });
    const plain: Route = {
      path: '/',
      load: () => 1,
      // @ts-expect-error -- a route without the helper has no data in its context
      view: ({ data }) => page(String(data)),
    };
    expect(plain.load).toBeTypeOf('function');
  });

  it('keeps compiling the shapes of 3.1', () => {
    const typed = (context: RouteContext): Node => page(context.path);
    const built: RouteContext = {
      path: '/',
      query: new URLSearchParams(),
      hash: '',
      params: {},
      router: {} as Router,
    };
    interface PageData {
      id: number;
    }
    interface PageContext extends RouteContext {
      data: PageData;
    }
    const held = { path: '/', view: typed, load: () => 42 };
    const routes: Route[] = [held, { path: '/typed', view: typed }];
    expectTypeOf<PageContext['data']>().toEqualTypeOf<PageData>();
    expectTypeOf<DataContext<PageData>['data']>().toEqualTypeOf<Resource<PageData>>();
    expectTypeOf<DataRoute<number>['load']>().toEqualTypeOf<
      (context: LoadContext) => number | Promise<number>
    >();
    expect(typed(built).textContent).toBe('/');
    expect(routes).toHaveLength(2);
  });
});

const routeDataTests = (which: Mode) => {
  beforeEach(() => {
    mode = which;
  });

  afterEach(() => {
    mode = 'browser';
  });

  it('starts load with the navigation, then shows the loading state and the data', async () => {
    const pending = deferred<string>();
    const load = vi.fn((_: LoadContext) => pending.promise);
    const router = make({
      routes: [defineRoute({ path: '/users/:id', load, view: ({ data }) => status(data) })],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/users/7?tab=a');
    expect(outlet.textContent).toBe('loading');
    expect(load).toHaveBeenCalledTimes(1);
    const given = load.mock.calls[0]![0];
    expect(given.params).toEqual({ id: '7' });
    expect(given.path).toBe('/users/7');
    expect(given.query.get('tab')).toBe('a');
    expect(given.router).toBe(router);
    pending.resolve('Ada');
    await flush();
    expect(outlet.textContent).toBe('data Ada');
  });

  it('calls load before a lazy view resolves', async () => {
    const order: string[] = [];
    const router = make({
      routes: [
        defineRoute({
          path: '/slow',
          load: () => {
            order.push('load');
            return 'x';
          },
          view: ({ data }) => {
            order.push('view');
            return new Promise<Node>((done) =>
              setTimeout(() => {
                order.push('view resolved');
                done(status(data));
              }, 20),
            );
          },
        }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/slow');
    expect(order).toEqual(['load', 'view']);
    await new Promise((done) => setTimeout(done, 40));
    expect(order).toEqual(['load', 'view', 'view resolved']);
    expect(outlet.textContent).toBe('data x');
  });

  it('reports a load that rejects or throws as the error of the data, and nothing else', async () => {
    const router = make({
      routes: [
        defineRoute({
          path: '/rejects',
          load: (): Promise<string> => Promise.reject(new Error('no')),
          view: ({ data }) => status(data),
        }),
        defineRoute({
          path: '/throws',
          load: (): string => {
            throw new Error('boom');
          },
          view: ({ data }) => status(data),
        }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    const { reasons, release } = collectRejections();
    expect(await router.navigate('/rejects')).toBe(true);
    await flush();
    expect(outlet.textContent).toBe('error');
    expect(await router.navigate('/throws')).toBe(true);
    await flush();
    await flush();
    release();
    expect(outlet.textContent).toBe('error');
    expect(reasons).toEqual([]);
  });

  it('aborts the signal of a route that is left and ignores its late result', async () => {
    const signals: Record<string, AbortSignal> = {};
    const pending: Record<string, ReturnType<typeof deferred<string>>> = {
      a: deferred<string>(),
      b: deferred<string>(),
    };
    let old!: Resource<string>;
    const router = make({
      routes: [
        defineRoute({
          path: '/a',
          load: ({ signal: given }) => ((signals.a = given), pending.a.promise),
          view: ({ data }) => ((old = data), status(data)),
        }),
        defineRoute({
          path: '/b',
          load: ({ signal: given }) => ((signals.b = given), pending.b.promise),
          view: ({ data }) => status(data),
        }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/a');
    expect(signals.a.aborted).toBe(false);
    await router.navigate('/b');
    expect(signals.a.aborted).toBe(true);
    pending.a.resolve('late');
    await flush();
    expect(old.data).toBeUndefined();
    expect(outlet.textContent).toBe('loading');
    pending.b.resolve('fresh');
    await flush();
    expect(outlet.textContent).toBe('data fresh');
  });

  it('aborts the signal of B when the navigation to a lazy C commits, not when C resolves', async () => {
    const signals: Record<string, AbortSignal> = {};
    const lazy = deferred<Node>();
    const route = (path: string, view: (data: Resource<string>) => Node | Promise<Node>) =>
      defineRoute({
        path,
        load: ({ signal: given }) => ((signals[path] = given), new Promise<string>(() => {})),
        view: ({ data }) => view(data),
      });
    const router = make({
      routes: [route('/a', status), route('/b', status), route('/c', () => lazy.promise)],
    });
    document.body.append(router.outlet());
    await router.navigate('/a');
    await router.navigate('/b');
    expect(signals['/a']!.aborted).toBe(true);
    expect(signals['/b']!.aborted).toBe(false);
    await router.navigate('/c');
    expect(signals['/b']!.aborted).toBe(true);
    expect(signals['/c']!.aborted).toBe(false);
    lazy.resolve(page('c'));
    await flush();
    expect(signals['/c']!.aborted).toBe(false);
  });

  it('does not call load for a navigation that a guard cancels or redirects', async () => {
    const load = vi.fn(() => 'x');
    const target = vi.fn(() => 'y');
    const router = make({
      routes: [
        defineRoute({ path: '/denied', load, beforeEnter: () => false, view: () => page('x') }),
        defineRoute({ path: '/moved', load, beforeEnter: () => '/target', view: () => page('x') }),
        defineRoute({ path: '/target', load: target, view: () => page('target') }),
      ],
    });
    document.body.append(router.outlet());
    expect(await router.navigate('/denied')).toBe(false);
    expect(await router.navigate('/moved')).toBe(true);
    expect(load).not.toHaveBeenCalled();
    expect(target).toHaveBeenCalledTimes(1);
  });

  it('calls load only after an asynchronous guard resolved', async () => {
    const gate = deferred<boolean>();
    const load = vi.fn(() => 'x');
    const router = make({
      routes: [
        defineRoute({
          path: '/slow',
          load,
          beforeEnter: () => gate.promise,
          view: ({ data }) => tags.p(() => String(data.data)),
        }),
      ],
    });
    document.body.append(router.outlet());
    const navigation = router.navigate('/slow');
    await flush();
    expect(load).not.toHaveBeenCalled();
    gate.resolve(true);
    await navigation;
    expect(load).toHaveBeenCalledTimes(1);
  });

  describe('in nested routes', () => {
    const signals = { layout: signal(0), child: signal(0) };
    const calls = { layout: 0, one: 0, two: 0 };
    const aborted: Record<string, AbortSignal> = {};
    const tree = () => {
      calls.layout = calls.one = calls.two = 0;
      const router = make({
        routes: [
          defineRoute({
            path: '/teams/:team',
            load: ({ signal: given }) => {
              calls.layout++;
              aborted.layout = given;
              return signals.layout.value;
            },
            view: ({ data }) => {
              const layout = tags.section(
                tags.h2(() => `layout ${data.data}`),
                router.outlet(),
              );
              return layout;
            },
            children: [
              defineRoute({
                path: 'one',
                load: ({ signal: given, query }) => {
                  calls.one++;
                  aborted.one = given;
                  return `${signals.child.value}${query.get('q') ?? ''}`;
                },
                view: ({ data }) => tags.p(() => `one ${data.data}`),
              }),
              defineRoute({
                path: 'two',
                load: ({ signal: given }) => {
                  calls.two++;
                  aborted.two = given;
                  return 'two';
                },
                view: ({ data }) => tags.p(() => `two ${data.data}`),
              }),
            ],
          }),
          { path: '/elsewhere', view: () => page('elsewhere') },
        ],
      });
      return router;
    };

    it('calls the load of the child and keeps the layout and its resource', async () => {
      const router = tree();
      const outlet = router.outlet();
      document.body.append(outlet);
      await router.navigate('/teams/a/one');
      await flush();
      expect(calls).toEqual({ layout: 1, one: 1, two: 0 });
      await router.navigate('/teams/a/two');
      await flush();
      expect(calls).toEqual({ layout: 1, one: 1, two: 1 });
      expect(aborted.one!.aborted).toBe(true);
      expect(aborted.layout!.aborted).toBe(false);
      signals.layout.value = 5;
      expect(calls.layout).toBe(2);
      await flush();
      expect(outlet.textContent).toBe('layout 5two two');
    });

    it('ends the resources of the layout and of the child when the layout is left', async () => {
      const router = tree();
      document.body.append(router.outlet());
      await router.navigate('/teams/a/one');
      await router.navigate('/elsewhere');
      expect(aborted.layout!.aborted).toBe(true);
      expect(aborted.one!.aborted).toBe(true);
      const before = { ...calls };
      signals.layout.value += 1;
      signals.child.value += 1;
      expect(calls).toEqual(before);
    });

    it('calls the load of the last route again for a query, and of no route for a hash', async () => {
      const router = tree();
      document.body.append(router.outlet());
      await router.navigate('/teams/a/one');
      await router.navigate('/teams/a/one?q=1');
      expect(calls).toEqual({ layout: 1, one: 2, two: 0 });
      await router.navigate('/teams/a/one?q=1#top');
      expect(calls).toEqual({ layout: 1, one: 2, two: 0 });
    });

    it('calls each load once when the layout parameter changes', async () => {
      const router = tree();
      const outlet = router.outlet();
      document.body.append(outlet);
      await router.navigate('/teams/a/one');
      await router.navigate('/teams/b/one');
      await flush();
      expect(calls).toEqual({ layout: 2, one: 2, two: 0 });
      expect(document.querySelectorAll('section')).toHaveLength(1);
    });
  });

  it('runs load again for a signal it read, and for a refetch, and never after the route is left', async () => {
    const id = signal(1);
    const signals: AbortSignal[] = [];
    let held!: Resource<number>;
    const router = make({
      routes: [
        defineRoute({
          path: '/p',
          load: ({ signal: given }) => (signals.push(given), id.value),
          view: ({ data }) => ((held = data), tags.p(() => String(data.data))),
        }),
        { path: '/other', view: () => page('other') },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/p');
    id.value = 2;
    expect(signals).toHaveLength(2);
    expect(signals[0]!.aborted).toBe(true);
    await flush();
    expect(outlet.textContent).toBe('2');
    held.refetch();
    expect(signals).toHaveLength(3);
    expect(signals[1]!.aborted).toBe(true);
    await router.navigate('/other');
    id.value = 3;
    held.refetch();
    expect(signals).toHaveLength(3);
  });

  it('resolves navigate before a pending load settles, with the new location in place', async () => {
    const pending = deferred<string>();
    const router = make({
      routes: [
        defineRoute({ path: '/p', load: () => pending.promise, view: ({ data }) => status(data) }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(await router.navigate('/p')).toBe(true);
    expect(router.location.value.path).toBe('/p');
    expect(outlet.textContent).toBe('loading');
    pending.resolve('done');
    await flush();
  });

  it('calls each load and each view once when the layout changes', async () => {
    const calls = { layout: 0, child: 0, layoutView: 0, childView: 0 };
    const router = make({
      routes: [
        defineRoute({
          path: '/teams/:team',
          load: () => ++calls.layout,
          view: () => (calls.layoutView++, router.outlet()),
          children: [
            defineRoute({
              path: 'm',
              load: () => ++calls.child,
              view: () => (calls.childView++, page('m')),
            }),
          ],
        }),
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/teams/a/m');
    await router.navigate('/teams/b/m');
    expect(calls).toEqual({ layout: 2, child: 2, layoutView: 2, childView: 2 });
  });

  it('keeps what the old view shows while the next view is lazy, and stops its fetcher after the swap', async () => {
    const id = signal(1);
    const loadA = vi.fn(() => `a${id.value}`);
    const lazy = deferred<Node>();
    let old!: Resource<string>;
    const router = make({
      routes: [
        defineRoute({
          path: '/a',
          load: loadA,
          view: ({ data }) => ((old = data), tags.p(() => `${data.loading} ${data.data}`)),
        }),
        { path: '/b', view: () => lazy.promise },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/a');
    await flush();
    expect(outlet.textContent).toBe('false a1');
    await router.navigate('/b');
    id.value = 2;
    old.refetch();
    old.mutate('by hand');
    await flush();
    expect(loadA).toHaveBeenCalledTimes(1);
    expect(outlet.textContent).toBe('false a1');
    expect(old.loading).toBe(false);
    lazy.resolve(page('b'));
    await flush();
    expect(outlet.textContent).toBe('b');
    id.value = 3;
    expect(loadA).toHaveBeenCalledTimes(1);
  });

  it('does not let the button or a signal of an old view that shows an error call load again', async () => {
    const id = signal(1);
    const loadA = vi.fn((): string => {
      void id.value;
      throw new Error('no');
    });
    const lazy = deferred<Node>();
    const router = make({
      routes: [
        defineRoute({
          path: '/a',
          load: loadA,
          view: ({ data }) =>
            tags.div(
              tags.p(() => (data.error ? 'error' : 'ok')),
              tags.button({ onclick: () => data.refetch() }, 'Try again'),
            ),
        }),
        { path: '/b', view: () => lazy.promise },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/a');
    await flush();
    expect(outlet.querySelector('p')!.textContent).toBe('error');
    await router.navigate('/b');
    click(outlet.querySelector('button')!);
    id.value = 2;
    await flush();
    expect(loadA).toHaveBeenCalledTimes(1);
    expect(outlet.querySelector('p')!.textContent).toBe('error');
    lazy.resolve(page('b'));
    await flush();
    expect(outlet.textContent).toBe('b');
    expect(loadA).toHaveBeenCalledTimes(1);
  });

  it.each(['lazy', 'sync'])(
    'keeps the data of the new route alive when a component of the old %s view navigates from mounted',
    async (kind) => {
      const id = signal(1);
      const loadB = vi.fn(() => `b${id.value}`);
      const goes = () => em.GoesAway({ mounted: () => void router.navigate('/b') });
      const router = make({
        routes: [
          { path: '/a', view: () => (kind === 'lazy' ? Promise.resolve(goes()) : goes()) },
          defineRoute({
            path: '/b',
            load: loadB,
            view: ({ data }) => tags.p(() => String(data.data)),
          }),
        ],
      });
      const outlet = router.outlet();
      await router.navigate('/a');
      document.body.append(outlet);
      await flush();
      await flush();
      expect(router.location.value.path).toBe('/b');
      expect(outlet.textContent).toBe('b1');
      id.value = 2;
      await flush();
      expect(loadB).toHaveBeenCalledTimes(2);
      expect(outlet.textContent).toBe('b2');
    },
  );

  it('aborts the signal when the outlet leaves the document while load is pending', async () => {
    let given!: AbortSignal;
    const router = make({
      routes: [
        defineRoute({
          path: '/p',
          load: ({ signal: own }) => ((given = own), new Promise<string>(() => {})),
          view: ({ data }) => status(data),
        }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/p');
    expect(given.aborted).toBe(false);
    outlet.remove();
    expect(given.aborted).toBe(true);
  });

  it('leaves no running resource behind for a lazy view that was dropped before it was shown', async () => {
    const id = signal(1);
    const loadLazy = vi.fn(() => id.value);
    const never = new Promise<Node>(() => {});
    const router = make({
      routes: [
        defineRoute({ path: '/lazy', load: loadLazy, view: () => never }),
        { path: '/other', view: () => page('other') },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/lazy');
    expect(loadLazy).toHaveBeenCalledTimes(1);
    await router.navigate('/other');
    id.value = 2;
    expect(loadLazy).toHaveBeenCalledTimes(1);
  });

  it('leaves no running resource behind for a lazy view that failed', async () => {
    const id = signal(1);
    const loadLazy = vi.fn(() => id.value);
    const router = make({
      routes: [
        defineRoute({
          path: '/lazy',
          load: loadLazy,
          view: () => Promise.reject<Node>(new Error('chunk')),
        }),
      ],
    });
    document.body.append(router.outlet());
    const { reasons, release } = collectRejections();
    await router.navigate('/lazy');
    await flush();
    release();
    expect(reasons).toHaveLength(1);
    id.value = 2;
    expect(loadLazy).toHaveBeenCalledTimes(1);
  });

  it('keeps the data of the new route when a component outside the outlet navigates from mounted and is then removed', async () => {
    const id = signal(1);
    const loadB = vi.fn(() => `b${id.value}`);
    const router = make({
      routes: [
        { path: '/', view: () => page('home') },
        defineRoute({
          path: '/b',
          load: loadB,
          view: ({ data }) => tags.p(() => String(data.data)),
        }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    const goes = em.LeavesHome({ mounted: () => void router.navigate('/b') });
    document.body.append(goes);
    goes.remove();
    await flush();
    expect(outlet.textContent).toBe('b1');
    id.value = 2;
    await flush();
    expect(loadB).toHaveBeenCalledTimes(2);
    expect(outlet.textContent).toBe('b2');
  });

  it('disposes the resource of a view that throws in the middle of the life of the outlet', async () => {
    const id = signal(1);
    let given!: AbortSignal;
    const loadBroken = vi.fn(({ signal: own }: LoadContext) => ((given = own), id.value));
    const router = make({
      routes: [
        { path: '/', view: () => page('home') },
        defineRoute({
          path: '/broken',
          load: loadBroken,
          view: (): Node => {
            throw new Error('view');
          },
        }),
      ],
    });
    document.body.append(router.outlet());
    expect(() => void router.navigate('/broken')).toThrow('view');
    expect(given.aborted).toBe(true);
    id.value = 2;
    expect(loadBroken).toHaveBeenCalledTimes(1);
  });

  it.skipIf(which === 'memory')(
    'disposes the resource of a view that throws at the first render of the outlet',
    () => {
      window.history.replaceState(null, '', which === 'hash' ? '/#/broken' : '/broken');
      const id = signal(1);
      let given!: AbortSignal;
      const loadBroken = vi.fn(({ signal: own }: LoadContext) => ((given = own), id.value));
      const router = make({
        routes: [
          defineRoute({
            path: '/broken',
            load: loadBroken,
            view: (): Node => {
              throw new Error('view');
            },
          }),
        ],
      });
      const errors: unknown[] = [];
      const onError = (event: ErrorEvent) => {
        event.preventDefault();
        errors.push(event.error ?? event.message);
      };
      window.addEventListener('error', onError);
      try {
        document.body.append(router.outlet());
      } catch (error) {
        errors.push(error);
      }
      window.removeEventListener('error', onError);
      expect(errors.length).toBeGreaterThan(0);
      expect(given.aborted).toBe(true);
      id.value = 2;
      expect(loadBroken).toHaveBeenCalledTimes(1);
    },
  );

  it('disposes the resource of a lazy view that is pending when the outlet leaves the document', async () => {
    const id = signal(1);
    let given!: AbortSignal;
    const loadLazy = vi.fn(({ signal: own }: LoadContext) => ((given = own), id.value));
    const router = make({
      routes: [
        defineRoute({ path: '/lazy', load: loadLazy, view: () => new Promise<Node>(() => {}) }),
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/lazy');
    expect(given.aborted).toBe(false);
    outlet.remove();
    expect(given.aborted).toBe(true);
    id.value = 2;
    expect(loadLazy).toHaveBeenCalledTimes(1);
  });

  it('disposes the resource of a pending lazy child when its outlet steps aside', async () => {
    const id = signal(1);
    let given!: AbortSignal;
    const loadA = vi.fn(({ signal: own }: LoadContext) => ((given = own), id.value));
    const lazy = deferred<Node>();
    const router = make({
      routes: [
        {
          path: '/l1',
          view: () => router.outlet(),
          children: [
            defineRoute({ path: 'a', load: loadA, view: () => new Promise<Node>(() => {}) }),
          ],
        },
        { path: '/l2', view: () => lazy.promise, children: [{ path: 'b', view: () => page('b') }] },
      ],
    });
    document.body.append(router.outlet());
    await router.navigate('/l1/a');
    expect(given.aborted).toBe(false);
    await router.navigate('/l2/b');
    expect(given.aborted).toBe(true);
    id.value = 2;
    expect(loadA).toHaveBeenCalledTimes(1);
  });

  it('aborts the signal of the child when a layout whose view is lazy replaces its layout', async () => {
    const signals: Record<string, AbortSignal> = {};
    const lazy = deferred<Node>();
    const router = make({
      routes: [
        {
          path: '/l1',
          view: () => router.outlet(),
          children: [
            defineRoute({
              path: 'a',
              load: ({ signal: given }) => ((signals.a = given), new Promise<string>(() => {})),
              view: ({ data }) => status(data),
            }),
          ],
        },
        {
          path: '/l2',
          view: () => lazy.promise,
          children: [{ path: 'b', view: () => page('b') }],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/l1/a');
    expect(signals.a!.aborted).toBe(false);
    await router.navigate('/l2/b');
    expect(signals.a!.aborted).toBe(true);
    expect(outlet.textContent).toBe('loading');
    lazy.resolve(router.outlet());
    await flush();
    expect(outlet.textContent).toBe('b');
  });

  it('gives the guards and the notFound view no data', async () => {
    const seen: unknown[] = [];
    const router = make({
      routes: [defineRoute({ path: '/a', load: () => 1, view: () => page('a') })],
      beforeEach: (to) => void seen.push('data' in to),
      notFound: (context) => (seen.push('data' in context), page('missing')),
    });
    document.body.append(router.outlet());
    await router.navigate('/a');
    await router.navigate('/nowhere');
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.every((has) => has === false)).toBe(true);
  });
};

describe('route data', () => routeDataTests('browser'));
describe.each(['hash', 'memory'] as const)('route data in the %s mode', (which) =>
  routeDataTests(which),
);

describe('scroll restoration', () => {
  let scrollTo: MockInstance<Window['scrollTo']>;

  /** Makes the window report a position. */
  const at = (x: number, y: number) => {
    vi.spyOn(window, 'scrollX', 'get').mockReturnValue(x);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(y);
  };

  /** The key of the current entry. */
  const keyOfEntry = () => (history.state as { ecmact?: string } | null)?.ecmact;

  /** Moves to an entry the way the browser does for back and forward: the address and the state change, then `popstate`. */
  const traverse = (to: string, state: unknown) => {
    window.history.replaceState(state, '', to);
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
  };

  /** Starts a router with scroll restoration on an address. */
  const startOn = (
    path: string,
    options: Omit<RouterOptions, 'scrollRestoration'>,
    state: unknown = null,
  ) => {
    window.history.replaceState(state, '', path);
    const router = make({ ...options, scrollRestoration: true });
    return { router, first: history.state as unknown };
  };

  const routes: Route[] = [
    { path: '/', view: () => page('home') },
    { path: '/b', view: () => page('b') },
    { path: '/c', view: () => page('c') },
  ];

  let startedMode: ScrollRestoration = 'auto';

  beforeEach(() => {
    startedMode = history.scrollRestoration;
    history.scrollRestoration = 'auto';
    window.history.replaceState(null, '', '/');
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const values = new Map<string, string>();
    vi.mocked(pageSessionStorage).mockReturnValue({
      getItem: (name) => values.get(name) ?? null,
      setItem: (name, value) => void values.set(name, value),
    });
  });

  afterEach(() => {
    created.splice(0).forEach((router) => router.dispose());
    history.scrollRestoration = startedMode;
    window.history.replaceState(null, '', '/');
  });

  describe('without the option', () => {
    it('touches no state, no mode and no storage, and scrolls a hash to the top (3.1)', async () => {
      history.scrollRestoration = 'auto';
      const router = make({ routes });
      const element = document.createElement('div');
      element.id = 'install';
      document.body.append(element);
      const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
      await router.navigate('/b#install');
      expect(history.state).toBeNull();
      expect(history.scrollRestoration).toBe('auto');
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      expect(into).not.toHaveBeenCalled();
      traverse('/', null);
      window.dispatchEvent(new Event('pagehide'));
      expect(history.state).toBeNull();
      expect(pageSessionStorage).not.toHaveBeenCalled();
    });

    it('adds no listener to the window but popstate, and removes only that one', () => {
      const add = vi.spyOn(window, 'addEventListener');
      const remove = vi.spyOn(window, 'removeEventListener');
      const router = make({ routes });
      const names = add.mock.calls.map(([name]) => name);
      expect(names).toEqual(['popstate']);
      router.dispose();
      expect(remove.mock.calls.map(([name]) => name)).toEqual(['popstate']);
    });

    it('rewrites a cancelled back with the state null', () => {
      make({ routes, beforeEach: (to) => to.path !== '/b' });
      traverse('/b', { theirs: 1 });
      expect(history.state).toBeNull();
    });
  });

  describe('keys and modes', () => {
    it('sets the mode to manual and gives the first entry a key, keeping the state of another script', () => {
      window.history.replaceState({ theirs: 1 }, '');
      make({ routes, scrollRestoration: true });
      expect(history.scrollRestoration).toBe('manual');
      expect(history.state).toEqual({ theirs: 1, ecmact: expect.any(String) });
    });

    it('puts the mode back on dispose, and removes the listeners', () => {
      const remove = vi.spyOn(window, 'removeEventListener');
      const router = make({ routes, scrollRestoration: true });
      router.dispose();
      expect(history.scrollRestoration).toBe('auto');
      expect(remove.mock.calls.map(([name]) => name).sort()).toEqual([
        'pagehide',
        'popstate',
        'scroll',
      ]);
    });

    it('leaves an entry whose state is a string alone: no key, no scroll', () => {
      const { router } = startOn('/', { routes }, 'text');
      expect(history.state).toBe('text');
      at(0, 300);
      scrollTo.mockClear();
      return router.navigate('/b').then(() => {
        traverse('/', 'text');
        expect(history.state).toBe('text');
        expect(scrollTo).not.toHaveBeenCalledWith(0, 300);
        expect(scrollTo).toHaveBeenCalledTimes(1);
      });
    });

    it('gives every entry it writes a key of its own: push, replace, redirect and a cancelled back', async () => {
      const router = make({
        routes,
        scrollRestoration: true,
        beforeEach: (to) => (to.path === '/c' ? '/b' : to.path === '/d' ? false : undefined),
      });
      const keys = [keyOfEntry()];
      await router.navigate('/b');
      keys.push(keyOfEntry());
      await router.navigate('/b?x=1', { replace: true });
      keys.push(keyOfEntry());
      await router.navigate('/c');
      keys.push(keyOfEntry());
      traverse('/d', { ecmact: 'other' });
      keys.push(keyOfEntry());
      expect(keys.every((key) => typeof key === 'string')).toBe(true);
      expect(new Set(keys).size).toBe(keys.length);
      expect(window.location.pathname).toBe('/b');
    });
  });

  describe('back and forward', () => {
    it('restores the position of the entry, and forward the one of the other', async () => {
      const { router, first } = startOn('/', { routes });
      at(0, 800);
      await router.navigate('/b');
      const second = history.state;
      expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
      at(0, 300);
      window.dispatchEvent(new Event('scroll'));
      scrollTo.mockClear();
      traverse('/', first);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
      at(0, 800);
      traverse('/b', second);
      expect(scrollTo).toHaveBeenLastCalledWith(0, 300);
    });

    it('sends an entry with a key and no position to the top', () => {
      startOn('/', { routes });
      traverse('/b', { ecmact: 'never-seen' });
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('does not scroll for an entry without a key, and gives it one and the manual mode', () => {
      startOn('/', { routes });
      history.scrollRestoration = 'auto';
      traverse('/#target', null);
      expect(scrollTo).not.toHaveBeenCalled();
      expect(history.state).toEqual({ ecmact: expect.any(String) });
      expect(history.scrollRestoration).toBe('manual');
    });

    it('remembers the position before the browser followed an anchor, and brings it back', () => {
      const { first } = startOn('/', { routes });
      at(0, 200);
      window.dispatchEvent(new Event('scroll'));
      at(0, 900);
      traverse('/#target', null);
      const anchor = history.state;
      traverse('/', first);
      expect(scrollTo).toHaveBeenCalledWith(0, 200);
      expect(anchor).toEqual({ ecmact: expect.any(String) });
    });

    it('applies the position in the same task as the commit when nothing is pending, with or without an outlet', () => {
      const withLayout: Route[] = [
        ...routes,
        {
          path: '/lay',
          view: () => page('layout'),
          children: [{ path: 'x', view: () => page('x') }],
        },
      ];
      const cases: [string, Route[], boolean][] = [
        ['/', routes, false],
        ['/lay/x', withLayout, true],
        ['/nowhere', routes, true],
      ];
      for (const [path, list, outlet] of cases) {
        scrollTo.mockClear();
        const { router, first } = startOn(path, { routes: list });
        if (outlet) document.body.append(router.outlet());
        at(0, 800);
        router.navigate('/b', { scroll: false });
        scrollTo.mockClear();
        traverse(path, first);
        expect(scrollTo).toHaveBeenCalledWith(0, 800);
        document.body.replaceChildren();
        router.dispose();
        window.history.replaceState(null, '', '/');
      }
    });

    it('waits for a lazy view, and applies the position after it is shown', async () => {
      const lazy = deferred<Node>();
      const { router, first } = startOn('/', {
        routes: [{ path: '/', view: () => lazy.promise }, ...routes.slice(1)],
      });
      const outlet = router.outlet();
      document.body.append(outlet);
      lazy.resolve(page('lazy'));
      await flush();
      at(0, 800);
      await router.navigate('/b');
      scrollTo.mockClear();
      const again = deferred<Node>();
      lazy.promise = again.promise;
      traverse('/', first);
      expect(scrollTo).not.toHaveBeenCalled();
      again.resolve(page('lazy again'));
      await flush();
      expect(outlet.textContent).toBe('lazy again');
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
    });

    it('waits for a load that settles once, and applies the position then', async () => {
      const pending = deferred<string>();
      let slow = false;
      const { router, first } = startOn('/', {
        routes: [
          defineRoute({
            path: '/',
            load: () => (slow ? pending.promise : 'now'),
            view: ({ data }) => status(data),
          }),
          ...routes.slice(1),
        ],
      });
      document.body.append(router.outlet());
      at(0, 800);
      await router.navigate('/b');
      slow = true;
      scrollTo.mockClear();
      traverse('/', first);
      await flush();
      expect(scrollTo).not.toHaveBeenCalled();
      pending.resolve('later');
      await flush();
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
    });

    it('applies the position after a load that rejects, or throws', async () => {
      for (const fail of [
        () => Promise.reject(new Error('no')),
        () => {
          throw new Error('no');
        },
      ]) {
        const collected = collectRejections();
        let broken = false;
        const { router, first } = startOn('/', {
          routes: [
            defineRoute({
              path: '/',
              load: () => (broken ? fail() : 'fine'),
              view: ({ data }) => status(data),
            }),
            ...routes.slice(1),
          ],
        });
        document.body.append(router.outlet());
        at(0, 800);
        await router.navigate('/b');
        broken = true;
        scrollTo.mockClear();
        traverse('/', first);
        await flush();
        expect(scrollTo).toHaveBeenCalledWith(0, 800);
        collected.release();
        document.body.replaceChildren();
        router.dispose();
        window.history.replaceState(null, '', '/');
      }
    });

    it('never applies the old position when a newer navigation comes while a load is pending', async () => {
      const pending = deferred<string>();
      let slow = false;
      const { router, first } = startOn('/', {
        routes: [
          defineRoute({
            path: '/',
            load: () => (slow ? pending.promise : 'now'),
            view: ({ data }) => status(data),
          }),
          ...routes.slice(1),
        ],
      });
      document.body.append(router.outlet());
      at(0, 800);
      await router.navigate('/b');
      slow = true;
      scrollTo.mockClear();
      traverse('/', first);
      await router.navigate('/c');
      scrollTo.mockClear();
      pending.resolve('late');
      await flush();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('applies the position only after a lazy layout and its child are shown (PAC-23)', async () => {
      let gate = deferred<void>();
      gate.resolve();
      const { router, first } = startOn('/l/b', {
        routes: [
          {
            path: '/l',
            view: () =>
              gate.promise.then(() => {
                const layout = document.createElement('section');
                layout.append(router.outlet());
                return layout;
              }),
            children: [
              { path: 'a', view: () => page('a') },
              { path: 'b', view: () => page('b') },
            ],
          },
          ...routes,
        ],
      });
      const outlet = router.outlet();
      document.body.append(outlet);
      await flush();
      at(0, 500);
      await router.navigate('/l/a');
      const second = history.state;
      at(0, 100);
      await router.navigate('/c');
      gate = deferred<void>();
      const seen: (string | null)[] = [];
      scrollTo.mockClear();
      scrollTo.mockImplementation(() => void seen.push(outlet.textContent));
      traverse('/l/a', second);
      traverse('/l/b', first);
      await flush();
      expect(seen).toEqual([]);
      gate.resolve();
      await flush();
      expect(outlet.textContent).toBe('b');
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 500);
      expect(seen).toEqual(['b']);
    });
  });

  describe('a navigation that adds an entry', () => {
    it('scrolls the element of the hash into view, also for an id that is percent-encoded', async () => {
      const router = make({ routes, scrollRestoration: true });
      document.body.append(router.outlet());
      const element = document.createElement('div');
      element.id = 'a b';
      document.body.append(element);
      const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
      await router.navigate('/b#a%20b');
      expect(into).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('goes to the top for a hash without an element and for an empty hash, and nowhere for scroll false', async () => {
      const router = make({ routes, scrollRestoration: true });
      await router.navigate('/b#missing');
      await router.navigate('/c#');
      expect(scrollTo).toHaveBeenCalledTimes(2);
      expect(scrollTo).toHaveBeenNthCalledWith(1, 0, 0);
      const element = document.createElement('div');
      element.id = 'here';
      document.body.append(element);
      const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
      await router.navigate('/b#here', { scroll: false });
      expect(into).not.toHaveBeenCalled();
      expect(scrollTo).toHaveBeenCalledTimes(2);
    });

    it('waits for the view before it scrolls to the hash element', async () => {
      const lazy = deferred<Node>();
      const router = make({
        routes: [...routes, { path: '/lazy', view: () => lazy.promise }],
        scrollRestoration: true,
      });
      document.body.append(router.outlet());
      const element = document.createElement('div');
      element.id = 'later';
      const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
      await router.navigate('/lazy#later');
      expect(into).not.toHaveBeenCalled();
      lazy.resolve(element);
      await flush();
      expect(into).toHaveBeenCalledTimes(1);
    });
  });

  describe('guards', () => {
    it('leaves the window where it is when back is cancelled, and gives the entry a key that no other has', async () => {
      const { router, first } = startOn('/', {
        routes,
        beforeEach: (to) => to.path !== '/b',
      });
      await router.navigate('/c');
      const second = history.state as { ecmact: string };
      scrollTo.mockClear();
      traverse('/b', { ecmact: 'asked-for' });
      expect(scrollTo).not.toHaveBeenCalled();
      expect(window.location.pathname).toBe('/c');
      const now = keyOfEntry();
      expect([(first as { ecmact: string }).ecmact, second.ecmact, 'asked-for']).not.toContain(now);
      expect(typeof now).toBe('string');
    });

    it('goes to the top or the hash element for a redirect on back, not to the position asked for', async () => {
      let redirect = false;
      const { router, first } = startOn('/', {
        routes,
        beforeEach: (to) => (redirect && to.path === '/' ? '/c' : undefined),
      });
      await router.navigate('/b');
      scrollTo.mockClear();
      at(0, 800);
      redirect = true;
      traverse('/', first);
      expect(window.location.pathname).toBe('/c');
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      expect(scrollTo).not.toHaveBeenCalledWith(0, 800);
    });
  });

  describe('settling, two routers and dispose', () => {
    const never = () => new Promise<Node>(() => undefined);

    it('adopts a thenable load once, with the option on and off', async () => {
      for (const option of [true, false]) {
        const then = vi.fn((resolve: (value: string) => void) => resolve('x'));
        window.history.replaceState(null, '', '/');
        const router = make({
          routes: [
            defineRoute({
              path: '/',
              load: () => ({ then }) as unknown as string,
              view: () => page('a'),
            }),
          ],
          scrollRestoration: option,
        });
        document.body.append(router.outlet());
        await flush();
        expect(then).toHaveBeenCalledTimes(1);
        router.dispose();
        document.body.replaceChildren();
      }
    });

    it('lets two routers of one page share the entry: Back ends at the position of the first', async () => {
      const { router, first } = startOn('/', { routes });
      make({ routes, scrollRestoration: true });
      at(0, 800);
      await router.navigate('/b');
      scrollTo.mockClear();
      traverse('/', first);
      expect(scrollTo.mock.calls).toEqual([
        [0, 800],
        [0, 800],
      ]);
    });

    it('stops waiting for a lazy view that a newer navigation replaced with a sync one', async () => {
      const { router, first } = startOn('/', {
        routes: [...routes, { path: '/lazy', view: never }],
      });
      document.body.append(router.outlet());
      at(0, 800);
      await router.navigate('/lazy');
      await router.navigate('/b');
      scrollTo.mockClear();
      traverse('/', first);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
    });

    it('stops waiting for the lazy child of an outlet that steps aside, and of one that is removed', async () => {
      const shared = document.createElement('section');
      const holder: { router?: Router } = {};
      const layout = () => {
        if (!shared.firstChild) shared.append(holder.router!.outlet());
        return shared;
      };
      const { router } = startOn('/', {
        routes: [
          ...routes,
          { path: '/l1', view: layout, children: [{ path: 'a', view: never }] },
          { path: '/l2', view: layout, children: [{ path: 'b', view: () => page('b') }] },
        ],
      });
      holder.router = router;
      const outlet = router.outlet();
      document.body.append(outlet);
      await router.navigate('/l1/a');
      await router.navigate('/l2/b');
      const element = document.createElement('div');
      element.id = 'h';
      document.body.append(element);
      const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
      await router.navigate('/l2/b#h');
      expect(into).toHaveBeenCalledTimes(1);
    });

    it('stops waiting for a lazy view whose outlet is removed', async () => {
      const { router, first } = startOn('/', {
        routes: [...routes, { path: '/lazy', view: never }],
      });
      const outlet = router.outlet();
      document.body.append(outlet);
      at(0, 800);
      await router.navigate('/lazy');
      outlet.remove();
      scrollTo.mockClear();
      traverse('/', first);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
    });

    it('applies the position after a lazy view that rejects', async () => {
      const failing = deferred<Node>();
      const collected = collectRejections();
      try {
        let broken = false;
        const { router, first } = startOn('/', {
          routes: [
            { path: '/', view: () => (broken ? failing.promise : page('home')) },
            ...routes.slice(1),
          ],
        });
        document.body.append(router.outlet());
        at(0, 800);
        await router.navigate('/b');
        broken = true;
        scrollTo.mockClear();
        traverse('/', first);
        expect(scrollTo).not.toHaveBeenCalled();
        failing.reject(new Error('no'));
        await flush();
        expect(scrollTo).toHaveBeenCalledWith(0, 800);
      } finally {
        collected.release();
      }
    });

    it('drops the position that waits when Back reaches an entry without a key', async () => {
      const lazy = deferred<Node>();
      let slow = false;
      const { router, first } = startOn('/', {
        routes: [
          { path: '/', view: () => (slow ? lazy.promise : page('home')) },
          ...routes.slice(1),
        ],
      });
      document.body.append(router.outlet());
      at(0, 800);
      await router.navigate('/b');
      slow = true;
      traverse('/', first);
      scrollTo.mockClear();
      traverse('/#anchor', null);
      lazy.resolve(page('late'));
      await flush();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('does not remember the previous page for the new entry when Back comes before the next frame', async () => {
      const { router, first } = startOn('/', { routes });
      scrollTo.mockImplementation((x, y) => at(Number(x), Number(y)));
      at(0, 800);
      window.dispatchEvent(new Event('scroll'));
      await router.navigate('/b');
      const second = history.state;
      traverse('/', first);
      scrollTo.mockClear();
      traverse('/b', second);
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });

    it('puts the mode back to what the page had, also when that was manual', () => {
      history.scrollRestoration = 'manual';
      const router = make({ routes, scrollRestoration: true });
      router.dispose();
      expect(history.scrollRestoration).toBe('manual');
    });

    it('applies no scroll that was owed when it is disposed, and writes no key afterwards', async () => {
      const lazy = deferred<Node>();
      let slow = false;
      const { router, first } = startOn('/', {
        routes: [
          { path: '/', view: () => (slow ? lazy.promise : page('home')) },
          ...routes.slice(1),
        ],
      });
      document.body.append(router.outlet());
      at(0, 800);
      await router.navigate('/b');
      slow = true;
      traverse('/', first);
      scrollTo.mockClear();
      router.dispose();
      lazy.resolve(page('late'));
      await flush();
      expect(scrollTo).not.toHaveBeenCalled();
      await router.navigate('/c');
      expect(history.state).toBeNull();
    });
  });

  describe('the session storage', () => {
    it('works from memory, and says nothing, when every access throws', async () => {
      const fail = () => {
        throw new Error('blocked');
      };
      vi.mocked(pageSessionStorage).mockReturnValue({ getItem: fail, setItem: fail });
      const warn = vi.spyOn(console, 'warn');
      const error = vi.spyOn(console, 'error');
      const { router, first } = startOn('/', { routes });
      at(0, 800);
      await router.navigate('/b');
      window.dispatchEvent(new Event('pagehide'));
      scrollTo.mockClear();
      traverse('/', first);
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    });

    it('restores the position of the entry in a new router after a reload, once the view is shown', async () => {
      const values = new Map<string, string>();
      vi.mocked(pageSessionStorage).mockReturnValue({
        getItem: (name) => values.get(name) ?? null,
        setItem: (name, value) => void values.set(name, value),
      });
      const first = make({ routes, scrollRestoration: true });
      at(0, 640);
      window.dispatchEvent(new Event('pagehide'));
      first.dispose();
      expect([...values.keys()]).toEqual(['ecmact:scroll:']);
      scrollTo.mockClear();
      const lazy = deferred<Node>();
      const second = make({
        routes: [{ path: '/', view: () => lazy.promise }],
        scrollRestoration: true,
      });
      document.body.append(second.outlet());
      expect(scrollTo).not.toHaveBeenCalled();
      lazy.resolve(page('home'));
      await flush();
      expect(scrollTo).toHaveBeenCalledWith(0, 640);
    });

    it('keeps the positions of two routers with different bases apart', () => {
      const values = new Map<string, string>();
      vi.mocked(pageSessionStorage).mockReturnValue({
        getItem: (name) => values.get(name) ?? null,
        setItem: (name, value) => void values.set(name, value),
      });
      window.history.replaceState(null, '', '/one/');
      const one = make({ routes, base: '/one', scrollRestoration: true });
      window.history.replaceState(null, '', '/two/');
      const two = make({ routes, base: '/two', scrollRestoration: true });
      at(0, 10);
      window.dispatchEvent(new Event('pagehide'));
      expect([...values.keys()].sort()).toEqual(['ecmact:scroll:/one', 'ecmact:scroll:/two']);
      one.dispose();
      two.dispose();
    });
  });
});

const transitionTests = (which: Mode) => {
  let scrollTo: MockInstance<Window['scrollTo']>;

  /** A document whose `startViewTransition` keeps its callbacks until a test runs them, as a browser calls back later. */
  const withTransitions = () => {
    const callbacks: (() => void)[] = [];
    const start = vi.fn((callback: () => void) => {
      callbacks.push(callback);
      return {
        updateCallbackDone: Promise.resolve(),
        ready: Promise.resolve(),
        finished: Promise.resolve(),
      };
    });
    vi.mocked(pageDocument).mockReturnValue({
      startViewTransition: start,
      getElementById: (id: string) => document.getElementById(id),
    } as unknown as Document);
    return {
      start,
      /** Runs the callbacks that wait, the way the browser does. */
      run: () => callbacks.splice(0).forEach((callback) => callback()),
      waiting: () => callbacks.length,
    };
  };

  const routes: Route[] = [
    { path: '/', view: () => page('home') },
    { path: '/about', view: () => page('about') },
    { path: '/other', view: () => page('other') },
  ];

  /** Starts a router with an outlet in the page. */
  const show = (options: Partial<RouterOptions> = {}) => {
    const router = make({ routes, ...options });
    const outlet = router.outlet();
    document.body.append(outlet);
    return { router, outlet };
  };

  /** Moves to an entry the way the browser does for back and forward. */
  const traverse = (to: string, state: unknown = null) => {
    if (which === 'memory') {
      for (let step = 0; step < 10 && last!.location.value.path !== to; step++) last!.back();
      return;
    }
    window.history.replaceState(state, '', which === 'hash' ? `/#${to}` : to);
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
  };

  beforeEach(() => {
    mode = which;
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    mode = 'browser';
    vi.mocked(pageDocument).mockReset();
    vi.mocked(pageReportError).mockReset();
    window.history.replaceState(null, '', '/');
  });

  it('swaps in the callback, after navigate has resolved, and starts one transition (AC-01, AC-07, T06)', async () => {
    const { start, run, waiting } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    expect(start).not.toHaveBeenCalled();
    expect(outlet.textContent).toBe('home');
    expect(await router.navigate('/about')).toBe(true);
    expect(router.location.value.path).toBe('/about');
    expect(start).toHaveBeenCalledTimes(1);
    expect(waiting()).toBe(1);
    expect(outlet.textContent).toBe('home');
    run();
    expect(outlet.textContent).toBe('about');
  });

  it('starts one transition for a layout and its child, and shows both after the callback (AC-02)', () => {
    const { start, run } = withTransitions();
    const layout = (name: string) => () => {
      const section = document.createElement('section');
      section.append(page(name), router.outlet());
      return section;
    };
    const router = make({
      viewTransition: true,
      routes: [
        { path: '/a', view: layout('layout a'), children: [{ path: 'x', view: () => page('x') }] },
        { path: '/b', view: layout('layout b'), children: [{ path: 'y', view: () => page('y') }] },
      ],
    });
    window.history.replaceState(null, '', '/a/x');
    router.navigate('/a/x');
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('layout ax');
    void router.navigate('/b/y');
    expect(start).toHaveBeenCalledTimes(1);
    expect(outlet.textContent).toBe('layout ax');
    run();
    expect(outlet.textContent).toBe('layout by');
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('lets a navigation and a link override the router option, and back and forward follow it (AC-03, T01)', async () => {
    const { start, run } = withTransitions();
    const { router, outlet } = show();
    await router.navigate('/about');
    expect(start).not.toHaveBeenCalled();
    expect(outlet.textContent).toBe('about');
    await router.navigate('/other', { viewTransition: true });
    expect(start).toHaveBeenCalledTimes(1);
    run();
    expect(outlet.textContent).toBe('other');
    const link = router.link({ to: '/about', viewTransition: true }, 'about');
    document.body.append(link);
    link.click();
    expect(start).toHaveBeenCalledTimes(2);
    run();
    expect(outlet.textContent).toBe('about');
    traverse('/');
    expect(start).toHaveBeenCalledTimes(2);
    expect(outlet.textContent).toBe('home');
  });

  it('lets a navigation and a link turn the router option off, and back follows the option (AC-03, T01)', async () => {
    const { start, run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    await router.navigate('/about', { viewTransition: false });
    expect(start).not.toHaveBeenCalled();
    expect(outlet.textContent).toBe('about');
    const link = router.link({ to: '/other', viewTransition: false }, 'other');
    document.body.append(link);
    link.click();
    expect(start).not.toHaveBeenCalled();
    expect(outlet.textContent).toBe('other');
    traverse('/');
    expect(start).toHaveBeenCalledTimes(1);
    expect(outlet.textContent).toBe('other');
    run();
    expect(outlet.textContent).toBe('home');
  });

  it('swaps in the same task, and throws nothing, where the document has no startViewTransition (AC-04, T05)', async () => {
    for (const doc of [{ getElementById: () => null }, undefined]) {
      vi.mocked(pageDocument).mockReturnValue(doc as unknown as Document);
      const { router, outlet } = show({ viewTransition: true });
      scrollTo.mockClear();
      await router.navigate('/about');
      expect(outlet.textContent).toBe('about');
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      await router.navigate('/other', { viewTransition: true });
      expect(outlet.textContent).toBe('other');
      traverse('/');
      expect(outlet.textContent).toBe('home');
      router.dispose();
      outlet.remove();
      window.history.replaceState(null, '', '/');
    }
  });

  it('never starts a transition without the option (AC-09, PAC-9)', async () => {
    const { start } = withTransitions();
    const { router, outlet } = show();
    await router.navigate('/about');
    expect(outlet.textContent).toBe('about');
    await router.navigate('/other');
    traverse('/about');
    expect(outlet.textContent).toBe('about');
    expect(start).not.toHaveBeenCalled();
  });

  it('calls no transition for the first render of an outlet, nor for a redirect of the first location (T09, PAC-24)', async () => {
    const { start, waiting } = withTransitions();
    const gate = deferred<boolean | string>();
    const router = make({
      routes,
      viewTransition: true,
      beforeEach: (to) => (to.path === '/' ? gate.promise : true),
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('home');
    gate.resolve('/about');
    await flush();
    expect(outlet.textContent).toBe('about');
    expect(start).not.toHaveBeenCalled();
    expect(waiting()).toBe(0);
  });

  it('shows the view of a navigation whose callback has not run when a hash-only navigation follows (PAC-25)', async () => {
    const { start, run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    await router.navigate('/about');
    await router.navigate('/about#top');
    expect(outlet.textContent).toBe('home');
    expect(start).toHaveBeenCalledTimes(1);
    run();
    expect(outlet.textContent).toBe('about');
    expect(router.location.value.hash).toBe('#top');
  });

  it('keeps only the newest view of an outlet when navigations follow before the callback runs', async () => {
    const { start, run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    await router.navigate('/about');
    await router.navigate('/other');
    expect(start).toHaveBeenCalledTimes(1);
    run();
    expect(outlet.textContent).toBe('other');
  });

  it.skipIf(which === 'hash')('gives the anchor no viewtransition attribute (PAC-8)', () => {
    const { router } = show();
    const link = router.link({ to: '/about', viewTransition: true }, 'about');
    expect(link.hasAttribute('viewtransition')).toBe(false);
    expect(link.getAttribute('href')).toBe('/about');
  });

  it('scrolls to the top after the swap, inside the callback (AC-06, T04)', async () => {
    const { run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    const seen: (string | null)[] = [];
    scrollTo.mockImplementation(() => void seen.push(outlet.textContent));
    await router.navigate('/about');
    expect(scrollTo).not.toHaveBeenCalled();
    run();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(seen).toEqual(['about']);
  });

  it.skipIf(which === 'memory')(
    'puts the window where it was, after the swap and not before, on back (AC-10)',
    async () => {
      const { run } = withTransitions();
      const values = new Map<string, string>();
      vi.mocked(pageSessionStorage).mockReturnValue({
        getItem: (name) => values.get(name) ?? null,
        setItem: (name, value) => void values.set(name, value),
      });
      const { router, outlet } = show({ viewTransition: true, scrollRestoration: true });
      const first = history.state as unknown;
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(800);
      await router.navigate('/about');
      run();
      scrollTo.mockClear();
      const seen: (string | null)[] = [];
      scrollTo.mockImplementation(() => void seen.push(outlet.textContent));
      traverse('/', first);
      expect(outlet.textContent).toBe('about');
      expect(scrollTo).not.toHaveBeenCalled();
      run();
      expect(outlet.textContent).toBe('home');
      expect(scrollTo).toHaveBeenCalledWith(0, 800);
      expect(seen).toEqual(['home']);
    },
  );

  it('swaps a lazy view in a transition of its own, and scrolls to the top inside it (AC-08, T03, T04)', async () => {
    const { start, run } = withTransitions();
    const lazy = deferred<Node>();
    const { router, outlet } = show({
      viewTransition: true,
      routes: [
        { path: '/', view: () => page('home') },
        { path: '/lazy', view: () => lazy.promise },
      ],
    });
    await router.navigate('/lazy');
    expect(start).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    lazy.resolve(page('late'));
    await flush();
    expect(start).toHaveBeenCalledTimes(1);
    expect(outlet.textContent).toBe('home');
    run();
    expect(outlet.textContent).toBe('late');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('scrolls to the top without a transition when the lazy view fails (T04)', async () => {
    const { start } = withTransitions();
    const lazy = deferred<Node>();
    const { router } = show({
      viewTransition: true,
      routes: [
        { path: '/', view: () => page('home') },
        { path: '/lazy', view: () => lazy.promise },
      ],
    });
    const { release, reasons } = collectRejections();
    try {
      await router.navigate('/lazy');
      lazy.promise.catch(() => undefined);
      lazy.reject(new Error('gone'));
      await flush();
      expect(reasons).toHaveLength(1);
    } finally {
      release();
    }
    expect(start).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('starts a second transition for the lazy child of a new layout, and goes to the top in the first (AC-08)', async () => {
    const { start, run } = withTransitions();
    const lazy = deferred<Node>();
    const router = make({
      viewTransition: true,
      routes: [
        { path: '/', view: () => page('home') },
        {
          path: '/l',
          view: () => {
            const section = document.createElement('section');
            section.append(page('layout'), router.outlet());
            return section;
          },
          children: [{ path: 'c', view: () => lazy.promise }],
        },
      ],
    });
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/l/c');
    expect(start).toHaveBeenCalledTimes(1);
    run();
    expect(outlet.textContent).toBe('layout');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    scrollTo.mockClear();
    lazy.resolve(page('child'));
    await flush();
    expect(start).toHaveBeenCalledTimes(2);
    run();
    expect(outlet.textContent).toBe('layoutchild');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('shows nothing of a view whose outlet left the document before the callback ran', async () => {
    const { run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    await router.navigate('/about');
    outlet.remove();
    run();
    expect(outlet.textContent).toBe('home');
  });

  it('drops a waiting swap when a view above its outlet is replaced', async () => {
    const { run } = withTransitions();
    const mounted = vi.fn();
    const router = make({
      viewTransition: true,
      routes: [
        {
          path: '/t/:team',
          view: () => {
            const section = document.createElement('section');
            section.append(router.outlet());
            return section;
          },
          children: [
            { path: 'a', view: () => page('a') },
            { path: 'b', view: () => em.Dropped({ shadow: false, mounted }) },
          ],
        },
      ],
    });
    window.history.replaceState(null, '', '/t/1/a');
    router.navigate('/t/1/a');
    const outlet = router.outlet();
    document.body.append(outlet);
    await router.navigate('/t/1/b');
    await router.navigate('/t/2/a');
    run();
    expect(mounted).not.toHaveBeenCalled();
    expect(outlet.textContent).toBe('a');
  });

  it('replaces the swap that waits when the same outlet is rendered again without a transition', async () => {
    const { run } = withTransitions();
    const { router, outlet } = show({ viewTransition: true });
    await router.navigate('/about');
    await router.navigate('/other', { viewTransition: false });
    expect(outlet.textContent).toBe('other');
    run();
    expect(outlet.textContent).toBe('other');
  });

  it('starts one transition for a redirect of a guard, as the navigation asked (T01)', async () => {
    const { start, run } = withTransitions();
    const { router, outlet } = show({
      beforeEach: (to) => (to.path === '/other' ? '/about' : true),
    });
    await router.navigate('/other', { viewTransition: true });
    expect(router.location.value.path).toBe('/about');
    expect(start).toHaveBeenCalledTimes(1);
    run();
    expect(outlet.textContent).toBe('about');
  });

  it('shows the view of an outlet that mounts after a navigation with a transition at once, and starts none (PAC-24)', async () => {
    const { start, waiting } = withTransitions();
    const router = make({ routes, viewTransition: true });
    await router.navigate('/about');
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('about');
    expect(start).not.toHaveBeenCalled();
    expect(waiting()).toBe(0);
  });

  it.runIf(inject('engine') === undefined)(
    'reports the error of a mounted hook that is thrown inside the callback, and goes on (AC-11, T08)',
    async () => {
      const { run } = withTransitions();
      const report = vi.fn();
      vi.mocked(pageReportError).mockReturnValue(report);
      const boom = new Error('boom');
      const router = make({
        viewTransition: true,
        routes: [
          { path: '/', view: () => page('home') },
          {
            path: '/boom',
            view: () =>
              em.Boom({
                shadow: false,
                mounted: () => {
                  throw boom;
                },
              }),
          },
          { path: '/about', view: () => page('about') },
        ],
      });
      const outlet = router.outlet();
      document.body.append(outlet);
      await router.navigate('/boom');
      run();
      expect(report).toHaveBeenCalledTimes(1);
      expect(report).toHaveBeenCalledWith(boom);
      expect(outlet.children).toHaveLength(1);
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      await router.navigate('/about');
      run();
      expect(outlet.textContent).toBe('about');
      expect(report).toHaveBeenCalledTimes(1);
    },
  );
};

describe('view transitions', () => transitionTests('browser'));
describe.each(['hash', 'memory'] as const)('view transitions in the %s mode', (which) =>
  transitionTests(which),
);

describe('history modes', () => {
  const routes: Route[] = [
    { path: '/', view: () => page('home') },
    { path: '/users/:id', view: ({ params }) => page(`user ${params.id}`) },
    { path: '/about', view: () => page('about') },
    { path: '/login', view: () => page('login') },
    { path: '/docs', view: () => page('docs') },
    { path: '/a', view: () => page('a') },
    { path: '/b', view: () => page('b') },
    { path: '/c', view: () => page('c') },
  ];

  /** Starts a router with an outlet in the page. */
  const show = (options: Partial<RouterOptions>) => {
    const router = make({ routes, ...options });
    const outlet = router.outlet();
    document.body.append(outlet);
    return { router, outlet };
  };

  /** Waits for the next `popstate` of the window. */
  const popped = () =>
    new Promise<void>((done) => {
      window.addEventListener('popstate', () => done(), { once: true });
    });

  /** Goes back, and waits until the browser has followed. */
  const back = async (router: Router) => {
    const done = popped();
    router.back();
    await done;
  };

  /** Changes the fragment by hand, as the address bar does; happy-dom fires no `popstate` for it. */
  const typeHash = async (hash: string) => {
    const done = popped();
    window.location.hash = hash;
    if (inject('engine') === undefined) {
      // a browser gives the new entry no state, and happy-dom keeps the old one
      window.history.replaceState(null, '');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    await done;
    await flush();
  };

  let earlier: ScrollRestoration = 'auto';

  beforeEach(() => {
    earlier = history.scrollRestoration;
  });

  afterEach(() => {
    history.scrollRestoration = earlier;
    vi.mocked(leavePage).mockReset();
    vi.mocked(pageSessionStorage).mockReset();
    window.history.replaceState(null, '', '/');
  });

  describe('types', () => {
    it('accepts the three modes and nothing else (AC-09, AC-12)', () => {
      expectTypeOf<RouterOptions['history']>().toEqualTypeOf<
        'browser' | 'hash' | 'memory' | undefined
      >();
      const options: RouterOptions[] = [
        { routes: [] },
        { routes: [], history: 'browser' },
        { routes: [], history: 'hash' },
        { routes: [], history: 'memory' },
      ];
      // @ts-expect-error -- an unknown mode is a compile error
      const unknown: RouterOptions = { routes: [], history: 'server' };
      expect(options).toHaveLength(4);
      expect(unknown.routes).toEqual([]);
    });
  });

  describe('hash', () => {
    it('keeps the location in the fragment and goes back (AC-01, H02, H03)', async () => {
      window.history.replaceState(null, '', '/some/page?x=1');
      const { router, outlet } = show({ history: 'hash' });
      expect(outlet.textContent).toBe('home');
      expect(await router.navigate('/users/1?tab=a')).toBe(true);
      expect(location.pathname + location.search).toBe('/some/page?x=1');
      expect(location.hash).toBe('#/users/1?tab=a');
      expect(outlet.textContent).toBe('user 1');
      const { path, query, hash } = router.location.value;
      expect([path, query.get('tab'), hash]).toEqual(['/users/1', 'a', '']);
      await router.navigate('/users/1?tab=a');
      expect(replaceState).toHaveBeenLastCalledWith(null, '', '#/users/1?tab=a');
      expect(pushState).toHaveBeenCalledTimes(1);
      await router.navigate('/about');
      await back(router);
      expect(outlet.textContent).toBe('user 1');
      expect(location.pathname + location.search).toBe('/some/page?x=1');
    });

    it('reads the path, the query and the hash of the fragment on the first location (AC-02, H02)', () => {
      window.history.replaceState(null, '', '/page?x=1#/users/2?tab=a#top');
      const { router, outlet } = show({ history: 'hash' });
      expect(outlet.textContent).toBe('user 2');
      const { path, query, hash } = router.location.value;
      expect([path, query.get('tab'), query.get('x'), hash]).toEqual([
        '/users/2',
        'a',
        null,
        '#top',
      ]);
      const link = router.link({ to: '/users/3' }, 'three');
      expect(link.getAttribute('href')).toBe('#/users/3');
    });

    it('navigates when the fragment is changed by hand, and puts the old one back when a guard cancels (AC-03, H04)', async () => {
      window.history.replaceState(null, '', '/#/users/2');
      const { outlet } = show({
        history: 'hash',
        beforeEach: (to) => to.path !== '/login',
      });
      await typeHash('#/about');
      expect(outlet.textContent).toBe('about');
      await typeHash('#/login');
      expect(outlet.textContent).toBe('about');
      expect(location.hash).toBe('#/about');
    });

    it('ignores a fragment that is not a path, and shows the root for it on the first location (AC-04, H04)', async () => {
      window.history.replaceState(null, '', '/#top');
      const guard = vi.fn(() => true);
      const { router, outlet } = show({ history: 'hash', beforeEach: guard });
      expect(outlet.textContent).toBe('home');
      expect(router.location.value.path).toBe('/');
      await router.navigate('/about');
      guard.mockClear();
      await typeHash('#top');
      expect(guard).not.toHaveBeenCalled();
      expect(router.location.value.path).toBe('/about');
      expect(outlet.textContent).toBe('about');
    });

    it('writes the hash of the application after a second # and scrolls to its element (AC-05, H09)', async () => {
      const target = document.createElement('div');
      target.id = 'install';
      target.scrollIntoView = vi.fn();
      document.body.append(target);
      const { router } = show({ history: 'hash', scrollRestoration: true });
      vi.mocked(pageSessionStorage).mockReturnValue(undefined);
      await router.navigate('/docs#install');
      expect(location.hash).toBe('#/docs#install');
      const { path, hash } = router.location.value;
      expect([path, hash]).toEqual(['/docs', '#install']);
      expect(target.scrollIntoView).toHaveBeenCalledTimes(1);
      expect((history.state as { ecmact?: string }).ecmact).toEqual(expect.any(String));
      router.dispose();
    });

    it('gives a link the fragment as its href, leaves modified clicks to the browser, and opens the route in a new tab (PAC-28)', async () => {
      const { router } = show({ history: 'hash' });
      const link = router.link({ to: '/about?x=1#top' }, 'about');
      document.body.append(link);
      expect(link.getAttribute('href')).toBe('#/about?x=1#top');
      for (const init of [
        { metaKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { button: 1 },
      ]) {
        click(link, init);
      }
      expect(router.location.value.path).toBe('/');
      expect(pushState).not.toHaveBeenCalled();
      click(link);
      expect(router.location.value.path).toBe('/about');
      expect(location.hash).toBe('#/about?x=1#top');
      window.history.replaceState(null, '', new URL(link.href).href);
      const tab = show({ history: 'hash' });
      expect(tab.outlet.textContent).toBe('about');
    });

    it('resolves a relative target against the location of the router, not the document (H09)', async () => {
      window.history.replaceState(null, '', '/page.html#/users/1?tab=a');
      const { router, outlet } = show({ history: 'hash' });
      const at = () => {
        const { path, query, hash } = router.location.value;
        return [path, query.get('tab'), hash, location.hash];
      };
      await router.navigate('?tab=b');
      expect(at()).toEqual(['/users/1', 'b', '', '#/users/1?tab=b']);
      await router.navigate('#top');
      expect(at()).toEqual(['/users/1', 'b', '#top', '#/users/1?tab=b#top']);
      await router.navigate('x');
      expect(outlet.textContent).toBe('user x');
      expect(at()).toEqual(['/users/x', null, '', '#/users/x']);
      await router.navigate('/users/1?tab=a');
      pushState.mockClear();
      await router.navigate(location.href);
      expect(pushState).not.toHaveBeenCalled();
      expect(at()).toEqual(['/users/1', 'a', '', '#/users/1?tab=a']);
      expect(location.pathname).toBe('/page.html');
      const hrefs = ['?tab=c', '#top', 'x'].map((to) =>
        router.link({ to }, 'l').getAttribute('href'),
      );
      expect(hrefs).toEqual(['#/users/1?tab=c', '#/users/1?tab=a#top', '#/users/x']);
      const link = router.link({ to: '#top' }, 'top');
      document.body.append(link);
      click(link);
      expect(at()).toEqual(['/users/1', 'a', '#top', '#/users/1?tab=a#top']);
    });
  });

  describe('an address that starts with two slashes', () => {
    it.each(['//evil.example/x', '/\\evil.example/x'])(
      'keeps a relative target of the hash router on the origin of the page: #%s',
      async (address) => {
        vi.mocked(leavePage).mockImplementation(() => {});
        window.history.replaceState(null, '', `/#${address}`);
        const { router } = show({ history: 'hash' });
        expect(router.link({ to: '?tab=b' }).getAttribute('href')).toBe('#//evil.example/x?tab=b');
        expect(await router.navigate('?tab=b')).toBe(true);
        expect(leavePage).not.toHaveBeenCalled();
        expect(location.pathname + location.hash).toBe('/#//evil.example/x?tab=b');
      },
    );

    it.each(['//evil.example/x', '/\\evil.example/x'])(
      'keeps the URL of the page and a fragment target on the origin of the page: #%s',
      async (address) => {
        vi.mocked(leavePage).mockImplementation(() => {});
        window.history.replaceState(null, '', `/#${address}`);
        const { router } = show({ history: 'hash' });
        expect(await router.navigate(location.href)).toBe(true);
        expect(router.location.value.path).toBe('//evil.example/x');
        await router.navigate('/');
        expect(router.link({ to: `#${address}` }).getAttribute('href')).toBe('#//evil.example/x');
        expect(await router.navigate(`#${address}`)).toBe(true);
        expect(router.location.value.path).toBe('//evil.example/x');
        expect(leavePage).not.toHaveBeenCalled();
      },
    );

    it('keeps a relative redirect of a guard on the origin of the page', async () => {
      vi.mocked(leavePage).mockImplementation(() => {});
      window.history.replaceState(null, '', '/#//evil.example/x');
      const { router } = show({
        history: 'hash',
        beforeEach: (to) => to.query.has('tab') || '?tab=b',
      });
      await flush();
      expect(leavePage).not.toHaveBeenCalled();
      expect(router.location.value.path).toBe('//evil.example/x');
      expect(location.hash).toBe('#//evil.example/x?tab=b');
    });

    it('keeps a relative target of the memory router on the origin of the page', async () => {
      vi.mocked(leavePage).mockImplementation(() => {});
      const { router } = show({ history: 'memory' });
      await router.navigate('/.//evil.example/x');
      expect(await router.navigate('?tab=b')).toBe(true);
      expect(leavePage).not.toHaveBeenCalled();
      expect(router.location.value.path).toBe('//evil.example/x');
      expect(router.location.value.query.get('tab')).toBe('b');
    });
  });

  describe('a fragment that is no route while a guard decides (#420)', () => {
    /** Starts a router on `/b`, after `/a`, whose guard answers only when the test tells it to. */
    const hold = async (options: Partial<RouterOptions> = { history: 'hash' }) => {
      let holding = false;
      const answers: ((decision: boolean | string) => void)[] = [];
      const guard = vi.fn(() =>
        holding ? new Promise<boolean | string>((done) => answers.push(done)) : true,
      );
      const shown = show({ beforeEach: guard, ...options });
      await flush();
      await shown.router.navigate('/a');
      await shown.router.navigate('/b');
      holding = true;
      /** Answers one held guard; the guards that run after it decide at once. */
      const answer = async (decision: boolean | string, index = 0) => {
        holding = false;
        answers[index](decision);
        await flush();
      };
      /** Makes the guards that run from now on wait again. */
      const wait = () => {
        holding = true;
      };
      return { ...shown, guard, answer, wait };
    };

    /** The path of the router, the text of the outlet and the fragment of the address. */
    const state = ({ router, outlet }: ReturnType<typeof show>) => [
      router.location.value?.path,
      outlet.textContent,
      location.hash,
    ];

    it('commits the location a back was checked for, and leaves the address', async () => {
      const held = await hold();
      await back(held.router);
      await typeHash('#section');
      expect(held.guard).toHaveBeenCalledTimes(4);
      expect(state(held)).toEqual(['/b', 'b', '#section']);
      await held.answer(true);
      expect(state(held)).toEqual(['/a', 'a', '#section']);
    });

    it('puts the old location back into the address when that guard cancels', async () => {
      const held = await hold();
      await back(held.router);
      await typeHash('#section');
      await held.answer(false);
      expect(state(held)).toEqual(['/b', 'b', '#/b']);
    });

    it('replaces the entry when that guard redirects', async () => {
      const held = await hold();
      await back(held.router);
      await typeHash('#section');
      await held.answer('/login');
      expect(state(held)).toEqual(['/login', 'login', '#/login']);
    });

    it('resolves a relative redirect of that guard from where the back was going (#427)', async () => {
      const held = await hold();
      await back(held.router);
      await typeHash('#section');
      await held.answer('?tab=b');
      expect(state(held)).toEqual(['/a', 'a', '#/a?tab=b']);
    });

    it('does not scroll away from where the fragment took the window', async () => {
      vi.mocked(pageSessionStorage).mockReturnValue(undefined);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const held = await hold({ history: 'hash', scrollRestoration: true });
      await back(held.router);
      await typeHash('#section');
      scrollTo.mockClear();
      await held.answer(true);
      expect(state(held)).toEqual(['/a', 'a', '#section']);
      expect(scrollTo).not.toHaveBeenCalled();
      expect((history.state as { ecmact?: string }).ecmact).toEqual(expect.any(String));
    });

    it('restores the position of an entry that holds no route', async () => {
      vi.mocked(pageSessionStorage).mockReturnValue(undefined);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      const held = await hold({ history: 'hash', scrollRestoration: true });
      await back(held.router);
      await typeHash('#section');
      await held.answer(true);
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(700);
      await held.router.navigate('/c');
      held.wait();
      let done = popped();
      window.history.go(-2);
      await done;
      done = popped();
      window.history.forward();
      await done;
      scrollTo.mockClear();
      await held.answer(true, 1);
      expect(state(held)).toEqual(['/a', 'a', '#section']);
      expect(scrollTo).toHaveBeenLastCalledWith(0, 700);
    });

    it('finishes a pending navigate, which writes its own address', async () => {
      const held = await hold();
      const done = held.router.navigate('/c');
      await typeHash('#section');
      await held.answer(true);
      expect(await done).toBe(true);
      expect(state(held)).toEqual(['/c', 'c', '#/c']);
    });

    it('keeps the fragment when the guard of a pending navigate cancels', async () => {
      const held = await hold();
      const done = held.router.navigate('/c');
      await typeHash('#section');
      await held.answer(false);
      expect(await done).toBe(false);
      expect(state(held)).toEqual(['/b', 'b', '#section']);
    });

    it('follows the redirect of the guard of a pending navigate', async () => {
      const held = await hold();
      const done = held.router.navigate('/c');
      await typeHash('#section');
      await held.answer('/login');
      expect(await done).toBe(true);
      expect(state(held)).toEqual(['/login', 'login', '#/login']);
    });

    it('drops the pending decision when the fragment is a route again', async () => {
      const held = await hold();
      await back(held.router);
      await typeHash('#section');
      await typeHash('#/c');
      await held.answer(true, 1);
      expect(state(held)).toEqual(['/c', 'c', '#/c']);
      await held.answer(true, 0);
      expect(state(held)).toEqual(['/c', 'c', '#/c']);
    });

    it('cannot happen to the path router, where every fragment is part of a route', async () => {
      const held = await hold({});
      await back(held.router);
      await typeHash('#section');
      await held.answer(true, 1);
      await held.answer(true, 0);
      expect(held.router.location.value.path).toBe('/a');
      expect(held.router.location.value.hash).toBe('#section');
      expect(held.outlet.textContent).toBe('a');
    });
  });

  describe('a relative target after a plain anchor (#427)', () => {
    /** Starts a hash router on `/b?x=1` and follows a plain anchor from there. */
    const anchored = async (options: Partial<RouterOptions> = {}) => {
      const shown = show({ history: 'hash', ...options });
      await shown.router.navigate('/b?x=1');
      await typeHash('#section');
      return shown;
    };

    it('navigates from the location of the router', async () => {
      const { router, outlet } = await anchored();
      await router.navigate('?tab=b');
      expect(location.hash).toBe('#/b?tab=b');
      expect(outlet.textContent).toBe('b');
    });

    it('keeps the query for a target that is only a hash', async () => {
      const { router } = await anchored();
      await router.navigate('#top');
      expect(location.hash).toBe('#/b?x=1#top');
    });

    it('gives a link the location of the router', async () => {
      const { router } = await anchored();
      expect(router.link({ to: '?tab=b' }).getAttribute('href')).toBe('#/b?tab=b');
    });

    it('follows a relative redirect of a guard from the location of the router', async () => {
      const { router } = await anchored({
        beforeEach: ({ path }) => (path === '/c' ? '?tab=b' : true),
      });
      await router.navigate('/c');
      expect(location.hash).toBe('#/b?tab=b');
    });
  });

  describe('memory', () => {
    it('resolves a relative target against the entry the router is on (H09)', async () => {
      const { router } = show({ history: 'memory' });
      await router.navigate('/users/1?tab=a');
      const at = () => {
        const { path, query, hash } = router.location.value;
        return [path, query.get('tab'), hash];
      };
      await router.navigate('?tab=b');
      expect(at()).toEqual(['/users/1', 'b', '']);
      await router.navigate('#top');
      expect(at()).toEqual(['/users/1', 'b', '#top']);
      await router.navigate('x');
      expect(at()).toEqual(['/users/x', null, '']);
      await router.navigate('/users/1?tab=a');
      const link = router.link({ to: '?tab=c' }, 'l');
      document.body.append(link);
      click(link);
      expect(at()).toEqual(['/users/1', 'c', '']);
      expect(location.pathname + location.search + location.hash).toBe('/');
    });

    it('keeps the position of the first traversal when a second one is cancelled while the first is undecided (D97)', async () => {
      const gates: Record<string, Promise<boolean>> = {};
      const { router, outlet } = show({
        history: 'memory',
        beforeEach: (to) => gates[to.path] ?? true,
      });
      await router.navigate('/a');
      await router.navigate('/b');
      const first = deferred<boolean>();
      const second = deferred<boolean>();
      gates['/a'] = first.promise;
      gates['/'] = second.promise;
      router.back();
      router.back();
      second.resolve(false);
      await flush();
      first.resolve(true);
      await flush();
      expect(outlet.textContent).toBe('b');
      delete gates['/a'];
      delete gates['/'];
      router.back();
      // the limitation of D97: the position went back to where the second traversal started, so this is 'home', not 'a'
      expect(outlet.textContent).toBe('home');
    });

    it('keeps the entries inside the router and moves through them (AC-06, H05, H06)', async () => {
      const href = location.href;
      const length = history.length;
      const addListener = vi.spyOn(window, 'addEventListener');
      const { router, outlet } = show({ history: 'memory' });
      expect(outlet.textContent).toBe('home');
      await router.navigate('/a');
      await router.navigate('/b');
      await router.navigate('/c');
      expect(outlet.textContent).toBe('c');
      router.back();
      router.back();
      expect(outlet.textContent).toBe('a');
      router.forward();
      expect(outlet.textContent).toBe('b');
      await router.navigate('/about');
      router.forward();
      expect(outlet.textContent).toBe('about');
      expect(location.href).toBe(href);
      expect(history.length).toBe(length);
      expect(pushState).not.toHaveBeenCalled();
      expect(replaceState).not.toHaveBeenCalled();
      expect(addListener.mock.calls.map(([name]) => name)).not.toContain('popstate');
      expect(() => router.dispose()).not.toThrow();
    });

    it('does nothing for back at the first entry, and still navigates (AC-06, H05)', async () => {
      const { router, outlet } = show({ history: 'memory' });
      router.back();
      router.forward();
      expect(outlet.textContent).toBe('home');
      expect(await router.navigate('/about')).toBe(true);
      expect(outlet.textContent).toBe('about');
      expect(router.location.value.path).toBe('/about');
      expect(pushState).not.toHaveBeenCalled();
      expect(replaceState).not.toHaveBeenCalled();
    });

    it('reads the path, query and hash of an entry, and replaces an entry for the current location (H05)', async () => {
      const { router, outlet } = show({ history: 'memory' });
      await router.navigate('/users/4?tab=b#top');
      const { path, query, hash } = router.location.value;
      expect([path, query.get('tab'), hash]).toEqual(['/users/4', 'b', '#top']);
      await router.navigate('/users/4?tab=b#top');
      router.back();
      expect(outlet.textContent).toBe('home');
      router.forward();
      expect(outlet.textContent).toBe('user 4');
      router.forward();
      expect(outlet.textContent).toBe('user 4');
      expect(pushState).not.toHaveBeenCalled();
      expect(replaceState).not.toHaveBeenCalled();
    });

    it('keeps the view and the position when a guard cancels back, and replaces the entry on a redirect (AC-07, H05)', async () => {
      const { router, outlet } = show({
        history: 'memory',
        beforeEach: (to) => (to.path === '/a' ? false : to.path === '/b' ? '/login' : true),
      });
      await router.navigate('/about');
      await router.navigate('/c');
      expect(await router.navigate('/a')).toBe(false);
      router.back();
      expect(outlet.textContent).toBe('about');
      router.forward();
      expect(outlet.textContent).toBe('c');
      router.forward();
      expect(outlet.textContent).toBe('c');
      await router.navigate('/c?x=1');
      await router.navigate('/b').then(() => undefined);
      expect(router.location.value.path).toBe('/login');
      router.back();
      expect(outlet.textContent).toBe('c');
      router.forward();
      expect(outlet.textContent).toBe('login');
      expect(pushState).not.toHaveBeenCalled();
      expect(replaceState).not.toHaveBeenCalled();
    });

    it('cancels back with a guard and keeps the position (AC-07)', async () => {
      let allow = true;
      const { router, outlet } = show({ history: 'memory', beforeEach: () => allow });
      await router.navigate('/a');
      await router.navigate('/b');
      allow = false;
      router.back();
      expect(outlet.textContent).toBe('b');
      allow = true;
      router.forward();
      expect(outlet.textContent).toBe('b');
      router.back();
      expect(outlet.textContent).toBe('a');
    });

    it('follows the redirect of a guard on back by replacing the entry it moved to (AC-07)', async () => {
      let target: string | boolean = true;
      const { router, outlet } = show({
        history: 'memory',
        beforeEach: (to) => (to.path === '/login' ? true : target),
      });
      await router.navigate('/a');
      await router.navigate('/b');
      target = '/login';
      router.back();
      await flush();
      expect(outlet.textContent).toBe('login');
      target = true;
      router.forward();
      expect(outlet.textContent).toBe('b');
      router.back();
      expect(outlet.textContent).toBe('login');
    });

    it('calls no History API, adds no listener of the window and touches nothing of scroll restoration (AC-08, PAC-27)', async () => {
      history.scrollRestoration = 'auto';
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const addListener = vi.spyOn(window, 'addEventListener');
      vi.mocked(pageSessionStorage).mockClear();
      const { router } = show({ history: 'memory', scrollRestoration: true });
      await router.navigate('/about');
      router.back();
      expect(history.scrollRestoration).toBe('auto');
      expect(pageSessionStorage).not.toHaveBeenCalled();
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
      expect(addListener).not.toHaveBeenCalled();
      expect(pushState).not.toHaveBeenCalled();
      expect(replaceState).not.toHaveBeenCalled();
      expect(() => router.dispose()).not.toThrow();
      expect(history.scrollRestoration).toBe('auto');
    });

    it('gives a link the application path and navigates on a plain click (H06)', async () => {
      const { router, outlet } = show({ history: 'memory' });
      const link = router.link({ to: '/about' }, 'about');
      document.body.append(link);
      expect(link.getAttribute('href')).toBe('/about');
      click(link, { ctrlKey: true });
      expect(outlet.textContent).toBe('home');
      click(link);
      expect(outlet.textContent).toBe('about');
      expect(pushState).not.toHaveBeenCalled();
    });

    it('stops following back and forward after dispose (H05)', async () => {
      const { router, outlet } = show({ history: 'memory' });
      await router.navigate('/about');
      router.dispose();
      router.back();
      expect(outlet.textContent).toBe('about');
    });
  });

  describe('every mode', () => {
    it.each(['browser', 'hash', 'memory'] as const)(
      'hands a URL of another origin to the browser, in the %s mode (AC-10, H07)',
      async (history) => {
        vi.mocked(leavePage).mockImplementation(() => undefined);
        const guard = vi.fn(() => false);
        const { router, outlet } = show({ history, beforeEach: guard });
        const calls = guard.mock.calls.length;
        expect(await router.navigate('https://example.com/x?y#z')).toBe(true);
        expect(leavePage).toHaveBeenCalledWith('https://example.com/x?y#z');
        expect(guard.mock.calls).toHaveLength(calls);
        expect(router.location.value.path).toBe('/');
        expect(outlet.textContent).toBe('home');
      },
    );

    it.each(['hash', 'memory'] as const)(
      'warns once that base is ignored, and matches the routes without it, in the %s mode (AC-09, H08)',
      async (history) => {
        resetWarnings();
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        window.history.replaceState(null, '', '/#/users/1');
        const first = show({ history, base: '/app' });
        const second = show({ history, base: '/app' });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain('base');
        await first.router.navigate('/about');
        expect(first.router.location.value.path).toBe('/about');
        expect(first.router.link({ to: '/about' }, 'x').getAttribute('href')).toBe(
          history === 'hash' ? '#/about' : '/about',
        );
        expect(second.router.location.value.path).toBe(history === 'hash' ? '/users/1' : '/');
        if (history === 'hash') expect(location.hash).toBe('#/about');
        resetWarnings();
      },
    );

    it('warns nothing about base in the browser mode', () => {
      resetWarnings();
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      show({ history: 'browser', base: '/app' });
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
