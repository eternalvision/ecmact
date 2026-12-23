import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  announcer,
  currencySign,
  fontAddress,
  fontFamily,
  fontPrefix,
  money,
  moveIndex,
  plain,
  readNumber,
  readRecords,
  safeHref,
  svgIcon,
  svg,
  useFonts,
  type SvgSpec,
  widgetCss,
} from '@site/widgets/kit';
import type { FontFamily } from '@site/widgets/fonts';

afterEach(() => {
  document.documentElement.lang = '';
});

describe('widgetCss', () => {
  it('starts with the reset that keeps the page out and lets hidden win, then the rules of the widget', () => {
    const text = widgetCss('.a { color: red; }');
    expect(text).toContain(':host { all: initial; }');
    expect(text).toContain(':host([hidden]) { display: none; }');
    expect(text).toContain('[hidden] { display: none !important; }');
    expect(text.indexOf('.a { color: red; }')).toBeGreaterThan(text.indexOf('[hidden]'));
  });
});

describe('money', () => {
  it('formats an amount in a currency', () => {
    expect(money(1234, 'USD')).toBe('$1,234');
  });

  it('writes the amount the way the language of the page does', () => {
    document.documentElement.lang = 'de';
    expect(money(1234, 'EUR')).toMatch(/1\.234\s€/);
  });

  it('falls back to English for a language tag the browser rejects', () => {
    document.documentElement.lang = 'not a language';
    expect(money(1234, 'USD')).toBe('$1,234');
  });

  it('falls back to plain text for an unknown currency', () => {
    expect(money(12.4, 'nope')).toBe('12 nope');
    expect(money(12.4, 'nope', 2)).toBe('12.40 nope');
  });

  it('shows the decimals that are asked for', () => {
    expect(money(1.84, 'USD', 2)).toBe('$1.84');
    expect(money(184, 'USD', 2)).toBe('$184.00');
  });
});

describe('currencySign', () => {
  it('gives the short sign of a currency, and the code where there is none', () => {
    expect(currencySign('EUR')).toBe('€');
    expect(currencySign('CZK')).toBe('Kč');
    expect(currencySign('USD')).toBe('$');
    expect(currencySign('CHF')).toBe('CHF');
  });

  it('gives the code back for a code the browser rejects', () => {
    expect(currencySign('nope')).toBe('nope');
  });
});

describe('plain', () => {
  it('writes a number the way the language of the page does, with the decimals asked for', () => {
    expect(plain(1234)).toBe('1,234');
    expect(plain(1.5, 2)).toBe('1.50');
    document.documentElement.lang = 'de';
    expect(plain(1234.5, 1)).toBe('1.234,5');
  });
});

describe('moveIndex', () => {
  it('moves to the next and the previous item, wrapping around, and to the ends', () => {
    expect(moveIndex('ArrowRight', 0, 3)).toBe(1);
    expect(moveIndex('ArrowDown', 2, 3)).toBe(0);
    expect(moveIndex('ArrowLeft', 1, 3)).toBe(0);
    expect(moveIndex('ArrowUp', 0, 3)).toBe(2);
    expect(moveIndex('Home', 2, 3)).toBe(0);
    expect(moveIndex('End', 0, 3)).toBe(2);
  });

  it('moves nothing for any other key', () => {
    expect(moveIndex('Enter', 1, 3)).toBeUndefined();
    expect(moveIndex('a', 1, 3)).toBeUndefined();
  });
});

describe('readNumber', () => {
  it('reads a number and falls back for anything that is not one', () => {
    expect(readNumber('45', 12)).toBe(45);
    expect(readNumber('0', 12)).toBe(0);
    expect(readNumber('', 12)).toBe(12);
    expect(readNumber('  ', 12)).toBe(12);
    expect(readNumber(null, 12)).toBe(12);
    expect(readNumber(undefined, 12)).toBe(12);
    expect(readNumber('abc', 12)).toBe(12);
    expect(readNumber('1,5', 12)).toBe(12);
    expect(readNumber('Infinity', 12)).toBe(12);
  });

  it('rejects a number below the minimum', () => {
    expect(readNumber('-5', 12)).toBe(12);
    expect(readNumber('-5', 12, -10)).toBe(-5);
  });
});

