import { em } from 'ecmact';

/**
 * Makes an empty, hidden element that runs a function while it is in the document and the function that it returns
 * when it leaves, so a listener on the window or on a media query goes with the part of the page that needs it.
 *
 * @param start - Starts to listen and returns the function that stops.
 * @returns The element, to put in the part of the page that needs the listener.
 */
export const whileConnected = (start: () => () => void) =>
  em.SiteListener({ shadow: false, hidden: true, mounted: start });
