import { afterEach, describe, expect, it, vi } from 'vitest';
import { openContext } from '@site/lib/gl';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('openContext (the seam of M07, PL4)', () => {
  it('asks the canvas for an opaque WebGL 1 context and returns it', () => {
    const context = { marker: 'gl' };
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(context as unknown as RenderingContext);
    const canvas = document.createElement('canvas');
    expect(openContext(canvas)).toBe(context);
    expect(getContext).toHaveBeenCalledWith(
      'webgl',
      expect.objectContaining({ alpha: false, antialias: false, powerPreference: 'low-power' }),
    );
  });

  it('returns null where the canvas gives no context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(openContext(document.createElement('canvas'))).toBeNull();
  });

  it('returns null, and throws nothing, where the canvas refuses to ask', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(openContext(document.createElement('canvas'))).toBeNull();
  });
});
