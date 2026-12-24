import type { createErrors } from '@dev/agent/errors';
import type { Guard } from '@dev/agent/guard';
import type { createMarks } from '@dev/agent/marks';
import type { createResources } from '@dev/agent/resources';
import type { createRouters } from '@dev/agent/routers';
import type { createStores } from '@dev/agent/stores';
import type { DevtoolsCopy, DevtoolsTap } from '@em/types/devtools';

/** Where the records of a copy go. */
export interface Records {
  /** The marks of the objects. */
  marks: ReturnType<typeof createMarks>;
  /** The list of errors. */
  errors: ReturnType<typeof createErrors>;
  /** The stores. */
  stores: ReturnType<typeof createStores>;
  /** The routers. */
  routers: ReturnType<typeof createRouters>;
  /** The resources. */
  resources: ReturnType<typeof createResources>;
}

/**
 * The copies of the library that attached, each with a tap of its own. It needs no window, so the tap can be measured
 * in Node (PO20).
 *
 * @param records - Where the records go.
 * @param guard - Takes the errors of the tools.
 * @param changed - Called when a copy attached.
 * @returns The copies.
 */
export const createCopies = (records: Records, guard: Guard, changed: () => void) => {
  const { marks, errors, stores, routers, resources } = records;
  const copies: DevtoolsCopy[] = [];

  /**
   * A member of a tap that never throws into the library.
   *
   * @param work - What the member does.
   * @returns The member.
   */
  const safe =
    <A extends unknown[]>(work: (...args: A) => void) =>
    (...args: A): void =>
      guard(() => work(...args));

  /**
   * The tap of one copy. The members the later tabs need are not here yet.
   *
   * @returns The tap.
   */
  const tap = (): DevtoolsTap => ({
    signal: safe((source) => marks.tell(source)),
    component: safe((element) => marks.tell(element)),
    error: safe((error, info) => errors.report(error, info)),
    store: safe((store, info) => {
      marks.tell(store);
      stores.record(store, info);
    }),
    router: safe((router, info) => {
      marks.tell(router);
      routers.record(router, info);
    }),
    routerDisposed: safe((router) => routers.remove(router)),
    resource: safe((resource, info) => {
      marks.tell(resource);
      resources.record(resource, info);
    }),
  });

  return {
    /**
     * Takes a copy of the library.
     *
     * @param copy - The copy.
     * @returns Its tap.
     */
    attach(copy: DevtoolsCopy): DevtoolsTap {
      copies.push(copy);
      changed();
      return tap();
    },
    /**
     * The versions of the copies.
     *
     * @returns One text a copy, in the order they attached.
     */
    versions: (): string[] => copies.map((copy) => String(copy.version)),
  };
};
