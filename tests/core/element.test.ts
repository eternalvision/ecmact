import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signal } from '@em';
import * as env from '@em/utils/env';
import { build, createElement, isIgnoredKey, splitArgs } from '@em/core/element';
import { resetWarnings } from '@em/utils/warn';

vi.mock('@em/utils/env', { spy: true });

let spy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  spy.mockRestore();
  vi.mocked(env.pageTrustedTypes).mockRestore();
  resetWarnings();
});

describe('isIgnoredKey', () => {
  it('ignores symbols and then', () => {
    expect(isIgnoredKey(Symbol('x'))).toBe(true);
    expect(isIgnoredKey('then')).toBe(true);
  });

  it('accepts ordinary names', () => {
    expect(isIgnoredKey('div')).toBe(false);
  });
});

describe('splitArgs', () => {
  it('takes a plain object first as the props', () => {
    const props = { id: 'a' };
    expect(splitArgs([props, 'x', 'y'])).toEqual([props, ['x', 'y']]);
  });

  it('treats everything else as children', () => {
    const node = document.createElement('i');
    const list = ['a'];
    const count = signal(1);
    const fn = () => 'x';
    expect(splitArgs([node, 'x'])).toEqual([{}, [node, 'x']]);
    expect(splitArgs([list])).toEqual([{}, [list]]);
    expect(splitArgs([count])).toEqual([{}, [count]]);
    expect(splitArgs([fn])).toEqual([{}, [fn]]);
    expect(splitArgs([null, 'x'])).toEqual([{}, [null, 'x']]);
    expect(splitArgs([])).toEqual([{}, []]);
  });
});

describe('createElement', () => {
  it('creates a plain element with props and children', () => {
    const element = createElement('p', [{ class: 'note' }, 'Hello, ', document.createElement('b')]);
    expect(element.outerHTML).toBe('<p class="note">Hello, <b></b></p>');
  });

  it('creates an element from children only', () => {
    expect(createElement('span', ['a', 1]).outerHTML).toBe('<span>a1</span>');
  });

  it('calls ref with the finished element', () => {
    const ref = vi.fn((element: HTMLElement) => expect(element.textContent).toBe('x'));
    const element = createElement('div', [{ ref }, 'x']);
    expect(ref).toHaveBeenCalledWith(element);
  });

  it('sets the value of a select after its options are in place', () => {
    const option = (value: string) => createElement('option', [{ value }, value]);
    const select = createElement('select', [{ value: 'b' }, option('a'), option('b')]);
    expect((select as HTMLSelectElement).value).toBe('b');
  });
});

