import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
