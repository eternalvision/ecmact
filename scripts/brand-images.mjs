import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { brand } from '../packages/site/src/lib/brand.ts';

/**
 * Renders the brand images from the geometry in `packages/site/src/lib/brand.ts`: the lockup, the mark, the social
 * card and the favicons (the site's and the starter's). Run it with `npm run brand:images` after the geometry changes.
 */
const root = fileURLToPath(new URL('..', import.meta.url));
const { colors } = brand;

/**
 * Draws the mark: a block of one color with the letters knocked out of it.
 *
 * @param {string} color - The color of the block.
 * @returns {string} The svg markup.
 */
const mark = (color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${brand.block} ${brand.glyph}" fill="${color}" fill-rule="evenodd"/></svg>`;

/**
 * Draws the lockup of the mark and the wordmark: the mark in one color and the wordmark in another.
 *
 * @param {string} markColor - The color of the mark.
 * @param {string} wordColor - The color of the wordmark.
 * @returns {string} The svg markup.
 */
const lockup = (markColor, wordColor) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${brand.lockupWidth} ${brand.height}"><path d="${brand.block} ${brand.glyph}" fill="${markColor}" fill-rule="evenodd"/><g transform="translate(${brand.wordOffset} 0)" fill="${wordColor}"><path d="${brand.wordFill}"/><path d="${brand.wordStroke}" fill="none" stroke="${wordColor}" stroke-width="${brand.strokeWidth}"/></g></svg>`;

writeFileSync(
  `${root}packages/site/public/favicon.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>path{fill:${colors.bronzeLight}}@media (prefers-color-scheme:dark){path{fill:${colors.bronzeDark}}}</style><path d="${brand.block} ${brand.glyph}" fill-rule="evenodd"/></svg>\n`,
);

const browser = await chromium.launch();
/**
 * Renders svg markup to a PNG with the size of the viewport.
 *
 * @param {string} svg - The markup.
 * @param {number} width - The width in pixels.
 * @param {number} height - The height in pixels.
 * @param {string} file - The path of the PNG, relative to the repository.
 * @param {string} [background] - An opaque background; without it the image is transparent.
 */
const render = async (svg, width, height, file, background) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(
    `<style>html,body{margin:0;background:${background ?? 'transparent'}}svg{display:block;width:${width}px;height:${height}px}</style>${svg}`,
  );
  await page.screenshot({ path: `${root}${file}`, omitBackground: !background });
  await page.close();
};

const height = 256;
const width = Math.round((height * brand.lockupWidth) / brand.height);
for (const dir of ['public', 'packages/site/public'])
  await render(lockup(colors.mono, colors.mono), width, height, `${dir}/ecmact-logo.png`);
await render(
  lockup(colors.bronzeLight, colors.textLight),
  width,
  height,
  'public/ecmact-logo-light.png',
);
await render(
  lockup(colors.bronzeDark, colors.textDark),
  width,
  height,
  'public/ecmact-logo-dark.png',
);
await render(mark(colors.mono), 256, 256, 'public/ecmact-mark.png');
await render(mark(colors.mono), 256, 256, 'packages/site/public/favicon.png');
await render(
  mark(colors.mono),
  256,
  256,
  'packages/create-ecmact/template/base/public/favicon.png',
);
await render(
  `<div style="width:1024px;height:1024px;display:grid;place-items:center;background:${colors.ink}"><div style="width:800px">${lockup(colors.bronzeDark, colors.textDark)}</div></div>`.replace(
    '<svg ',
    '<svg style="width:800px;height:auto" ',
  ),
  1024,
  1024,
  'public/ecmact.png',
  colors.ink,
);
await browser.close();