describe('announcer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes a different message at once and clears with an empty text', () => {
    const target = { value: '' };
    const { say } = announcer(target);
    say('one');
    expect(target.value).toBe('one');
    say('two');
    expect(target.value).toBe('two');
    say('');
    expect(target.value).toBe('');
    say('');
    expect(target.value).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears a message that repeats and writes it again after a gap', async () => {
    const target = { value: '' };
    const { say } = announcer(target);
    say('same');
    say('same');
    expect(target.value).toBe('');
    await vi.advanceTimersByTimeAsync(60);
    expect(target.value).toBe('same');
  });

  it('drops a waiting message when another one comes or when it is stopped', async () => {
    const target = { value: 'same' };
    const { say, stop } = announcer(target);
    say('same');
    say('other');
    await vi.advanceTimersByTimeAsync(100);
    expect(target.value).toBe('other');
    say('other');
    stop();
    await vi.advanceTimersByTimeAsync(100);
    expect(target.value).toBe('');
  });
});

const bundle = 'https://site.example/ecmact/embed/ecmact-widgets.js';

/** A manifest of two families, as `fonts.ts` makes it. */
const manifest: Record<string, FontFamily> = {
  'big-serif': {
    files: [
      { file: 'big-serif-latin.woff2', weight: '400 700', style: 'normal', range: 'U+0000-00FF' },
      {
        file: 'big-serif-cyrillic.woff2',
        weight: '400 700',
        style: 'normal',
        range: 'U+0400-045F',
      },
    ],
  },
  'small-mono': {
    files: [
      { file: 'small-mono-latin.woff2', weight: '500', style: 'italic', range: 'U+0000-00FF' },
    ],
  },
};

/** What the page has added to its fonts. */
const added: { family: string; source: string; descriptors: FontFaceDescriptors }[] = [];

/** The stand-in for `FontFace`. */
class FakeFace {
  family: string;
  source: string;
  descriptors: FontFaceDescriptors;

  /**
   * Keeps what the widget asked for.
   *
   * @param family - The family name.
   * @param source - The source.
   * @param descriptors - The descriptors.
   */
  constructor(family: string, source: string, descriptors: FontFaceDescriptors = {}) {
    this.family = family;
    this.source = source;
    this.descriptors = descriptors;
  }
}

/**
 * Loads a fresh copy of `kit.ts` as a script of the given address starts it: `document.currentScript` is what the
 * bundle reads when it starts.
 *
 * @param address - The address of the script, or `undefined` for a page that has none.
 * @returns The fresh module.
 */
const loadKit = async (address: string | undefined) => {
  vi.resetModules();
  const script =
    address === undefined
      ? null
      : Object.assign(document.createElement('script'), { src: address });
  Object.defineProperty(document, 'currentScript', { configurable: true, get: () => script });
  const fresh = await import('@site/widgets/kit');
  Object.defineProperty(document, 'currentScript', { configurable: true, get: () => null });
  return fresh;
};

