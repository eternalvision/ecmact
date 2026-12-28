import { styleAxes, type DemoStyle, type StyleAxis } from '@site/demos/index';

/** The six axes of a look, in the order of the style matrix. */
export const axes = Object.keys(styleAxes) as StyleAxis[];

/**
 * Finds the pairs of looks that share more than two values.
 *
 * @param looks - The looks, by the id of the piece.
 * @returns The pairs that are too alike, with what they share.
 */
export const tooAlike = (looks: Record<string, DemoStyle>) => {
  const ids = Object.keys(looks);
  return ids.flatMap((a, index) =>
    ids.slice(index + 1).flatMap((b) => {
      const same = axes.filter((axis) => looks[a]![axis] === looks[b]![axis]);
      return same.length > 2 ? [`${a} and ${b} share ${same.join(', ')}`] : [];
    }),
  );
};

/**
 * Counts the pieces that use a value, and says which limit of the matrix a count breaks. The caps are those of the twelve
 * examples alone (PL12): one sharp corner, two dark stages, no monospace main type, no set of small uppercase monospace labels.
 *
 * @param looks - The looks, by the id of the piece.
 * @param dark - The ids of the pieces whose stage is dark.
 * @param labels - The ids of the pieces that set small uppercase labels in a monospace face.
 * @returns The limits that are broken.
 */
export const overLimits = (
  looks: Record<string, DemoStyle>,
  dark: string[],
  labels: string[] = [],
) => {
  const all = Object.values(looks);
  const broken: string[] = [];
  if (all.filter((look) => look.shape === 'sharp').length > 1) broken.push('sharp corners');
  if (dark.length > 2) broken.push('dark stages');
  if (all.filter((look) => look.type === 'mono').length > 0) broken.push('monospace');
  if (labels.length > 0) broken.push('uppercase monospace labels');
  return broken;
};

/**
 * Finds the pieces that set small labels in capitals in a monospace face: both devices in one source.
 *
 * @param all - The source of each piece, by id.
 * @returns The ids of the pieces that have both.
 */
export const monoLabels = (all: Record<string, string>) =>
  Object.entries(all).flatMap(([id, source]) =>
    /text-transform:\s*uppercase/.test(source) &&
    /monospace|Courier|Menlo|Consolas|Monaco|SF Mono|Liberation Mono/.test(source)
      ? [id]
      : [],
  );
