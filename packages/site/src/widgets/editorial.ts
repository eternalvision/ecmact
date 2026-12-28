import { fontFamily, useFonts } from '@site/widgets/kit';

/** The keys of the fonts that the editorial family draws with. */
export const editorialFonts = ['italiana', 'forum', 'syne', 'unbounded'];

/** The near-black ground of the family, which a page changes with `--w-bg`. */
export const editorialGround = '#0C0B0A';

/** The cream ink of the family, which a page changes with `--w-fg`. */
export const editorialInk = '#EDE6DA';

/** The colour of the notes. */
export const editorialMuted = '#8C857A';

/** The display face: the capitals of Italiana, with Forum for the letters it has no shape of, such as Cyrillic (F04). */
export const editorialDisplay = `'${fontFamily('italiana')}', '${fontFamily('forum')}', Italiana, serif`;

/** The face of the stressed words, the buttons and the notes: Syne, with Unbounded behind it (F04). */
export const editorialFace = `'${fontFamily('syne')}', '${fontFamily('unbounded')}', Syne, sans-serif`;

/** Gives the page the fonts of the editorial family; a widget of the family calls it while it renders. */
export const useEditorial = () => {
  useFonts(editorialFonts);
};

/**
 * The rules of the editorial family (E10), to put after `widgetCss` in the stylesheet of a widget: `.ed` is the dark
 * ground, which a widget draws itself and which takes `--w-bg` where the page sets it; `.ed-display` the wide
 * capitals, with the stressed words in a `b`; `.ed-button` a ghost button that fills under the pointer and the focus;
 * `.ed-note` a note. The film grain of the board is drawn by the page, not here (E14).
 */
export const editorialCss = `
  :host { display: block; }
  .ed {
    position: relative;
    box-sizing: border-box;
    padding: 24px;
    border-radius: var(--w-radius, 40px);
    background: var(--w-bg, ${editorialGround});
    color: var(--w-fg, ${editorialInk});
    font-family: var(--w-font, ${editorialFace});
  }
  .ed-display {
    margin: 0;
    font-family: var(--w-display, ${editorialDisplay});
    font-weight: 400;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    line-height: 1;
    overflow-wrap: anywhere;
  }
  .ed-display b {
    font-family: var(--w-font, ${editorialFace});
    font-weight: 800;
    letter-spacing: 0.01em;
  }
  .ed-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-height: 44px;
    padding: 0 20px;
    appearance: none;
    border: 1px solid color-mix(in srgb, var(--w-fg, ${editorialInk}) 53%, transparent);
    border-radius: 0;
    background: transparent;
    color: var(--w-fg, ${editorialInk});
    font: 500 12px/1 var(--w-font, ${editorialFace});
    letter-spacing: 0.24em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .ed-button:is(:hover, :focus-visible) {
    background: var(--w-fg, ${editorialInk});
    color: var(--w-bg, ${editorialGround});
  }
  @supports (color: rgb(from red r g b)) {
    /* the label on the fill takes the ground without its alpha: a transparent ground would leave it blank. */
    .ed-button:is(:hover, :focus-visible) { color: rgb(from var(--w-bg, ${editorialGround}) r g b / 1); }
  }
  .ed-button:focus-visible {
    outline: 2px solid var(--w-focus, var(--w-fg, ${editorialInk}));
    outline-offset: 3px;
  }
  .ed-note {
    margin: 0;
    color: ${editorialMuted};
    font: 400 13px/1.5 var(--w-font, ${editorialFace});
  }
`;
