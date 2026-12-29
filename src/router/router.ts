import type { Component } from '@em/core/component';
import { createFactory } from '@em/core/em';
import { createContext } from '@em/core/context';
import type { Resource } from '@em/data/resource';
import { createRouteData, type RouteData } from '@em/router/data';
import { flattenRoutes } from '@em/router/flatten';
import { runGuards } from '@em/router/guards';
import { createHistory, toLocation } from '@em/router/history';
import { compilePattern, matchPath } from '@em/router/match';
import { createScroller, type Position } from '@em/router/scroll';
import { startTransition, transitionsAvailable } from '@em/router/transition';
import { dev, ownComputed, ownSignal } from '@em/devtools/flag';
import { reportNavigation, reportRouter, reportRouterDisposed } from '@em/devtools/routers';
import { effect, untracked, type ReadonlySignal } from '@em/signals/signals';
import { tags } from '@em/core/tags';
import type { Child, ComponentProps, Props } from '@em/types';
import { leavePage } from '@em/utils/env';
import { warn } from '@em/utils/warn';
import { trimTrailingSlashes } from '@em/utils/trimTrailingSlashes';

/** The part of the URL a router works with. */
export interface RouterLocation {
  /** The pathname without the base, for example `/users/1`. */
  path: string;
  /** The query string. */
  query: URLSearchParams;
  /** The hash including `#`, or an empty string. */
  hash: string;
}

/** What a view receives: the location, the matched parameters and the router. */
export interface RouteContext extends RouterLocation {
  /** The decoded parameters of the matched pattern; `*` holds the rest of a wildcard. */
  params: Record<string, string>;
  /** The router, for navigating from inside a view. */
  router: Router;
}

/**
 * Renders a route. It may return a promise, which is how views are loaded lazily.
 *
 * @param context - The location and the matched parameters.
 * @returns The node to show, or a promise of it.
 */
type View = (context: RouteContext) => Node | Promise<Node>;

/**
 * What the `load` of a route receives: the context of the navigation and a signal of this run.
 *
 * @since 3.2.0
 */
export interface LoadContext extends RouteContext {
  /** Aborted when the rendered route is left or the load runs again. */
  signal: AbortSignal;
}

/**
 * What the view of a route made with `defineRoute` receives: the context and the resource of the route's `load`.
 *
 * @template T - The type the `load` returns.
 * @since 3.2.0
 */
export interface DataContext<T> extends RouteContext {
  /** The resource of the route's `load`. */
  data: Resource<T>;
}

/**
 * What a guard decides: `true` or nothing to proceed, `false` to cancel, a path to redirect there instead.
 */
export type GuardResult = boolean | string | void;

/**
 * Runs before a navigation commits. It may be asynchronous.
 *
 * @param to - Where the navigation is going: the location, the matched parameters and the router.
 * @param from - The location the navigation starts from.
 * @returns The decision, or a promise of it.
 */
export type Guard = (to: RouteContext, from: RouterLocation) => GuardResult | Promise<GuardResult>;

/** Maps a path pattern to a view. */
export interface Route {
  /** The pattern: `/`, `/about`, `/users/:id`, `/files/*` or `*`. The first matching route wins. */
  path: string;
  /** Renders the route. For a route with `children` it renders the layout, which places the child with `router.outlet()`. */
  view: View;
  /** Routes shown inside this one. Their paths are relative to this route's path; a layout never matches alone. */
  children?: Route[];
  /** Runs before the router enters this route, after `beforeEach`. */
  beforeEnter?: Guard;
  /**
   * Starts the data of the route when the route is rendered. Its result becomes `context.data`, a resource, in the
   * view. Use `defineRoute` to have `data` typed.
   */
  load?: (context: LoadContext) => unknown;
}

/**
 * A route whose `load` is required and whose view receives the typed data.
 *
 * @template T - The type the `load` returns.
 * @since 3.2.0
 */
export interface DataRoute<T> extends Omit<Route, 'view' | 'load'> {
  /** Starts the data of the route; its result is `data.data` in the view. */
  load: (context: LoadContext) => T | Promise<T>;
  /** Renders the route; `context.data` is the resource of `load`. */
  view: (context: DataContext<T>) => Node | Promise<Node>;
}

/** The route that matches the current path. */
export interface RouteMatch {
  /** The matched route: the innermost one for nested routes. */
  route: Route;
  /** The matched route and the layouts around it, outermost first. */
  routes: Route[];
  /** The decoded parameters, of the whole path. */
  params: Record<string, string>;
}

