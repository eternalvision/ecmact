/** Where the indicator can be: the four corners of the viewport. */
export const corners = ['bottom-left', 'bottom-right', 'top-left', 'top-right'] as const;

/** One corner of the viewport. */
export type Corner = (typeof corners)[number];

/**
 * Says whether a value, such as a kept one, names a corner.
 *
 * @param value - Any value.
 * @returns Whether it is a corner.
 */
export const isCorner = (value: unknown): value is Corner =>
  (corners as readonly unknown[]).includes(value);
