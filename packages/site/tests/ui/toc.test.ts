import { afterEach, describe, expect, it, vi } from 'vitest';
import { Toc, tocId } from '@site/ui/toc';

const headings = [
  { id: 'a', text: 'A', level: 2 as const },
  { id: 'b', text: 'B', level: 3 as const },
  { id: 'c', text: 'C', level: 2 as const },
];

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

/**
 * Replaces IntersectionObserver with one the test drives.
 *
 * @returns The observer that was made, and a function that reports what is in view.
 */
const stubObserver = () => {
  const seen = {
    callback: undefined as Callback | undefined,
    observed: [] as Element[],
    options: undefined as unknown,
  };
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: Callback, options: unknown) {
        seen.callback = callback;
        seen.options = options;
      }
      observe = (target: Element) => seen.observed.push(target);
      disconnect = disconnect;
    },
  );
  return {
    seen,
    disconnect,
    report: (...entries: [string, boolean][]) =>
      seen.callback?.(
        entries.map(([id, isIntersecting]) => ({
          target: document.getElementById(id) as Element,
          isIntersecting,
        })),
      ),
  };
};

/**
 * Puts the headings of the test in the page, then the table of contents, and lets the observer start.
 *
 * @returns The table of contents.
 */
const mountToc = async () => {
  headings.forEach(({ id }) => {
    const heading = document.createElement('h2');
    heading.id = id;
    document.body.append(heading);
  });
  const toc = Toc(headings);
  document.body.append(toc);
  await vi.advanceTimersByTimeAsync(0);
  return toc;
};

/**
 * Lists the links that carry the mark of the section in view.
 *
 * @param toc - The table of contents.
 * @returns Their targets.
 */
const marked = (toc: HTMLElement) =>
  [...toc.querySelectorAll('a[aria-current]')].map((link) => link.getAttribute('href'));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('Toc', () => {
  it('lists the headings as anchors and marks the subsections', () => {
    const toc = Toc(headings);
    const items = [...toc.querySelectorAll('li')];
    expect(toc.getAttribute('aria-label')).toBe('On this page');
    expect(items.map((item) => item.querySelector('a')?.getAttribute('href'))).toEqual([
      '#a',
      '#b',
      '#c',
    ]);
    expect(items.map((item) => item.className)).toEqual(['', 'toc-sub', '']);
  });

  it('has a title that a skip link can focus, in the summary of the disclosure', () => {
    const title = Toc(headings).querySelector('details > summary > .toc-title')!;
    expect(title.id).toBe(tocId);
    expect(title.getAttribute('tabindex')).toBe('-1');
    expect(title.textContent).toBe('On this page');
  });

  it('is open from 1100 px and closed below it', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 1100px)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    expect(Toc(headings).querySelector('details')?.open).toBe(true);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    expect(Toc(headings).querySelector('details')?.open).toBe(false);
  });
});

describe('Toc marks the section in view', () => {
  it('marks the first heading in view and moves the mark as the page scrolls', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = await mountToc();
    expect(observer.seen.observed.map((target) => target.id)).toEqual(['a', 'b', 'c']);
    expect(marked(toc)).toEqual([]);
    observer.report(['a', true], ['b', true]);
    expect(toc.querySelector('a[aria-current="location"]')?.getAttribute('href')).toBe('#a');
    observer.report(['a', false]);
    expect(marked(toc)).toEqual(['#b']);
    observer.report(['b', false], ['c', true]);
    expect(marked(toc)).toEqual(['#c']);
  });

  it('keeps the last mark while no heading is in view', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = await mountToc();
    observer.report(['b', true]);
    observer.report(['b', false]);
    expect(marked(toc)).toEqual(['#b']);
  });

  it('marks the same way with reduced motion', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const observer = stubObserver();
    const toc = await mountToc();
    observer.report(['c', true]);
    expect(marked(toc)).toEqual(['#c']);
  });

  it('stops watching when the table of contents has left the page', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = await mountToc();
    toc.remove();
    observer.report(['a', true]);
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(marked(toc)).toEqual([]);
  });

  it('does not watch a table of contents that was never put in the page', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    Toc(headings);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.seen.callback).toBeUndefined();
  });

  it('skips a heading that is not in the page', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = Toc([{ id: 'gone', text: 'Gone', level: 2 }]);
    document.body.append(toc);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.seen.observed).toEqual([]);
    expect(marked(toc)).toEqual([]);
  });

  it('shows the list without a mark, and throws nothing, where IntersectionObserver is missing', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', undefined);
    const toc = await mountToc();
    expect(toc.querySelectorAll('li')).toHaveLength(3);
    expect(marked(toc)).toEqual([]);
  });
});
