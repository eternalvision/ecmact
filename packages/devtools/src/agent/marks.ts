/** The name and the place the transform of the plugin gave an object (G07). */
export interface Mark {
  /** The name it is declared under, when it has one. */
  name: string | undefined;
  /** The file, from the root of the project. */
  file: string;
  /** The line, from one. */
  line: number;
  /** The column, from one. */
  column: number;
}

/**
 * Says whether a value can be remembered weakly.
 *
 * @param value - Any value.
 * @returns Whether it is an object or a function.
 */
export const isObject = (value: unknown): value is object =>
  (typeof value === 'object' && value !== null) || typeof value === 'function';

/**
 * The marks of a page. One is kept only for an object a copy told of, and for an element, whose mark arrives before the
 * library reports it (D243); all of it weakly.
 *
 * @returns The registry.
 */
export const createMarks = () => {
  const told = new WeakSet<object>();
  const marks = new WeakMap<object, Mark>();
  return {
    /**
     * Remembers that a copy told of an object.
     *
     * @param value - A source, a store, a router, a resource or an element.
     */
    tell(value: object): void {
      told.add(value);
    },
    /**
     * Keeps the first mark of an object. It takes any value and never throws, as `mark` must not.
     *
     * @param value - What the marked call gave.
     * @param mark - Its name and place.
     */
    set(value: unknown, mark: Mark): void {
      if (!isObject(value) || marks.has(value)) return;
      if (told.has(value) || (value as Node).nodeType === 1) marks.set(value, mark);
    },
    /**
     * The mark of an object.
     *
     * @param value - The object.
     * @returns Its mark, if it has one.
     */
    get: (value: object): Mark | undefined => marks.get(value),
  };
};
