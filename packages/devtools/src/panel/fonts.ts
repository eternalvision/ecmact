/** The two Latin files of the board's fonts, under names the page cannot be using (DO11). */
const faces = [
  { family: 'ecmact-devtools-sans', file: 'geist-latin.woff2' },
  { family: 'ecmact-devtools-mono', file: 'geist-mono-latin.woff2' },
];

/** The range of the Latin subsets, as the site declares it; a character outside it takes the font of the system. */
const unicodeRange =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, ' +
  'U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

/** The documents the faces were added to: the panel is made anew at every open. */
const added = new WeakSet<Document>();

/**
 * Registers the fonts with the document, the one touch of the page besides the host element: `@font-face` inside a
 * shadow root does not load a font. A file the policy of the page refuses leaves the font of the system in place.
 *
 * @param document - The document.
 * @param address - The address of the script of the panel, beside which the files lie.
 */
export const loadFonts = (document: Document, address: string): void => {
  if (added.has(document)) return;
  added.add(document);
  try {
    for (const { family, file } of faces) {
      // a name in a variable: a literal would have the build take the file into the script
      const source = `url("${new URL(file, address).href}")`;
      const face = new FontFace(family, source, {
        weight: '400 700',
        display: 'swap',
        unicodeRange,
      });
      document.fonts.add(face);
      // a refused file: the text stays in the font of the system
      face.load().catch(() => undefined);
    }
  } catch {
    // no FontFace here: the fonts of the system stand in
  }
};
