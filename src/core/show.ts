import { slot } from '@em/render/slot';
import { ownSignal } from '@em/devtools/flag';
import type { Child, Getter } from '@em/types';

/** A value without the ones that `show` treats as false. */
type Truthy<T> = Exclude<T, false | 0 | '' | 0n | null | undefined>;

/** The two branches of `show`. */
const on = {};
const off = {};

/**
 * Shows content while a condition is truthy and an optional fallback while it is not. Put the result among
 * the children of any element: the nodes are placed right there, with no wrapper. `render` is called when
 * the condition becomes truthy and not again while it stays truthy, also when it changes to another truthy
 * value; its getter follows the value. When the condition becomes falsy the content is removed and its
 * bindings stop, and when it becomes truthy again `render` builds new nodes. `render` and the fallback are
 * called untracked.
 *
 * @example
 * const user = signal<{ name: string } | null>(null);
 * const view = tags.div(
 *   show(user, (current) => tags.p(() => current().name), () => tags.p('nobody')),
 * );
 *
 * @template T - The type of the condition.
 * @param when - The condition, a signal or a function.
 * @param render - Makes the content. It gets a getter of the value, which after the condition turned falsy
 * returns the last truthy one.
 * @param fallback - Makes the content to show while the condition is falsy.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export const show = <T>(
  when: Getter<T>,
  render: (value: () => Truthy<T>) => Child,
  fallback?: () => Child,
): DocumentFragment => {
  const last = ownSignal<Truthy<T>>(undefined as Truthy<T>);
  /**
   * Reads the last truthy value.
   *
   * @returns The value.
   */
  const current = () => last.value;
  return slot(when, (value) => {
    if (!value) return { id: off, build: fallback };
    last.value = value as Truthy<T>;
    return {
      id: on,
      /**
       * Builds the content.
       *
       * @returns What `render` made.
       */
      build: () => render(current),
    };
  });
};
