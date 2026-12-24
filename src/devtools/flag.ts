/**
 * The one switch of the development build (DO19). Every build that compiles `src` takes this module and is a production
 * one; only the development build swaps it for `flagOn`.
 */
// First, so that `dev` is evaluated before the circle: the hook reads it while it is evaluated. Every use of the hook
// stands behind it, so a production build drops them.
export { dev } from '@em/devtools/devOff';
export { computed as ownComputed, signal as ownSignal } from '@em/signals/signals';

/** The version of the library. Only a development copy tells it to a tool, so a production build names none. */
export const version = '';

/**
 * `warn` of the library for the hook. In a production copy it does nothing, so the hook brings no import of `warn` into the
 * production graph, where it would move the module up in the bundle.
 *
 * @param _message - The message.
 * @returns Nothing.
 */
export const ownWarn = (_message: string): void => undefined;
