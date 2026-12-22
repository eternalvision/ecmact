import { fontFamily, useFonts } from '@site/widgets/kit';

/** The keys of the fonts that the hi-tech family draws with. */
export const hiTechFonts = ['chakra-petch'];

/** The neon hue of the family: the one colour of a hi-tech card, which a page changes with `--w-accent`. */
export const hiTechNeon = '#3CF0FF';

/** The near-black ground of the family, which a page changes with `--w-bg`. */
export const hiTechGround = '#05080A';

/** The face of the family, with the system stack that draws while the font loads or when the host forbids it. */
export const hiTechFace = `'${fontFamily('chakra-petch')}', 'Chakra Petch', ui-sans-serif, system-ui, sans-serif`;

/** Gives the page the font of the hi-tech family (L02); a widget of the family calls it while it renders. */
export const useHiTech = () => {
  useFonts(hiTechFonts);
};

/**
 * The rules of the hi-tech family (L02), to put after `cardCss` in the stylesheet of a card: a near-black ground, one
 * neon hue, corner brackets on three corners (the fourth is the corner of the grip, which stays free), faint scan
 * lines and Chakra Petch. The brackets and the lines are drawn on the card and take no press.
 */
export const hiTechCss = `
  .card {
    position: relative;
    border-radius: var(--w-radius, 6px);
    background: var(--w-bg, ${hiTechGround});
    color: var(--w-accent, ${hiTechNeon});
    box-shadow: var(--w-shadow, 0 0 0 1px #3cf0ff33, 0 18px 40px -16px #000000b3);
    font-family: var(--w-font, ${hiTechFace});
  }
  .card::before, .card::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
  }
  .card::before {
    background: repeating-linear-gradient(0deg, #ffffff0a 0 1px, transparent 1px 3px);
  }
  .card::after {
    --bracket: var(--w-accent, ${hiTechNeon});
    background:
      linear-gradient(var(--bracket), var(--bracket)) left 10px top 10px / 14px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 10px top 10px / 2px 14px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 10px bottom 10px / 14px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) left 10px bottom 10px / 2px 14px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 10px bottom 10px / 14px 2px no-repeat,
      linear-gradient(var(--bracket), var(--bracket)) right 10px bottom 10px / 2px 14px no-repeat;
  }
  .label { font-weight: 700; letter-spacing: 0.08em; opacity: 1; }
  .caption { font-weight: 500; letter-spacing: 0.04em; text-transform: uppercase; }
`;
