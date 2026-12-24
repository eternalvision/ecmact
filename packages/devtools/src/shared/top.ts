/**
 * Runs the work of a script of the overlay in the top window only: a frame gets no tools.
 *
 * @param run - What the script does.
 */
export const atTop = (run: () => void): void => {
  if (window === window.top) run();
};
