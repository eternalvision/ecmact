import { Empty } from '@dev/panel/empty';
import type { PanelModel } from '@dev/panel/shell';

/**
 * The Errors tab, which needs no attached copy. Its list comes with US2.5: until then it shows its empty state, and
 * nothing while there are errors, so it never says "No errors" beside their count.
 *
 * @param model - The panel.
 * @returns The content, which follows the count.
 */
export const ErrorsTab =
  (model: PanelModel): (() => Node | null) =>
  () =>
    model.errors() > 0
      ? null
      : Empty(
          'No errors',
          'Errors from event listeners, lifecycle hooks and uncaught errors show here.',
          'all good',
        );
