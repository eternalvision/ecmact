/**
 * Removes the slashes at the end of a path. A loop instead of a regular expression, which a long run of slashes
 * followed by another character could make slow.
 *
 * @param path - The path.
 * @returns The path without trailing slashes.
 */
export const trimSlashes = (path: string) => {
  let end = path.length;
  while (end > 0 && path[end - 1] === '/') end--;
  return path.slice(0, end);
};

/**
 * Reads the base path the site is served from, without a trailing slash: empty on the site at the root of its domain.
 *
 * @returns The base path.
 */
export const basePath = () => trimSlashes(import.meta.env.BASE_URL);

/**
 * Turns an app path into the URL that the browser needs, with the base in front.
 *
 * @param path - A path inside the site, starting with a slash.
 * @returns The path with the base.
 */
export const withBase = (path: string) => `${basePath()}${path}`;

/** The route that shows the starter in a page of the site; the header link points to it and opens the dialog. */
export const starterRoute = '/starter-preview';

/**
 * Gives the address of a part of the project that has a Worker of its own: the full address that the build of the
 * site was given in `configured` (a production build), or the path under the base of the site, which the dev server
 * answers.
 *
 * @param configured - The address from the environment of the build, if any, ending in a slash.
 * @param path - The path under the base, ending in a slash.
 * @returns The address.
 */
export const partAddress = (configured: unknown, path: string) =>
  typeof configured === 'string' && configured !== '' ? configured : withBase(path);

/**
 * Gives the address of the host pages: `hosts.ecmact.dev` in a production build, ending in a slash.
 *
 * @returns The address.
 */
export const hostsBase = () => partAddress(import.meta.env.VITE_HOSTS_URL, '/hosts/');

/**
 * Gives the address of the clip that the gallery instance of `audio-clip` plays: a copy that the site serves itself,
 * from the CC0-1.0 repository `mdn/interactive-examples` (`media/cc0-audio/t-rex-roar.mp3`).
 *
 * @returns The path with the base.
 */
export const galleryClip = () => withBase('/audio/t-rex-roar.mp3');

/**
 * Tells whether an address belongs to another origin than the page, so that the page cannot read what it shows.
 *
 * @param address - An absolute address or a path.
 * @returns `true` for another origin.
 */
export const isOtherOrigin = (address: string) =>
  new URL(address, window.location.href).origin !== window.location.origin;