describe('the fonts of the looks (V06, D108)', () => {
  beforeEach(() => {
    added.length = 0;
    vi.stubGlobal('FontFace', FakeFace);
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { add: (face: FakeFace) => added.push(face) },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
    Reflect.deleteProperty(document, 'currentScript');
  });

  it('prefixes every family name with the prefix of the project', () => {
    expect(fontPrefix).toBe('ecmact-w-');
    expect(fontFamily('newsreader')).toBe('ecmact-w-newsreader');
  });

  it('makes a font address from the address of the bundle, beside it, on the same origin', async () => {
    const kit = await loadKit(bundle);
    expect(kit.fontAddress('big-serif-latin.woff2')).toBe(
      'https://site.example/ecmact/embed/fonts/big-serif-latin.woff2',
    );
  });

  it('makes no address when the bundle has none, or when a file name is not a plain woff2 name', async () => {
    expect((await loadKit(undefined)).fontAddress('a.woff2')).toBeUndefined();
    const kit = await loadKit(bundle);
    expect(kit.fontAddress('../a.woff2')).toBeUndefined();
    expect(kit.fontAddress('//evil.example/a.woff2')).toBeUndefined();
    expect(kit.fontAddress('https://evil.example/a.woff2')).toBeUndefined();
    expect(kit.fontAddress('a.ttf')).toBeUndefined();
    expect(fontAddress('a.woff2')).toBeUndefined();
  });

  it('makes no address, and throws nothing, when the bundle was not a script of the web', async () => {
    const kit = await loadKit('blob:https://site.example/1234');
    expect(kit.fontAddress('a.woff2')).toBeUndefined();
    expect(() => kit.useFonts(['big-serif'], manifest)).not.toThrow();
    expect(added).toHaveLength(0);
    expect((await loadKit('data:text/javascript,1')).fontAddress('a.woff2')).toBeUndefined();
    expect((await loadKit('http://localhost:5173/embed/w.js')).fontAddress('a.woff2')).toBe(
      'http://localhost:5173/embed/fonts/a.woff2',
    );
    expect((await loadKit('file:///site/embed/w.js')).fontAddress('a.woff2')).toBeUndefined();
    expect((await loadKit('about:blank')).fontAddress('a.woff2')).toBeUndefined();
  });

  it('makes no address when the browser cannot build one from the address of the bundle', async () => {
    const kit = await loadKit(bundle);
    vi.stubGlobal('URL', function refuse() {
      throw new TypeError('Invalid URL');
    });
    expect(kit.fontAddress('a.woff2')).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('quotes the source, so that a bracket in the path of the bundle cannot break it, and passes a width', async () => {
    const kit = await loadKit('https://site.example/a(b)/embed/ecmact-widgets.js');
    kit.useFonts(['wide'], {
      wide: {
        files: [
          {
            file: 'wide.woff2',
            weight: '400',
            style: 'normal',
            stretch: '112.5%',
            range: 'U+0000-00FF',
          },
        ],
      },
    });
    expect(added[0]!.source).toBe('url("https://site.example/a(b)/embed/fonts/wide.woff2")');
    expect(added[0]!.descriptors).toMatchObject({ stretch: '112.5%' });
  });

  it('registers each file at the level of the document, under the prefixed name, with its range', async () => {
    const kit = await loadKit(bundle);
    kit.useFonts(['big-serif', 'small-mono'], manifest);
    expect(added.map((face) => face.family)).toEqual([
      'ecmact-w-big-serif',
      'ecmact-w-big-serif',
      'ecmact-w-small-mono',
    ]);
    expect(added[1]).toMatchObject({
      source: 'url("https://site.example/ecmact/embed/fonts/big-serif-cyrillic.woff2")',
      descriptors: {
        weight: '400 700',
        style: 'normal',
        unicodeRange: 'U+0400-045F',
        display: 'swap',
      },
    });
    expect(added[2]!.descriptors).toMatchObject({ weight: '500', style: 'italic' });
  });

  it('asks for a family once, however many widgets use it, and for no family nobody uses', async () => {
    const kit = await loadKit(bundle);
    kit.useFonts([], manifest);
    expect(added).toHaveLength(0);
    kit.useFonts(['small-mono'], manifest);
    kit.useFonts(['small-mono'], manifest);
    expect(added).toHaveLength(1);
  });

  it('does nothing for a family that is not in the manifest', async () => {
    const kit = await loadKit(bundle);
    expect(() => kit.useFonts(['nope'], manifest)).not.toThrow();
    expect(added).toHaveLength(0);
  });

  it('registers nothing, and throws nothing, when the bundle has no address', async () => {
    const kit = await loadKit(undefined);
    expect(() => kit.useFonts(['big-serif'], manifest)).not.toThrow();
    expect(added).toHaveLength(0);
  });

  it('registers nothing where the browser has no FontFace or no font set', async () => {
    const kit = await loadKit(bundle);
    vi.stubGlobal('FontFace', undefined);
    kit.useFonts(['big-serif'], manifest);
    vi.stubGlobal('FontFace', FakeFace);
    Reflect.deleteProperty(document, 'fonts');
    kit.useFonts(['small-mono'], manifest);
    expect(added).toHaveLength(0);
  });

  it('throws nothing when the browser refuses a face or the font set', async () => {
    const kit = await loadKit(bundle);
    vi.stubGlobal('FontFace', () => {
      throw new SyntaxError('bad descriptor');
    });
    expect(() => kit.useFonts(['big-serif'], manifest)).not.toThrow();
    vi.stubGlobal('FontFace', FakeFace);
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        add: () => {
          throw new DOMException('no', 'InvalidStateError');
        },
      },
    });
    expect(() => kit.useFonts(['small-mono'], manifest)).not.toThrow();
  });

  it('calls the module of the page with the real manifest without throwing', () => {
    expect(() => useFonts([])).not.toThrow();
  });
});