describe('build: html', () => {
  it('sets trusted markup and ignores the children with a warning', () => {
    const element = createElement('div', [{ html: '<b>bold</b>' }, 'ignored']);
    expect(element.innerHTML).toBe('<b>bold</b>');
    expect(spy).toHaveBeenCalledWith('ecmact: children are ignored when html is set');
  });

  it('does not warn without children', () => {
    createElement('div', [{ html: 'x' }]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('follows reactive markup and clears it for empty values', () => {
    const html = signal<string | null>('<i>a</i>');
    const element = createElement('div', [{ html }]);
    expect(element.innerHTML).toBe('<i>a</i>');
    html.value = null;
    expect(element.innerHTML).toBe('');
  });

  it('puts the content into the root and the props on the element', () => {
    const element = document.createElement('div');
    const root = element.attachShadow({ mode: 'open' });
    build(element, root, { id: 'host' }, ['inside']);
    expect(element.id).toBe('host');
    expect(root.textContent).toBe('inside');
    expect(element.childNodes).toHaveLength(0);
  });
});

/** A stand-in for a `TrustedHTML` of the page: only the accessor below recognises it. */
class FakeTrustedHTML {
  /** The markup it stands for. */
  readonly markup: string;

  /**
   * Makes the stand-in.
   *
   * @param markup - The markup.
   */
  constructor(markup: string) {
    this.markup = markup;
  }

  /**
   * Gives the markup, as a real `TrustedHTML` does.
   *
   * @returns The markup.
   */
  toString() {
    return this.markup;
  }
}

/**
 * Makes an accessor like `trustedTypes`: it recognises `FakeTrustedHTML` only.
 *
 * @param emptyHTML - The value of `emptyHTML`, or `undefined` for an accessor that has none.
 * @returns The accessor.
 */
const accessor = (emptyHTML?: FakeTrustedHTML): env.PageTrustedTypes => ({
  isHTML: (value) => value instanceof FakeTrustedHTML,
  emptyHTML,
});

/**
 * Applies `html` to an element whose `innerHTML` setter is a spy, so that the test sees the value that
 * reaches the sink, and not its string form.
 *
 * @param html - The `html` prop.
 * @param shadow - Whether the content goes into a shadow root.
 * @returns What the setter received, in order, and the element.
 */
const sink = (html: unknown, shadow = false) => {
  const element = document.createElement('div');
  const root = shadow ? element.attachShadow({ mode: 'open' }) : element;
  const received: unknown[] = [];
  Object.defineProperty(root, 'innerHTML', {
    configurable: true,
    set: (value: unknown) => received.push(value),
  });
  build(element, root, { html }, []);
  return { received, element, root };
};

describe('build: html tracking', () => {
  /**
   * Applies a reactive `html` to an element whose `innerHTML` setter reads a signal.
   *
   * @param make - Makes the `html` prop from the source signal.
   * @param fail - A value for which the setter throws.
   * @returns The source, the signal the setter reads, and what the setter received.
   */
  const watched = (make: (source: ReturnType<typeof signal<string>>) => unknown, fail?: string) => {
    const source = signal('<i>a</i>');
    const other = signal(0);
    const element = document.createElement('div');
    const received: unknown[] = [];
    Object.defineProperty(element, 'innerHTML', {
      configurable: true,
      set: (value: unknown) => {
        void other.value;
        if (value === fail) throw new TypeError('refused');
        received.push(value);
      },
    });
    build(element, element, { html: make(source) }, []);
    return { source, other, received };
  };

  it.each([
    ['a signal', (source: ReturnType<typeof signal<string>>) => source],
    ['a function', (source: ReturnType<typeof signal<string>>) => () => source.value],
  ])('tracks the getter of %s and not what the write reads', (_name, make) => {
    const { source, other, received } = watched(make);
    expect(received).toEqual(['<i>a</i>']);
    other.value = 1;
    expect(received).toEqual(['<i>a</i>']);
    source.value = '<b>b</b>';
    expect(received).toEqual(['<i>a</i>', '<b>b</b>']);
    other.value = 2;
    expect(received).toEqual(['<i>a</i>', '<b>b</b>']);
  });

  it('passes a refusal of the write to the writer and keeps tracking only the getter', () => {
    const { source, other, received } = watched((value) => value, '<bad>');
    expect(() => {
      source.value = '<bad>';
    }).toThrow(TypeError);
    source.value = '<b>b</b>';
    expect(received).toEqual(['<i>a</i>', '<b>b</b>']);
    other.value = 1;
    expect(received).toEqual(['<i>a</i>', '<b>b</b>']);
  });
});

describe('build: html with Trusted Types', () => {
  const empty = new FakeTrustedHTML('');

  it('hands a value that isHTML accepts to innerHTML as the object, on an element and a shadow root', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    const value = new FakeTrustedHTML('<b>x</b>');
    expect(sink(value).received).toEqual([value]);
    expect(sink(value).received[0]).toBe(value);
    expect(sink(value, true).received[0]).toBe(value);
  });

  it('renders the markup of such a value', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    const element = createElement('div', [{ html: new FakeTrustedHTML('<b>x</b>') }]);
    expect(element.innerHTML).toBe('<b>x</b>');
  });

  it('follows a function that changes from a trusted value to null', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    const html = signal<FakeTrustedHTML | null>(new FakeTrustedHTML('<i>a</i>'));
    const element = createElement('div', [{ html }]);
    expect(element.innerHTML).toBe('<i>a</i>');
    html.value = null;
    expect(element.innerHTML).toBe('');
  });

  it('clears with emptyHTML, as the object, for every value that is not markup', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    for (const value of [null, false, '', 7, { toString: () => '<b>x</b>' }, ['<b>x</b>']]) {
      expect(sink(value).received).toEqual([empty]);
      expect(sink(value).received[0]).toBe(empty);
      expect(sink(value, true).received[0]).toBe(empty);
    }
  });

  it('clears with emptyHTML for a signal and a function that return nothing', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    expect(sink(signal(null)).received[0]).toBe(empty);
    expect(sink(() => false).received[0]).toBe(empty);
  });

  it('writes a non-empty string as a string', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    expect(sink('<b>x</b>').received).toEqual(['<b>x</b>']);
  });

  it('does not catch what the setter throws for a string', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    const element = document.createElement('div');
    Object.defineProperty(element, 'innerHTML', {
      set: (value: unknown) => {
        if (typeof value === 'string' && value !== '')
          throw new TypeError('This document requires TrustedHTML');
      },
    });
    expect(() => build(element, element, { html: '<b>x</b>' }, [])).toThrow(TypeError);
    expect(() => build(element, element, { html: null }, [])).not.toThrow();
    expect(() => build(element, element, { html: '' }, [])).not.toThrow();
  });

  it('clears with an empty string where the accessor has isHTML and no emptyHTML (PAC-4)', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor());
    for (const value of [null, '', 7, { toString: () => '<b>x</b>' }]) {
      const { received } = sink(value);
      expect(received).toEqual(['']);
      expect(received[0]).not.toBeUndefined();
    }
  });

  it('gives a lookalike and a number an empty element', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(accessor(empty));
    const lookalike = createElement('div', [{ html: { toString: () => '<b>x</b>' } }]);
    const number = createElement('div', [{ html: 7 }]);
    expect(lookalike.innerHTML).toBe('');
    expect(number.innerHTML).toBe('');
  });
});

