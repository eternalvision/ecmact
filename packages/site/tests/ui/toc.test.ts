import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { Toc, sectionsWide, tocId } from '@site/ui/toc';

/**
 * A media query list with a fixed answer.
 *
 * @param matches - The answer.
 * @returns The list.
 */
const media = (matches: boolean) => ({
  matches,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});

/**
 * Reads what the button of the card says.
 *
 * @param toc - The table of contents.
 * @returns `true` or `false`, as text.
 */
const expanded = (toc: Element) => toc.querySelector('.fold-head')!.getAttribute('aria-expanded');

const headings = [
  { id: 'a', text: 'A', level: 2 as const },
  { id: 'b', text: 'B', level: 3 as const },
  { id: 'c', text: 'C', level: 2 as const },
];

interface Observed {
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;
  options: unknown;
  targets: Element[];
  disconnect: Mock<() => void>;
}

/**
 * Replaces IntersectionObserver with one the test drives, and gives the headings the positions the test sets.
 *
 * @returns The observers that were made, and functions that scroll and report.
 */
const stubObserver = () => {
  const made: Observed[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      entry: Observed;
      constructor(callback: Observed['callback'], options: unknown) {
        this.entry = { callback, options, targets: [], disconnect: vi.fn<() => void>() };
        made.push(this.entry);
      }
      observe = (target: Element) => this.entry.targets.push(target);
      disconnect = () => this.entry.disconnect();
    },
  );
  vi.stubGlobal('innerHeight', 1000);
  const tops: Record<string, number> = {};
  /**
   * Sets where the headings are, from the top of the window.
   *
   * @param next - The top of each heading by id.
   */
  const place = (next: Record<string, number>) => {
    Object.assign(tops, next);
    headings.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) element.getBoundingClientRect = () => ({ top: tops[id] ?? 5000 }) as DOMRect;
    });
  };
  return {
    made,
    place,
    /** The observer of the headings. */
    get headings() {
      return made[0]!;
    },
    /** The observer of the end of the article. */
    get end() {
      return made[1]!;
    },
  };
};

/**
 * Puts an article with the headings in the page, then the table of contents, and lets the observers start.
 *
 * @param place - Where the headings are when the observers start.
 * @param observer - The stubbed observers.
 * @returns The table of contents.
 */
const mountToc = async (
  place?: Record<string, number>,
  observer?: ReturnType<typeof stubObserver>,
) => {
  const docs = document.createElement('main');
  docs.className = 'docs';
  const article = document.createElement('article');
  docs.append(article);
  document.body.append(docs);
  headings.forEach(({ id }) => {
    const heading = document.createElement('h2');
    heading.id = id;
    article.append(heading);
  });
  article.append(document.createElement('p'));
  if (place) observer?.place(place);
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
  vi.restoreAllMocks();
  sessionStorage.clear();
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

  it('is a navigation that a skip link can focus, with a button that says what it unfolds', () => {
    const toc = Toc(headings);
    expect(toc.id).toBe(tocId);
    expect(toc.getAttribute('tabindex')).toBe('-1');
    expect(toc.querySelector('.fold-title')?.textContent).toBe('On this page');
    const head = toc.querySelector('.fold-head')!;
    expect(head.getAttribute('aria-controls')).toBe(toc.querySelector('.fold-body')!.id);
  });

  it('is open from 1100 px and folded below it', () => {
    vi.stubGlobal('matchMedia', (query: string) => media(query === sectionsWide));
    expect(expanded(Toc(headings))).toBe('true');
    vi.stubGlobal('matchMedia', () => media(false));
    expect(expanded(Toc(headings))).toBe('false');
  });

  it('writes the headings without the marks of the inline markup', () => {
    const toc = Toc([{ id: 'x', text: 'The **`computed`** value', level: 2 }]);
    expect(toc.querySelector('a')?.textContent).toBe('The computed value');
  });
});

describe('Toc says how far the page is read', () => {
  /**
   * Gives the page a height and a scroll position.
   *
   * @param height - The height of the document.
   * @param scrolled - How far the window has scrolled.
   */
  const scroll = (height: number, scrolled: number) => {
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(height);
    vi.stubGlobal('innerHeight', 500);
    vi.stubGlobal('scrollY', scrolled);
    window.dispatchEvent(new Event('scroll'));
  };

  it('follows the scroll, holds the share between 0 and 100, and counts a short page as read', async () => {
    vi.useFakeTimers();
    const toc = Toc(headings);
    document.body.append(toc);
    await vi.advanceTimersByTimeAsync(0);
    const read = toc.querySelector<HTMLProgressElement>('progress')!;
    expect(read.getAttribute('aria-label')).toBe('How much of the page is read');
    scroll(1500, 500);
    expect(read.value).toBe(50);
    scroll(1500, 9000);
    expect(read.value).toBe(100);
    scroll(1500, -20);
    expect(read.value).toBe(0);
    scroll(400, 0);
    expect(read.value).toBe(100);
  });

  it('stops measuring once the list has left the page', async () => {
    vi.useFakeTimers();
    const toc = Toc(headings);
    document.body.append(toc);
    await vi.advanceTimersByTimeAsync(0);
    toc.remove();
    const removed = vi.spyOn(window, 'removeEventListener');
    scroll(1500, 500);
    expect(removed.mock.calls.map((call) => call[0])).toContain('resize');
  });
});

