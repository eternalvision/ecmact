import { describe, expect, it, vi } from 'vitest';
import { Toc, tocId } from '@site/ui/toc';

describe('Toc', () => {
  it('lists the headings as anchors and marks the subsections', () => {
    const toc = Toc([
      { id: 'a', text: 'A', level: 2 },
      { id: 'b', text: 'B', level: 3 },
    ]);
    const items = [...toc.querySelectorAll('li')];
    expect(toc.getAttribute('aria-label')).toBe('On this page');
    expect(items.map((item) => item.querySelector('a')?.getAttribute('href'))).toEqual([
      '#a',
      '#b',
    ]);
    expect(items.map((item) => item.className)).toEqual(['', 'toc-sub']);
  });

  it('has a title that a skip link can focus', () => {
    const title = Toc([{ id: 'a', text: 'A', level: 2 }]).querySelector('.toc-title')!;
    expect(title.id).toBe(tocId);
    expect(title.localName).toBe('summary');
    expect(title.textContent).toBe('On this page');
  });

  it.each([true, false])('sets the initial disclosure state for a narrow screen (%s)', (narrow) => {
    vi.stubGlobal('matchMedia', () => ({ matches: narrow }));
    try {
      const toc = Toc([{ id: 'a', text: 'A', level: 2 }]);
      expect(toc.querySelector('details')?.open).toBe(!narrow);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
