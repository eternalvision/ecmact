import { pageCustomElementRegistry } from '@em/utils/env';

let scoped: CustomElementRegistry | undefined;

/** The classes that this copy of the library defined in the page registry, components and widgets. */
const own = new WeakSet<CustomElementConstructor>();

/**
 * Records a class that this copy defined in the page registry.
 *
 * @param constructor - The element class.
 */
export const markOwn = (constructor: CustomElementConstructor) => {
  own.add(constructor);
};

/**
 * Tells whether this copy of the library defined a class, as opposed to another copy or other code.
 *
 * @param constructor - The element class held by the page registry.
 * @returns `true` if this copy defined it.
 */
export const isOwn = (constructor: CustomElementConstructor) => own.has(constructor);

/**
 * Forgets the scoped registry of this copy. Meant for tests, which replace the registry class.
 */
export const resetScopedRegistry = () => {
  scoped = undefined;
};

/**
 * Builds the error for an element name that the page registry already holds for a class that is not the
 * caller's: a second copy of the library on the page, or other code.
 *
 * @param tagName - The custom element name.
 * @returns The error, to be thrown.
 */
export const takenName = (tagName: string) =>
  new Error(
    `ecmact: the element name "${tagName}" is already defined by another copy of ecmact or by other code on this page`,
  );

/**
 * Returns the scoped custom element registry of this copy of the library, made on first use. A component whose
 * name another copy holds in the page registry is defined here, so each copy keeps its own class for the name.
 *
 * @param tagName - The custom element name that needs the scoped registry, for the error.
 * @returns The registry.
 * @throws {Error} If the browser has no scoped registries, because the name cannot be defined twice then.
 * Browsers without them either lack the class or expose it with a constructor that throws `Illegal constructor`.
 */
export const scopedRegistry = (tagName: string) => {
  const Registry = pageCustomElementRegistry();
  try {
    return (scoped ??= new (Registry as typeof CustomElementRegistry)());
  } catch {
    throw takenName(tagName);
  }
};
