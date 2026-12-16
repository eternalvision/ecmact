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
import { leavePage } from '@em/utils/env';

vi.mock('@em/utils/env', { spy: true });

const created: Router[] = [];

const make = (options: RouterOptions) => {
  const router = createRouter(options);
  created.push(router);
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
const historyLimit = { calls: 90, span: 10_000 };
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

describe('route data', () => {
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

  it('disposes the resource of a view that throws at the first render of the outlet', () => {
    window.history.replaceState(null, '', '/broken');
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
  });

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
});
