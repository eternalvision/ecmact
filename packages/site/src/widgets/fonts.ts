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
 * The families of the widget looks, by key. Made from the css2 answers of Google Fonts by `scripts/widget-fonts.mjs`,
 * and committed with the files (D108); never edited by hand.
 */
export const widgetFonts: Record<string, FontFamily> = {};
