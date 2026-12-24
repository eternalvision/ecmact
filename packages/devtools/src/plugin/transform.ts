/** A file after the transform, with the way back to its source. */
export interface Transformed {
  /** The new code. */
  code: string;
  /** The source map, or `null` when no line moved. */
  map: string | null;
}

/**
 * Marks the places and names of the signals, computed values, stores, routers, resources and components of one file
 * of the project. Marks nothing yet.
 *
 * @param _code - The source of the file.
 * @param _id - The path of the file.
 * @param _root - The root of the project.
 * @returns The marked file, or `undefined` when there is nothing to mark.
 */
export const transformSource = (
  _code: string,
  _id: string,
  _root: string,
): Transformed | undefined => undefined;
