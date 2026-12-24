/** A place in a source of a source map, counted from 0. */
export interface Position {
  /** The index of the source in the map. */
  source: number;
  /** The line. */
  line: number;
  /** The column. */
  column: number;
}

/** The digits of base64, in the order a source map counts them. */
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Reads the numbers of one segment of the mappings, written as base64 VLQ.
 *
 * @param segment - The text of the segment.
 * @returns Its numbers, in order.
 */
const decodeSegment = (segment: string): number[] => {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const character of segment) {
    const digit = digits.indexOf(character);
    // the low five bits are the number, the sixth says that more bits follow
    value += (digit & 31) * 2 ** shift;
    if (digit & 32) {
      shift += 5;
    } else {
      // the lowest bit of the whole is the sign
      numbers.push(value % 2 === 1 ? -(value - 1) / 2 : value / 2);
      value = 0;
      shift = 0;
    }
  }
  return numbers;
};

/**
 * Finds the place in a source for a place of the code of a module: the last segment of its line at or before the
 * column, or the first one of the line.
 *
 * @param mappings - The `mappings` of the source map.
 * @param line - The line of the code, from 0.
 * @param column - The column in it, from 0.
 * @returns The place, or `undefined` when nothing is mapped there.
 */
export const originalPosition = (
  mappings: string,
  line: number,
  column: number,
): Position | undefined => {
  const lines = mappings.split(';');
  if (line >= lines.length) return undefined;
  // the source, its line and its column are relative to the segment before, the column of the code to the line
  let source = 0;
  let sourceLine = 0;
  let sourceColumn = 0;
  let found: Position | undefined;
  for (let index = 0; index <= line; index++) {
    let generated = 0;
    let first = true;
    for (const text of (lines[index] as string).split(',')) {
      if (!text) continue;
      const [moved = 0, sources, lineMoved = 0, columnMoved = 0] = decodeSegment(text);
      generated += moved;
      if (sources !== undefined) {
        source += sources;
        sourceLine += lineMoved;
        sourceColumn += columnMoved;
      }
      if (index === line && (first || generated <= column)) {
        found =
          sources === undefined ? undefined : { source, line: sourceLine, column: sourceColumn };
        first = false;
      }
    }
  }
  if (!found) return undefined;
  // a broken map can count below the start or past what a number holds
  const valid = Object.values(found).every((value) => Number.isSafeInteger(value) && value >= 0);
  return valid ? found : undefined;
};
