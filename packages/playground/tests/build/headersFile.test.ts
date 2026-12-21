import { describe, expect, it } from 'vitest';
import { headersOf, parseHeaders, resolveAsset } from '@play/build/headersFile';

/** The headers a file sends for a path. */
const sent = (text: string, path: string): Record<string, string> =>
  headersOf(parseHeaders(text), path);

describe('parseHeaders', () => {
  it('reads path lines and indented headers, and skips comments and empty lines', () => {
    expect(parseHeaders('# c\n/a\n  X-One: 1: 2\n\t# c\n\tX-Two:2\n\n/b\n  ! X-One\n')).toEqual([
      {
        path: '/a',
        set: [
          ['x-one', '1: 2'],
          ['x-two', '2'],
        ],
        detach: [],
      },
      { path: '/b', set: [], detach: ['x-one'] },
    ]);
  });

  it('merges two blocks of one path into one rule', () => {
    expect(parseHeaders('/a\n  X: 1\n/a\n  ! Y\n  X: 2\n')).toEqual([
      {
        path: '/a',
        set: [
          ['x', '1'],
          ['x', '2'],
        ],
        detach: ['y'],
      },
    ]);
  });

  it.each([
    ['a header before any path', '  X: 1\n'],
    ['a header without a colon', '/a\n  X\n'],
    ['a detach without a space', '/a\n  !X\n'],
    ['two splats', '/*/*\n  X: 1\n'],
    ['a placeholder', '/a/:name\n  X: 1\n'],
    ['an absolute address', 'https://play.ecmact.dev/a\n  X: 1\n'],
  ])('refuses %s', (_case, text) => {
    expect(() => parseHeaders(text)).toThrow('_headers');
  });
});

describe('headersOf', () => {
  it('applies every matching rule and joins a header set by two with a comma', () => {
    const text = '/a/*\n  X-Tag: two\n/*\n  X-Tag: one\n  X-All: yes\n';

    expect(sent(text, '/a/b')).toEqual({ 'x-tag': 'one, two', 'x-all': 'yes' });
  });

  it('matches a path without a splat exactly, and reads its dots as dots', () => {
    const text = '/preview.html\n  X: 1\n';

    expect(sent(text, '/preview.html')).toEqual({ x: '1' });
    expect(sent(text, '/previewxhtml')).toEqual({});
    expect(sent(text, '/preview.html/a')).toEqual({});
  });

  it('matches a splat greedily, across slashes and against nothing', () => {
    const text = '/runtime/*\n  X: 1\n';

    expect(sent(text, '/runtime/a/b.js')).toEqual({ x: '1' });
    expect(sent(text, '/runtime/')).toEqual({ x: '1' });
    expect(sent(text, '/runtime')).toEqual({});
  });

  it('detaches a header of a rule that sorts earlier, whatever the order in the file', () => {
    const text = '/a/b\n  ! X\n  X: narrow\n/a/*\n  X: wide\n';

    expect(sent(text, '/a/b')).toEqual({ x: 'narrow' });
  });

  it('cannot detach a header of a rule that sorts later', () => {
    // `!` sorts before `*`, so this rule runs before the splat
    expect(sent('/a/!\n  ! X\n/a/*\n  X: 1\n', '/a/!')).toEqual({ x: '1' });
  });
});

describe('resolveAsset', () => {
  const files = ['index.html', 'preview.html', 'guide/index.html', 'assets/a.js'];

  it.each([
    ['/', 'index.html'],
    ['/preview', 'preview.html'],
    ['/guide/', 'guide/index.html'],
    ['/assets/a.js', 'assets/a.js'],
  ])('serves %s', (path, file) => {
    expect(resolveAsset(path, files)).toEqual({ status: 200, file });
  });

  it.each([
    ['/index.html', '/'],
    ['/index', '/'],
    ['/preview.html', '/preview'],
    ['/preview/', '/preview'],
    ['/preview/index', '/preview'],
    ['/preview/index.html', '/preview'],
    ['/guide', '/guide/'],
    ['/guide.html', '/guide'],
    ['/guide/index', '/guide'],
    ['/guide/index.html', '/guide'],
  ])('redirects %s to %s with a 307', (path, location) => {
    expect(resolveAsset(path, files)).toEqual({ status: 307, location });
  });

  it('answers 404 to anything else, and to another case', () => {
    expect(resolveAsset('/nope', files)).toEqual({ status: 404 });
    expect(resolveAsset('/Preview', files)).toEqual({ status: 404 });
  });
});
