import { createRegistry } from '@dev/agent/registry';
import type { DevtoolsTap } from '@em/types/devtools';

/** The record of a router. */
type Args = Parameters<NonNullable<DevtoolsTap['router']>>;

/**
 * The routers of a page.
 *
 * @returns The registry, which takes the `router` record of a tap.
 */
export const createRouters = () => {
  const registry = createRegistry('router');
  return {
    ...registry,
    /**
     * Records a router.
     *
     * @param router - The router.
     * @param info - What the `router` member of a tap got.
     */
    record(router: Args[0], info: Args[1]): void {
      registry.add(router, info.signals);
    },
  };
};
