import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineLinkTree } from '@site/widgets/linkTree';
import { mountWidget } from '@tests/widgets/helpers';

defineLinkTree();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const leaves = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('.leaf')];
const links = (list: unknown) => ({ links: JSON.stringify(list) });

describe('link-tree', () => {
  it('shows four sample leaves that link nowhere, and says that they are a sample', async () => {
    const { root, text } = await mountWidget('link-tree');
    expect(leaves(root).map((leaf) => leaf.querySelector('.name')?.textContent)).toEqual([
      'Code',
      'Portfolio',
      'Playlists',
      'Packages',
    ]);
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('h3')?.textContent).toBe('Sample Name, elsewhere');
    expect(root.querySelector('.sub')?.textContent).toBe('Four places to follow along.');
    expect(text()).toContain('Sample profiles.');
    expect(root.querySelectorAll('.blade svg')).toHaveLength(4);
    expect(root.querySelector('svg.vine')).not.toBeNull();
  });

  it('draws a link of the host as a leaf that opens in a new tab with a safe rel', async () => {
    const { root } = await mountWidget('link-tree', {
      heading: 'Ada <b>King</b>',
      intro: 'Find me',
      ...links([
        { label: 'Code', href: 'https://example.com/code', icon: 'code' },
        { label: 'Work', href: '/work', icon: 'work' },
      ]),
    });
    const [one, two] = leaves(root);
    expect(root.querySelector('h3')?.textContent).toBe('Ada <b>King</b>');
    expect(root.querySelector('h3 b')).toBeNull();
    expect(root.querySelector('.sub')?.textContent).toBe('Find me');
    expect(one?.localName).toBe('a');
    expect(one?.getAttribute('href')).toBe('https://example.com/code');
    expect(one?.getAttribute('target')).toBe('_blank');
    expect(one?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(two?.getAttribute('href')).toBe('/work');
    expect(root.querySelector('.note')?.textContent).toBe('Each link opens in a new tab.');
  });

  it('drops a link with an unsafe or missing address or without a label, and never throws', async () => {
    const { root } = await mountWidget(
      'link-tree',
      links([
        { label: 'Bad', href: 'javascript:alert(1)' },
        { label: 'Http', href: 'http://example.com' },
        { label: 'Slashes', href: '//evil.test' },
        { label: '', href: 'https://example.com' },
        { href: 'https://example.com' },
        { label: 'No address' },
        { label: 'Good', href: 'https://example.com/good' },
      ]),
    );
    expect(leaves(root).map((leaf) => leaf.querySelector('.name')?.textContent)).toEqual(['Good']);
  });

  it('shows at most four leaves and sets the columns by their count', async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({
      label: `L${i}`,
      href: `https://example.com/${i}`,
    }));
    const four = await mountWidget('link-tree', links(many));
    expect(leaves(four.root)).toHaveLength(4);
    expect(four.root.querySelector('.sprig')?.className).toBe('sprig c4');
    document.body.replaceChildren();
    const two = await mountWidget('link-tree', links(many.slice(0, 2)));
    expect(two.root.querySelector('.sprig')?.className).toBe('sprig c2');
  });

  it('gives the leaves their tones in turn, and lowers every second one', async () => {
    const { root: r } = await mountWidget(
      'link-tree',
      links(Array.from({ length: 4 }, (_, i) => ({ label: `L${i}`, href: '/x' }))),
    );
    expect(leaves(r).map((leaf) => leaf.className)).toEqual([
      'leaf pist',
      'leaf peach low',
      'leaf sky',
      'leaf butter low',
    ]);
  });

  it('draws a plain link icon for an icon it does not know or none', async () => {
    const { root: r } = await mountWidget(
      'link-tree',
      links([
        { label: 'A', href: '/a', icon: 'nope' },
        { label: 'B', href: '/b' },
        { label: 'C', href: '/c', icon: 'toString' },
        { label: 'D', href: '/d', icon: '__proto__' },
      ]),
    );
    const paths = leaves(r).map((leaf) => leaf.querySelector('.blade svg')?.innerHTML);
    expect(paths[0]).toBe(paths[1]);
    expect(paths[2]).toBe(paths[0]);
    expect(paths[3]).toBe(paths[0]);
    document.body.replaceChildren();
    const known = await mountWidget(
      'link-tree',
      links([{ label: 'M', href: '/m', icon: 'music' }]),
    );
    expect(leaves(known.root)[0]?.querySelector('.blade svg')?.innerHTML).not.toBe(paths[0]);
  });

  it('shows the empty state for an empty list or for nothing usable', async () => {
    for (const value of ['[]', '[{"label":"x"}]', '[1]']) {
      document.body.replaceChildren();
      const { root: r } = await mountWidget('link-tree', { links: value, heading: 'Me' });
      expect(leaves(r)).toHaveLength(0);
      expect(r.querySelector('.empty')?.textContent).toBe('No links yet.');
      expect(r.querySelector('h3')?.textContent).toBe('Me');
      expect(r.querySelector('.note')).toBeNull();
    }
  });

  it('shows the sample for a malformed list, and leaves out a heading that the host did not give', async () => {
    for (const value of ['nope', '{}', '']) {
      document.body.replaceChildren();
      const { root: r } = await mountWidget('link-tree', { links: value });
      expect(leaves(r)).toHaveLength(4);
    }
    document.body.replaceChildren();
    const { root: r } = await mountWidget('link-tree', links([{ label: 'A', href: '/a' }]));
    expect(r.querySelector('h3')).toBeNull();
    expect(r.querySelector('.sub')).toBeNull();
  });

  it('follows a change of the attribute', async () => {
    const { root: r, element } = await mountWidget(
      'link-tree',
      links([{ label: 'A', href: '/a' }]),
    );
    element.setAttribute(
      'links',
      JSON.stringify([
        { label: 'B', href: '/b' },
        { label: 'C', href: '/c' },
      ]),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(leaves(r)).toHaveLength(2);
  });
});
