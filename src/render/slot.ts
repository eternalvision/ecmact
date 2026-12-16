import { bind, read } from '@em/render/bindings';
import { fill, toNodes } from '@em/render/children';
import { untracked } from '@em/signals/signals';
import type { Child, Getter } from '@em/types';

/** The branch that a value selects: what it is, and how to build it. */
export interface Branch {
  /** Tells branches apart: while it stays the same, the content is kept and not built again. */
  id: unknown;
  /** Builds the content of the branch, or nothing for a branch that shows nothing. */
  build?: () => Child;
}

/** The id of the branch before the first run, which no value can select. */
const none = {};

/**
 * Makes a fragment between two markers whose content follows a reactive value. The value selects a branch;
 * the branch is built when its id differs from that of the branch on show and not again while it stays the
 * same. `pick` and `build` run untracked, and so do the insertion and the removal of the nodes, so a signal
 * read there never makes the slot run again.
 *
 * @param source - The signal or the function whose value selects the branch.
 * @param pick - Chooses the branch for a value. It runs on every change of the value.
 * @returns A fragment to use as a child.
 */
export const slot = <V>(source: Getter<V>, pick: (value: V) => Branch): DocumentFragment => {
  const fragment = document.createDocumentFragment();
  const start = document.createComment('');
  const end = document.createComment('');
  let shown: unknown = none;
  fragment.append(start, end);

  bind(start, () => {
    const value = read(source);
    untracked(() => {
      const { id, build } = pick(value);
      if (Object.is(id, shown)) return;
      const nodes = build ? toNodes(build()) : [];
      shown = id;
      fill(start, end, nodes);
    });
  });

  return fragment;
};
