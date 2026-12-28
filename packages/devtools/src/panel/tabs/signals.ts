import { Empty, NeedsCopy } from '@dev/panel/empty';
import type { PanelModel } from '@dev/panel/shell';

/**
 * The Signals tab. Its table comes with US2.9; until then it shows its empty state.
 *
 * @param model - The panel.
 * @returns The content, which follows the copies.
 */
export const SignalsTab =
  (model: PanelModel): (() => Node) =>
  () =>
    model.versions().length > 0
      ? Empty(
          'No signals yet',
          'A signal shows here once it is created.',
          'const count = signal(0)',
        )
      : NeedsCopy();
