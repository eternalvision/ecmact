import type { Router } from 'ecmact';
import { text } from '@site/content/messages';
import { brand } from '@site/lib/brand';

const svgNamespace = 'http://www.w3.org/2000/svg';

/**
 * Makes an svg element.
 *
 * @param name - The tag name.
 * @param attributes - The attributes.
 * @returns The element.
 */
export const svg = (name: string, attributes: Record<string, string>) => {
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
};

/**
 * Turns the numbers of a shape into svg attributes.
 *
 * @param shape - The shape, as it is kept in `brand.ts`.
 * @returns The attributes, all as strings.
 */
const toAttributes = (shape: Record<string, string | number>) =>
  Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, String(value)]));

/**
 * Draws one node of the mark.
 *
 * @param shape - The circle, as it is kept in `brand.ts`.
 * @param pulse - The place of the node in the order of the pulse, from 0.
 * @param extra - More attributes.
 * @returns The circle element.
 */
const node = (
  shape: Record<string, string | number>,
  pulse: number,
  extra: Record<string, string> = {},
) =>
  svg('circle', {
    ...toAttributes(shape),
    class: 'logo-node',
    'data-pulse': String(pulse),
    ...extra,
  });

/**
 * Draws the mark, the signal fan: the spine and the three arms, the two filled nodes and the ring. The three nodes carry
 * the class `logo-node` and their place in the order of the pulse in `data-pulse`; the style sheet pulses them in turn.
 *
 * @returns The group of the mark, drawn on a grid where it is 64 units tall and starts at `brand.markLeft`.
 */
const mark = () => {
  const group = svg('g', { class: 'logo-mark' });
  brand.bars.forEach((bar) => group.append(svg('rect', toAttributes(bar))));
  group.append(
    ...brand.nodes.map((shape, at) => node(shape, 2 - at)),
    node(brand.ring, 0, { fill: 'none', 'stroke-width': String(brand.ringStroke.header) }),
  );
  return group;
};

/** The width of the mark alone on its grid: from its left edge to the right edge of its two filled nodes. */
const markWidth = 44;

/**
 * Draws the mark alone, without the wordmark, in `--hot-text` (the class `logo-mark`).
 *
 * @returns The svg element, hidden from assistive technology.
 */
export const markArt = () => {
  const root = svg('svg', {
    class: 'logo-art',
    viewBox: `${brand.markLeft} 0 ${markWidth} ${brand.height}`,
    width: String(markWidth),
    height: String(brand.height),
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(mark());
  return root;
};

/**
 * The mark as a link to the home page. The drawing is inline markup, not an image file, and the link is named by its label.
 *
 * @param router - The router.
 * @returns The anchor.
 */
export const Logo = (router: Router) =>
  router.link({ to: '/', class: 'logo', 'aria-label': text().chrome.home }, markArt());