describe('safeHref', () => {
  it('keeps an https address and a path of the host', () => {
    expect(safeHref('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeHref('  /blog/post  ')).toBe('/blog/post');
    expect(safeHref('/')).toBe('/');
  });

  it('drops javascript, data, http, protocol-relative, backslash, malformed and empty values', () => {
    [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'data:text/html,x',
      'http://example.com',
      '//example.com',
      '/\\example.com',
      '/a\nb',
      'https://',
      'example.com',
      '',
      '   ',
    ].forEach((value) => expect(safeHref(value), value).toBeUndefined());
  });
});

describe('readRecords', () => {
  it('reads a JSON array of objects and skips every other item', () => {
    expect(readRecords('[{"a":1}, 3, null, "x", [1], {"b":"c"}]')).toEqual([{ a: 1 }, { b: 'c' }]);
    expect(readRecords('[]')).toEqual([]);
  });

  it('gives nothing for an empty, malformed or non-array value', () => {
    ['', '  ', '{"a":1}', 'nope', '[', '5', 'null'].forEach((value) =>
      expect(readRecords(value), value).toBeUndefined(),
    );
  });
});

describe('svgIcon', () => {
  const spec: SvgSpec = ['svg', { viewBox: '0 0 2 2' }, [['path', { d: 'M0 0h2' }]]];

  it('makes SVG elements in the right namespace from a description, and hides the outer one', () => {
    const icon = svgIcon(spec);
    expect(icon.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(icon.getAttribute('viewBox')).toBe('0 0 2 2');
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    const path = icon.querySelector('path');
    expect(path?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(path?.getAttribute('d')).toBe('M0 0h2');
    expect(path?.hasAttribute('aria-hidden')).toBe(false);
  });

  it('makes a fresh element on every call, and one with no children', () => {
    expect(svgIcon(spec)).not.toBe(svgIcon(spec));
    expect(svgIcon(['svg', {}]).childElementCount).toBe(0);
  });

  it('never parses markup, so a page that enforces Trusted Types does not break it', () => {
    const set = vi.fn(() => {
      throw new TypeError('Trusted Types');
    });
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, set });
    try {
      expect(() => svgIcon(spec)).not.toThrow();
    } finally {
      Object.defineProperty(Element.prototype, 'innerHTML', original!);
    }
    expect(set).not.toHaveBeenCalled();
  });
});

describe('svg', () => {
  it('makes an element of the SVG namespace with its attributes and children, set as attributes and never as markup', () => {
    const path = svg('path', { d: 'M0,0L1,1' });
    const root = svg('svg', { viewBox: '0 0 2 2', title: '<b>x</b>' }, path);
    expect(root.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(root.getAttribute('viewBox')).toBe('0 0 2 2');
    expect(root.getAttribute('title')).toBe('<b>x</b>');
    expect(root.firstElementChild).toBe(path);
    expect(root.querySelector('b')).toBeNull();
    expect(svg('g').attributes).toHaveLength(0);
  });

  it.each(['script', 'foreignObject', 'use', 'image', 'a', 'style', 'animate', 'set'])(
    'refuses the element %s',
    (name) => {
      expect(() => svg(name)).toThrow('refused');
    },
  );

  it.each(['onload', 'onclick', 'href', 'xlink:href'])('refuses the attribute %s', (name) => {
    expect(() => svg('path', { [name]: 'x' })).toThrow('refused');
  });
});
