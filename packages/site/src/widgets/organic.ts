import { fontFamily, useFonts } from '@site/widgets/kit';

/** The keys of the fonts that the organic family draws with. */
export const organicFonts = ['fraunces'];

/** The ground of the family, a pale sage; a page changes it with `--w-bg`. */
export const organicGround = '#DDE5CF';

/** The ink of the family, a deep moss; a page changes it with `--w-fg`. */
export const organicInk = '#2F4A2A';

/** The uneven round shape of the family, in percent, so that it follows the size of the card. */
export const organicShape = '55% 45% 48% 52% / 40% 46% 40% 46%';

/** The face of the family, with the system stack that draws while the font loads or when the host forbids it. */
export const organicFace = `'${fontFamily('fraunces')}', Fraunces, ui-serif, Georgia, 'Times New Roman', serif`;

/** Gives the page the font of the organic family (L02); a widget of the family calls it while it renders. */
export const useOrganic = () => {
  useFonts(organicFonts);
};

/**
 * The rules of the organic family (L02), to put after `cardCss` in the stylesheet of a card: an uneven round shape
 * with room inside it for the text (L06), earth colours and Fraunces, with its italic for the label and the caption.
 */
export const organicCss = `
  .card {
    padding: 40px 32px;
    border-radius: var(--w-radius, ${organicShape});
    background: var(--w-bg, ${organicGround});
    color: var(--w-fg, ${organicInk});
    box-shadow: var(--w-shadow, 0 18px 40px -18px #2f4a2a80, 0 2px 6px #2f4a2a26);
    font-family: var(--w-font, ${organicFace});
    text-align: center;
  }
  .label {
    padding-inline: 12px;
    font-size: 15px;
    font-style: italic;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    opacity: 1;
  }
  .body { align-items: center; }
  .caption { font-style: italic; font-size: 15px; }
`;
