// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { atTop } from '@dev/shared/top';

afterEach(() => vi.unstubAllGlobals());

describe('atTop', () => {
  it('runs in the top window', () => {
    const run = vi.fn();
    atTop(run);
    expect(run).toHaveBeenCalledOnce();
  });

  it('does not run inside a frame', () => {
    vi.stubGlobal('top', {});
    const run = vi.fn();
    atTop(run);
    expect(run).not.toHaveBeenCalled();
  });
});
