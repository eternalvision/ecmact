import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { messages } from '@site/content/messages';
import { brand } from '@site/lib/brand';

const read = (path: string) => readFileSync(resolve(import.meta.dirname, path));

/**
 * Reads the size of a PNG file from its header.
 *
 * @param path - The path of the file, relative to this test.
 * @returns The width and the height.
 */
const pngSize = (path: string) => {
  const bytes = read(path);
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

describe('brand geometry', () => {
  it('draws the signal fan on a 64 unit grid and the lockup with the same height', () => {
    expect(brand.bars).toHaveLength(4);
    expect(brand.nodes).toHaveLength(2);
    expect(brand.height).toBe(64);
    expect(brand.lockupWidth).toBeGreaterThan(brand.wordOffset);
  });

  it('is the signal fan of the design study, to the unit', () => {
    // Taken from `docs/sessions/19122026-WidgetSet/canvas/Logo.dc.html`, the panel "recommended - signal fan".
    expect({ bars: brand.bars, nodes: brand.nodes, ring: brand.ring }).toEqual({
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
    });
    expect(brand.colors.tile).toBe('#745f44');
    expect(brand.colors.tileMark).toBe('#fff8ee');
  });

  it('thickens the ring as the mark gets smaller, by the sizes of the study (64, 30, 24, 16)', () => {
    expect(brand.ringStroke).toEqual({ large: 3.5, starter: 4.5, header: 5, tile: 6 });
  });

  it('keeps the mark inside its grid, nodes and ring included', () => {
    expect(brand.markLeft).toBe(Math.min(...brand.bars.map((bar) => bar.x)));
    expect(brand.markRight).toBe(Math.max(...brand.nodes.map((node) => node.cx + node.r)));
    brand.nodes.forEach((node) => {
      expect(node.cy - node.r).toBeGreaterThanOrEqual(0);
      expect(node.cy + node.r).toBeLessThanOrEqual(64);
    });
  });

  it('puts the wordmark one gap after the mark and ends the lockup after the wordmark', () => {
    expect(brand.wordOffset).toBe(brand.markRight - brand.markLeft + 18);
    expect(brand.lockupWidth).toBe(brand.wordOffset + 185);
  });

  it('is the geometry of the favicon file: the mark in cream on a rounded bronze tile in every scheme', () => {
    const favicon = read('../../public/favicon.svg').toString();
    brand.bars.forEach((bar) => expect(favicon).toContain(`<rect x="${bar.x}" y="${bar.y}"`));
    brand.nodes.forEach((node) =>
      expect(favicon).toContain(`<circle cx="${node.cx}" cy="${node.cy}"`),
    );
    expect(favicon).toContain(`stroke-width="${brand.ringStroke.tile}"`);
    expect(favicon).toContain(`rx="${64 * brand.tileRadius}"`);
    expect(favicon).toContain(`fill="${brand.colors.tile}"`);
    expect(favicon).toContain(`fill="${brand.colors.tileMark}"`);
    expect(favicon).not.toContain('prefers-color-scheme');
  });
});

/**
 * Computes the relative luminance of a color of the form `#rrggbb`.
 *
 * @param hex - The color.
 * @returns The luminance, from 0 to 1.
 */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

/**
 * Computes the contrast ratio of two colors.
 *
 * @param a - The first color.
 * @param b - The second color.
 * @returns The ratio, from 1 to 21.
 */
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

describe('the colors of the README images (R03)', () => {
  const { pages, colors } = brand;

  it('gives the light lockup at least 3:1 on the light page of GitHub and npm', () => {
    [colors.markLight, colors.wordLight].forEach((color) =>
      expect(contrast(color, pages.light)).toBeGreaterThanOrEqual(3),
    );
  });

  it('gives the dark lockup at least 3:1 on the dark page of GitHub', () => {
    [colors.markDark, colors.wordDark].forEach((color) =>
      expect(contrast(color, pages.dark)).toBeGreaterThanOrEqual(3),
    );
  });

  it('gives the one-color lockup at the old address at least 3:1 on every page', () => {
    [pages.light, pages.dark].forEach((page) =>
      expect(contrast(colors.mono, page)).toBeGreaterThanOrEqual(3),
    );
  });

  it('shows the cream mark on the bronze tile of the favicon with at least 3:1 (R05)', () => {
    expect(contrast(colors.tileMark, colors.tile)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.tileMark, colors.tile)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.tileMark, brand.tabs.dark)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.tile, brand.tabs.light)).toBeGreaterThanOrEqual(3);
  });

  it('takes the colors from the tokens of the site, in the order of the style sheet', () => {
    const css = read('../../src/styles/site.css').toString();
    const values = (token: string) =>
      [...css.matchAll(new RegExp(`^\\s*--${token}:\\s*(#[0-9a-f]{6});`, 'gm'))].map((m) => m[1]);
    expect(values('hot-text')).toEqual([colors.markDark, colors.markLight, colors.markLight]);
    expect(values('wordmark')).toEqual([colors.wordDark, colors.wordLight, colors.wordLight]);
  });

  it('paints the mark of the header in the hot bronze and the wordmark in its own color', () => {
    const css = read('../../src/styles/site.css').toString();
    expect(css).toMatch(/\.logo-mark\s*\{\s*fill:\s*var\(--hot-text\);\s*\}/);
    expect(css).toMatch(/\.logo\s*\{[^}]*color:\s*var\(--wordmark\);/);
  });

  it('animates a node only inside the no-preference block, from a hover or a focus on the logo (D130)', () => {
    const css = read('../../src/styles/site.css')
      .toString()
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = [...css.matchAll(/@media ([^{]*)\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)];
    const inside = new Set<string>();
    blocks.forEach(([, query, body]) => {
      if (!body?.includes('.logo-node')) return;
      expect(query).toMatch(/^\(prefers-reduced-motion: no-preference\)( and \(hover: hover\))? $/);
      [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].forEach(([, selector, rule]) => {
        const hover = (query ?? '').includes('hover: hover');
        expect(selector?.trim().startsWith(hover ? '.logo:hover ' : '.logo:focus-visible ')).toBe(
          true,
        );
        expect(selector).toContain('.logo-node');
        inside.add(`${selector?.trim()}|${rule?.trim()}`);
      });
    });
    // Outside every media block no rule of a node animates, and no rule of the logo does.
    const outside = css.replace(/@media [^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    [...outside.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector]) => /\.logo/.test(selector ?? ''))
      .forEach(([, selector, rule]) => expect(rule, selector).not.toMatch(/animation/));
    for (const from of ['.logo:focus-visible', '.logo:hover']) {
      expect(inside).toContain(`${from} .logo-node|animation: pulse 2.4s ease-in-out infinite;`);
      expect(inside).toContain(`${from} .logo-node[data-pulse='1']|animation-delay: 0.3s;`);
      expect(inside).toContain(`${from} .logo-node[data-pulse='2']|animation-delay: 0.6s;`);
    }
    expect(inside.size).toBe(6);
  });
});

