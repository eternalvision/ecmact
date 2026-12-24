import { createRegistry } from '@dev/agent/registry';
import type { DevtoolsTap } from '@em/types/devtools';

/** The record of a resource. */
type Args = Parameters<NonNullable<DevtoolsTap['resource']>>;

/**
 * The resources of a page.
 *
 * @returns The registry, which takes the `resource` record of a tap.
 */
export const createResources = () => {
  const registry = createRegistry('resource');
  return {
    ...registry,
    /**
     * Records a resource.
     *
     * @param resource - The resource.
     * @param info - What the `resource` member of a tap got.
     */
    record(resource: Args[0], info: Args[1]): void {
      registry.add(resource, info.signals);
    },
  };
};
