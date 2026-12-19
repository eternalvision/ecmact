import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineBlogRoll } from '@site/widgets/blogRoll';
import { mountWidget } from '@tests/widgets/helpers';

defineBlogRoll();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.lang = '';
  document.body.replaceChildren();
});

/** Finds the rows of the list. */
const rows = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('ol > li')];
const posts = (list: unknown) => ({ posts: JSON.stringify(list) });

describe('blog-roll', () => {
  it('shows three sample posts, says that they are a sample and links nowhere', async () => {
    const { root, text, element } = await mountWidget('blog-roll');
    expect(rows(root)).toHaveLength(3);
    expect(text()).toContain('Latest posts');
    expect(text()).toContain('Sample posts, newest first');
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('.all')).toBeNull();
    expect(element.shadowRoot?.querySelector('.day b')?.textContent).toBe('2');
    expect(root.querySelector('.day small')?.textContent).toBe('Dec');
  });

  it('draws a post of the host: title, day, month and reading time as text', async () => {
    const { root } = await mountWidget('blog-roll', {
      heading: 'Notes',
      intro: 'Every other week',
      ...posts([{ title: 'A <b>bold</b> post', date: '2026-03-07', minutes: 5 }]),
    });
    const [row] = rows(root);
    expect(root.querySelector('h4')?.textContent).toBe('Notes');
    expect(root.querySelector('header p')?.textContent).toBe('Every other week');
    expect(row?.querySelector('.t')?.textContent).toBe('A <b>bold</b> post');
    expect(row?.querySelector('.t b')).toBeNull();
    expect(row?.querySelector('.day b')?.textContent).toBe('7');
    expect(row?.querySelector('.day small')?.textContent).toBe('Mar');
    expect(row?.querySelector('.txt small')?.textContent).toBe('5 min read');
  });

  it('writes the month in the language of the page and the day by the date, not by the time zone', async () => {
    document.documentElement.lang = 'ru';
    const { root } = await mountWidget('blog-roll', posts([{ title: 'T', date: '2026-01-01' }]));
    expect(root.querySelector('.day b')?.textContent).toBe('1');
    expect(root.querySelector('.day small')?.textContent).toMatch(/янв/);
  });

  it('falls back to English for a language the browser rejects', async () => {
    document.documentElement.lang = 'not a tag';
    const { root } = await mountWidget('blog-roll', posts([{ title: 'T', date: '2026-02-01' }]));
    expect(root.querySelector('.day small')?.textContent).toBe('Feb');
  });

  it('uses the default line under the heading when the host gives none', async () => {
    const { root } = await mountWidget('blog-roll', posts([{ title: 'T' }]));
    expect(root.querySelector('header p')?.textContent).toBe('Newest first');
  });

  it('draws a post with no date or an invalid date without a day, and a bad reading time without one', async () => {
    const { root } = await mountWidget(
      'blog-roll',
      posts([
        { title: 'No date' },
        { title: 'Bad date', date: 'soon', minutes: 'many' },
        { title: 'Zero', date: 5, minutes: 0 },
      ]),
    );
    rows(root).forEach((row) => {
      expect(row.querySelector('.day')).toBeNull();
      expect(row.querySelector('.txt small')).toBeNull();
    });
  });

  it('links a post only to an https address or a path, with a safe rel and the same tab', async () => {
    const { root } = await mountWidget(
      'blog-roll',
      posts([
        { title: 'One', href: 'https://example.com/one' },
        { title: 'Two', href: '/blog/two' },
        { title: 'Three', href: 'javascript:alert(1)' },
        { title: 'Four', href: 'http://example.com' },
        { title: 'Five', href: '//evil.example' },
        { title: 'Six' },
      ]),
    );
    const links = rows(root).map((row) => row.querySelector('a'));
    expect(links.map((link) => link?.getAttribute('href') ?? null)).toEqual([
      'https://example.com/one',
      '/blog/two',
      null,
      null,
      null,
      null,
    ]);
    links.slice(0, 2).forEach((link) => {
      expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
      expect(link?.getAttribute('target')).toBeNull();
    });
    expect(root.querySelectorAll('a')).toHaveLength(2);
  });

  it('draws the newest post as the one that draws its line once', async () => {
    const { root } = await mountWidget('blog-roll', posts([{ title: 'A' }, { title: 'B' }]));
    expect(rows(root).map((row) => row.classList.contains('fresh'))).toEqual([true, false]);
  });

  it('skips records without a title and shows at most six posts', async () => {
    const list = [{ date: '2026-01-01' }, { title: '   ' }, { title: 3 }].concat(
      Array.from({ length: 9 }, (_, i) => ({ title: `Post ${i}` }) as never),
    );
    const { root } = await mountWidget('blog-roll', posts(list));
    expect(rows(root).map((row) => row.querySelector('.t')?.textContent)).toEqual(
      Array.from({ length: 6 }, (_, i) => `Post ${i}`),
    );
  });

  it('shows the empty state of the look for an empty list and for a list with nothing usable', async () => {
    for (const value of ['[]', '[{"date":"2026-01-01"}]', '[1,2]']) {
      document.body.replaceChildren();
      const { root, text } = await mountWidget('blog-roll', { posts: value });
      expect(rows(root)).toHaveLength(0);
      expect(root.querySelector('.empty')?.textContent).toBe('No posts yet.');
      expect(text()).toContain('Latest posts');
    }
  });

  it('shows the sample for a malformed list and never throws', async () => {
    for (const value of ['not json', '{"a":1}', '', '   ']) {
      document.body.replaceChildren();
      const { root } = await mountWidget('blog-roll', { posts: value });
      expect(rows(root)).toHaveLength(3);
    }
  });

  it('links to all posts only when the address is safe, and names the link', async () => {
    const good = await mountWidget('blog-roll', { ...posts([{ title: 'A' }]), all: '/blog' });
    const link = good.root.querySelector<HTMLAnchorElement>('a.all');
    expect(link?.getAttribute('href')).toBe('/blog');
    expect(link?.textContent).toBe('Read all posts');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    document.body.replaceChildren();
    const named = await mountWidget('blog-roll', {
      ...posts([{ title: 'A' }]),
      all: 'https://example.com/blog',
      'all-label': 'More',
    });
    expect(named.root.querySelector('a.all')?.textContent).toBe('More');
    document.body.replaceChildren();
    const bad = await mountWidget('blog-roll', { ...posts([{ title: 'A' }]), all: 'javascript:x' });
    expect(bad.root.querySelector('a.all')).toBeNull();
  });

  it('follows a change of the attribute', async () => {
    const { root, element } = await mountWidget('blog-roll', posts([{ title: 'A' }]));
    element.setAttribute('posts', JSON.stringify([{ title: 'X' }, { title: 'Y' }]));
    await vi.advanceTimersByTimeAsync(0);
    expect(rows(root)).toHaveLength(2);
  });

  it('takes an empty heading or link text as the default', async () => {
    const { root } = await mountWidget('blog-roll', {
      ...posts([{ title: 'A' }]),
      heading: ' ',
      all: '/blog',
      'all-label': '',
    });
    expect(root.querySelector('h4')?.textContent).toBe('Latest posts');
    expect(root.querySelector('a.all')?.textContent).toBe('Read all posts');
  });

  it('marks the sample as a sample whatever the host wrote in the heading and the intro', async () => {
    const { root } = await mountWidget('blog-roll', {
      heading: 'Our blog',
      intro: 'Fresh notes',
      posts: '[{bad',
    });
    expect(rows(root)).toHaveLength(3);
    expect(root.querySelector('.sample')?.textContent).toBe('Sample posts, not real ones.');
    document.body.replaceChildren();
    const real = await mountWidget('blog-roll', posts([{ title: 'A' }]));
    expect(real.root.querySelector('.sample')).toBeNull();
  });

  it('never shows a reading time of zero minutes', async () => {
    const { root } = await mountWidget('blog-roll', posts([{ title: 'A', minutes: 0.3 }]));
    expect(root.querySelector('.txt small')?.textContent).toBe('1 min read');
  });
});