describe('build: html without Trusted Types', () => {
  it('gives an empty element for a non-string value, as 3.0 does (AC-06, AC-07)', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(undefined);
    for (const value of [new FakeTrustedHTML('<b>x</b>'), 7, { toString: () => '<b>x</b>' }]) {
      expect(createElement('div', [{ html: value }]).innerHTML).toBe('');
    }
  });

  it('writes a string and clears with an empty string', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(undefined);
    expect(sink('<b>x</b>').received).toEqual(['<b>x</b>']);
    expect(sink(null).received).toEqual(['']);
    expect(sink(null, true).received).toEqual(['']);
  });

  it('empties an element, a shadow root and a template as 3.0 does (AC-08)', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(undefined);
    for (const value of ['', null, 7]) {
      const element = createElement('div', [{ html: value }]);
      expect(element.innerHTML).toBe('');
      expect(element.childNodes).toHaveLength(0);

      const host = document.createElement('div');
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = '<i>old</i>';
      build(host, root, { html: value }, []);
      expect(root.childNodes).toHaveLength(0);

      const template = createElement('template', [{ html: value }]) as HTMLTemplateElement;
      expect(template.content.childNodes).toHaveLength(0);
    }
  });

  it('empties a template that held markup, which replaceChildren would not', () => {
    vi.mocked(env.pageTrustedTypes).mockReturnValue(undefined);
    const html = signal<string | null>('<b>x</b>');
    const template = createElement('template', [{ html }]) as HTMLTemplateElement;
    expect(template.content.childNodes).toHaveLength(1);
    html.value = null;
    expect(template.content.childNodes).toHaveLength(0);
  });
});

describe('build: html where trustedTypes has no isHTML (the tinyfill, a clobbered name)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('behaves as 3.0: an empty element, nothing throws, for an element, a shadow root and a template', () => {
    for (const stub of [{ createPolicy: () => ({}) }, document.createElement('a')]) {
      vi.stubGlobal('trustedTypes', stub);
      for (const value of [null, '', 7]) {
        expect(createElement('div', [{ html: value }]).childNodes).toHaveLength(0);
        const host = document.createElement('div');
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = '<i>old</i>';
        expect(() => build(host, root, { html: value }, [])).not.toThrow();
        expect(root.childNodes).toHaveLength(0);
        const template = createElement('template', [{ html: value }]) as HTMLTemplateElement;
        expect(template.content.childNodes).toHaveLength(0);
      }
      expect(createElement('div', [{ html: '<b>x</b>' }]).innerHTML).toBe('<b>x</b>');
    }
  });
});
