// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStorage } from '@dev/shared/storage';
import { resolveTheme, watchTheme } from '@dev/ui/theme';

beforeEach(() => {
  localStorage.clear();
});

describe('the theme', () => {
  it('is what was kept, and otherwise what the system prefers', () => {
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('auto', true)).toBe('light');
    expect(resolveTheme(null, false)).toBe('dark');
  });

  it('follows the system while nothing is kept and stops when asked', () => {
    let listener: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: vi.fn((_: string, next: () => void) => (listener = next)),
      removeEventListener: vi.fn(),
    };
    const seen: string[] = [];
    const view = { matchMedia: vi.fn(() => media) } as unknown as Window;
    const stop = watchTheme(view, createStorage(window), (theme) => seen.push(theme));
    expect(view.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: light)');
    media.matches = true;
    listener?.();
    expect(seen).toEqual(['dark', 'light']);
    stop();
    expect(media.removeEventListener).toHaveBeenCalledWith('change', listener);
  });
});
