import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineNameBadge } from '@site/widgets/nameBadge';
import { mountWidget } from '@tests/widgets/helpers';

defineNameBadge();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const front = (root: ShadowRoot) => root.querySelector<HTMLElement>('.front')!;
const back = (root: ShadowRoot) => root.querySelector<HTMLElement>('.back')!;
const check = (root: ShadowRoot) => root.querySelector<HTMLInputElement>('input.sw')!;

describe('name-badge', () => {
  it('shows a sample badge and says that it is a sample', async () => {
    const { root } = await mountWidget('name-badge');
    expect(front(root).querySelector('h3')?.textContent).toBe('Sample Name');
    expect(front(root).querySelector('h3')?.children).toHaveLength(2);
    expect(front(root).querySelector('.role')?.textContent).toBe('Front-end engineer');
    expect(front(root).querySelector('.av')?.textContent).toBe('SN');
    expect(front(root).querySelector('a')).toBeNull();
    expect([...back(root).querySelectorAll('.tags li')].map((item) => item.textContent)).toEqual([
      'Design systems',
      'Web components',
      'Accessibility',
    ]);
    expect(back(root).querySelector('.bio')?.textContent).toMatch(/Sample badge\.$/);
  });

  it('shows the badge of the host as text: name on two lines, role, initials, tags and bio', async () => {
    const { root } = await mountWidget('name-badge', {
      name: 'Ada <i>Lovelace</i> King',
      role: 'Analyst',
      tags: ' Maths, <b>Poetry</b> ,, Engines, Notes ',
      bio: 'Wrote <u>the</u> first program.',
    });
    expect(front(root).querySelector('h3')?.textContent).toBe('Ada <i>Lovelace</i> King');
    expect(front(root).querySelector('h3 i')).toBeNull();
    expect([...front(root).querySelectorAll('h3 span')].map((span) => span.textContent)).toEqual([
      'Ada',
      '<i>Lovelace</i> King',
    ]);
    expect(front(root).querySelector('.role')?.textContent).toBe('Analyst');
    expect(front(root).querySelector('.av')?.textContent).toBe('A<');
    expect([...back(root).querySelectorAll('.tags li')].map((item) => item.textContent)).toEqual([
      'Maths',
      '<b>Poetry</b>',
      'Engines',
    ]);
    expect(back(root).querySelector('.bio')?.textContent).toBe('Wrote <u>the</u> first program.');
    expect(back(root).querySelector('u, b')).toBeNull();
  });

  it('takes the initials from the host, up to three letters, in capitals', async () => {
    const { root } = await mountWidget('name-badge', { name: 'Ada King', initials: 'abcd' });
    expect(front(root).querySelector('.av')?.textContent).toBe('ABC');
  });

  it('cuts the initials of the host by letters, not by halves of a surrogate pair', async () => {
    const { root } = await mountWidget('name-badge', { name: 'A', initials: '😀😀😀😀' });
    expect(front(root).querySelector('.av')?.textContent).toBe('😀😀😀');
  });

  it('puts the switch after both faces, so that Tab reaches the link on the front first', async () => {
    const { root } = await mountWidget('name-badge', { name: 'A', href: '/x' });
    const order = [...root.querySelectorAll('a, input, label.turn')].map(
      (node) => node.localName + '.' + node.className,
    );
    expect(order.indexOf('a.go')).toBeLessThan(order.indexOf('input.sw'));
  });

  it('makes initials from one word or from the first two words', async () => {
    const one = await mountWidget('name-badge', { name: 'Madonna' });
    expect(front(one.root).querySelector('.av')?.textContent).toBe('M');
    expect(front(one.root).querySelector('h3')?.children).toHaveLength(1);
    document.body.replaceChildren();
    const three = await mountWidget('name-badge', { name: 'jean claude van damme' });
    expect(front(three.root).querySelector('.av')?.textContent).toBe('JC');
  });

  it('hides the role and the back text that the host did not give, and says so on the back', async () => {
    const { root } = await mountWidget('name-badge', { name: 'Ada King' });
    expect(front(root).querySelector('.role')).toBeNull();
    expect(back(root).querySelector('.tags')).toBeNull();
    expect(back(root).querySelector('.bio')).toBeNull();
    expect(back(root).querySelector('.empty')?.textContent).toBe('Nothing on this side yet.');
  });

  it('shows the bio alone or the tags alone without the empty line', async () => {
    const bio = await mountWidget('name-badge', { name: 'A', bio: 'Hello' });
    expect(back(bio.root).querySelector('.empty')).toBeNull();
    expect(back(bio.root).querySelector('.tags')).toBeNull();
    document.body.replaceChildren();
    const tags = await mountWidget('name-badge', { name: 'A', tags: 'x' });
    expect(back(tags.root).querySelector('.empty')).toBeNull();
    expect(back(tags.root).querySelector('.bio')).toBeNull();
  });

  it('links to the portfolio only by a safe address, with a safe rel, and names the link', async () => {
    const good = await mountWidget('name-badge', {
      name: 'A',
      href: 'https://example.com/me',
      'link-label': 'See my work',
    });
    const link = front(good.root).querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com/me');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.textContent).toContain('See my work');
    document.body.replaceChildren();
    const plain = await mountWidget('name-badge', { name: 'A', href: '/me', 'link-label': ' ' });
    expect(front(plain.root).querySelector('a')?.textContent).toContain('Open portfolio');
    for (const bad of ['javascript:alert(1)', 'http://example.com', '//evil.test', 'me']) {
      document.body.replaceChildren();
      const { root } = await mountWidget('name-badge', { name: 'A', href: bad });
      expect(root.querySelector('a'), bad).toBeNull();
    }
  });

  it('turns over by the switch, keeps the hidden face away from assistive technology, and says so', async () => {
    const events: unknown[] = [];
    const { root } = await mountWidget(
      'name-badge',
      {},
      { flip: (event) => events.push(event.detail) },
    );
    expect(check(root).getAttribute('aria-label')).toBe('Show the back of the badge');
    expect(back(root).getAttribute('aria-hidden')).toBe('true');
    expect(back(root).hasAttribute('inert')).toBe(true);
    expect(front(root).hasAttribute('inert')).toBe(false);
    check(root).click();
    expect(root.querySelector('.card')?.classList.contains('turned')).toBe(true);
    expect(front(root).getAttribute('aria-hidden')).toBe('true');
    expect(front(root).hasAttribute('inert')).toBe(true);
    expect(back(root).hasAttribute('inert')).toBe(false);
    root.querySelector<HTMLLabelElement>('.back label.turn')!.click();
    expect(root.querySelector('.card')?.classList.contains('turned')).toBe(false);
    expect(events).toEqual([{ back: true }, { back: false }]);
  });

  it('follows a change of the name', async () => {
    const { root, element } = await mountWidget('name-badge', { name: 'Ada King' });
    element.setAttribute('name', 'Grace Hopper');
    await vi.advanceTimersByTimeAsync(0);
    expect(front(root).querySelector('.av')?.textContent).toBe('GH');
  });
});
