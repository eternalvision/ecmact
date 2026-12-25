// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { atTop } from '@dev/shared/top';
import { startOverlay } from '@dev/ui/host';

vi.mock('@dev/shared/top', () => ({ atTop: vi.fn() }));
vi.mock('@dev/ui/host', () => ({ startOverlay: vi.fn() }));

it('starts the overlay only through the top-window guard, from its own address', async () => {
  await import('@dev/ui/main');
  expect(atTop).toHaveBeenCalledOnce();
  expect(startOverlay).not.toHaveBeenCalled();
  vi.mocked(atTop).mock.calls[0][0]();
  expect(startOverlay).toHaveBeenCalledWith(
    window,
    expect.stringContaining('main.ts'),
    expect.any(Function),
  );
  const [, , load] = vi.mocked(startOverlay).mock.calls[0];
  const loaded = (await load('data:text/javascript,export default 1')) as { default: number };
  expect(loaded.default).toBe(1);
});