/** Options for `createRouter`. */
export interface RouterOptions {
  /** The routes, checked in order. */
  routes: Route[];
  /**
   * Where the router keeps its location: `browser` in the pathname of the page, with the History API; `hash` in the
   * fragment of the address (`#/users/1`), for a page that no server routes; `memory` in a list inside the router,
   * which touches neither the address nor the History API. Defaults to `browser`.
   */
  history?: 'browser' | 'hash' | 'memory';
  /** A path prefix the app is served from, for example `/app`. Not used with `history` `hash` or `memory`. */
  base?: string;
  /** The view for paths that no route matches. Without it the outlet stays empty. */
  notFound?: View;
  /** Runs before every navigation to a URL on the page origin, including the first one and back and forward. */
  beforeEach?: Guard;
  /**
   * Restores the scroll position of the window on back, forward and reload, and scrolls to the element of a hash.
   * It keeps a key in `history.state` and sets `history.scrollRestoration` to `'manual'`. Defaults to `false`.
   */
  scrollRestoration?: boolean;
  /**
   * Runs a navigation in a view transition where the browser has them: the views swap inside the callback of
   * `document.startViewTransition`, after `navigate` has resolved, and you style the animation with CSS. The default
   * for every navigation, back and forward included; `navigate` and `router.link` override it. Defaults to `false`.
   */
  viewTransition?: boolean;
}

/** Options for `navigate`. */
export interface NavigateOptions {
  /** Replaces the current history entry instead of adding one. */
  replace?: boolean;
  /** Scrolls to the top after navigating. Defaults to `true`. */
  scroll?: boolean;
  /** Runs this navigation in a view transition, or not, whatever the router option says. */
  viewTransition?: boolean;
}

/** Props of `router.link`: the props of an anchor, with the target in `to` instead of `href`. */
export type LinkProps = Omit<Props<'a'>, 'href'> & {
  /** The target: an app path starting with `/` (the base is added) or a URL. */
  to: string;
  /** Replaces the current history entry instead of adding one. */
  replace?: boolean;
  /** Runs the navigation of this link in a view transition, or not, whatever the router option says. */
  viewTransition?: boolean;
};

/** Props for the outlet: any component props except the ones the router controls. */
export type OutletProps = Omit<ComponentProps, 'mounted' | 'provide'>;

/** A router: the current location as a signal, plus navigation and the components that show it. */
export interface Router {
  /** The current location. Updates on `navigate` and on back and forward. */
  readonly location: ReadonlySignal<RouterLocation>;
  /** The route that matches the current path, or `undefined`. */
  readonly match: ReadonlySignal<RouteMatch | undefined>;
  /**
   * Navigates to a path or URL. A URL whose origin is not the page origin is handed to the browser at once and no
   * guard runs for it, so check such a URL before calling.
   *
   * @param to - An app path starting with `/` (the base is added), or a URL.
   * @param options - Whether to replace the entry, whether to scroll to the top and whether to use a view transition.
   * @returns Whether the navigation happened: `false` if a guard cancelled it; `true` at once for a URL on another
   * origin, which goes to the browser. Without async guards the location is
   * already updated when `navigate` returns.
   */
  navigate(to: string, options?: NavigateOptions): Promise<boolean>;
  /** Goes one entry back in the history. */
  back(): void;
  /** Goes one entry forward in the history. */
  forward(): void;
  /**
   * Creates an anchor that navigates without a page load on plain left clicks.
   *
   * @param props - The anchor props plus `to`, `replace` and `viewTransition`.
   * @param children - The content of the link.
   * @returns The anchor.
   */
  link(props: LinkProps, ...children: Child[]): HTMLAnchorElement;
  /**
   * Creates a component that renders the view of the current route.
   *
   * @param props - Props for the outlet.
   * @returns The outlet component.
   */
  outlet(props?: OutletProps): Component;
  /** Stops following back and forward (the `popstate` event, or the memory entries), and with `scrollRestoration` the `scroll` and `pagehide` events, and puts the mode of scroll restoration back. */
  dispose(): void;
}

/**
 * Tells whether a value is a promise.
 *
 * @template T - The type the promise resolves to.
 * @param value - A value or a promise of it.
 * @returns `true` for thenables.
 */
const isPromise = <T>(value: T | Promise<T>): value is Promise<T> =>
  typeof (value as Promise<T> | undefined)?.then === 'function';

