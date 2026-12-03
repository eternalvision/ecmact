import { pageCustomElementRegistry } from '@em/utils/env';

let scoped: CustomElementRegistry | undefined;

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
 */
export const scopedRegistry = (tagName: string) => {
  const Registry = pageCustomElementRegistry();
  if (typeof Registry !== 'function') throw takenName(tagName);
  return (scoped ??= new Registry());
};
