import { em } from 'ecmact';

const svgNamespace = 'http://www.w3.org/2000/svg';

/** The geometry of the ECMact mark and wordmark, on a grid where the mark is 64 units tall. */
const brand = {
  block: 'M0 0H64V64H0Z',
  glyph: 'M10 10H25V19H19V45H25V54H10Z M35 10H54V19H44V27.5H51V36.5H44V45H54V54H35Z',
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
    color: var(--hot-text);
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
 * The ECMact logo: the mark and the wordmark, drawn inline in the text color, so it follows the light and
 * the dark color scheme and needs no image file.
 *
 * @returns The logo component.
 */
export const Logo = () => {
  const root = svg('svg', {
    viewBox: '0 0 267 64',
    role: 'img',
    'aria-label': 'ECMact',
    fill: 'currentColor',
  });
  const word = svg('g', { transform: 'translate(82 0)' });
  word.append(
    svg('path', { d: brand.wordFill }),
    svg('path', {
      d: brand.wordStroke,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '7',
    }),
  );
  root.append(svg('path', { d: `${brand.block} ${brand.glyph}`, 'fill-rule': 'evenodd' }), word);
  return em.Logo({ css: logoCss }, root);
};