/**
 * Reads the color of one pixel of a PNG file.
 *
 * @param path - The path of the file, relative to this test.
 * @param x - The column.
 * @param y - The row.
 * @returns The color as `#rrggbb`.
 */
const pixel = (path: string, x: number, y: number) => {
  const png = PNG.sync.read(read(path));
  const at = (y * png.width + x) * 4;
  return `#${[0, 1, 2].map((i) => (png.data[at + i] ?? 0).toString(16).padStart(2, '0')).join('')}`;
};

describe('the rendered images carry the colors of brand.ts', () => {
  const { colors } = brand;
  const publicDir = '../../../../public';

  it('draws the spine of the mark in the one color, the light color and the dark color', () => {
    // The spine spans x 8..20 of the grid and the lockup shifts it left by 8, at 4 pixels per unit; its middle is y 32.
    const spine = [(14 - brand.markLeft) * 4, 128] as const;
    expect(pixel(`${publicDir}/ecmact-logo.png`, ...spine)).toBe(colors.mono);
    expect(pixel(`${publicDir}/ecmact-mark.png`, 14 * 4, 128)).toBe(colors.mono);
    expect(pixel(`${publicDir}/ecmact-logo-light.png`, ...spine)).toBe(colors.markLight);
    expect(pixel(`${publicDir}/ecmact-logo-dark.png`, ...spine)).toBe(colors.markDark);
  });

  it('draws the favicon as a bronze tile with the cream spine and transparent corners', () => {
    expect(pixel('../../public/favicon.png', 128, 8)).toBe(colors.tile);
    expect(pixel('../../public/favicon.png', 88, 128)).toBe(colors.tileMark);
    const png = PNG.sync.read(read('../../public/favicon.png'));
    expect(png.data[3]).toBe(0);
  });

  it('draws the stem of the letter M in the text color of the lockup', () => {
    // The first stem of M spans x 64..71 of the word at 4 units per unit, y 14..50 of 64.
    expect(pixel(`${publicDir}/ecmact-logo-light.png`, (brand.wordOffset + 67) * 4, 32 * 4)).toBe(
      colors.wordLight,
    );
    expect(pixel(`${publicDir}/ecmact-logo-dark.png`, (brand.wordOffset + 67) * 4, 32 * 4)).toBe(
      colors.wordDark,
    );
  });
});

