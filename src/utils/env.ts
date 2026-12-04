/**
 * The globals of the page that the library checks for before it uses them. Reading them through this module,
 * and not with `typeof`, lets a test replace them with `vi.mock`, also in a real browser, where they cannot be
 * removed. Internal: not exported from the package.
 */

/** The part of `trustedTypes` that the library uses. Declared here because no TypeScript library has the type. */
export interface PageTrustedTypes {
  /**
   * Tells whether a value is a `TrustedHTML` of any realm of the page.
   *
   * @param value - The value to test.
   * @returns `true` for a `TrustedHTML`.
   */
  isHTML(value: unknown): boolean;
  /** The empty `TrustedHTML`, which clears an element on a page that enforces Trusted Types. */
  emptyHTML?: unknown;
}

/**
 * Returns the document of the page.
 *
 * @returns The document, or `undefined` outside a page (a server, a worker).
 */
export const pageDocument = (): Document | undefined => globalThis.document;

/**
 * Returns the location of the page.
 *
 * @returns The location, or `undefined` outside a page.
 */
export const pageLocation = (): Location | undefined => globalThis.location;

/**
 * Returns the `HTMLElement` class of the page, the base of every component.
 *
 * @returns The class, or `undefined` where there is no DOM.
 */
export const pageHTMLElement = (): typeof HTMLElement | undefined => globalThis.HTMLElement;

/**
 * Returns the `CustomElementRegistry` class of the page, which makes the scoped registries.
 *
 * @returns The class, or `undefined` where the browser has no scoped registries (or there is no DOM).
 */
export const pageCustomElementRegistry = (): typeof CustomElementRegistry | undefined =>
  globalThis.CustomElementRegistry;

/**
 * Returns the Trusted Types accessor of the page.
 *
 * @returns `trustedTypes`, or `undefined` where the browser has none (or there is no DOM).
 */
export const pageTrustedTypes = (): PageTrustedTypes | undefined =>
  (globalThis as { trustedTypes?: PageTrustedTypes }).trustedTypes;

/**
 * Leaves the page for a URL, as a link to another origin does.
 *
 * @param href - The URL.
 */
export const leavePage = (href: string) => {
  globalThis.location.assign(href);
};
