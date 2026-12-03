import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOwn, markOwn, resetScopedRegistry, scopedRegistry, takenName } from '@em/core/registry';

afterEach(() => {
  vi.unstubAllGlobals();
  resetScopedRegistry();
});

describe('takenName', () => {
  it('names the tag and the cause', () => {
    expect(takenName('user-card').message).toBe(
      'ecmact: the element name "user-card" is already defined by another copy of ecmact or by other code on this page',
    );
  });
});

describe('scopedRegistry', () => {
  it('makes one registry and returns it again', () => {
    const Registry = vi.fn();
    vi.stubGlobal('CustomElementRegistry', Registry);
    const first = scopedRegistry('user-card');
    expect(first).toBeInstanceOf(Registry);
    expect(scopedRegistry('other-card')).toBe(first);
  });

  it('throws the error that names the tag where the class has a constructor that throws', () => {
    vi.stubGlobal(
      'CustomElementRegistry',
      vi.fn(function () {
        throw new TypeError('Illegal constructor');
      }),
    );
    expect(() => scopedRegistry('user-card')).toThrow(takenName('user-card').message);
  });

  it('throws the error that names the tag where the browser has no class', () => {
    vi.stubGlobal('CustomElementRegistry', undefined);
    expect(() => scopedRegistry('user-card')).toThrow(takenName('user-card').message);
  });
});

describe('isOwn', () => {
  it('knows the classes that were marked', () => {
    const mine = class extends HTMLElement {};
    expect(isOwn(mine)).toBe(false);
    markOwn(mine);
    expect(isOwn(mine)).toBe(true);
  });
});
