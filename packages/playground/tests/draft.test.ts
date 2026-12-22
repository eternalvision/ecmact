import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDraft, draftKey, draftPause } from '@play/draft';

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('the draft (S06, D174)', () => {
  it('writes the code as it is under one key, reads it and clears it', () => {
    const draft = createDraft(window);

    expect(draft.read()).toBeUndefined();
    draft.write('let a = 1;\n');
    expect(window.localStorage.getItem(draftKey)).toBe('let a = 1;\n');
    expect(draft.read()).toBe('let a = 1;\n');
    draft.write('');
    expect(draft.read()).toBe('');
    draft.clear();
    expect(draft.read()).toBeUndefined();
  });

  it('waits 500 ms after the last key (PG13)', () => {
    expect(draftPause).toBe(500);
  });

  it('is no error of the page when the storage refuses', () => {
    const refuse = (): never => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(refuse);
    const draft = createDraft(window);

    expect(draft.read()).toBeUndefined();
    expect(() => draft.write('x')).not.toThrow();
    expect(() => draft.clear()).not.toThrow();
  });
});
