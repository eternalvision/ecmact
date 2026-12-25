import { expect, it } from 'vitest';
import { corners, isCorner } from '@dev/shared/corner';

it('knows the four corners and nothing else', () => {
  expect(corners).toEqual(['bottom-left', 'bottom-right', 'top-left', 'top-right']);
  expect(corners.every(isCorner)).toBe(true);
  expect(isCorner('middle')).toBe(false);
  expect(isCorner(null)).toBe(false);
});
