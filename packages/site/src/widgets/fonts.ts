/** One file of a family: a subset of it, as the woff2 file that `kit.ts` registers. */
export interface FontFile {
  /** The name of the file under `fonts/`, beside the bundle. */
  file: string;
  /** The weight, or a range of weights for a variable file. */
  weight: string;
  /** The style of the file. */
  style: 'normal' | 'italic';
  /** The width of the file as a percentage, for a family whose width is pinned, such as `112.5%`. */
  stretch?: string;
  /** The `unicode-range` of the subset, as the source of the file gives it. */
  range: string;
}

/** A family of the looks. */
export interface FontFamily {
  /** Its files, so that a page loads only the subsets its text needs. */
  files: FontFile[];
}

/**
 * The families of the widget looks, by key. Made from the record `measure/fonts.json` of the session
 * 19122026-WidgetSet by `scripts/widget-fonts.mjs --manifest`, and committed with the files (D108, PL5); never edited
 * by hand.
 */
export const widgetFonts: Record<string, FontFamily> = {
  'archivo-black': {
    files: [
      {
        file: 'archivo-black-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'bebas-neue': {
    files: [
      {
        file: 'bebas-neue-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'bricolage-grotesque': {
    files: [
      {
        file: 'bricolage-grotesque-latin-w100.woff2',
        weight: '400 800',
        style: 'normal',
        stretch: '100%',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'chakra-petch': {
    files: [
      {
        file: 'chakra-petch-latin-500.woff2',
        weight: '500',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'chakra-petch-latin-700.woff2',
        weight: '700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'courier-prime': {
    files: [
      {
        file: 'courier-prime-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'courier-prime-latin-700.woff2',
        weight: '700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'familjen-grotesk': {
    files: [
      {
        file: 'familjen-grotesk-latin.woff2',
        weight: '400 700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  forum: {
    files: [
      {
        file: 'forum-cyrillic-400.woff2',
        weight: '400',
        style: 'normal',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'forum-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  fraunces: {
    files: [
      {
        file: 'fraunces-latin-italic-400.woff2',
        weight: '400',
        style: 'italic',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'fraunces-latin.woff2',
        weight: '400 600',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'instrument-serif': {
    files: [
      {
        file: 'instrument-serif-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'instrument-serif-latin-italic-400.woff2',
        weight: '400',
        style: 'italic',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'inter-tight': {
    files: [
      {
        file: 'inter-tight-cyrillic.woff2',
        weight: '400 800',
        style: 'normal',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'inter-tight-latin.woff2',
        weight: '400 800',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  italiana: {
    files: [
      {
        file: 'italiana-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'jetbrains-mono': {
    files: [
      {
        file: 'jetbrains-mono-cyrillic.woff2',
        weight: '400 600',
        style: 'normal',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'jetbrains-mono-latin.woff2',
        weight: '400 600',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  marcellus: {
    files: [
      {
        file: 'marcellus-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'playfair-display': {
    files: [
      {
        file: 'playfair-display-cyrillic-italic.woff2',
        weight: '400 700',
        style: 'italic',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'playfair-display-cyrillic.woff2',
        weight: '400 700',
        style: 'normal',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'playfair-display-latin-italic.woff2',
        weight: '400 700',
        style: 'italic',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'playfair-display-latin.woff2',
        weight: '400 700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'space-grotesk': {
    files: [
      {
        file: 'space-grotesk-latin.woff2',
        weight: '500 700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  'space-mono': {
    files: [
      {
        file: 'space-mono-latin-400.woff2',
        weight: '400',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
      {
        file: 'space-mono-latin-700.woff2',
        weight: '700',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  syne: {
    files: [
      {
        file: 'syne-latin.woff2',
        weight: '500 800',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
  unbounded: {
    files: [
      {
        file: 'unbounded-cyrillic.woff2',
        weight: '500 800',
        style: 'normal',
        range: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116',
      },
      {
        file: 'unbounded-latin.woff2',
        weight: '500 800',
        style: 'normal',
        range:
          'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
      },
    ],
  },
};