describe('Toc marks the section being read', () => {
  /**
   * Mounts with the stub in place.
   *
   * @param place - Where the headings are at the start.
   * @returns The observers and the list.
   */
  const start = async (place: Record<string, number>) => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = await mountToc(place, observer);
    return { observer, toc };
  };

  it('marks the first heading at the top of the page, before any scroll', async () => {
    const { toc } = await start({ a: 300, b: 900, c: 1500 });
    expect(marked(toc)).toEqual(['#a']);
    expect(toc.querySelector('a[aria-current="location"]')?.getAttribute('href')).toBe('#a');
  });

  it('watches every heading through a band under the top of the window', async () => {
    const { observer } = await start({ a: 300 });
    expect(observer.headings.targets.map((target) => target.id)).toEqual(['a', 'b', 'c']);
    expect(observer.headings.options).toEqual({ rootMargin: '-80px 0px -65% 0px' });
  });

  it('marks the last heading that has reached 35% of the window, down and up', async () => {
    const { observer, toc } = await start({ a: 300, b: 900, c: 1500 });
    observer.place({ a: -400, b: 200, c: 800 });
    observer.headings.callback([]);
    expect(marked(toc)).toEqual(['#b']);
    observer.place({ a: -300, b: 800, c: 1400 });
    observer.headings.callback([]);
    expect(marked(toc)).toEqual(['#a']);
    observer.place({ a: 100, b: 900, c: 1500 });
    observer.headings.callback([]);
    expect(marked(toc)).toEqual(['#a']);
  });

  it('keeps the first heading marked while the page is above the first one', async () => {
    const { observer, toc } = await start({ a: 900, b: 1500, c: 2000 });
    observer.headings.callback([]);
    expect(marked(toc)).toEqual(['#a']);
  });

  it('marks the last section while the end of the article is in view, and gives it back on the way up', async () => {
    const { observer, toc } = await start({ a: -900, b: -400, c: 700 });
    expect(observer.end.targets).toHaveLength(1);
    expect(observer.end.options).toEqual({ threshold: 1 });
    observer.end.callback([{ isIntersecting: true }]);
    expect(marked(toc)).toEqual(['#c']);
    observer.place({ a: -900, b: 100, c: 700 });
    observer.end.callback([{ isIntersecting: false }]);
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
    const toc = await mountToc({ a: -900, b: -800, c: 100 }, observer);
    expect(marked(toc)).toEqual(['#c']);
  });

  it('stops watching when the table of contents has left the page', async () => {
    const { observer, toc } = await start({ a: 300 });
    toc.remove();
    observer.place({ a: -900, b: -800, c: 100 });
    observer.headings.callback([]);
    expect(observer.headings.disconnect).toHaveBeenCalledTimes(1);
    expect(observer.end.disconnect).toHaveBeenCalledTimes(1);
    expect(marked(toc)).toEqual(['#a']);
  });

  it('watches no end when the page has no article', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = Toc(headings);
    headings.forEach(({ id }) => {
      const heading = document.createElement('h2');
      heading.id = id;
      document.body.append(heading);
    });
    document.body.append(toc);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.end.targets).toEqual([]);
  });

  it('does not watch a table of contents that was never put in the page', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    Toc(headings);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.made).toEqual([]);
  });

  it('marks nothing for a heading that is not in the page', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = Toc([{ id: 'gone', text: 'Gone', level: 2 }]);
    document.body.append(toc);
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.headings.targets).toEqual([]);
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

describe('the skip link to the sections', () => {
  it('unfolds the card when the focus lands on the navigation, not on something inside it', () => {
    vi.stubGlobal('matchMedia', () => media(false));
    const toc = Toc(headings);
    document.body.append(toc);
    toc.querySelector<HTMLElement>('.fold-head')!.focus();
    expect(expanded(toc)).toBe('false');
    toc.querySelector<HTMLElement>('.fold-head')!.blur();
    toc.focus();
    expect(expanded(toc)).toBe('true');
  });

  it('names the heading being read beside the title', async () => {
    vi.useFakeTimers();
    const observer = stubObserver();
    const toc = await mountToc({ a: 300, b: 900, c: 1500 }, observer);
    expect(toc.querySelector('.fold-note')?.textContent).toBe('A');
    observer.place({ a: -900, b: -800, c: 100 });
    observer.headings.callback([]);
    expect(toc.querySelector('.fold-note')?.textContent).toBe('C');
  });
});
