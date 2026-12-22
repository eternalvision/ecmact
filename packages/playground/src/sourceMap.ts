/** One mapped place of an emitted line: the column it starts at and the line of the source it comes from. */
interface Segment {
  /** The column in the emitted line, from 0. */
  column: number;
  /** The line in the source, from 1. */
  line: number;
}

/** The lines of a source map, by emitted line; the segments of a line are in the order of their columns. */
export type SourceMap = Segment[][];

/** The digits of base64, in the order a source map counts them. */
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Reads the numbers of one segment of a source map, written as base64 VLQ (PG10).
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
 * Reads the source map that `inlineSourceMap` writes at the end of an emit (PG10).
 *
 * @param js - The emitted JavaScript.
 * @returns The map, or `undefined` when the emit has none or it cannot be read.
 */
export const readSourceMap = (js: string): SourceMap | undefined => {
  const found =
    /\/\/# sourceMappingURL=data:application\/json;(?:charset=utf-8;)?base64,(\S+)\s*$/.exec(js);
  if (!found) return undefined;
  let mappings: unknown;
  try {
    mappings = (JSON.parse(atob(found[1] as string)) as { mappings?: unknown }).mappings;
  } catch {
    return undefined;
  }
  if (typeof mappings !== 'string') return undefined;
  // the line of the source is relative to the last segment of the whole map, the column to the one of the line
  let source = 0;
  return mappings.split(';').map((line) => {
    let column = 0;
    const segments: Segment[] = [];
    for (const text of line.split(',')) {
      const [moved, , lines] = decodeSegment(text);
      column += moved ?? 0;
      if (lines === undefined) continue;
      source += lines;
      segments.push({ column, line: source + 1 });
    }
    return segments;
  });
};

/**
 * Finds the line of the source for a place of the emitted module.
 *
 * @param map - The source map.
 * @param line - The line of the emitted module, from 1.
 * @param column - The column in it, from 1; engines differ in it.
 * @returns The line of `main.ts`, or `undefined` when nothing is mapped there.
 */
export const originalLine = (map: SourceMap, line: number, column: number): number | undefined => {
  const segments = map[line - 1];
  if (!segments?.length) return undefined;
  let found = segments[0] as Segment;
  for (const segment of segments) {
    if (segment.column <= column - 1) found = segment;
  }
  return found.line;
};
