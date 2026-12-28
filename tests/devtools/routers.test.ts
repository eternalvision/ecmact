/// <reference types="vite/client" />
import { afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import type { Route, Router, RouterLocation, RouterOptions } from '@em/router/router';
import type { DevtoolsCopy } from '@em/types/devtools';
import { tick } from '@tests/helpers';

const page = (text: string) => {
  const element = document.createElement('p');
  element.textContent = text;
  return element;
};

/**
 * A development copy with a recording tool (K14). Under `dom-dev` the alias supplies the switched flag; in an engine a query
 * makes a copy of its own, as in `tests/devtools/records.test.ts`. Under `dom` there is no development copy.
 */
const development = inject('engine') !== undefined || inject('copy') === 'development';
const copies = {
  plain: {
    index: import.meta.glob<typeof import('@em')>('/src/index.ts'),
    warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts'),
  },
  engine: {
    index: import.meta.glob<typeof import('@em')>('/src/index.ts', {
      query: '?ecmact-copy=router',
    }),
    warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts', {
      query: '?ecmact-copy=router',
    }),
    quiet: import.meta.glob<typeof import('@em')>('/src/index.ts', {
      query: '?ecmact-copy=silent-router',
    }),
  },
};

describe.runIf(development)('what a router tells a tool', () => {
  let library: typeof import('@em');
  let warnings: typeof import('@em/utils/warn');
  let inspect: DevtoolsCopy['inspect'];
  let tap: Record<string, (...args: unknown[]) => void> = {};
  let records: unknown[][] = [];

  const load = <T>(glob: Record<string, () => Promise<T>>) => Object.values(glob)[0]!();

  beforeAll(async () => {
    vi.stubGlobal('__ECMACT_DEVTOOLS__', {
      protocol: 1,
      attach: (copy: DevtoolsCopy) => {
        inspect = copy.inspect;
        return Object.fromEntries(
          ['router', 'navigation', 'routerDisposed'].map((name) => [
            name,
            (...args: unknown[]) => tap[name]?.(...args),
          ]),
        );
      },
    });
    const source = inject('engine') === undefined ? copies.plain : copies.engine;
    if (inject('engine') === undefined) vi.resetModules();
    library = await load(source.index);
    warnings = await load(source.warn);
    vi.unstubAllGlobals();
  });

  const created: Router[] = [];

  afterEach(() => {
    created.splice(0).forEach((router) => router.dispose());
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    records = [];
    tap = Object.fromEntries(
      ['router', 'navigation', 'routerDisposed'].map((name) => [
        name,
        (...args: unknown[]) => void records.push([name, ...args]),
      ]),
    );
    warnings.resetWarnings();
  });

  const create = (options: RouterOptions) => {
    const router = library.createRouter(options);
    created.push(router);
    return router;
  };

  /** A router with an outlet on the page. */
  const shown = (options: RouterOptions) => {
    const router = create(options);
    library.mount(document.body, router.outlet());
    return router;
  };

  /** The navigation records, as `[kind, path, match]`. */
  const navigations = () =>
    records
      .filter((entry) => entry[0] === 'navigation')
      .map((entry) => {
        const info = entry[2] as { kind: string; location: { path: string }; match?: object };
        return [info.kind, info.location.path, info.match];
      });

  const view = () => page('view');
  const docs: Route = { path: '/docs', view, children: [{ path: ':page', view }] };
  const signals = { pattern: '/docs/:page', params: { page: 'signals' } };

  // AC-01
  it('tells of a router, its first location, each kind of navigation and `dispose`', async () => {
    const router = create({ routes: [{ path: '/', view }, docs] });
    const info = records[0]![2] as { signals: { location: unknown; match: unknown } };
    expect(records.map((entry) => entry[0])).toEqual(['router', 'navigation']);
    expect(records.every((entry) => entry[1] === router)).toBe(true);
    expect(info.signals.location).toBe(router.location);
    expect(info.signals.match).toBe(router.match);
    expect(records[1]![2]).toEqual({
      kind: 'load',
      location: router.location.value,
      match: { pattern: '/', params: {} },
    });
    records = [];
    await router.navigate('/docs/signals?ref=readme#top');
    await router.navigate('/docs/signals?ref=readme#top');
    await router.navigate('/docs/signals', { replace: true });
    await router.navigate('/');
    router.back();
    await vi.waitFor(() => expect(navigations().at(-1)![0]).toBe('pop'));
    expect(navigations()).toEqual([
      ['push', '/docs/signals', signals],
      ['replace', '/docs/signals', signals],
      ['replace', '/docs/signals', signals],
      ['push', '/', { pattern: '/', params: {} }],
      ['pop', '/docs/signals', signals],
    ]);
    const { location } = records[0]![2] as { location: RouterLocation };
    expect(location.query.get('ref')).toBe('readme');
    expect(location.hash).toBe('#top');
    records = [];
    router.dispose();
    expect(records).toEqual([['routerDisposed', router]]);
  });

  it.each(['hash', 'memory'] as const)(
    'tells the same kinds with the history of %s',
    async (kind) => {
      const router = create({ history: kind, routes: [{ path: '*', view }] });
      await router.navigate('/a');
      router.back();
      await vi.waitFor(() => expect(navigations()).toHaveLength(3));
      expect(navigations().map(([type, path]) => [type, path])).toEqual([
        ['load', '/'],
        ['push', '/a'],
        ['pop', '/'],
      ]);
    },
  );

  // AC-63
  it('matches for the report and does not run `router.match`', async () => {
    window.history.replaceState(null, '', '/docs/signals');
    const router = create({ routes: [docs] });
    await router.navigate('/docs/signals');
    await router.navigate('/nope');
    expect(navigations()).toEqual([
      ['load', '/docs/signals', signals],
      ['replace', '/docs/signals', signals],
      ['push', '/nope', undefined],
    ]);
    expect(records.at(-1)![2]).not.toHaveProperty('match');
    expect(inspect.read(router.match).state).toBe('never');
  });

  // AC-75
  it('tells of a location whose view throws while it is committed, and lets the error out', () => {
    const fails = () => {
      throw new Error('broken view');
    };
    const router = shown({
      routes: [
        { path: '/', view },
        { path: '/bad', view: fails },
      ],
    });
    expect(() => router.navigate('/bad')).toThrow('broken view');
    expect(navigations().at(-1)).toEqual(['push', '/bad', { pattern: '/bad', params: {} }]);
  });

  it('tells of a location that a reader of `location` throws on', () => {
    const router = create({ routes: [] });
    let armed = false;
    library.effect(() => {
      void router.location.value;
      if (armed) throw new Error('broken reader');
    });
    armed = true;
    expect(() => router.navigate('/x')).toThrow('broken reader');
    expect(navigations().at(-1)).toEqual(['push', '/x', undefined]);
  });

  it('keeps the order of the commits when a view navigates while it is rendered', async () => {
    const redirect = () => {
      void router.navigate('/to', { replace: true });
      return page('from');
    };
    const router: Router = shown({
      routes: [
        { path: '/', view },
        { path: '/from', view: redirect },
        { path: '/to', view },
      ],
    });
    records = [];
    await router.navigate('/from');
    expect(navigations().map(([kind, path]) => [kind, path])).toEqual([
      ['push', '/from'],
      ['replace', '/to'],
    ]);
  });

  it('tells of the redirects of a guard as `replace`, at the first location too', async () => {
    const router = create({
      routes: [{ path: '*', view }],
      beforeEach: (to) => (to.path === '/' || to.path === '/old' ? '/new' : true),
    });
    await vi.waitFor(() => expect(router.location.value.path).toBe('/new'));
    await router.navigate('/old');
    expect(navigations().map(([kind, path]) => [kind, path])).toEqual([
      ['load', '/'],
      ['replace', '/new'],
      ['replace', '/new'],
    ]);
  });

  it('tells nothing of a navigation that a guard cancels, and `replace` for a traversal it redirects', async () => {
    let decision: boolean | string = true;
    const router = create({
      routes: [{ path: '*', view }],
      beforeEach: (to) => to.path === '/z' || decision,
    });
    await router.navigate('/a');
    await router.navigate('/b');
    decision = false;
    await router.navigate('/c');
    records = [];
    const cancelled = vi.spyOn(window.history, 'replaceState');
    window.history.back();
    await vi.waitFor(() => expect(cancelled).toHaveBeenCalled());
    expect(records).toEqual([]);
    decision = '/z';
    window.history.back();
    await vi.waitFor(() => expect(navigations()).toHaveLength(1));
    expect(navigations()[0]!.slice(0, 2)).toEqual(['replace', '/z']);
  });

  // AC-73
  it('names `location` as what a link reads', () => {
    const router = create({ routes: [] });
    const link = router.link({ to: '/a' }, 'a');
    library.mount(document.body, link);
    expect(inspect.sources(link)).toEqual([router.location]);
    expect(inspect.readers(router.location).nodes).toEqual([link]);
  });

  it('names `match` as what a binding of it reads', () => {
    const router = create({ routes: [{ path: '*', view }] });
    const node = library.tags.p(() => String(router.match.value?.route.path));
    library.mount(document.body, node);
    expect(inspect.sources(node.firstChild!)).toEqual([router.match]);
  });

  // the history holds no route: the router commits no location then (hash mode), and nothing is told
  it('tells nothing where the fragment stops being a route while a guard is awaited', async () => {
    let release: ((decision: boolean) => void) | undefined;
    let held = false;
    const router = create({
      history: 'hash',
      routes: [],
      beforeEach: () =>
        held ? new Promise<boolean>((done) => void (release = done)) : (true as const),
    });
    await router.navigate('/a');
    await router.navigate('/b');
    records = [];
    held = true;
    window.history.back();
    await vi.waitFor(() => expect(release).toBeDefined());
    window.history.replaceState(null, '', '#section');
    release!(true);
    await tick();
    expect(records).toEqual([]);
  });

  // AC-03
  it('keeps navigating when the members throw, and warns once a member', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = () => {
      throw new Error('broken tool');
    };
    tap = { router: broken, navigation: broken, routerDisposed: broken };
    const router = shown({ routes: [{ path: '*', view: () => page(window.location.pathname) }] });
    await router.navigate('/a');
    await router.navigate('/b');
    expect(document.body.textContent).toBe('/b');
    router.dispose();
    expect(log).toHaveBeenCalledTimes(3);
  });
});

// A tool that stays silent is told of nothing, so its router reports nothing and keeps working
describe.runIf(development)('a router under a silent tool', () => {
  it('navigates and is disposed', async () => {
    vi.stubGlobal('__ECMACT_DEVTOOLS__', { protocol: 1, attach: () => undefined });
    if (inject('engine') === undefined) vi.resetModules();
    const glob = inject('engine') === undefined ? copies.plain.index : copies.engine.quiet;
    const quiet = await Object.values(glob)[0]!();
    vi.unstubAllGlobals();
    const router = quiet.createRouter({ history: 'memory', routes: [] });
    await router.navigate('/a');
    expect(router.location.value.path).toBe('/a');
    router.dispose();
  });
});
