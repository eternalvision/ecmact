import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFactory } from '@em/core/em';
import { createRouter, type Route, type Router, type RouterOptions } from '@em/router/router';

/** The mode of scroll restoration, the position and the address that a test of this file starts from. */
const start = { mode: history.scrollRestoration, address: '', x: 0, y: 0 };
const created: Router[] = [];
const extra: Element[] = [];

/** A paragraph. */
const page = (text: string) => {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
};

/** A promise that is settled from outside. */
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
};

/**
 * Waits for the next `popstate` of the window.
 *
 * @returns The state of the entry that the history moved to.
 */
const popped = () =>
  new Promise<unknown>((done) => {
    window.addEventListener('popstate', (event) => done(event.state), { once: true });
  });

/** Waits for two animation frames, so that the scroll events of earlier scrolls have fired. */
const frames = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

/** Waits a little, for something that must not happen. */
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Scrolls the window and waits until the router has seen it. */
const scrollTo = async (y: number) => {
  window.scrollTo(0, y);
  await frames();
};

/** Goes back, or forward, and waits for the `popstate`. */
const travel = async (direction: 'back' | 'forward') => {
  const done = popped();
  history[direction]();
  await done;
};

/** Makes a router with scroll restoration and an outlet in the page. */
const make = (routes: Route[], options: Partial<RouterOptions> = {}) => {
  const router = createRouter({ routes, scrollRestoration: true, ...options });
  created.push(router);
  const outlet = router.outlet();
  document.body.append(outlet);
  return { router, outlet };
};

/** An element that sits at a height of the page. */
const placed = (id: string, top: number) => {
  const element = document.createElement('div');
  element.id = id;
  element.style.cssText = `position:absolute;top:${top}px;height:10px;`;
  document.body.append(element);
  extra.push(element);
  return element;
};

const simple: Route[] = [
  { path: '/', view: () => page('one') },
  { path: '/two', view: () => page('two') },
  { path: '/three', view: () => page('three') },
];

beforeEach(() => {
  start.mode = history.scrollRestoration;
  start.address = location.pathname + location.search + location.hash;
  start.x = window.scrollX;
  start.y = window.scrollY;
  history.scrollRestoration = 'auto';
  if (location.pathname + location.search + location.hash !== '/' || history.state !== null) {
    history.replaceState(null, '', '/');
  }
  document.body.style.margin = '0';
  document.body.style.height = '3000px';
});

afterEach(() => {
  created.splice(0).forEach((router) => router.dispose());
  extra.splice(0).forEach((element) => element.remove());
  document.body.replaceChildren();
  sessionStorage.removeItem('ecmact:scroll:');
  history.scrollRestoration = start.mode;
  document.body.style.cssText = '';
  window.scrollTo(start.x, start.y);
});

const first = location.pathname + location.search + location.hash;

afterAll(() => {
  history.replaceState(null, '', first);
});

describe('the window of the test page', () => {
  it('scrolls, adds an entry and goes back, so that a test can drive the router on it', async () => {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 800);
    expect(window.scrollY).toBe(800);
    history.pushState({ page: 2 }, '', '/navigation-spike');
    window.scrollTo(0, 0);
    expect(await (async () => (await travel('back'), history.state))()).toBeNull();
    expect(location.pathname).toBe('/');
    expect(window.scrollY).toBe(0);
  });
});

