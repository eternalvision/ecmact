/** The namespace of SVG, which the factories of ECMact do not reach. */
const namespace = 'http://www.w3.org/2000/svg';

/** One shape of a drawing: its tag, its attributes and what it holds. */
type Shape = [tag: string, attributes: Record<string, string | number>, children?: Shape[]];

/**
 * Builds one shape, without any markup text, so it runs under Trusted Types (G11).
 *
 * @param shape - The tag, the attributes and the children.
 * @returns The element.
 */
const draw = ([tag, attributes, children = []]: Shape): SVGElement => {
  const element = document.createElementNS(namespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children.map(draw));
  return element;
};

/**
 * A drawing that screen readers skip.
 *
 * @param viewBox - The coordinates.
 * @param size - The width and height in pixels.
 * @param attributes - More attributes of the `svg`.
 * @param children - The shapes.
 * @returns The `svg`.
 */
export const icon = (
  viewBox: string,
  size: number,
  attributes: Record<string, string | number>,
  children: Shape[],
): SVGElement =>
  draw([
    'svg',
    { viewBox, width: size, height: size, 'aria-hidden': 'true', ...attributes },
    children,
  ]);

/**
 * A bar of the mark, a rounded rectangle 12 high.
 *
 * @param y - Its top.
 * @param width - Its width.
 * @param turn - The rotation about a point, if any.
 * @returns The shape.
 */
const bar = (y: number, width: number, turn?: string): Shape => [
  'rect',
  { x: 8, y, width, height: 12, rx: 6, ...(turn ? { transform: turn } : {}) },
];

/**
 * The mark of ECMact, as the board draws it on the button.
 *
 * @returns The drawing.
 */
export const mark = (): SVGElement =>
  icon('0 0 64 64', 22, {}, [
    [
      'g',
      { fill: '#c6ad88' },
      [
        ['rect', { x: 8, y: 8, width: 12, height: 48, rx: 6 }],
        bar(8, 32, 'rotate(-12 14 14)'),
        bar(26, 26),
        bar(44, 32, 'rotate(12 14 50)'),
        ['circle', { cx: 46, cy: 8, r: 6 }],
        ['circle', { cx: 46, cy: 56, r: 6 }],
      ],
    ],
    ['circle', { cx: 44, cy: 32, r: 6, fill: 'none', stroke: '#c6ad88', 'stroke-width': 5 }],
  ]);

/**
 * The triangle of an error, the one glyph for it everywhere (B2).
 *
 * @param fill - Its colour: the dark of the badge of the indicator, unless another is asked.
 * @returns The drawing.
 */
export const triangle = (fill = '#1a120a'): SVGElement =>
  icon('0 0 24 24', 9, {}, [['path', { d: 'M12 2l11 20H1z', fill }]]);

/**
 * The arrow of an update in flight, which turns by the class `spin`.
 *
 * @returns The drawing.
 */
export const arrow = (): SVGElement =>
  icon(
    '0 0 24 24',
    11,
    {
      class: 'spin',
      fill: 'none',
      stroke: '#0d0b09',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    },
    [['path', { d: 'M21 12a9 9 0 1 1-3-6.7' }]],
  );
