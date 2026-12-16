import { pageDocument, pageReportError, type PageViewTransition } from '@em/utils/env';

/** The part of the document that makes a view transition. */
interface TransitionDocument {
  /**
   * Runs the callback inside a view transition.
   *
   * @param update - Changes the document; the browser calls it after the call returns.
   * @returns The transition.
   */
  startViewTransition(update: () => void): PageViewTransition;
}

/**
 * Tells whether the document of the page can make a view transition.
 *
 * @returns `true` where `document.startViewTransition` exists.
 */
export const transitionsAvailable = () =>
  typeof (pageDocument() as Partial<TransitionDocument> | undefined)?.startViewTransition ===
  'function';

/**
 * Runs a function and keeps the error it throws.
 *
 * @param step - The function.
 * @param errors - Where the error goes.
 */
const attempt = (step: () => void, errors: unknown[]) => {
  try {
    step();
  } catch (error) {
    errors.push(error);
  }
};

/**
 * Starts a view transition whose callback runs the steps and then the scroll. An error of a step does not stop
 * the others: the first one is reported to the page as an uncaught error after everything ran, so that it is not
 * lost in a rejected promise. Nothing waits for the animation, and the rejection of every promise of the
 * transition is handled.
 *
 * @param steps - Called inside the callback, returns the swaps to run.
 * @param after - Runs after the swaps, inside the callback: the scroll of the navigation.
 */
export const startTransition = (steps: () => readonly (() => void)[], after: () => void) => {
  const started = (pageDocument() as TransitionDocument).startViewTransition(() => {
    const errors: unknown[] = [];
    steps().forEach((step) => attempt(step, errors));
    attempt(after, errors);
    if (errors.length > 0) {
      const report = pageReportError();
      if (report) report(errors[0]);
      else
        queueMicrotask(() => {
          throw errors[0];
        });
    }
  });
  [started.updateCallbackDone, started.ready, started.finished].forEach((promise) => {
    promise.catch(() => undefined);
  });
};
