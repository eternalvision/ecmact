import { expect, it } from 'vitest';
import { styles } from '@dev/ui/styles';

it('keeps the host out of the page and stands still under reduced motion', () => {
  expect(styles).toContain('position: fixed !important');
  expect(styles).toContain('z-index: 2147483647 !important');
  expect(styles).toContain('(prefers-reduced-motion: reduce)');
  expect(styles).toContain('env(safe-area-inset-bottom, 0px)');
});
