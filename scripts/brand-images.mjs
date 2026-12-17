import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { brand } from '../packages/site/src/lib/brand.ts';

/**
 * Renders the brand images from the geometry and the colors in `packages/site/src/lib/brand.ts`: the three lockups
 * (one color, light, dark), the mark, the social card and the favicons (the site's and the starter's). Run it with
 * `npm run brand:images` after the geometry or the colors change; a second run changes no file.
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

/**
 * Renders the social image as drawn on the sheet of W12 (`screens-1.html`, `.og`): a card of 600 x 315 units drawn at
 * twice the size, with the molten light of the cast panel behind the lockup, the heading and the install line.
 */
const font = readFileSync(`${root}packages/site/public/fonts/geist-latin.woff2`).toString('base64');
const card = await browser.newPage({ viewport: { width: 600, height: 315 }, deviceScaleFactor: 2 });
await card.setContent(
  `<style>
@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format('woff2')}
html,body{margin:0}
.og{width:600px;height:315px;position:relative;overflow:hidden;background:#0b0806;color:${colors.cardText};display:grid;align-content:center;padding:0 44px;box-sizing:border-box;isolation:isolate;font-family:Geist,sans-serif}
.melt{position:absolute;inset:-20%;z-index:-1;filter:blur(60px) saturate(1.1)}
.melt i{position:absolute;border-radius:50%;mix-blend-mode:screen}
.melt i:nth-child(1){width:60%;height:70%;left:5%;top:30%;background:radial-gradient(#b0651f,transparent 65%)}
.melt i:nth-child(2){width:45%;height:55%;left:48%;top:5%;background:radial-gradient(#f2b66b,transparent 60%);opacity:.5}
.melt i:nth-child(3){width:55%;height:60%;left:40%;top:50%;background:radial-gradient(#6b2d12,transparent 65%)}
h4{margin:14px 0 6px;font-size:40px;line-height:1.02;letter-spacing:-.05em;font-weight:600;max-width:12ch}
p{margin:0;color:${colors.cardMuted};font-size:15px}
svg{height:34px;width:auto}
</style><div class="og"><div class="melt"><i></i><i></i><i></i></div>${lockup(colors.cardMark, colors.cardText)}<h4>Reactive UI right on the DOM</h4><p>npm create ecmact@latest</p></div>`,
);
await card.evaluate(() => globalThis.document.fonts.ready);
await card.screenshot({ path: `${root}public/ecmact.png` });
await card.close();
await browser.close();
