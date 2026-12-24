import { expect, it, vi } from 'vitest';
import { createErrors } from '@dev/agent/errors';

it('keeps the list, tells of a change and empties on clear', () => {
  const changed = vi.fn();
  const errors = createErrors(changed, undefined);
  errors.uncaught('text');
  expect(errors.entries()).toMatchObject([{ id: 1, message: 'text', count: 1 }]);
  errors.entries()[0].message = 'changed';
  expect(errors.entries()[0].message).toBe('text');
  errors.clear();
  expect(errors.entries()).toEqual([]);
  expect(changed).toHaveBeenCalledTimes(2);
});