describe('the README head (R01, R04; the anchors are held by the docs index test)', () => {
  const readme = read('../../../../README.md').toString();
  const base = 'https://raw.githubusercontent.com/eternalvision/ecmact/main/public';

  it('is a picture with a dark and a light lockup and the one-color lockup as the fallback', () => {
    expect(readme).toContain(
      `<source media="(prefers-color-scheme: dark)" srcset="${base}/ecmact-logo-dark.png" />`,
    );
    expect(readme).toContain(
      `<source media="(prefers-color-scheme: light)" srcset="${base}/ecmact-logo-light.png" />`,
    );
    expect(readme).toContain(`<img src="${base}/ecmact-logo.png" alt="ECMact" width="360" />`);
  });

  it('colors the website badge in the bronze of the light scheme', () => {
    expect(readme).toContain(
      `img.shields.io/badge/website-docs%20and%20demos-${brand.colors.markLight.slice(1)}`,
    );
  });
});

describe('the starter', () => {
  const template = '../../../create-ecmact/template/base';

  it('draws its mark from the same shapes as the site, so the two cannot drift apart', () => {
    const logo = read(`${template}/src/components/logo.ts`)
      .toString()
      .replace(/'\s*\+\s*'/g, '');
    const literal = (shape: Record<string, string | number>) =>
      Object.entries(shape)
        .map(([key, value]) => `${key}: ${typeof value === 'string' ? `'${value}'` : value}`)
        .join(', ');
    [...brand.bars, ...brand.nodes, brand.ring].forEach((shape) =>
      expect(logo).toContain(`{ ${literal(shape)} }`),
    );
    [brand.wordFill, brand.wordStroke].forEach((path) => expect(logo).toContain(path.trim()));
    expect(logo).toContain(`translate(${-brand.markLeft} 0)`);
    expect(logo).toContain(`translate(${brand.wordOffset} 0)`);
    expect(logo).toContain(`'0 0 ${brand.lockupWidth} ${brand.height}'`);
    expect(logo).toContain(`'stroke-width': '${brand.strokeWidth}'`);
    expect(logo).toContain(`stroke-width: ${brand.ringStroke.starter};`);
    expect(logo).toContain('fill: var(--hot-text);');
    expect(logo).toContain('color: var(--wordmark);');
  });

  it('defines its wordmark color in both schemes, like the site', () => {
    const css = read(`${template}/src/styles.css`).toString();
    const values = [...css.matchAll(/--wordmark:\s*(#[0-9a-f]{6});/g)].map((m) => m[1]);
    expect(values).toEqual([brand.colors.wordDark, brand.colors.wordLight]);
  });

  it('ships the app icon as its favicon, rendered by npm run brand:images', () => {
    expect(pngSize(`${template}/public/favicon.png`)).toEqual([256, 256]);
    expect(read(`${template}/public/favicon.png`)).toEqual(read('../../public/favicon.png'));
  });
});

describe('public brand images', () => {
  it('keeps every address that README files, npm and the site already use', () => {
    expect(pngSize('../../public/ecmact-logo.png')).toEqual([988, 256]);
    expect(pngSize('../../../../public/ecmact-logo.png')).toEqual([988, 256]);
    expect(pngSize('../../../../public/ecmact-mark.png')).toEqual([256, 256]);
    expect(pngSize('../../../../public/ecmact.png')).toEqual([1200, 630]);
    expect(pngSize('../../public/favicon.png')).toEqual([256, 256]);
  });

  it('adds the light and the dark lockup beside the one-color lockup', () => {
    expect(pngSize('../../../../public/ecmact-logo-light.png')).toEqual([988, 256]);
    expect(pngSize('../../../../public/ecmact-logo-dark.png')).toEqual([988, 256]);
  });

  it('shares the lockup between the README image and the site', () => {
    expect(
      read('../../public/ecmact-logo.png').equals(read('../../../../public/ecmact-logo.png')),
    ).toBe(true);
  });

  it('serves the social card of the repository from the site', () => {
    expect(read('../../public/ecmact.png').equals(read('../../../../public/ecmact.png'))).toBe(
      true,
    );
  });

  it('names the social card, its size and its text in the head of the site', () => {
    const head = read('../../index.html').toString();
    const [width, height] = pngSize('../../public/ecmact.png');
    [
      `<meta property="og:image" content="https://ecmact.dev/ecmact.png" />`,
      `<meta property="og:image:width" content="${width}" />`,
      `<meta property="og:image:height" content="${height}" />`,
      `<meta property="og:image:alt" content="ECMact: ${messages.en.home.heroTitle}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    ].forEach((tag) => expect(head).toContain(tag));
    expect(read('../../../../scripts/brand-images.mjs').toString()).toContain(
      `<h4>${messages.en.home.heroTitle}</h4>`,
    );
  });

  it('keeps the lockup proportion that the logo component draws', () => {
    const [width, height] = pngSize('../../public/ecmact-logo.png');
    expect(Math.round((256 * brand.lockupWidth) / brand.height)).toBe(width);
    expect(height).toBe(256);
  });
});
