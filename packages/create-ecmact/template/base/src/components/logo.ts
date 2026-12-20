import { em } from 'ecmact';

const svgNamespace = 'http://www.w3.org/2000/svg';

/** The geometry of the ECMact mark (the signal fan) and wordmark, on a grid where the mark is 64 units tall. */
const brand = {
  bars: [
    { x: 8, y: 8, width: 12, height: 48, rx: 6 },
    { x: 8, y: 8, width: 32, height: 12, rx: 6, transform: 'rotate(-12 14 14)' },
    { x: 8, y: 26, width: 26, height: 12, rx: 6 },
    { x: 8, y: 44, width: 32, height: 12, rx: 6, transform: 'rotate(12 14 50)' },
  ],
  nodes: [
    { cx: 46, cy: 8, r: 6 },
    { cx: 46, cy: 56, r: 6 },
  ],
  ring: { cx: 44, cy: 32, r: 6 },
  wordFill:
    'M0 14H20V21H7V28.5H17V35.5H7V43H20V50H0Z ' +
    'M64 50V14H72L83.5 32L95 14H103V50H96V25.5L83.5 43.5L71 25.5V50Z ' +
    'M172 17H179V26H185V33H179V50H172V33H167V26H172Z ' +
    'M126 26H133V50H126Z',
  wordStroke:
    'M55.11 22.68A14.5 14.5 0 1 0 55.11 41.32 ' +
    'M129.5 38A8.5 8.5 0 1 1 112.5 38A8.5 8.5 0 1 1 129.5 38 ' +
    'M157.51 32.53A8.5 8.5 0 1 0 157.51 43.47',
} as const;

const logoCss = `
  :host {
    display: block;
  }
  svg {
    display: block;
    width: auto;
    height: 30px;
    color: var(--wordmark);
  }
  .mark {
    fill: var(--hot-text);
  }
  .ring {
    fill: none;
    stroke: var(--hot-text);
    stroke-width: 4.5;
  }
`;

/**
 * Makes an svg element.
 *
 * @param name - The tag name.
 * @param attributes - The attributes.
 * @returns The element.
 */
const svg = (name: string, attributes: Record<string, string>) => {
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });
  return element;
};

/**
 * Turns the numbers of a shape into svg attributes.
 *
 * @param shape - The shape.
 * @returns The attributes, all as strings.
 */
const toAttributes = (shape: Record<string, string | number>) =>
  Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, String(value)]));

/**
 * The ECMact logo: the signal fan mark in the hot bronze and the wordmark in its own color, drawn inline, so it
 * follows the light and the dark color scheme and needs no image file.
 *
 * @returns The logo component.
 */
export const Logo = () => {
  const root = svg('svg', {
    viewBox: '0 0 247 64',
    role: 'img',
    'aria-label': 'ECMact',
    fill: 'currentColor',
  });
  const fan = svg('g', { class: 'mark', transform: 'translate(-8 0)' });
  brand.bars.forEach((bar) => fan.append(svg('rect', toAttributes(bar))));
  brand.nodes.forEach((node) => fan.append(svg('circle', toAttributes(node))));
  fan.append(svg('circle', { ...toAttributes(brand.ring), class: 'ring' }));
  const word = svg('g', { transform: 'translate(62 0)' });
  word.append(
    svg('path', { d: brand.wordFill }),
    svg('path', {
      d: brand.wordStroke,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '7',
    }),
  );
  root.append(fan, word);
  return em.Logo({ css: logoCss }, root);
};
