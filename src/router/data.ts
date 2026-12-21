import { resource, type Resource } from '@em/data/resource';
import type { DataRoute, LoadContext, Route, RouteContext } from '@em/router/router';
import { owned, untracked } from '@em/signals/signals';

/** The resource of a rendered route and the two ends of its life. */
export interface RouteData {
  /** What the view receives as `context.data`. After `leave` it shows what the resource held at that moment. */
  facade: Resource<unknown>;
  /** Ends the route: aborts the request, stops following signals and freezes the facade. Safe to call again. */
  leave(): void;
  /** Leaves the route, if it did not, and disposes the owner of the resource. Safe to call again. */
  dispose(): void;
}

/**
 * Describes a route with typed data. It returns its argument; the types do the work.
 *
 * @example
 * defineRoute({ path: '/users/:id', load: ({ params }) => fetchUser(params.id), view: ({ data }) => tags.p(() => data.data?.name) });
 *
 * @template T - The type that `load` returns, or resolves to.
 * @param route - The route: its `load` is required, and the view receives `data` of the type `load` returns.
 * @returns The same route, as a `Route`.
 * @since 3.2.0
 */
export const defineRoute = <T>(route: DataRoute<T>): Route => route as Route;

/**
 * Creates the resource of a rendered route under an owner of its own, so that no other owner collects or disposes it.
 *
 * @param load - The `load` of the route.
 * @param context - The context of the navigation.
 * @returns The resource facade and the functions that end it.
 */
export const createRouteData = (
  load: (context: LoadContext) => unknown,
  context: RouteContext,
): RouteData => {
  const [live, release] = owned(() => resource(({ signal }) => load({ ...context, signal })));
  let held: Pick<Resource<unknown>, 'data' | 'error' | 'loading'> | undefined;

  /**
   * Freezes the facade at what the resource holds and stops the resource.
   *
   * @returns Nothing.
   */
  const leave = () =>
    untracked(() => {
      if (held) return;
      held = { data: live.data, error: live.error, loading: live.loading };
      live.dispose();
    });

  return {
    facade: {
      /**
       * Reads the data, or the data the route had when it was left.
       *
       * @returns The data, or `undefined`.
       */
      get data() {
        return (held ?? live).data;
      },
      /**
       * Reads the error, or the error the route had when it was left.
       *
       * @returns The reason of the failure, or `undefined`.
       */
      get error() {
        return (held ?? live).error;
      },
      /**
       * Tells whether a request is in flight, or was when the route was left.
       *
       * @returns `true` while loading.
       */
      get loading() {
        return (held ?? live).loading;
      },
      /**
       * Runs `load` again, unless the route was left.
       */
      refetch: () => {
        if (!held) live.refetch();
      },
      /**
       * Sets the data by hand, unless the route was left.
       *
       * @param value - The new data.
       */
      mutate: (value) => {
        if (!held) live.mutate(value);
      },
      dispose: live.dispose,
    },
    leave,
    /**
     * Leaves the route and disposes everything the resource created.
     */
    dispose: () => {
      leave();
      release();
    },
  };
};
