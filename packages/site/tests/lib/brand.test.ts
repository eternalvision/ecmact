import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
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
  it('draws the mark on a 64 unit grid and the lockup with the same height', () => {
    expect(brand.block).toBe('M0 0H64V64H0Z');
    expect(brand.height).toBe(64);
    expect(brand.lockupWidth).toBeGreaterThan(brand.wordOffset);
  });

  it('is the geometry of the favicon file, knocked out of a bronze block for each scheme', () => {
    const favicon = read('../../public/favicon.svg').toString();
    expect(favicon).toContain(`d="${brand.block} ${brand.glyph}"`);
    expect(favicon).toContain('fill-rule="evenodd"');
    expect(favicon).toContain(`fill:${brand.colors.bronzeLight}`);
    expect(favicon).toContain(`fill:${brand.colors.bronzeDark}`);
    expect(favicon).toContain('prefers-color-scheme:dark');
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
  const { pages, tabs, colors } = brand;

  it('gives the light lockup at least 3:1 on the light page of GitHub and npm', () => {
    [colors.bronzeLight, colors.textLight].forEach((color) =>
      expect(contrast(color, pages.light)).toBeGreaterThanOrEqual(3),
    );
  });

  it('gives the dark lockup at least 3:1 on the dark page of GitHub', () => {
    [colors.bronzeDark, colors.textDark].forEach((color) =>
      expect(contrast(color, pages.dark)).toBeGreaterThanOrEqual(3),
    );
  });

  it('gives the one-color lockup at the old address at least 3:1 on every page', () => {
    [pages.light, pages.dark].forEach((page) =>
      expect(contrast(colors.mono, page)).toBeGreaterThanOrEqual(3),
    );
  });

  it('shows the favicon on the light and the dark browser tab (R05)', () => {
    expect(contrast(colors.bronzeLight, tabs.light)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.bronzeDark, tabs.dark)).toBeGreaterThanOrEqual(3);
  });

  it('takes the colors from the tokens of the site, in the order of the style sheet', () => {
    const css = read('../../src/styles/site.css').toString();
    const values = (token: string) =>
      [...css.matchAll(new RegExp(`^\\s*--${token}:\\s*(#[0-9a-f]{6});`, 'gm'))].map((m) => m[1]);
    expect(values('bronze')).toEqual([colors.bronzeDark, colors.bronzeLight, colors.bronzeLight]);
    expect(values('text')).toEqual([colors.textDark, colors.textLight, colors.textLight]);
  });

  it('paints the mark of the header in bronze', () => {
    expect(read('../../src/styles/site.css').toString()).toMatch(
      /\.logo-mark\s*\{\s*fill:\s*var\(--bronze\);\s*\}/,
    );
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

  it('draws the block of the mark in the one color and the letters of the wordmark in the text color', () => {
    expect(pixel(`${publicDir}/ecmact-logo.png`, 4, 4)).toBe(colors.mono);
    expect(pixel(`${publicDir}/ecmact-mark.png`, 4, 4)).toBe(colors.mono);
    expect(pixel(`${publicDir}/ecmact-logo-light.png`, 4, 4)).toBe(colors.bronzeLight);
    expect(pixel(`${publicDir}/ecmact-logo-dark.png`, 4, 4)).toBe(colors.bronzeDark);
    expect(pixel('../../public/favicon.png', 4, 4)).toBe(colors.mono);
  });

  it('draws the stem of the letter M in the text color of the lockup', () => {
    // The first stem of M spans x 64..71 of 267 units wide at 4 units per unit, y 14..50 of 64.
    expect(pixel(`${publicDir}/ecmact-logo-light.png`, (82 + 67) * 4, 32 * 4)).toBe(
      colors.textLight,
    );
    expect(pixel(`${publicDir}/ecmact-logo-dark.png`, (82 + 67) * 4, 32 * 4)).toBe(colors.textDark);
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
      `img.shields.io/badge/website-docs%20and%20demos-${brand.colors.bronzeLight.slice(1)}`,
    );
  });
});

describe('the starter', () => {
  const template = '../../../create-ecmact/template/base';

  it('draws its mark from the same path data as the site, so the two cannot drift apart', () => {
    const logo = read(`${template}/src/components/logo.ts`)
      .toString()
      .replace(/'\s*\+\s*'/g, '');
    [brand.block, brand.glyph, brand.wordFill, brand.wordStroke].forEach((path) =>
      expect(logo).toContain(path.trim()),
    );
    expect(logo).toContain(`translate(${brand.wordOffset} 0)`);
    expect(logo).toContain(`d: \`\${brand.block} \${brand.glyph}\`, 'fill-rule': 'evenodd'`);
    expect(logo).toMatch(
      /word\.append\(\s*svg\('path', \{ d: brand\.wordFill \}\),\s*svg\('path', \{\s*d: brand\.wordStroke,\s*fill: 'none',\s*stroke: 'currentColor',/,
    );
    expect(logo).toContain(`'0 0 ${brand.lockupWidth} ${brand.height}'`);
    expect(logo).toContain(`'stroke-width': '${brand.strokeWidth}'`);
  });

  it('ships the mark as its favicon, rendered by npm run brand:images', () => {
    expect(pngSize(`${template}/public/favicon.png`)).toEqual([256, 256]);
    expect(read(`${template}/public/favicon.png`)).toEqual(read('../../public/favicon.png'));
  });
});

describe('public brand images', () => {
  it('keeps every address that README files, npm and the site already use', () => {
    expect(pngSize('../../public/ecmact-logo.png')).toEqual([1068, 256]);
    expect(pngSize('../../../../public/ecmact-logo.png')).toEqual([1068, 256]);
    expect(pngSize('../../../../public/ecmact-mark.png')).toEqual([256, 256]);
    expect(pngSize('../../../../public/ecmact.png')).toEqual([1200, 630]);
    expect(pngSize('../../public/favicon.png')).toEqual([256, 256]);
  });

  it('adds the light and the dark lockup beside the one-color lockup', () => {
    expect(pngSize('../../../../public/ecmact-logo-light.png')).toEqual([1068, 256]);
    expect(pngSize('../../../../public/ecmact-logo-dark.png')).toEqual([1068, 256]);
  });

  it('shares the lockup between the README image and the site', () => {
    expect(
      read('../../public/ecmact-logo.png').equals(read('../../../../public/ecmact-logo.png')),
    ).toBe(true);
  });

  it('keeps the lockup proportion that the logo component draws', () => {
    const [width, height] = pngSize('../../public/ecmact-logo.png');
    expect(Math.round((256 * brand.lockupWidth) / brand.height)).toBe(width);
    expect(height).toBe(256);
  });
});
