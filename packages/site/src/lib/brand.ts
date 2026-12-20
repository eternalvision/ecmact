/**
 * The geometry and the colors of the ECMact identity. The geometry is drawn once on a grid where the mark is 64 units
 * tall. The header, the favicon and the raster images in `public/` are all made from these shapes, paths and colors, so
 * they cannot drift apart. After a change,
 * run `npm run brand:images` (`scripts/brand-images.mjs`) to render the images again.
 */
export const brand = {
  /** The pills of the mark, the signal fan: the spine of the element and the three arms that fan out of it. */
  bars: [
    { x: 8, y: 8, width: 12, height: 48, rx: 6 },
    { x: 8, y: 8, width: 32, height: 12, rx: 6, transform: 'rotate(-12 14 14)' },
    { x: 8, y: 26, width: 26, height: 12, rx: 6 },
    { x: 8, y: 44, width: 32, height: 12, rx: 6, transform: 'rotate(12 14 50)' },
  ],
  /** The filled nodes at the ends of the top and the bottom arm: the effects that a change reaches. */
  nodes: [
    { cx: 46, cy: 8, r: 6 },
    { cx: 46, cy: 56, r: 6 },
  ],
  /** The ring at the end of the middle arm: a computed value that waits for its signal. It is drawn as a stroke. */
  ring: { cx: 44, cy: 32, r: 6 },
  /** The stroke of the ring by the size the mark is drawn at, as in the design study: heavier as the mark gets smaller. */
  ringStroke: {
    /** The large lockups, the README images and the social card (64 px and more). */
    large: 3.5,
    /** The starter (30 px high). */
    starter: 4.5,
    /** The header (24 px high). */
    header: 5,
    /** The tile of the favicon and of the app icon (16 px and up). */
    tile: 6,
  },
  /** The left edge of the mark on its grid; the lockup shifts the mark left by this much to sit flush. */
  markLeft: 8,
  /** The right edge of the mark on its grid (the nodes reach 52). */
  markRight: 52,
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
  wordOffset: 62,
  /** The width of the lockup. */
  lockupWidth: 247,
  /** The height of the mark and of the lockup. */
  height: 64,
  /** The colors of the rendered images, taken from the tokens of the site (`styles/site.css`) and of D130. */
  colors: {
    /** The mark on a dark page (`--hot-text` of the dark theme). */
    markDark: '#c6ad88',
    /** The mark on a light page (`--hot-text` of the light theme). */
    markLight: '#745f44',
    /** The wordmark on a dark page (`--wordmark` of the dark theme). */
    wordDark: '#c6ad88',
    /** The wordmark on a light page (`--wordmark` of the light theme). */
    wordLight: '#3a2e1f',
    /** The one color of the lockup at the old address, which npm shows on white: at least 3:1 on both pages. */
    mono: '#876f4f',
    /** The tile of the favicon and of the app icon, the same in every browser theme. */
    tile: '#745f44',
    /** The mark on the tile. */
    tileMark: '#fff8ee',
    /** The mark on the card of the social image (W12): the hot bronze. */
    cardMark: '#c6ad88',
    /** The wordmark and the heading on the card of the social image. */
    cardText: '#f4ebde',
    /** The install line on the card of the social image. */
    cardMuted: '#d8c9b4',
  },
  /** The corner radius of the tile as a share of its side. */
  tileRadius: 0.28,
  /** The pages the README images are read on: the light and the dark page of GitHub (npm is white). */
  pages: { light: '#ffffff', dark: '#0d1117' },
  /** The browser tabs the favicon is read on: the light and the dark tab of Chrome. */
  tabs: { light: '#dee1e6', dark: '#35363a' },
} as const;
