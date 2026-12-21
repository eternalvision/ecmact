import { slot } from '@em/render/slot';
import type { Child, Getter } from '@em/types';

/** The branch of a value that has no case. */
const other = {};

/**
 * Shows the content of the case that has the key of a value. Put the result among the children of any
 * element: the nodes are placed right there, with no wrapper. A case is called when the value changes to its
 * key and not again while the value stays the same. The fallback is called when the value changes from a key
 * with a case to one without, and is kept while the value moves between keys that have no case. With no case
 * and no fallback nothing is rendered. Cases and the fallback are called untracked.
 *
 * @example
 * const status = signal<'loading' | 'ready'>('loading');
 * const view = tags.div(
 *   match(status, { loading: () => tags.p('Loading'), ready: () => tags.p('Done') }),
 * );
 *
 * @param value - The value, a signal or a function of a string or a number.
 * @param cases - A function for each key. Every member of the type of the value needs one, unless there is a
 * fallback.
 * @param fallback - Makes the content for a value that has no case.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export const match: {
  <K extends string | number>(
    value: Getter<K>,
    cases: Readonly<Record<NoInfer<K>, () => Child>>,
  ): DocumentFragment;
  <K extends string | number>(
    value: Getter<K>,
    cases: Readonly<Partial<Record<NoInfer<K>, () => Child>>>,
    fallback: () => Child,
  ): DocumentFragment;
} = <K extends string | number>(
  value: Getter<K>,
  cases: Readonly<Partial<Record<K, () => Child>>>,
  fallback?: () => Child,
): DocumentFragment =>
  slot(value, (key) => {
    const build = Object.hasOwn(cases, key) ? cases[key] : undefined;
    return build ? { id: String(key), build } : { id: other, build: fallback };
  });
