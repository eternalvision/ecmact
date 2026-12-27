import { fontFamily, useFonts } from '@site/widgets/kit';

/** The keys of the fonts that the liquid family draws with. */
export const glassFonts = ['inter-tight', 'jetbrains-mono'];

/** The accent of the family, which a page changes with `--w-accent`. */
export const glassAccent = '#5FE3FF';

/**
 * The text face of the family. Its fallback is the page's own `Inter Tight` and then `sans-serif`, not a system stack,
 * so that a symbol that the face does not hold is drawn as on the board.
 */
export const glassFace = `'${fontFamily('inter-tight')}', 'Inter Tight', sans-serif`;

/** The face of the small labels, with its system stack. */
export const glassMono = `'${fontFamily('jetbrains-mono')}', 'JetBrains Mono', ui-monospace, Menlo, monospace`;

/** The colour of the dark glass with nothing behind it, which the registry names as the background of the family. */
export const glassGround = '#071016';

/**
 * Writes a `#rrggbb` colour as the three channels of `rgb()`.
 *
 * @param hex - The colour.
 * @returns The channels, separated by spaces.
 */
const channelsOf = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(' ');

/** The colours of one tone of the glass. */
export interface GlassTone {
  /** The colour of the tint under the glass, as three channels of `rgb()`. */
  base: string;
  /** The smallest strength of the tint, from 0 to 1, that keeps the text readable over any page (E02). */
  floor: number;
  /** The colour of the text. */
  ink: string;
  /** The colour of the small labels and of the second lines. */
  muted: string;
  /** The accent: the focus mark, the parts that carry meaning and the small accented text. */
  accent: string;
  /** The wash that a button takes under the pointer. */
  hover: string;
}

/** The two tones (E03): `dark` is light text on dark glass, as the board draws it; `light` is dark text on light glass. */
export const glassTones: Record<'dark' | 'light', GlassTone> = {
  dark: {
    base: channelsOf(glassGround),
    floor: 0.84,
    ink: '#F2FBFF',
    muted: '#D6EEF5B3',
    accent: glassAccent,
    hover: '#ffffff26',
  },
  light: {
    base: '255 255 255',
    floor: 0.74,
    ink: '#0B1A22',
    muted: '#33454F',
    accent: '#00566A',
    hover: '#0000000f',
  },
};

/** Gives the page the fonts of the liquid family; a widget of the family calls it while it renders. */
export const useGlass = () => {
  useFonts(glassFonts);
};

/**
 * The colours of a tone that the rules read as properties of the host.
 *
 * @param tone - The tone.
 * @returns The declarations.
 */
const inkCss = (tone: GlassTone) => `
    --glass-ink: ${tone.ink};
    --glass-muted: ${tone.muted};
    --glass-accent: var(--w-accent, ${tone.accent});
    --glass-hover: ${tone.hover};`;

// The tint is written into the rules as literals, so that no property a page can set goes under the floor.
/**
 * The opaque surface of a tone.
 *
 * @param tone - The tone.
 * @returns The declarations.
 */
const opaqueCss = (tone: GlassTone) => `background-color: rgb(${tone.base});`;

/**
 * The translucent surface of a tone: its floor, and what `--w-glass-tint` adds above it.
 *
 * @param tone - The tone.
 * @returns The declarations.
 */
const tintCss = (tone: GlassTone) => {
  const { base, floor } = tone;
  const extra = `rgb(${base} / calc((max(var(--w-glass-tint, 0), ${floor}) - ${floor}) / (1 - ${floor})))`;
  return `background-color: rgb(${base} / ${floor});
      background-image:
        linear-gradient(160deg, #ffffff1c, #ffffff10 70%),
        linear-gradient(${extra}, ${extra});`;
};

// The light tone is the attribute `tone`, or `data-tone` of a widget that chooses its own tone (E03).
const light = `:host(:is([tone='light'], [data-tone='light']))`;

