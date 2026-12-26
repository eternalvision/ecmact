import { describe, expect, it } from 'vitest';
import { indexLimit, readIndex, scopesOf, search, searchable } from '@site/widgets/search';

const entry = (title: string, hint = '', scope = 'Docs', href = '/a') => ({
  title,
  hint,
  href,
  scope,
});

const index = [
  entry('Computed values', 'computed()'),
  entry('Signals', 'signal()'),
  entry('Define a widget', 'defineWidget()', 'Widgets'),
  entry('Embed on any page', '<script>'),
  entry('Signal forms', '', 'Widgets'),
];

const titles = (query: string, scope: string | undefined, max = 3) =>
  search(searchable(index), query, scope, max).map((found) => found.title);

describe('readIndex', () => {
  it('reads the shape of section 7.5, with an empty hint and scope where they are missing', () => {
    expect(readIndex(index)).toEqual(index);
    expect(readIndex([{ title: 'A', href: '/a', extra: 1, hint: 7, scope: null }])).toEqual([
      { title: 'A', href: '/a', hint: '', scope: '' },
    ]);
  });

  it('leaves out an item without a title or an address, and reads nothing as another shape', () => {
    const items = [null, 7, 'x', { title: ' ', href: '/a' }, { title: 'A' }, { href: '/a' }];
    expect(readIndex([...items, entry('B')])).toEqual([entry('B')]);
    expect(readIndex(items)).toBeUndefined();
    expect(readIndex([])).toEqual([]);
    [{}, 7, 'x', null, undefined].forEach((raw) => expect(readIndex(raw)).toBeUndefined());
  });

  it('reads at most two thousand entries', () => {
    const many = Array.from({ length: indexLimit + 5 }, (_, at) => entry(`t${at}`));
    expect(readIndex(many)).toHaveLength(indexLimit);
  });
});

describe('scopesOf', () => {
  it('names the scopes of the entries, each once, in their order', () => {
    expect(scopesOf(index)).toEqual(['Docs', 'Widgets']);
    expect(scopesOf([entry('A', '', ' ')])).toEqual([]);
  });
});

describe('search', () => {
  it('looks in the title and the hint without case, a match at the start of the title first', () => {
    expect(titles('SIG', 'Docs')).toEqual(['Signals']);
    expect(titles('si', undefined)).toEqual(['Signals', 'Signal forms']);
    expect(titles('  co ', 'Docs')).toEqual(['Computed values']);
    expect(titles('script', 'Docs')).toEqual(['Embed on any page']);
    expect(titles('e', undefined, 10)).toEqual([
      'Embed on any page',
      'Computed values',
      'Define a widget',
    ]);
  });

  it('finds an entry that names no scope in every scope (section 7.5)', () => {
    const open = searchable([entry('Signals everywhere', '', ''), entry('Signals in docs')]);
    expect(search(open, 'signals', 'Widgets', 3).map((found) => found.title)).toEqual([
      'Signals everywhere',
    ]);
    expect(search(open, 'signals', 'Docs', 3)).toHaveLength(2);
  });

  it('keeps the scope and the most results', () => {
    expect(titles('signal', 'Widgets')).toEqual(['Signal forms']);
    expect(titles('e', undefined, 1)).toEqual(['Embed on any page']);
    expect(titles('e', undefined, 2)).toEqual(['Embed on any page', 'Computed values']);
    const starts = searchable([entry('ab'), entry('ac'), entry('ad')]);
    expect(search(starts, 'a', undefined, 2).map((found) => found.title)).toEqual(['ab', 'ac']);
  });

  it('finds nothing for an empty query, one space, and a query of two thousand characters', () => {
    ['', ' ', 'z'.repeat(2000)].forEach((query) => expect(titles(query, 'Docs')).toEqual([]));
  });
});
