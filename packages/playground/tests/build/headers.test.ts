import { describe, expect, it } from 'vitest';
import { headers } from '@play/build/headers';
import { headersOf, parseHeaders } from '@play/build/headersFile';

const origin = 'https://play.ecmact.dev';
const runtimeFiles = ['/runtime/0123456789ab/index.js', '/runtime/0123456789ab/types.json'];
const text = headers({
  origin,
  previewHashes: ["'sha256-one='", "'sha256-two='"],
  runtimeFiles,
});
const rules = parseHeaders(text);

/** The directives of the policy a path is served with, one string each. */
const policy = (path: string): string[] =>
  (headersOf(rules, path)['content-security-policy'] ?? '').split('; ');

describe('the policy of the shell (H02)', () => {
  it('is the policy of the spike, line by line', () => {
    expect(policy('/')).toEqual([
      "default-src 'none'",
      `script-src ${origin}`,
      `style-src ${origin} 'unsafe-inline'`,
      `worker-src ${origin}`,
      `connect-src ${origin}`,
      `img-src ${origin} data:`,
      `font-src ${origin}`,
      `frame-src ${origin}/preview`,
      "frame-ancestors 'none'",
      "base-uri 'none'",
      'form-action https://stackblitz.com',
    ]);
  });
});

describe('the policy of the preview (H03)', () => {
  it.each(['/preview', '/preview.html'])(
    'sandboxes %s and lets only the shell frame it',
    (path) => {
      expect(policy(path)).toEqual([
        'sandbox allow-scripts allow-forms',
        `frame-ancestors ${origin}`,
        "default-src 'none'",
        `script-src ${origin}/runtime/ blob: 'sha256-one=' 'sha256-two='`,
        `style-src 'unsafe-inline' ${origin}`,
        'img-src * data: blob:',
        'font-src * data: blob:',
        'media-src * data: blob:',
        'connect-src *',
      ]);
    },
  );
});

describe('the headers of the runtime (H04)', () => {
  it.each(runtimeFiles)('lets the opaque frame read %s and keeps it for a year', (path) => {
    expect(headersOf(rules, path)).toEqual({
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=31536000, immutable',
    });
  });

  it('gives a file of another hash nothing, so a 404 is not kept for a year', () => {
    expect(headersOf(rules, '/runtime/000000000000/index.js')).toEqual({});
  });
});

describe('the file', () => {
  it.each([
    '/',
    '/index.html',
    '/preview',
    '/preview.html',
    '/runtime/0123456789ab/index.js',
    '/assets/main.js',
  ])('gives %s at most one policy, so no two are joined', (path) => {
    const matching = rules.filter(
      (rule) => headersOf([rule], path)['content-security-policy'] !== undefined,
    );

    expect(matching.length).toBeLessThanOrEqual(1);
  });

  it('keeps every line under the limit of Cloudflare', () => {
    expect(Math.max(...text.split('\n').map((line) => line.length))).toBeLessThan(2000);
  });

  it('takes the origin of an address, without its slash or path', () => {
    const local = headers({
      origin: 'http://localhost:4317/',
      previewHashes: [],
      runtimeFiles: [],
    });

    expect(local).toContain('script-src http://localhost:4317;');
    expect(local).not.toContain('4317//');
    expect(local).toContain('script-src http://localhost:4317/runtime/ blob:;');
  });
});
