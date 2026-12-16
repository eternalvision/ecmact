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

/**
 * Draws a 24 by 24 stroke icon from path data. The path data is trusted: it comes from this package.
 *
 * @param paths - The `d` attributes of the paths.
 * @returns The svg element.
 */
export const icon = (paths: readonly string[]) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  paths.forEach((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  });
  return svg;
};

/** Outline icons for common actions and destinations in the site interface. */
export const siteIcons = {
  book: [
    'M3 5a2 2 0 0 1 2-2h6a3 3 0 0 1 3 3v15a3 3 0 0 0-3-3H5a2 2 0 0 0-2 2z',
    'M14 6a3 3 0 0 1 3-3h4v15h-4a3 3 0 0 0-3 3',
  ],
  code: ['m8 6-6 6 6 6', 'm16 6 6 6-6 6', 'm14 4-4 16'],
  box: ['m12 3 9 5v8l-9 5-9-5V8z', 'm3 8 9 5 9-5', 'M12 13v8'],
  bolt: ['m13 2-9 12h7l-1 8 10-12h-7z'],
  branch: ['M6 4v16', 'M18 5v3a5 5 0 0 1-5 5H6', 'M16 5h4M4 4h4M4 20h4'],
  arrow: ['M4 12h15', 'm13 6 6 6-6 6'],
  external: ['M13 5h6v6', 'm19 5-8 8', 'M9 5H5v14h14v-4'],
  copy: ['M9 9h11v11H9z', 'M15 5V4H4v11h1'],
  play: ['m8 5 12 7-12 7z'],
  layers: ['m12 3 9 5-9 5-9-5z', 'm3 12 9 5 9-5', 'm3 16 9 5 9-5'],
  list: ['M8 6h12M8 12h12M8 18h12', 'M4 6h.01M4 12h.01M4 18h.01'],
  globe: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    'M3 12h18',
    'M12 3c-4 4-4 14 0 18 4-4 4-14 0-18Z',
  ],
} as const;
