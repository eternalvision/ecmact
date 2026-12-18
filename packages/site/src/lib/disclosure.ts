/**
 * Keeps a `details` element open while a media query matches and closed while it does not, now and whenever the width
 * crosses the limit. While it is open for good its summary leaves the tab order, so a keyboard user does not stop on
 * a control that cannot close anything, and a click on it does not close the element. Stops listening when the element has left the page.
 *
 * @param element - The details element.
 * @param query - The media query under which the element stays open.
 */
export const openWhen = (element: HTMLDetailsElement, query: string) => {
  const media = window.matchMedia(query);
  /**
   * Opens or closes the element for the current width.
   */
  const apply = () => {
    element.toggleAttribute('open', media.matches);
    const summary = element.querySelector('summary');
    if (media.matches) summary?.setAttribute('tabindex', '-1');
    else summary?.removeAttribute('tabindex');
  };
  /**
   * Follows the width, or stops when the element is gone.
   */
  const onChange = () => {
    if (element.isConnected) apply();
    else media.removeEventListener('change', onChange);
  };
  element.querySelector('summary')?.addEventListener('click', (event) => {
    if (media.matches) event.preventDefault();
  });
  apply();
  media.addEventListener('change', onChange);
};
