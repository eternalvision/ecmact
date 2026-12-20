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

/**
 * Draws the lockup: the mark in `--hot-text` (the class `logo-mark`) and the wordmark in `--wordmark` (the link color),
 * so that both follow the theme. The mark is shifted left so that its spine sits flush with the left edge.
 *
 * @returns The svg element, hidden from assistive technology.
 */
export const lockup = () => {
  const root = svg('svg', {
    class: 'logo-art',
    viewBox: `0 0 ${brand.lockupWidth} ${brand.height}`,
    width: String(brand.lockupWidth),
    height: String(brand.height),
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const word = svg('g', { transform: `translate(${brand.wordOffset} 0)` });
  word.append(
    svg('path', { d: brand.wordFill }),
    svg('path', {
      d: brand.wordStroke,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': String(brand.strokeWidth),
    }),
  );
  const shape = mark();
  shape.setAttribute('transform', `translate(${-brand.markLeft} 0)`);
  root.append(shape, word);
  return root;
};

/**
 * The logo as a link to the home page. The drawing is inline markup, not an image file, and the link is named by its label.
 *
 * @param router - The router.
 * @returns The anchor.
 */
export const Logo = (router: Router) =>
  router.link({ to: '/', class: 'logo', 'aria-label': text().chrome.home }, lockup());
