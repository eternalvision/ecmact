import { fontFamily, useFonts } from '@site/widgets/kit';

/** The keys of the fonts that the brutal family draws with. */
export const brutalFonts = ['archivo-black', 'space-mono'];

/** The white ground of the family, which a page changes with `--w-bg`. */
export const brutalGround = '#FFFFFF';

/** The black of the border, the shadow and the ink, which a page changes with `--w-fg`. */
export const brutalInk = '#000000';

/** The one loud colour of the family, yellow, which a page changes with `--w-accent`. */
export const brutalLoud = '#FFE600';

/** The display face of the family, with the system stack that draws while the font loads or when the host forbids it. */
export const brutalFace = `'${fontFamily('archivo-black')}', 'Archivo Black', Impact, ui-sans-serif, system-ui, sans-serif`;

/** The text face of the family, with its system stack. */
export const brutalMono = `'${fontFamily('space-mono')}', 'Space Mono', ui-monospace, Menlo, monospace`;

/** Gives the page the fonts of the brutal family (L02); a widget of the family calls it while it renders. */
export const useBrutal = () => {
  useFonts(brutalFonts);
};

/**
 * The rules of the brutal family (L02), to put after `cardCss` in the stylesheet of a card: a black border of 3
 * pixels, no radius, a hard black shadow with no blur, Archivo Black for the label and the big element, Space Mono for
 * the caption, white and black with one loud colour.
 */
export const brutalCss = `
  .card {
    border: 3px solid var(--w-fg, ${brutalInk});
    border-radius: var(--w-radius, 0);
    background: var(--w-bg, ${brutalGround});
    color: var(--w-fg, ${brutalInk});
    box-shadow: var(--w-shadow, 10px 10px 0 var(--w-fg, ${brutalInk}));
    font-family: var(--w-font, ${brutalFace});
  }
  .label {
    font-family: var(--w-font, ${brutalFace});
    font-weight: 400;
    letter-spacing: 0.04em;
    opacity: 1;
  }
  .card .c-btn {
    border-radius: var(--w-control-radius, 0);
  }
  /* the caption keeps the mono face of the family; --w-font changes the label and the card only. */
  .caption {
    font-family: ${brutalMono};
    font-weight: 700;
    line-height: 1.3;
  }
`;
