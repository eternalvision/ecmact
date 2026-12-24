/** Runs work of the tools so that no error of it reaches the application. */
export type Guard = (work: () => void) => void;

/**
 * Makes the guard of one agent: an error inside the tools is logged once, and never goes further (E07).
 *
 * @returns The guard.
 */
export const createGuard = (): Guard => {
  let warned = false;
  return (work) => {
    try {
      work();
    } catch (error) {
      if (warned) return;
      warned = true;
      try {
        console.warn('ecmact-devtools: something failed inside the dev tools', error);
      } catch {
        // the page took the console away: there is nobody left to tell
      }
    }
  };
};
