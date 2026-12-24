// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { atTop } from '@dev/shared/top';
import { install } from '@dev/agent/install';

vi.mock('@dev/shared/top', () => ({ atTop: vi.fn() }));
vi.mock('@dev/agent/install', () => ({ install: vi.fn() }));

it('installs the agent on the window, only through the top-window guard', async () => {
  await import('@dev/agent/main');
  expect(atTop).toHaveBeenCalledOnce();
  expect(install).not.toHaveBeenCalled();
  vi.mocked(atTop).mock.calls[0][0]();
  expect(install).toHaveBeenCalledWith(window, document.currentScript);
});
