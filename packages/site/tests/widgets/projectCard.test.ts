import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineProjectCard, readTags, safeHref } from '@site/widgets/projectCard';
import { mountWidget } from '@tests/widgets/helpers';

defineProjectCard();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('project-card', () => {
  it('shows the defaults when it has no attributes, as a card with no link', async () => {
    const { root, text } = await mountWidget('project-card');
    expect(text()).toContain('Featured project');
    expect(text()).toContain('Build with ECMact');
    expect(text()).toContain('A reactive UI library');
    expect(text()).toContain('Explore the project');
    expect([...root.querySelectorAll('.tags span')].map((tag) => tag.textContent)).toEqual([
      'TypeScript',
      'Signals',
      'MIT licence',
    ]);
    expect(root.querySelector('a')).toBeNull();
    expect(root.querySelector('.card')).not.toBeNull();
  });

  it('makes the whole card the link when the address is https or a path of the host', async () => {
    const https = await mountWidget('project-card', { href: 'https://example.com/work' });
    expect(https.root.querySelector('a.card')?.getAttribute('href')).toBe(
      'https://example.com/work',
    );
    const path = await mountWidget('project-card', { href: '/projects/ecmact' });
    expect(path.root.querySelector('a.card')?.getAttribute('href')).toBe('/projects/ecmact');
  });

  it('drops every other address and leaves a card with no link', async () => {
    for (const bad of [
      'javascript:alert(1)',
      'http://example.com',
      '//evil.example',
      '/\\evil.example',
      'data:text/html,x',
      'relative/path',
      'https://',
      '  ',
    ]) {
      const { root } = await mountWidget('project-card', { href: bad });
      expect(root.querySelector('a'), bad).toBeNull();
    }
  });

  it('shows at most four tags, trimmed, and none for an empty list', async () => {
    const { element, root } = await mountWidget('project-card', { tags: ' a , b,, c, d, e ' });
    expect([...root.querySelectorAll('.tags span')].map((tag) => tag.textContent)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
    element.setAttribute('tags', '');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelectorAll('.tags span')).toHaveLength(0);
  });

  it('follows a change of its attributes, and an empty heading counts as the default', async () => {
    const { element, root, text } = await mountWidget('project-card', { heading: 'Atlas' });
    expect(root.querySelector('.name')?.textContent).toBe('Atlas');
    element.setAttribute('heading', '  ');
    element.setAttribute('kind', 'New');
    element.setAttribute('cta', 'Open');
    element.setAttribute('text', 'Short.');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.name')?.textContent).toBe('Build with ECMact');
    expect(text()).toContain('New');
    expect(text()).toContain('Open');
    expect(text()).toContain('Short.');
  });

  it('hides its decoration from assistive technology', async () => {
    const { root } = await mountWidget('project-card', { href: '/x' });
    expect(root.querySelector('.bg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.zones')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.go svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('safeHref and readTags', () => {
  it('trim what they read', () => {
    expect(safeHref(' /a ')).toBe('/a');
    expect(readTags('x')).toEqual(['x']);
  });
});
