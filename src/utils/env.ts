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

/** The part of `sessionStorage` that the library uses. Declared here so that the declarations name no new library type. */
export interface PageStorage {
  /**
   * Reads a value.
   *
   * @param key - The name of the value.
   * @returns The value, or `null` when there is none.
   */
  getItem(key: string): string | null;
  /**
   * Writes a value.
   *
   * @param key - The name of the value.
   * @param value - The text to keep.
   */
  setItem(key: string, value: string): void;
}

/** The part of a view transition that the library uses. Declared here so that the declarations name no new library type. */
export interface PageViewTransition {
  /** Settles when the callback of the transition has run, or rejects with its error. */
  readonly updateCallbackDone: Promise<unknown>;
  /** Settles when the transition is about to animate; rejects when the transition is skipped. */
  readonly ready: Promise<unknown>;
  /** Settles when the animation has finished. */
  readonly finished: Promise<unknown>;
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
 * @returns `trustedTypes`, or `undefined` where the browser has none, where there is no DOM, or where the
 * name holds something without a callable `isHTML` (the W3C tinyfill, which has only `createPolicy`, or an
 * element that clobbers the name): there Trusted Types are missing, as in 3.0.
 */
export const pageTrustedTypes = (): PageTrustedTypes | undefined => {
  const trusted = (globalThis as { trustedTypes?: PageTrustedTypes }).trustedTypes;
  return typeof trusted?.isHTML === 'function' ? trusted : undefined;
};

/**
 * Leaves the page for a URL, as a link to another origin does.
 *
 * @param href - The URL.
 */
export const leavePage = (href: string) => {
  globalThis.location.assign(href);
};

/**
 * Returns the session storage of the page.
 *
 * @returns The storage, or `undefined` where there is none or where reading the global throws (a sandboxed frame, a
 * browser that blocks storage).
 */
export const pageSessionStorage = (): PageStorage | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/**
 * Returns the function that reports an error to the page as an uncaught one, `reportError`.
 *
 * @returns The function, or `undefined` where the page has none.
 */
export const pageReportError = (): ((error: unknown) => void) | undefined =>
  typeof globalThis.reportError === 'function' ? globalThis.reportError : undefined;
