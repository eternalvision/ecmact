import { tap } from '@em/devtools/hook';
import type { RouterLocation } from '@em/router/router';
import { handOut, type ReadonlySignal } from '@em/signals/signals';

// What a development copy tells a tool about routers (K14). Every call of this module stands behind `dev`, so a
// production build drops it.

// The types of the parameters are spelled out: a declaration may name no `Parameters` and no `NonNullable`.

/** The signals that `router` hands out. */
interface RouterSignals {
  /** The `location` of the router. */
  location: ReadonlySignal<RouterLocation>;
  /** The `match` of the router. */
  match: ReadonlySignal<unknown>;
}

/** How the router got to a committed location, as `navigation` says it. */
type NavigationKind = 'load' | 'push' | 'replace' | 'pop';

/** What the router found for a path: the pattern of the matched route and the parameters. */
interface Found {
  /** The matched entry: the full patterns of the routes of its chain, outermost first. */
  entry: { paths: string[] };
  /** The decoded parameters. */
  params: Record<string, string>;
}

/**
 * Tells of a new router, before its first `navigation`, and hands out its signals.
 *
 * @param router - The router.
 * @param signals - Its `location` and `match`.
 */
export const reportRouter = (router: object, signals: RouterSignals) => {
  if (!tap) return;
  handOut(signals.location, signals.match);
  tap.router?.(router, { signals });
};

/**
 * Tells of a location the router commits, with the result of matching computed for the report only.
 *
 * @param router - The router.
 * @param kind - How the router got there.
 * @param location - The location, or nothing where the history holds no route: then nothing is told.
 * @param find - The matching of the router, which calls no function of the user.
 */
export const reportNavigation = (
  router: object,
  kind: NavigationKind,
  location: RouterLocation | undefined,
  find: (path: string) => Found | undefined,
) => {
  if (!tap?.navigation || !location) return;
  const found = find(location.path);
  tap.navigation(router, {
    kind,
    location,
    ...(found && {
      match: { pattern: found.entry.paths[found.entry.paths.length - 1], params: found.params },
    }),
  });
};

/**
 * Tells that a router was disposed.
 *
 * @param router - The router.
 */
export const reportRouterDisposed = (router: object) => {
  tap?.routerDisposed?.(router);
};