// The glass of the board, with no tint (D252): the dark tone only, under the attribute `clear`.
const clear = `:host([clear]:not([tone='light'], [data-tone='light'])) .glass`;

/**
 * The translucent surface with no tint but the one the page asks for.
 *
 * @param tone - The tone.
 * @returns The declarations.
 */
const clearCss = (tone: GlassTone) => {
  const extra = `rgb(${tone.base} / var(--w-glass-tint, 0))`;
  return `background-color: transparent;
      background-image:
        linear-gradient(160deg, #ffffff1c, #ffffff10 70%),
        linear-gradient(${extra}, ${extra});`;
};

/**
 * The rules of the liquid family (E01 to E04), to put after `widgetCss` in the stylesheet of a widget: `.glass` is a
 * panel of glass, `.gbtn` a button on it, `.glass-label` a small label and `.glass-muted` a second line. The tone is
 * the attribute `tone` of the host; a widget that chooses a tone itself sets `data-tone` on its host.
 *
 * The panel is opaque unless the browser can blur what is behind it and the visitor does not ask for less
 * transparency (the media query lies inside `@supports`, since only there is a filter to take away). The tint is a
 * plain colour of the strength of the floor of the tone; `--w-glass-tint`, a number from 0 to 1, can only add to
 * it, as a second layer that brings the strength to the value asked, so no value of the page goes under the floor.
 * The blur is `--w-glass-blur`.
 *
 * The attribute `clear` is the glass of the board, with no tint: its text is not held readable over any page, so the
 * page that sets it answers for the contrast. It is for a page with a dark ground of its own, such as the gallery;
 * the light tone has no clear glass, and the opaque surface of E04 wins over it.
 */
export const glassCss = `
  :host {${inkCss(glassTones.dark)}
  }
  ${light} {${inkCss(glassTones.light)}
  }
  .glass {
    box-sizing: border-box;
    border: 1px solid #ffffff3d;
    ${opaqueCss(glassTones.dark)}
    background-image: linear-gradient(160deg, #ffffff1c, #ffffff10 70%);
    box-shadow: inset 0 1px 0 #ffffff66, inset 0 -1px 0 #ffffff14, 0 12px 32px -8px #0000005e;
    color: var(--w-fg, var(--glass-ink));
    font-family: var(--w-font, ${glassFace});
  }
  ${light} .glass {
    ${opaqueCss(glassTones.light)}
  }
  @supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
    .glass {
      ${tintCss(glassTones.dark)}
      -webkit-backdrop-filter: blur(var(--w-glass-blur, 22px)) saturate(170%);
      backdrop-filter: blur(var(--w-glass-blur, 22px)) saturate(170%);
    }
    ${light} .glass {
      ${tintCss(glassTones.light)}
    }
    ${clear} {
      ${clearCss(glassTones.dark)}
    }
    @media (prefers-reduced-transparency: reduce) {
      .glass, ${clear} {
        ${opaqueCss(glassTones.dark)}
        background-image: linear-gradient(160deg, #ffffff1c, #ffffff10 70%);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }
      ${light} .glass {
        ${opaqueCss(glassTones.light)}
      }
    }
  }
  .gbtn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    box-sizing: border-box;
    min-height: 48px;
    padding: 0 20px;
    appearance: none;
    border-radius: 999px;
    color: var(--w-fg, var(--glass-ink));
    font: 500 16px/1 var(--w-font, ${glassFace});
    white-space: nowrap;
    cursor: pointer;
  }
  .gbtn:not(.glass) { border: 0; background: transparent; }
  .gbtn:hover { box-shadow: inset 0 0 0 100vmax var(--glass-hover); }
  .gbtn.glass:hover { box-shadow: inset 0 0 0 100vmax var(--glass-hover), 0 12px 32px -8px #0000005e; }
  .gbtn:focus-visible { outline: 2px solid var(--glass-accent); outline-offset: 3px; }
  .glass-label, .glass-muted { color: var(--glass-muted); }
  .glass-label { font: 500 13px/1 ${glassMono}; }
`;
