import { beforeEach, describe, expect, it } from 'vitest';
import { dropSource, readAddress, shareLink, showLink } from '@play/address';

const go = (path: string): void => window.history.replaceState({ n: 1 }, '', path);

beforeEach(() => go('/'));

describe('readAddress (S02)', () => {
  it('reads #code and ?example, and nothing from an address that has neither', () => {
    go('/?lang=en');
    expect(readAddress(window)).toEqual({ code: undefined, example: undefined });
    go('/?example=gels#code=v1.abc');
    expect(readAddress(window)).toEqual({ code: 'v1.abc', example: 'gels' });
  });

  it('treats an empty ?example= as absent and keeps an empty #code= as a value to refuse', () => {
    go('/?example=#code=');
    expect(readAddress(window)).toEqual({ code: '', example: undefined });
  });

  it('does not read a fragment that is not a code', () => {
    go('/#other=v1.abc');
    expect(readAddress(window).code).toBeUndefined();
  });
});

describe('shareLink and showLink (S01)', () => {
  it('keeps the path and the language, drops ?example, and writes the value into the fragment', () => {
    go('/play/?lang=ru&example=gels#old');
    const link = shareLink(window, 'v1.abc-_');

    expect(link).toBe(`${window.location.origin}/play/?lang=ru#code=v1.abc-_`);
  });

  it('puts the link in the address without a new entry of history and keeps the state', () => {
    const before = window.history.length;
    showLink(window, shareLink(window, 'v1.abc'));

    expect(window.location.hash).toBe('#code=v1.abc');
    expect(window.history.length).toBe(before);
    expect(window.history.state).toEqual({ n: 1 });
  });
});

describe('dropSource (S06)', () => {
  it('drops #code and ?example, keeps the rest, and says that it changed the address', () => {
    go('/?lang=ru&example=gels#code=v1.abc');

    expect(dropSource(window)).toBe(true);
    expect(window.location.search).toBe('?lang=ru');
    expect(window.location.hash).toBe('');
    expect(window.history.state).toEqual({ n: 1 });
  });

  it('drops an empty ?example= and an empty #code= too', () => {
    go('/?example=');
    expect(dropSource(window)).toBe(true);
    expect(window.location.search).toBe('');
    go('/#code=');
    expect(dropSource(window)).toBe(true);
    expect(window.location.hash).toBe('');
  });

  it('does not touch an address that names no source', () => {
    go('/?lang=en');
    expect(dropSource(window)).toBe(false);
    go('/?lang=en#other');
    expect(dropSource(window)).toBe(false);
    expect(window.location.hash).toBe('#other');
  });
});
