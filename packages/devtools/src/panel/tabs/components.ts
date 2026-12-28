import { Empty, NeedsCopy } from '@dev/panel/empty';
import type { PanelModel } from '@dev/panel/shell';

/**
 * The Components tab. Its tree comes with US2.7; until then it shows its empty state.
 *
 * @param model - The panel.
 * @returns The content, which follows the copies.
 */
export const ComponentsTab =
  (model: PanelModel): (() => Node) =>
  () =>
    model.versions().length > 0
      ? Empty(
          'Nothing mounted yet',
          'Components show here once mount() runs.',
          "mount('#app', App())",
        )
      : NeedsCopy();