describe('scroll restoration', () => {
  it('puts the window where it was on back, and forward to the other entry (AC-01)', async () => {
    const { router } = make(simple);
    await scrollTo(800);
    await router.navigate('/two');
    expect(window.scrollY).toBe(0);
    await scrollTo(300);
    await travel('back');
    await vi.waitFor(() => expect(window.scrollY).toBe(800));
    await travel('forward');
    await vi.waitFor(() => expect(window.scrollY).toBe(300));
  });

  it('waits for a lazy view, and for a load, and stays at the top until the content is there (AC-02)', async () => {
    const delayed = <T>(ms: number, value: T) =>
      new Promise<T>((done) => setTimeout(() => done(value), ms));
    const cases: [string, Route['view'], Route['load']][] = [
      ['a lazy view', () => delayed(150, page('late')), undefined],
      ['a load', () => page('now'), () => delayed(150, 'data')],
    ];
    for (const [, view, load] of cases) {
      history.replaceState(null, '', '/');
      const { router, outlet } = make([{ path: '/', view, load }, ...simple.slice(1)]);
      await wait(250);
      await scrollTo(800);
      await router.navigate('/two');
      await travel('back');
      await wait(60);
      expect(window.scrollY).toBe(0);
      await vi.waitFor(() => expect(window.scrollY).toBe(800));
      router.dispose();
      outlet.remove();
      await scrollTo(0);
    }
  });

  it('scrolls the element of a hash into view, and goes to the top without one (AC-03)', async () => {
    placed('install', 1500);
    placed('a b', 2000);
    const { router } = make([{ path: '/docs', view: () => page('docs') }, ...simple]);
    await router.navigate('/docs#install');
    await vi.waitFor(() => expect(window.scrollY).toBe(1500));
    await router.navigate('/docs#a%20b');
    await vi.waitFor(() => expect(window.scrollY).toBe(2000));
    await router.navigate('/docs#missing');
    expect(window.scrollY).toBe(0);
    await scrollTo(400);
    await router.navigate('/docs#');
    expect(window.scrollY).toBe(0);
    await router.navigate('/docs#install', { scroll: false });
    await wait(50);
    expect(window.scrollY).toBe(0);
  });

  it('restores the position of the entry in a new router after pagehide (AC-04)', async () => {
    const first = make(simple);
    await scrollTo(640);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem('ecmact:scroll:')).toContain('640');
    first.router.dispose();
    first.outlet.remove();
    window.scrollTo(0, 0);
    await frames();
    make([
      { path: '/', view: () => new Promise<Node>((done) => setTimeout(() => done(page('x')), 50)) },
    ]);
    await wait(10);
    expect(window.scrollY).toBe(0);
    await vi.waitFor(() => expect(window.scrollY).toBe(640));
  });

  it('never applies the old position when a newer navigation comes while a load is pending (AC-06)', async () => {
    const gate = deferred<string>();
    let slow = false;
    const { router } = make([
      { path: '/', view: () => page('one'), load: () => (slow ? gate.promise : 'now') },
      ...simple.slice(1),
    ]);
    await scrollTo(800);
    await router.navigate('/two');
    slow = true;
    await travel('back');
    await router.navigate('/three');
    gate.resolve('late');
    await wait(50);
    expect(window.scrollY).toBe(0);
  });

  it('leaves the window alone when a guard cancels back, and gives the entry a key of its own (AC-06)', async () => {
    const { router } = make(simple, { beforeEach: (to) => to.path !== '/' });
    await router.navigate('/two');
    const asked = (history.state as { ecmact: string }).ecmact;
    await scrollTo(250);
    await travel('back');
    await wait(50);
    expect(window.scrollY).toBe(250);
    expect(location.pathname).toBe('/two');
    const now = (history.state as { ecmact: string }).ecmact;
    expect(now).not.toBe(asked);
  });

  it('keeps the position before an anchor of the page, and brings it back (AC-09)', async () => {
    placed('target', 1200);
    make(simple);
    const anchor = document.createElement('a');
    anchor.href = '#target';
    document.body.append(anchor);
    await scrollTo(200);
    const done = popped();
    anchor.click();
    await done;
    await vi.waitFor(() => expect(window.scrollY).toBe(1200));
    await frames();
    expect(history.state).toEqual({ ecmact: expect.any(String) });
    expect(history.scrollRestoration).toBe('manual');
    await travel('back');
    await vi.waitFor(() => expect(window.scrollY).toBe(200));
  });

  it('goes to the top, or to the element of the hash, for a redirect on back (AC-10)', async () => {
    placed('x', 1800);
    let redirect = false;
    const { router } = make(simple, {
      beforeEach: (to) => (redirect && to.path === '/' ? '/three#x' : undefined),
    });
    await router.navigate('/two');
    await scrollTo(300);
    redirect = true;
    await travel('back');
    await vi.waitFor(() => expect(location.pathname).toBe('/three'));
    await vi.waitFor(() => expect(window.scrollY).toBe(1800));
    redirect = false;
    await travel('forward');
    await vi.waitFor(() => expect(location.pathname).toBe('/two'));
    await vi.waitFor(() => expect(window.scrollY).toBe(300));
  });

  it('restores at once for a layout without an outlet and for a path no route matches (AC-11)', async () => {
    const routes: Route[] = [
      {
        path: '/lay',
        view: () => page('layout'),
        children: [{ path: 'x', view: () => page('x') }],
      },
      ...simple,
    ];
    for (const path of ['/lay/x', '/nowhere']) {
      history.replaceState(null, '', path);
      const { router, outlet } = make(routes);
      await scrollTo(800);
      await router.navigate('/two', { scroll: false });
      await travel('back');
      await vi.waitFor(() => expect(window.scrollY).toBe(800));
      router.dispose();
      outlet.remove();
      await scrollTo(0);
    }
  });

  it('applies the position only after a lazy layout and its child are shown (PAC-23)', async () => {
    let gate = deferred<void>();
    gate.resolve();
    history.replaceState(null, '', '/l/b');
    const holder: { router?: Router } = {};
    const routes: Route[] = [
      {
        path: '/l',
        view: () =>
          gate.promise.then(() => {
            const layout = document.createElement('section');
            layout.append(holder.router!.outlet());
            return layout;
          }),
        children: [
          { path: 'a', view: () => page('a') },
          { path: 'b', view: () => page('b') },
        ],
      },
      ...simple,
    ];
    const { router, outlet } = make(routes);
    holder.router = router;
    await wait(20);
    await scrollTo(500);
    await router.navigate('/l/a');
    await scrollTo(100);
    await router.navigate('/three');
    gate = deferred<void>();
    const seen: (string | null)[] = [];
    const onScroll = () => {
      if (window.scrollY === 500) seen.push(outlet.textContent);
    };
    window.addEventListener('scroll', onScroll);
    try {
      await travel('back');
      await travel('back');
      await wait(100);
      expect(window.scrollY).toBe(0);
      gate.resolve();
      await vi.waitFor(() => expect(window.scrollY).toBe(500));
      expect(seen).toEqual(['b']);
    } finally {
      window.removeEventListener('scroll', onScroll);
    }
  });
});

