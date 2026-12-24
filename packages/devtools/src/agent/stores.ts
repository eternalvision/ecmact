import { createRegistry } from '@dev/agent/registry';
import type { DevtoolsTap } from '@em/types/devtools';

/** The record of a store. */
type Args = Parameters<NonNullable<DevtoolsTap['store']>>;

/**
 * The stores of a page.
 *
 * @returns The registry, which takes the `store` record of a tap.
 */
export const createStores = () => {
  const registry = createRegistry('store');
  return {
    ...registry,
    /**
     * Records a store.
     *
     * @param store - The store.
     * @param info - What the `store` member of a tap got.
     */
    record(store: Args[0], info: Args[1]): void {
      registry.add(store, info.signals, info.name);
    },
  };
};
