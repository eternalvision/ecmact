/**
 * Turns a heading into an id for an anchor: lower case, words joined with dashes, nothing else.
 *
 * @param text - The heading text.
 * @returns The id.
 */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
