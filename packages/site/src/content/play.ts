import { encode, maxLinkLength } from '@play/share';
import type { Locale } from '@site/lib/i18n';

/** The address of the playground (PG7): the one place the site writes it. */
export const playOrigin = 'https://play.ecmact.dev';

/**
 * Whether the pages show the links to the playground. Off until US4.2 deploys it: the site is published on every
 * push to `main`, and `play.ecmact.dev` answers nothing before then (D219). US4.2 turns it on.
 */
export const playLinks = { enabled: false };

/**
 * Makes the link that opens an example of the playground (L02).
 *
 * @param id - The id of the example, as in `?example=`.
 * @param locale - The language of the page that shows the link.
 * @returns The address.
 */
export const exampleLink = (id: string, locale: Locale): string => {
  const url = new URL(playOrigin);
  url.searchParams.set('example', id);
  url.searchParams.set('lang', locale);
  return url.href;
};

/**
 * Makes the link that opens a piece of code in the playground (L01): the share link of format 1 with the language of
 * the page (PG16).
 *
 * @param code - The code of a block.
 * @param locale - The language of the page that shows the link.
 * @returns The address, or `undefined` when the code is too long for a link (S03) or cannot be compressed here.
 */
export const codeLink = async (code: string, locale: Locale): Promise<string | undefined> => {
  try {
    const url = new URL(playOrigin);
    url.searchParams.set('lang', locale);
    url.hash = `code=${await encode(code)}`;
    return url.href.length > maxLinkLength ? undefined : url.href;
  } catch {
    return undefined;
  }
};
