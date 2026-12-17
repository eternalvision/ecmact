/**
 * The geometry and the colors of the ECMact identity. The geometry is drawn once on a grid where the mark is 64 units
 * tall. The header, the favicon and the raster images in `public/` are all made from these strings and colors, so
 * they cannot drift apart. After a change,
 * run `npm run brand:images` (`scripts/brand-images.mjs`) to render the images again.
 */
export const brand = {
  /** The solid square of the mark. */
  block: 'M0 0H64V64H0Z',
  /** The bracket and the letter E, which are knocked out of the block. */
  glyph: 'M10 10H25V19H19V45H25V54H10Z M35 10H54V19H44V27.5H51V36.5H44V45H54V54H35Z',
  /** The letters of the wordmark that are filled shapes: E, M and t. */
  wordFill:
    'M0 14H20V21H7V28.5H17V35.5H7V43H20V50H0Z ' +
    'M64 50V14H72L83.5 32L95 14H103V50H96V25.5L83.5 43.5L71 25.5V50Z ' +
    'M172 17H179V26H185V33H179V50H172V33H167V26H172Z ' +
    'M126 26H133V50H126Z',
  /** The letters of the wordmark that are strokes: C, the bowl of a and c. */
  wordStroke:
    'M55.11 22.68A14.5 14.5 0 1 0 55.11 41.32 ' +
    'M129.5 38A8.5 8.5 0 1 1 112.5 38A8.5 8.5 0 1 1 129.5 38 ' +
    'M157.51 32.53A8.5 8.5 0 1 0 157.51 43.47',
  /** The width of the strokes of the wordmark. */
  strokeWidth: 7,
  /** How far the wordmark sits from the left edge of the lockup. */
  wordOffset: 82,
  /** The width of the lockup. */
  lockupWidth: 267,
  /** The height of the mark and of the lockup. */
  height: 64,
  /** The colors of the rendered images, taken from the tokens of the site (`styles/site.css`) and of D103. */
  colors: {
    /** The bronze of the dark theme (`--bronze`), the mark on a dark page. */
    bronzeDark: '#a98f6c',
    /** The bronze of the light theme (`--bronze`), the mark on a light page. */
    bronzeLight: '#745f44',
    /** The text of the dark theme, the wordmark on a dark page. */
    textDark: '#efe6d8',
    /** The text of the light theme, the wordmark on a light page. */
    textLight: '#1c1712',
    /** The one color of the lockup at the old address, which npm shows on white: at least 3:1 on both pages. */
    mono: '#876f4f',
    /** The mark on the card of the social image (W12): the hot bronze. */
    cardMark: '#c6ad88',
    /** The wordmark and the heading on the card of the social image. */
    cardText: '#f4ebde',
    /** The install line on the card of the social image. */
    cardMuted: '#d8c9b4',
  },
  /** The pages the README images are read on: the light and the dark page of GitHub (npm is white). */
  pages: { light: '#ffffff', dark: '#0d1117' },
  /** The browser tabs the favicon is read on: the light and the dark tab of Chrome. */
  tabs: { light: '#dee1e6', dark: '#35363a' },
} as const;
