import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineNewsWire } from '@site/widgets/newsWire';
import { mountWidget } from '@tests/widgets/helpers';

defineNewsWire();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Finds the stops of the line. */
const stops = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('ol.line > li')];
const buttons = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('button')];
const releases = (list: unknown) => ({ releases: JSON.stringify(list) });

describe('news-wire', () => {
  it('shows three sample releases that claim no real version, says that they are a sample, and opens the newest', async () => {
    const { root, text } = await mountWidget('news-wire');
    expect(stops(root)).toHaveLength(3);
    expect(text()).toContain('Release notes');
    expect(text()).toContain('Sample release notes, newest first');
    expect(text()).not.toContain('ECMact');
    expect(stops(root).map((stop) => stop.querySelector('.v')?.textContent)).toEqual([
      '1.4',
      '1.3.1',
      '1.3',
    ]);
    expect(stops(root)[0]?.classList.contains('new')).toBe(true);
    expect(root.querySelector('.pin')).not.toBeNull();
    expect(buttons(root)[0]?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('.all')).toBeNull();
  });

  it('draws version, title and notes of a host release as text', async () => {
    const { root } = await mountWidget(
      'news-wire',
      releases([
        { version: '2.0', title: 'A <i>big</i> one', notes: ['One', 'Two <b>x</b>'] },
        { version: '1.9', title: 'Small', notes: [] },
      ]),
    );
    const [first] = stops(root);
    expect(first?.querySelector('.v')?.textContent).toBe('2.0');
    expect(first?.querySelector('.t')?.textContent).toBe('A <i>big</i> one');
    expect([...first!.querySelectorAll('ul li')].map((item) => item.textContent)).toEqual([
      'One',
      'Two <b>x</b>',
    ]);
    expect(first?.querySelector('i, b')).toBeNull();
  });

  it('opens a stop by a press and closes the one that was open, and says so to assistive technology', async () => {
    const events: unknown[] = [];
    const { root } = await mountWidget(
      'news-wire',
      releases([
        { version: '3', title: 'C', notes: ['c'] },
        { version: '2', title: 'B', notes: ['b'] },
      ]),
      { toggle: (event) => events.push(event.detail) },
    );
    const [one, two] = buttons(root);
    expect(one?.getAttribute('aria-expanded')).toBe('true');
    expect(two?.getAttribute('aria-expanded')).toBe('false');
    expect(stops(root)[1]?.querySelector('ul')?.hasAttribute('hidden')).toBe(true);
    two?.click();
    expect(one?.getAttribute('aria-expanded')).toBe('false');
    expect(two?.getAttribute('aria-expanded')).toBe('true');
    expect(stops(root)[1]?.querySelector('ul')?.hasAttribute('hidden')).toBe(false);
    expect(one?.getAttribute('aria-controls')).toBe(stops(root)[0]?.querySelector('ul')?.id);
    two?.click();
    expect(two?.getAttribute('aria-expanded')).toBe('false');
    expect(events).toEqual([
      { version: '2', open: true },
      { version: '2', open: false },
    ]);
  });

  it('gives a release with no notes no button and nothing to open', async () => {
    const { root } = await mountWidget(
      'news-wire',
      releases([
        { version: '2', title: 'B' },
        { version: '1', title: 'A', notes: 'text' },
      ]),
    );
    expect(buttons(root)).toHaveLength(0);
    expect(stops(root)).toHaveLength(2);
    expect(stops(root)[0]?.querySelector('.v')?.textContent).toBe('2');
    expect(root.querySelector('ul')).toBeNull();
  });

  it('keeps only text notes, and a release needs a version or a title', async () => {
    const { root } = await mountWidget(
      'news-wire',
      releases([
        { notes: ['x'] },
        { version: 5, title: 7 },
        { version: '', title: 'Only a title', notes: ['a', 3, '  ', 'b'] },
        { version: 'Only a version' },
      ]),
    );
    expect(stops(root).map((stop) => stop.querySelector('.v')?.textContent)).toEqual([
      '',
      'Only a version',
    ]);
    expect([...root.querySelectorAll('ul li')].map((item) => item.textContent)).toEqual(['a', 'b']);
  });

  it('shows at most eight releases and at most six notes of a release', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      version: `v${i}`,
      title: 't',
      notes: Array.from({ length: 9 }, (_, n) => `n${n}`),
    }));
    const { root } = await mountWidget('news-wire', releases(many));
    expect(stops(root)).toHaveLength(8);
    expect(stops(root)[0]?.querySelectorAll('ul li')).toHaveLength(6);
  });

  it('shows the empty state of the look for an empty list or for nothing usable', async () => {
    for (const value of ['[]', '[{"x":1}]']) {
      document.body.replaceChildren();
      const { root, text } = await mountWidget('news-wire', { releases: value });
      expect(stops(root)).toHaveLength(0);
      expect(root.querySelector('.empty')?.textContent).toBe('No releases yet.');
      expect(text()).toContain('Release notes');
    }
  });

  it('shows the sample for a malformed or missing list', async () => {
    for (const value of ['nope', '{}', '']) {
      document.body.replaceChildren();
      const { root } = await mountWidget('news-wire', { releases: value });
      expect(stops(root)).toHaveLength(3);
    }
  });

  it('takes the heading and intro of the host', async () => {
    const { root } = await mountWidget('news-wire', {
      heading: 'Changes',
      intro: 'Everything new',
      ...releases([{ version: '1', title: 'x' }]),
    });
    expect(root.querySelector('h4')?.textContent).toBe('Changes');
    expect(root.querySelector('header p')?.textContent).toBe('Everything new');
  });

  it('says "Newest first" under the heading of a host list that has no intro, and takes an empty heading as the default', async () => {
    const { root } = await mountWidget('news-wire', {
      heading: '',
      ...releases([{ version: '1', title: 'x' }]),
    });
    expect(root.querySelector('header p')?.textContent).toBe('Newest first');
    expect(root.querySelector('h4')?.textContent).toBe('Release notes');
  });

  it('links to every release only by a safe address, with a safe rel', async () => {
    const good = await mountWidget('news-wire', {
      ...releases([{ version: '1', title: 'x' }]),
      all: 'https://example.com/releases',
      'all-label': 'Everything',
    });
    const link = good.root.querySelector('a.all');
    expect(link?.getAttribute('href')).toBe('https://example.com/releases');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.textContent).toBe('Everything');
    document.body.replaceChildren();
    const plain = await mountWidget('news-wire', { all: '/releases', 'all-label': ' ' });
    expect(plain.root.querySelector('a.all')?.textContent).toBe('All releases');
    for (const bad of ['javascript:alert(1)', 'http://example.com', '//evil.test', 'x']) {
      document.body.replaceChildren();
      const { root } = await mountWidget('news-wire', { all: bad });
      expect(root.querySelector('a'), bad).toBeNull();
    }
  });

  it('follows a change of the attribute and closes what no longer exists', async () => {
    const { root, element } = await mountWidget(
      'news-wire',
      releases([
        { version: '2', title: 'B', notes: ['b'] },
        { version: '1', title: 'A', notes: ['a'] },
      ]),
    );
    buttons(root)[1]?.click();
    element.setAttribute('releases', JSON.stringify([{ version: '9', title: 'Z', notes: ['z'] }]));
    await vi.advanceTimersByTimeAsync(0);
    expect(stops(root)).toHaveLength(1);
    expect(buttons(root)[0]?.getAttribute('aria-expanded')).toBe('false');
  });
});
