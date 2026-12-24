import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  basePath,
  galleryClip,
  hostsBase,
  isOtherOrigin,
  partAddress,
  starterRoute,
  trimSlashes,
  withBase,
} from '@site/lib/paths';

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/ecmact/');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('paths', () => {
  it('reads the base without a trailing slash', () => {
    expect(basePath()).toBe('/ecmact');
  });

  it('is empty when the site is served from the root', () => {
    vi.stubEnv('BASE_URL', '/');
    expect(basePath()).toBe('');
    expect(withBase('/docs')).toBe('/docs');
  });

  it('puts the base in front of a path', () => {
    expect(withBase('/docs/routing')).toBe('/ecmact/docs/routing');
  });
});

describe('partAddress', () => {
  it('is the address the build was given, or the path under the base', () => {
    expect(partAddress('https://hosts.example/', '/hosts/')).toBe('https://hosts.example/');
    expect(partAddress(undefined, '/hosts/')).toBe('/ecmact/hosts/');
    expect(partAddress('', '/hosts/')).toBe('/ecmact/hosts/');
  });

  it('gives the host pages their base', () => {
    expect(hostsBase()).toBe('/ecmact/hosts/');
    vi.stubEnv('VITE_HOSTS_URL', 'https://hosts.example/');
    expect(hostsBase()).toBe('https://hosts.example/');
  });
});

describe('galleryClip', () => {
  it('names the copy of the clip under the base of the site', () => {
    vi.stubEnv('BASE_URL', '/ecmact/');
    expect(galleryClip()).toBe('/ecmact/audio/t-rex-roar.mp3');
    vi.stubEnv('BASE_URL', '/');
    expect(galleryClip()).toBe('/audio/t-rex-roar.mp3');
  });
});

describe('isOtherOrigin', () => {
  it('tells an address of another origin from a path and from an address of this origin', () => {
    expect(isOtherOrigin('/starter/')).toBe(false);
    expect(isOtherOrigin(`${window.location.origin}/starter/`)).toBe(false);
    expect(isOtherOrigin('https://starter.example/')).toBe(true);
  });
});

describe('trimSlashes', () => {
  it('removes every slash at the end', () => {
    expect(trimSlashes('/a/b//')).toBe('/a/b');
    expect(trimSlashes('/')).toBe('');
    expect(trimSlashes('')).toBe('');
  });

  it('stays fast when slashes are followed by another character', () => {
    const started = Date.now();
    trimSlashes(`${'/'.repeat(200000)}x`);
    expect(Date.now() - started).toBeLessThan(200);
  });
});

describe('starterRoute', () => {
  it('is the page of the starter', () => {
    expect(starterRoute).toBe('/starter-preview');
  });
});
