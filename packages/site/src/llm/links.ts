/** The address of the site that the reference links to. */
export const siteUrl = 'https://ecmact.dev';

/** The address under which the site serves the files of the reference. */
export const referenceUrl = `${siteUrl}/llm/`;

/**
 * Turns an address of the site into the one a Markdown file of the reference uses: a guide becomes its file, after
 * `base`, and any other path of the site becomes absolute. Other addresses stay as they are.
 *
 * @param href - The address as the guide writes it.
 * @param base - What stands before the file name: empty between files of `llm/`, `referenceUrl` elsewhere.
 * @returns The address.
 */
export const linkAddress = (href: string, base = ''): string => {
  if (!href.startsWith('/')) return href;
  const guide = /^\/docs\/([\w-]+)(#.*)?$/.exec(href);
  return guide ? `${base}${guide[1]}.md${guide[2] ?? ''}` : `${siteUrl}${href}`;
};

/**
 * Rewrites the links of a text with inline markup. Code spans are left alone.
 *
 * @param text - The text.
 * @param base - What stands before the name of a guide file.
 * @returns The text with the new addresses.
 */
export const linkText = (text: string, base = ''): string =>
  text
    .split(/(`[^`]*`)/)
    .map((part) =>
      part.startsWith('`')
        ? part
        : part.replace(/\]\(([^)\s]+)\)/g, (_, href: string) => `](${linkAddress(href, base)})`),
    )
    .join('');
