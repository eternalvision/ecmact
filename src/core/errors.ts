import { getConfig, type ErrorHandler, type ErrorPhase } from '@em/core/config';
import { dev } from '@em/devtools/flag';
import { tap } from '@em/devtools/hook';

const handlers = new WeakMap<Node, ErrorHandler>();

/**
 * Makes an element receive the errors that come from it and from everything below it.
 *
 * @param element - The element with the `error` prop.
 * @param handler - The handler.
 */
export const catchErrors = (element: Element, handler: ErrorHandler) => {
  handlers.set(element, handler);
};

/**
 * The error handler a component had while it was in the document, kept for the hooks that run after it left.
 */
export interface Scope {
  /** The nearest `error` handler at or above the component, if there was one. */
  handler: ErrorHandler | undefined;
}

/**
 * Finds the nearest `error` prop at or above a node, crossing shadow roots.
 *
 * @param node - The node to start from.
 * @returns The handler of the nearest element that has one, or nothing.
 */
const findHandler = (node: Node | null): ErrorHandler | undefined => {
  if (!node) return undefined;
  return handlers.get(node) ?? findHandler(node.parentNode ?? (node as ShadowRoot).host ?? null);
};

/**
 * Remembers the `error` handler that is in place around an element right now.
 *
 * @param element - The element.
 * @returns The scope to pass to `report` or `guard` later, when the element has left the tree.
 */
export const captureScope = (element: Element): Scope => ({ handler: findHandler(element) });

/**
 * Passes an error to the nearest `error` prop or to the configured handler, or rethrows it if there is none.
 *
 * @param error - The error.
 * @param element - The element it came from.
 * @param phase - Where it happened.
 * @param event - The event name, for the `event` phase.
 * @param scope - The handler the element had while it was in the document. Used instead of walking the tree,
 * for a hook that runs after the element has left it.
 */
export const report = (
  error: unknown,
  element: Element,
  phase: ErrorPhase,
  event?: string,
  scope?: Scope,
) => {
  const handler = (scope ? scope.handler : findHandler(element)) ?? getConfig().onError;
  if (dev) tap?.error?.(error, { element, phase, event, handled: Boolean(handler) });
  if (!handler) throw error;
  handler(error, { element, phase, event });
};

/**
 * Runs `fn` and reports any error it throws.
 *
 * @template T - The result type of `fn`.
 * @param element - The element the call belongs to.
 * @param phase - Where `fn` is called from, for the report.
 * @param fn - The function to run.
 * @param scope - The handler the element had while it was in the document, see `report`.
 * @returns The result of `fn`, or `undefined` if it threw and the error was handled.
 */
export const guard = <T>(element: Element, phase: ErrorPhase, fn: () => T, scope?: Scope) => {
  try {
    return fn();
  } catch (error) {
    report(error, element, phase, undefined, scope);
    return undefined;
  }
};