/**
 * Creates a router that maps URLs to views. It keeps the location in the pathname of the page, in its fragment or in memory, by the `history` option.
 * The location is a signal, so components, effects and computed values can follow it.
 *
 * @example
 * const router = createRouter({ routes: [{ path: '/', view: () => tags.h1('Home') }] });
 * mount('#app', router.outlet());
 *
 * @param options - The routes, the optional base path and the view for unknown paths.
 * @returns The router.
 */
export const createRouter = ({
  routes,
  history: mode = 'browser',
  base: rawBase = '',
  notFound,
  beforeEach,
  scrollRestoration = false,
  viewTransition = false,
}: RouterOptions): Router => {
  if (rawBase && mode !== 'browser') warn(`base is ignored with history "${mode}"`);
  const base = mode === 'browser' ? trimTrailingSlashes(rawBase) : '';
  const flat = flattenRoutes(routes);
  const depthContext = createContext<{
    depth: number;
    keys: string[];
    revision: ReturnType<typeof ownSignal<number>>;
  }>('ecmact:router-depth');
  const ids = new Map<Route, number>();
  const entries = createHistory(mode, base);
  const location = ownSignal(
    entries.read() ?? { path: '/', query: new URLSearchParams(), hash: '' },
  );
  let pending = 0;
  const maxRedirects = 10;
  let scroller = scrollRestoration && mode !== 'memory' ? createScroller(base, entries) : undefined;
  /**
   * The navigation that is being settled: whether it uses a view transition, the scroll to the top and the scroll it
   * owes, and the loads it started that have not settled.
   */
  let record: {
    transition: boolean;
    top?: () => void;
    owed?: () => void;
    loads: Set<object>;
  } = { transition: false, loads: new Set() };
  /** The outlets that wait for a lazy view. They are counted across navigations: a newer one takes over what waits. */
  const waits = new Set<object>();
  /** The swaps that wait for the callback of a view transition, one per outlet: the newest one of the outlet. */
  const swaps = new Map<object, () => void>();
  /** Whether a view transition was started and its callback has not run yet. */
  let scheduled = false;
  /** Whether the callback of a view transition is running: a swap that happens then runs at once. */
  let running = false;

  /**
   * Starts the record of a new navigation, which drops a scroll that was still waiting.
   *
   * @param transition - Whether the navigation swaps its views in a view transition.
   */
  const next = (transition: boolean) => {
    record = { transition, loads: new Set() };
  };

  /**
   * Makes the current navigation owe a scroll.
   *
   * @param to - A position or a hash, or nothing.
   */
  const owe = (to: Position | string | undefined) => {
    const active = scroller;
    if (active && to) {
      /**
       * Scrolls to what the navigation owes.
       *
       * @returns Nothing.
       */
      record.owed = () => active.place(to);
    }
  };

  /**
   * Applies the scroll to the top that a transition deferred, once no view transition is scheduled and no lazy view
   * waits, and the scroll the current navigation owes, once in addition every `load` of it has settled.
   */
  const applyScroll = () => {
    const { top, owed } = record;
    const idle = !scheduled && waits.size === 0;
    if (top && idle) {
      record.top = undefined;
      top();
    }
    if (owed && idle && record.loads.size === 0) {
      record.owed = undefined;
      owed();
    }
  };

  /**
   * Starts the view transition that swaps the views that wait, unless one was started and has not called back.
   * Inside the callback the swaps run, then the scroll to the top and the scroll the navigation owes.
   */
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    startTransition(
      () => {
        scheduled = false;
        running = true;
        const waiting = [...swaps.values()];
        swaps.clear();
        return waiting;
      },
      () => {
        try {
          const { top } = record;
          record.top = undefined;
          top?.();
          applyScroll();
        } finally {
          running = false;
        }
      },
    );
  };

  /**
   * Makes the state of an entry that the router writes.
   *
   * @returns The state with a key when scroll restoration is on, `null` otherwise.
   */
  const stateOf = () => (scroller ? scroller.fresh() : null);
  owe(scroller?.enter(false));

  /**
   * Wraps a `load` so that the current navigation waits for it to settle once, with a result or an error.
   *
   * @param load - The `load` of a route.
   * @returns A function that calls it and keeps the record informed.
   */
  const counted = (load: (context: LoadContext) => unknown) => {
    const marker = {};
    const { loads } = record;
    loads.add(marker);
    /**
     * Marks the first run of the load as settled.
     */
    const settled = () => {
      loads.delete(marker);
      applyScroll();
    };
    return (context: LoadContext) => {
      let result: unknown;
      try {
        result = load(context);
      } catch (error) {
        settled();
        throw error;
      }
      if (!isPromise(result)) {
        settled();
        return result;
      }
      const adopted = Promise.resolve(result);
      void adopted.then(settled, settled);
      return adopted;
    };
  };

  /**
   * Finds the route that matches a path.
   *
   * @param path - The path without the base.
   * @returns The route entry and the parameters, or `undefined`.
   */
  const find = (path: string) => {
    for (const entry of flat) {
      const params = matchPath(entry.pattern, path);
      if (params) return { entry, params };
    }
    return undefined;
  };

  /**
   * Runs the guards that apply to a location.
   *
   * @param target - The location to enter.
   * @returns The decision, or a promise of it.
   */
  const check = (target: RouterLocation) => {
    const found = find(target.path);
    const guards = [
      ...(beforeEach ? [beforeEach] : []),
      ...(found?.entry.chain.flatMap((route) => route.beforeEnter ?? []) ?? []),
    ];
    if (guards.length === 0) return true;
    return runGuards(guards, { ...target, params: found?.params ?? {}, router }, location.value);
  };
  /**
   * Writes the `location` signal. It is called after a write and after a traversal that was checked.
   *
   * @param to - The location the history holds, or the one that was checked where it holds no route any more.
   */
  const synchronize = (to = entries.read() as RouterLocation) => {
    location.value = to;
  };

  const current = ownComputed(() => find(location.value.path));

  const match = ownComputed<RouteMatch | undefined>(() => {
    const entry = current.value;
    if (!entry) return undefined;
    const { chain } = entry.entry;
    return { route: chain[chain.length - 1], routes: chain, params: entry.params };
  });

  const viewKey = ownComputed(() => `${location.value.path}?${location.value.query.toString()}`);

  /**
   * Computes the keys of the rendered routes from the root down to a depth. A view runs once per key.
   *
   * @param entry - The matched entry, or `undefined`.
   * @param count - How many levels to compute.
   * @returns One key per level: the route, its own parameters, and for the last level of the chain the url. A level deeper than the chain has the key `none`; with no matching route every level has the key of the url.
   */
  const routeKeys = (entry: ReturnType<typeof find>, count: number) =>
    Array.from({ length: count }, (_, depth) => {
      const route = entry?.entry.chain[depth];
      if (!entry || !route) return entry ? 'none' : viewKey.value;
      if (!ids.has(route)) ids.set(route, ids.size);
      const names = compilePattern(entry.entry.paths[depth]).names;
      const own = names.map((name) => entry.params[name]).join('\0');
      const last = depth === entry.entry.chain.length - 1;
      return `${ids.get(route)}|${own}|${last ? viewKey.value : ''}`;
    });

  /**
   * Resolves a navigation target to a URL, against the location of the history.
   *
   * @param to - An app path starting with `/` (the base is added), a relative reference, or a URL.
   * @returns The URL.
   */
  const urlOf = (to: string) => new URL(entries.resolve(to.startsWith('/') ? base + to : to));

  /**
   * Navigates to a path or URL. A url whose origin is not the page origin (another site, or an opaque origin such as
   * `javascript:`) is handed to the browser at once and no guard runs for it.
   * Navigating to the current url replaces the history entry instead of adding one.
   * Guards run only for a url on the page origin: they run first, and a guard may cancel the navigation or redirect it.
   *
   * @param to - An app path starting with `/` (the base is added), or a URL.
   * @param options - Whether to replace the entry, whether to scroll to the top and whether to use a view transition.
   * @param redirects - How many redirects led here, to stop a redirect loop.
   * @returns Whether the navigation happened; `true` at once for a URL on another origin, which goes to the browser.
   */
  const go = (
    to: string,
    { replace = false, scroll = true, viewTransition: asked = viewTransition }: NavigateOptions,
    redirects: number,
  ): Promise<boolean> => {
    const url = urlOf(to);
    if (url.origin !== window.location.origin) {
      leavePage(url.href);
      return Promise.resolve(true);
    }
    const id = ++pending;
    /**
     * Applies the decision of the guards.
     *
     * @param decision - `true` to proceed, `false` to cancel, a path to redirect to.
     * @returns Whether the navigation happened.
     */
    const decide = (decision: boolean | string): Promise<boolean> => {
      if (id !== pending || decision === false) return Promise.resolve(false);
      if (typeof decision === 'string') {
        if (redirects >= maxRedirects) {
          throw new Error(
            `ecmact router: more than ${maxRedirects} redirects, the last one to "${decision}"`,
          );
        }
        return go(decision, { replace: true, scroll, viewTransition: asked }, redirects + 1);
      }
      const target = url.pathname + url.search + url.hash;
      const replaced = replace || target === entries.address();
      scroller?.leave(replaced, true);
      entries.write(replaced, stateOf(), target);
      next(asked && transitionsAvailable());
      // before the write, so a reader that throws or navigates neither loses nor reorders the record
      if (dev)
        reportNavigation(
          router,
          replaced ? 'replace' : 'push',
          entries.read() as RouterLocation,
          find,
        );
      synchronize();
      owe(scroll ? url.hash : undefined);
      /**
       * Scrolls the window to the top, and notes where it is.
       */
      const top = () => {
        if (scroll) window.scrollTo(0, 0);
        scroller?.mark();
      };
      if (record.transition && (scheduled || waits.size > 0)) record.top = top;
      else top();
      applyScroll();
      return Promise.resolve(true);
    };
    const decision = check(toLocation(url, base));
    return isPromise(decision) ? decision.then(decide) : decide(decision);
  };

  /**
   * Navigates to a path or URL.
   *
   * @param to - An app path starting with `/` (the base is added), or a URL.
   * @param options - Whether to replace the entry, whether to scroll to the top and whether to use a view transition.
   * @returns Whether the navigation happened.
   */
  const navigate = (to: string, options: NavigateOptions = {}) => go(to, options, 0);

  /**
   * Follows back and forward. The browser has already changed the URL, so a guard that cancels puts the old one back.
   */
  const onPopState = () => {
    const target = entries.read();
    if (!target) return;
    const id = ++pending;
    scroller?.leave(false, false);
    /**
     * Applies the decision of the guards.
     *
     * @param decision - `true` to proceed, `false` to cancel, a path to redirect to.
     */
    const decide = (decision: boolean | string) => {
      if (id !== pending) return;
      if (decision === false) {
        const { path, query, hash } = location.value;
        const search = query.toString();
        entries.restore(stateOf(), `${base}${path}${search && `?${search}`}${hash}`);
        return;
      }
      const to = scroller?.enter(true);
      if (decision === true) {
        next(viewTransition && transitionsAvailable());
        // a fragment that is no route may have come while the guard decided: it changes nothing, so the checked
        // location is committed and the window stays where the fragment took it
        const read = entries.read();
        const entered = read ?? target;
        if (dev) reportNavigation(router, 'pop', entered, find);
        synchronize(entered);
        owe(read && to);
        applyScroll();
      } else {
        void go(decision, { replace: true }, 1);
      }
    };
    const decision = check(target);
    if (isPromise(decision)) void decision.then(decide);
    else decide(decision);
  };

  const unlisten = entries.listen(onPopState);

  const router: Router = {
    location,
    match,
    navigate,
    /**
     * Goes one entry back in the history.
     */
    back: entries.back,
    /**
     * Goes one entry forward in the history.
     */
    forward: entries.forward,
    /**
     * Stops following back and forward, and the scroll listeners.
     */
    dispose: () => {
      if (dev) reportRouterDisposed(router);
      unlisten();
      scroller?.dispose();
      scroller = undefined;
      record.owed = undefined;
      record.top = undefined;
    },
    /**
     * Creates an anchor that navigates without a page load on plain left clicks.
     *
     * @param props - The anchor props plus `to`, `replace` and `viewTransition`.
     * @param children - The content of the link.
     * @returns The anchor.
     */
    link: ({ to, replace, viewTransition: asked, ...props }, ...children) =>
      tags.a(
        {
          ...props,
          href: entries.href(to.startsWith('/') ? base + to : to),
          /**
           * Marks the link while its path is the current one.
           *
           * @returns `page` for the current path, nothing otherwise.
           */
          'aria-current': () =>
            location.value.path === (to.split(/[?#]/)[0] || '/') ? 'page' : null,
          /**
           * Runs the custom handler, then navigates unless the browser should handle the click
           * (modifier keys, other buttons, another target, a download or another origin).
           *
           * @param event - The click event.
           */
          onclick: (event: HTMLElementEventMap['click']) => {
            const custom = props.onclick;
            if (typeof custom === 'function') custom(event);
            else if (custom) custom.handler(event);
            const plain = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey);
            const own = !props.target || props.target === '_self';
            if (event.defaultPrevented || event.altKey || !plain || !own || props.download) return;
            if (urlOf(to).origin !== window.location.origin) return;
            event.preventDefault();
            navigate(to, { replace, viewTransition: asked });
          },
        } as Props<'a'>,
        ...children,
      ),
    /**
     * Creates a component that renders the view of the current route and swaps it on navigation.
     *
     * @param props - Props for the outlet.
     * @returns The outlet component.
     */
    outlet: (props = {}) => {
      let token = 0;
      const level = { depth: 0, keys: [] as string[], revision: ownSignal(0) };
      const shown = ownSignal<Node | undefined>(undefined);
      return createFactory('RouterOutlet')(
        {
          shadow: false,
          ...props,
          provide: depthContext.provide(level),
          /**
           * Follows the route while the outlet is in the document and renders its view.
           * An outlet inside a layout renders the next route of the chain.
           *
           * @param component - The outlet.
           * @returns A function that drops pending views and disposes the data of the route; the outlet stops following the route by itself.
           */
          mounted: (component: Component) => {
            const parent = depthContext.use(component);
            level.depth = parent ? parent.depth + 1 : 0;
            let above = parent ? parent.keys : [];
            let seen = parent?.revision.peek();
            let rendered: string | undefined;
            let first = true;
            let shownData: RouteData | undefined;
            let pendingData: RouteData | undefined;
            const wait = {};
            const stop = effect(() => {
              const entry = current.value;
              const { depth } = level;
              const keys = routeKeys(entry, depth + 1);
              if (parent && parent.revision.value !== seen) {
                seen = parent.revision.value;
                above = parent.keys;
              }
              if (above.some((key, index) => key !== keys[index])) {
                token++;
                swaps.delete(wait);
                shownData?.leave();
                pendingData?.dispose();
                pendingData = undefined;
                return;
              }
              const key = keys[depth];
              level.keys = keys;
              const route = entry?.entry.chain[depth];
              if (key === rendered) return;
              rendered = key;
              const animate = record.transition && (running || !first);
              first = false;
              const view = entry ? route?.view : notFound;
              const context = untracked(() => ({
                ...location.value,
                params: entry?.params ?? {},
                router,
              }));
              const own = ++token;
              waits.delete(wait);
              swaps.delete(wait);
              shownData?.leave();
              pendingData?.dispose();
              const load = route?.load;
              pendingData = load && createRouteData(scroller ? counted(load) : load, context);
              const given = pendingData ? { ...context, data: pendingData.facade } : context;
              let result: Node | Promise<Node> | undefined;
              try {
                result = view ? untracked(() => view(given)) : undefined;
              } catch (error) {
                pendingData?.dispose();
                pendingData = undefined;
                throw error;
              }
              /**
               * Renders a view, or nothing, into the outlet, and disposes the data of the view it replaces.
               *
               * @param node - The view.
               */
              const show = (node: Node | undefined) => {
                const previous = shownData;
                shownData = pendingData;
                pendingData = undefined;
                if (node === shown.peek()) level.revision.value++;
                shown.value = node;
                previous?.dispose();
              };
              /**
               * Hands a swap to the view transition, or runs it at once.
               *
               * @param swap - The swap.
               */
              const swapIn = (swap: () => void) => {
                if (animate && !running) {
                  swaps.set(wait, swap);
                  schedule();
                } else swap();
              };
              if (isPromise(result)) {
                void result.then(
                  (node) => {
                    if (own !== token) return;
                    swapIn(() => show(node));
                    waits.delete(wait);
                    applyScroll();
                  },
                  (error: unknown) => {
                    if (own === token) {
                      rendered = undefined;
                      pendingData?.dispose();
                      pendingData = undefined;
                      waits.delete(wait);
                      applyScroll();
                    }
                    throw error;
                  },
                );
                waits.add(wait);
              } else {
                swapIn(() => show(result));
              }
              applyScroll();
            });
            return () => {
              stop();
              token++;
              waits.delete(wait);
              swaps.delete(wait);
              shownData?.dispose();
              pendingData?.dispose();
            };
          },
        },
        shown,
      );
    },
  };

  if (dev) {
    reportRouter(router, { location, match });
    reportNavigation(router, 'load', location.peek(), find);
  }
  const initial = check(location.value);
  /**
   * Follows a redirect from a guard of the first location. Cancelling has no effect there: there is nowhere to go back to.
   *
   * @param decision - The decision of the guards.
   */
  const settle = (decision: boolean | string) => {
    if (typeof decision === 'string') {
      void go(decision, { replace: true, scroll: false, viewTransition: false }, 1);
    }
  };
  if (isPromise(initial)) void initial.then(settle);
  else settle(initial);

  return router;
};
