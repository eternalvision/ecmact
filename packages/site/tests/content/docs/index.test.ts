import { describe, expect, it } from 'vitest';
import type { DocPage } from '@site/content/types';
import { validatePage } from '@tests/content/validate';
import { docs, docsFor, findDoc, groups, neighbours } from '@site/content/docs/index';

describe('docs', () => {
  it('has unique slugs', () => {
    const slugs = docs.map((page) => page.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('puts every page in a group, and every group has pages', () => {
    docs.forEach((page) => expect(groups).toContain(page.group));
    groups.forEach((group) => expect(docs.some((page) => page.group === group)).toBe(true));
  });

  it('keeps the pages of a group together, in the order of the groups', () => {
    const order = docs.map((page) => groups.indexOf(page.group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('starts with getting started', () => {
    expect(docs[0]?.slug).toBe('getting-started');
  });
});

describe('findDoc', () => {
  it('finds a page by slug', () => {
    expect(findDoc('routing')?.title).toBe('Routing');
    expect(findDoc('nope')).toBeUndefined();
  });
});

describe('neighbours', () => {
  it('gives the page before and after', () => {
    expect(neighbours('comparison')).toEqual({ previous: docs[0], next: docs[2] });
  });

  it('has nothing before the first page and nothing after the last', () => {
    expect(neighbours(docs[0]!.slug).previous).toBeUndefined();
    expect(neighbours(docs.at(-1)!.slug).next).toBeUndefined();
  });
});

describe('docsFor', () => {
  it('lists the English pages by default and the Russian ones on request', () => {
    expect(docsFor()).toBe(docsFor('en'));
    expect(docsFor('ru')).toHaveLength(docsFor('en').length);
    expect(docsFor('ru')[0]?.title).toBe('Быстрый старт');
    expect(docsFor('ru').map((page) => page.slug)).toEqual(docsFor('en').map((page) => page.slug));
  });

  it('finds and links the pages of a language', () => {
    expect(findDoc('routing', 'ru')?.title).toBe('Роутинг');
    expect(neighbours('routing', 'ru').next?.title).toBe('Управление состоянием');
  });
});

const pageWith = (...links: string[]): DocPage => ({
  slug: 'limitations',
  title: 'Limits',
  summary: 'A page for the link check.',
  group: 'Start',
  blocks: [{ type: 'p', text: links.map((link) => `[link](${link})`).join(' ') }],
});

describe('the link check of the guides (validatePage)', () => {
  it('reports a fragment that points at nothing, and the id of an old demo', () => {
    const page = pageWith(
      '/docs/limitations#nope',
      '/examples#nope',
      '/widgets#nope',
      '/examples#counter',
    );
    expect(validatePage(page, 'limitations')).toEqual([
      'broken link /docs/limitations#nope',
      'broken link /examples#nope',
      'broken link /widgets#nope',
      'broken link /examples#counter',
    ]);
  });

  it('accepts a heading id, an alias, a current demo id and a current widget tag', () => {
    const page = pageWith(
      '/docs/limitations#limits-described-on-other-pages-and-known-issues',
      '/docs/limitations#limits-described-on-other-pages',
      '/docs/limitations#design-limits',
      '/examples#exposure',
      '/widgets#row-counter',
    );
    expect(validatePage(page, 'limitations')).toEqual([]);
  });
});