describe('history modes', () => {
  it('scrolls the element of the hash after the second # into view, and restores on back, in the hash mode (US9 AC-05)', async () => {
    placed('install', 1500);
    const { router } = make([{ path: '/docs', view: () => page('docs') }, ...simple], {
      history: 'hash',
    });
    await scrollTo(300);
    await router.navigate('/docs#install');
    expect(location.hash).toBe('#/docs#install');
    await vi.waitFor(() => expect(window.scrollY).toBe(1500));
    await router.navigate('/two');
    expect(window.scrollY).toBe(0);
    const done = popped();
    router.back();
    await done;
    await vi.waitFor(() => expect(window.scrollY).toBe(1500));
  });

  it('goes to the top and touches nothing of the history in the memory mode, with scroll restoration on (PAC-27)', async () => {
    const { router } = make(simple, { history: 'memory' });
    const href = location.href;
    const length = history.length;
    await scrollTo(600);
    await router.navigate('/two');
    expect(window.scrollY).toBe(0);
    expect(history.scrollRestoration).toBe('auto');
    expect(location.href).toBe(href);
    expect(history.length).toBe(length);
    expect(sessionStorage.getItem('ecmact:scroll:')).toBeNull();
  });
});

describe('view transitions', () => {
  /**
   * Spies on `document.startViewTransition` and keeps the position of the window when the callback starts and when
   * it has run.
   */
  const watch = () => {
    const real = document.startViewTransition;
    const log = { starts: [] as number[], ends: [] as number[], ran: 0 };
    const spy = vi.spyOn(document, 'startViewTransition').mockImplementation(function (
      this: Document,
      update?: unknown,
    ) {
      return real.call(this, () => {
        log.starts.push(window.scrollY);
        log.ran++;
        const result = (update as () => void)();
        log.ends.push(window.scrollY);
        return result;
      });
    });
    return {
      spy,
      log,
      /** The transition that the nth call returned. */
      transition: (n: number) => spy.mock.results[n]!.value as ViewTransition,
    };
  };

  /** Collects the events that must not happen, and the errors the page reports. */
  const listen = () => {
    const errors: ErrorEvent[] = [];
    const rejections: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event);
      event.preventDefault();
    };
    const onRejection = (event: PromiseRejectionEvent) => rejections.push(event.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return {
      errors,
      rejections,
      stop: () => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onRejection);
      },
    };
  };

  const animated: Partial<RouterOptions> = { scrollRestoration: false, viewTransition: true };

  /** A layout whose view holds a heading and the outlet of its children. */
  const layout = (holder: { router?: Router }, name: string) => () => {
    const section = document.createElement('section');
    section.append(page(name), holder.router!.outlet());
    return section;
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls startViewTransition once, shows the view after updateCallbackDone, and finishes (AC-01)', async () => {
    const { spy, transition } = watch();
    const { router, outlet } = make(simple, animated);
    expect(spy).not.toHaveBeenCalled();
    await router.navigate('/two');
    expect(spy).toHaveBeenCalledTimes(1);
    await transition(0).updateCallbackDone;
    expect(outlet.textContent).toBe('two');
    await expect(transition(0).finished).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('starts one transition for a layout and its child, and shows both after it (AC-02)', async () => {
    const holder: { router?: Router } = {};
    const { spy, transition } = watch();
    history.replaceState(null, '', '/a/x');
    const router = createRouter({
      ...animated,
      routes: [
        {
          path: '/a',
          view: layout(holder, 'layout a '),
          children: [{ path: 'x', view: () => page('x') }],
        },
        {
          path: '/b',
          view: layout(holder, 'layout b '),
          children: [{ path: 'y', view: () => page('y') }],
        },
      ],
    });
    created.push(router);
    holder.router = router;
    const outlet = router.outlet();
    document.body.append(outlet);
    expect(outlet.textContent).toBe('layout a x');
    await router.navigate('/b/y');
    expect(spy).toHaveBeenCalledTimes(1);
    await transition(0).updateCallbackDone;
    expect(outlet.textContent).toBe('layout b y');
    await transition(0).finished;
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('lets a navigation and a link override the option, and back and forward follow the router (AC-03)', async () => {
    const { spy, transition } = watch();
    const off = make(simple, { ...animated, viewTransition: false });
    await off.router.navigate('/two', { viewTransition: true });
    expect(spy).toHaveBeenCalledTimes(1);
    await transition(0).finished;
    const link = off.router.link({ to: '/three', viewTransition: true }, 'three');
    document.body.append(link);
    link.click();
    expect(spy).toHaveBeenCalledTimes(2);
    await transition(1).finished;
    expect(off.outlet.textContent).toBe('three');
    await travel('back');
    await wait(50);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(off.outlet.textContent).toBe('two');
    off.router.dispose();
    off.outlet.remove();
    const on = make(simple, animated);
    await travel('forward');
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(3));
    await transition(2).updateCallbackDone;
    expect(on.outlet.textContent).toBe('three');
    await transition(2).finished;
    await on.router.navigate('/', { viewTransition: false });
    expect(spy).toHaveBeenCalledTimes(3);
    expect(on.outlet.textContent).toBe('one');
  });

  it('starts nothing without the option, also on back (AC-09)', async () => {
    const { spy } = watch();
    const { router, outlet } = make(simple, { scrollRestoration: false });
    await router.navigate('/two');
    await travel('back');
    await wait(50);
    expect(outlet.textContent).toBe('one');
    expect(spy).not.toHaveBeenCalled();
  });

  it('ends on the second view when a navigation follows before the transition is ready, with no rejection (AC-05)', async () => {
    const { spy, transition } = watch();
    const events = listen();
    try {
      const { router, outlet } = make(simple, animated);
      await router.navigate('/two');
      await transition(0).updateCallbackDone;
      await router.navigate('/three');
      expect(spy).toHaveBeenCalledTimes(2);
      await transition(1).updateCallbackDone;
      expect(outlet.textContent).toBe('three');
      await transition(1).finished;
      await wait(100);
      expect(events.rejections).toEqual([]);
    } finally {
      events.stop();
    }
  });

  it('keeps the window where it was until the callback, and at the top when the transition has finished (AC-06, AC-07)', async () => {
    const { log, transition } = watch();
    const { router } = make(simple, animated);
    await scrollTo(800);
    expect(await router.navigate('/two')).toBe(true);
    expect(log.ran).toBe(0);
    expect(router.location.value.path).toBe('/two');
    expect(window.scrollY).toBe(800);
    await transition(0).finished;
    expect(log.starts).toEqual([800]);
    expect(log.ends).toEqual([0]);
    expect(window.scrollY).toBe(0);
  });

  it('swaps a lazy view in a call of its own (AC-08)', async () => {
    const gate = deferred<Node>();
    const { spy, transition } = watch();
    const { router, outlet } = make(
      [
        { path: '/', view: () => page('one') },
        { path: '/lazy', view: () => gate.promise },
      ],
      animated,
    );
    await scrollTo(600);
    await router.navigate('/lazy');
    await wait(50);
    expect(spy).not.toHaveBeenCalled();
    expect(window.scrollY).toBe(600);
    gate.resolve(page('late'));
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    await transition(0).updateCallbackDone;
    expect(outlet.textContent).toBe('late');
    await transition(0).finished;
    expect(window.scrollY).toBe(0);
  });

  it('starts a second transition for the lazy child of a new layout, and goes to the top in the first (AC-08)', async () => {
    const holder: { router?: Router } = {};
    const gate = deferred<Node>();
    const { spy, log, transition } = watch();
    const { router, outlet } = make(
      [
        { path: '/', view: () => page('one') },
        {
          path: '/l',
          view: layout(holder, 'layout '),
          children: [{ path: 'c', view: () => gate.promise }],
        },
      ],
      animated,
    );
    holder.router = router;
    await scrollTo(700);
    await router.navigate('/l/c');
    expect(spy).toHaveBeenCalledTimes(1);
    await transition(0).finished;
    expect(outlet.textContent).toBe('layout ');
    expect(log.starts[0]).toBe(700);
    expect(log.ends[0]).toBe(0);
    gate.resolve(page('child'));
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    await transition(1).updateCallbackDone;
    expect(outlet.textContent).toBe('layout child');
    await transition(1).finished;
  });

  it('is at the old position when the callback starts and at the remembered one when it is done, on back (AC-10)', async () => {
    const { spy, log, transition } = watch();
    const { router, outlet } = make(simple, { viewTransition: true });
    await scrollTo(800);
    await router.navigate('/two');
    await transition(0).finished;
    await scrollTo(300);
    await travel('back');
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    await transition(1).updateCallbackDone;
    expect(outlet.textContent).toBe('one');
    expect(log.starts[1]).toBe(300);
    expect(log.ends[1]).toBe(800);
    await transition(1).finished;
    expect(window.scrollY).toBe(800);
  });

  it('reports the error of a mounted hook as an error of the window, shows the view and goes on (AC-11)', async () => {
    const boom = new Error('boom');
    const { spy, transition } = watch();
    const events = listen();
    try {
      const { router, outlet } = make(
        [
          { path: '/', view: () => page('one') },
          {
            path: '/boom',
            view: () =>
              createFactory('NavBoom')({
                shadow: false,
                mounted: () => {
                  throw boom;
                },
              }),
          },
          { path: '/two', view: () => page('two') },
        ],
        animated,
      );
      await router.navigate('/boom');
      await transition(0).updateCallbackDone;
      await transition(0).finished;
      expect(outlet.localName).not.toBe('');
      expect(outlet.children).toHaveLength(1);
      expect(events.errors.map((event) => event.error as unknown)).toEqual([boom]);
      await router.navigate('/two');
      await transition(1).updateCallbackDone;
      expect(outlet.textContent).toBe('two');
      await transition(1).finished;
      await wait(50);
      expect(spy).toHaveBeenCalledTimes(2);
      expect(events.rejections).toEqual([]);
      expect(events.errors).toHaveLength(1);
    } finally {
      events.stop();
    }
  });
});
