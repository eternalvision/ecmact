// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { atTop } from '@dev/shared/top';

vi.mock('@dev/shared/top', () => ({ atTop: vi.fn() }));

it('does its work only through the top-window guard', async () => {
  await import('@dev/agent/main');
  expect(atTop).toHaveBeenCalledOnce();
  // the script does nothing yet
  expect(vi.mocked(atTop).mock.calls[0][0]()).toBeUndefined();
});
