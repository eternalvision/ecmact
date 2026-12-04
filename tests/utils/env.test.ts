import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  leavePage,
  pageCustomElementRegistry,
  pageDocument,
  pageHTMLElement,
  pageLocation,
  pageTrustedTypes,
  type PageTrustedTypes,
} from '@em/utils/env';

describe('env', () => {
  it('returns the document of the page', () => {
    expect(pageDocument()).toBe(document);
  });

  it('returns the location of the page', () => {
    expect(pageLocation()).toBe(location);
  });

  it('returns the HTMLElement class of the page', () => {
    expect(pageHTMLElement()).toBe(HTMLElement);
  });
});

describe('leavePage', () => {
  it('hands the URL to the location of the page', () => {
    const before = location.href;
    try {
      leavePage('#env-test');
      expect(location.hash).toBe('#env-test');
    } finally {
      history.replaceState(null, '', before);
    }
  });
});

describe('pageCustomElementRegistry', () => {
  it('returns the CustomElementRegistry class of the page', () => {
    expect(pageCustomElementRegistry()).toBe(globalThis.CustomElementRegistry);
  });
});

describe('pageTrustedTypes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the trustedTypes of the page', () => {
    const accessor: PageTrustedTypes = { isHTML: () => true };
    vi.stubGlobal('trustedTypes', accessor);
    expect(pageTrustedTypes()).toBe(accessor);
  });

  it('returns undefined where the page has no trustedTypes', () => {
    vi.stubGlobal('trustedTypes', undefined);
    expect(pageTrustedTypes()).toBeUndefined();
  });

  it('returns undefined for an object without a callable isHTML: the tinyfill and a clobbered name', () => {
    vi.stubGlobal('trustedTypes', { createPolicy: () => ({}) });
    expect(pageTrustedTypes()).toBeUndefined();
    vi.stubGlobal('trustedTypes', document.createElement('a'));
    expect(pageTrustedTypes()).toBeUndefined();
    vi.stubGlobal('trustedTypes', { isHTML: true });
    expect(pageTrustedTypes()).toBeUndefined();
  });

  it('returns what the engine has, and nothing where it has nothing', () => {
    vi.unstubAllGlobals();
    const real = (globalThis as { trustedTypes?: PageTrustedTypes }).trustedTypes;
    expect(pageTrustedTypes()).toBe(real);
  });
});
