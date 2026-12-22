import { describe, expect, it } from 'vitest';
import { inlineScriptHashes, previewPage, shellPage } from '@play/build/preview';

const template = '<head><!-- importmap --></head><body><div id="app"></div><!-- bridge --></body>';

describe('previewPage', () => {
  it('writes the importmap of the runtime and the bridge where the template marks them', () => {
    expect(previewPage(template, '/runtime/abc/index.js', "a='$&'")).toBe(
      '<head><script type="importmap">{"imports":{"ecmact":"/runtime/abc/index.js"}}</script></head>' +
        `<body><div id="app"></div><script>a='$&'</script></body>`,
    );
  });

  it.each(['importmap', 'bridge'])('refuses a template without the %s mark', (mark) => {
    const broken = template.replace(`<!-- ${mark} -->`, '');

    expect(() => previewPage(broken, '/runtime/abc/index.js', '')).toThrow(mark);
  });
});

describe('inlineScriptHashes', () => {
  it('names each inline script the way a policy does', () => {
    // printf 'alert(1)' | openssl dgst -sha256 -binary | base64
    expect(inlineScriptHashes('<SCRIPT type="importmap">alert(1)</Script >')).toEqual([
      "'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='",
    ]);
  });

  it('takes every inline script and leaves out those with an address', () => {
    const html = '<script>a</script><script type="module" src="/a.js"></script><script>b</script>';

    expect(inlineScriptHashes(html)).toHaveLength(2);
  });
});

describe('shellPage', () => {
  it('writes each fact as a meta element before the end of the head', () => {
    expect(shellPage('<head><title>x</title></head>', { types: '/a.json', docs: 'q"&' })).toBe(
      '<head><title>x</title><meta name="play-types" content="/a.json" />' +
        '<meta name="play-docs" content="q&quot;&amp;" /></head>',
    );
  });

  it('refuses a page without a head', () => {
    expect(() => shellPage('<body></body>', {})).toThrow('head');
  });
});
