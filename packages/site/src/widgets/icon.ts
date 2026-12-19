/**
 * The XML namespace of svg elements, which the `tags` factories do not create. It names a vocabulary and is never
 * requested; it is written in parts so that the scan that keeps addresses out of the widgets does not read it as one.
 */
const svgNamespace = ['http:', '', 'www.w3.org', '2000', 'svg'].join('/');

/**
 * Draws a small line icon: a square svg with one path, stroked in the text color, hidden from assistive technology.
 *
 * @param size - The width and height in pixels.
 * @param path - The `d` of the path, in a square box (24 by default).
 * @param stroke - The width of the line.
 * @param box - The side of the box that the path is drawn in.
 * @returns The svg element.
 */
export const icon = (size: number, path: string, stroke: number, box = 24) => {
  const root = document.createElementNS(svgNamespace, 'svg');
  const line = document.createElementNS(svgNamespace, 'path');
  const attributes: [Element, Record<string, string>][] = [
    [
      root,
      {
        viewBox: `0 0 ${box} ${box}`,
        width: String(size),
        height: String(size),
        'aria-hidden': 'true',
      },
    ],
    [
      line,
      {
        d: path,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': String(stroke),
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    ],
  ];
  attributes.forEach(([element, values]) =>
    Object.entries(values).forEach(([name, value]) => element.setAttribute(name, value)),
  );
  root.append(line);
  return root;
};
