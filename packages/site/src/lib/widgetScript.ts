import { partAddress } from '@site/lib/paths';

/**
 * Gives the address of the public script of the widgets: `embed.ecmact.dev` in a production build, the path under the
 * base of the site on the dev server.
 *
 * @returns The address.
 */
export const widgetScriptAddress = () =>
  `${partAddress(import.meta.env.VITE_EMBED_URL, '/embed/')}ecmact-widgets.js`;

/**
 * Adds the public script of the widgets to the document as one classic `script` element (PL16). Calling it again, as
 * each entry of a deck route does, adds nothing while the element is in the document.
 */
export const loadWidgetScript = () => {
  const address = widgetScriptAddress();
  const present = [...document.querySelectorAll('script')].some(
    (element) => element.getAttribute('src') === address,
  );
  if (present) return;
  const element = document.createElement('script');
  element.setAttribute('src', address);
  document.head.append(element);
};
