// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStorage } from '@dev/shared/storage';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('the storage of the overlay', () => {
  it('keeps a value under its prefix in the area asked for', () => {
    const storage = createStorage(window);
    storage.set('local', 'corner', 'top-left');
    storage.set('session', 'reload', '1');
    expect(localStorage.getItem('ecmact:devtools:corner')).toBe('top-left');
    expect(sessionStorage.getItem('ecmact:devtools:reload')).toBe('1');
    expect(storage.get('local', 'corner')).toBe('top-left');
    expect(storage.get('session', 'reload')).toBe('1');
    storage.remove('session', 'reload');
    expect(storage.get('session', 'reload')).toBeNull();
  });

  it('answers null for what was never kept', () => {
    expect(createStorage(window).get('local', 'theme')).toBeNull();
  });

  it('falls back to memory when the storage is refused', () => {
    const view = {
      get localStorage(): Storage {
        throw new DOMException('refused', 'SecurityError');
      },
      get sessionStorage(): Storage {
        throw new DOMException('refused', 'SecurityError');
      },
    };
    const storage = createStorage(view);
    expect(storage.get('local', 'corner')).toBeNull();
    storage.set('local', 'corner', 'top-right');
    expect(storage.get('local', 'corner')).toBe('top-right');
    expect(storage.get('session', 'corner')).toBeNull();
    storage.remove('local', 'corner');
    expect(storage.get('local', 'corner')).toBeNull();
  });

  it('keeps in memory what a full storage does not take', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const storage = createStorage(window);
    storage.set('local', 'corner', 'top-left');
    expect(storage.get('local', 'corner')).toBe('top-left');
    vi.restoreAllMocks();
  });
});
