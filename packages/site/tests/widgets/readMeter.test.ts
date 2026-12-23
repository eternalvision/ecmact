import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { articleFor, defineReadMeter, readTarget } from '@site/widgets/readMeter';
import { mountWidget } from '@tests/widgets/helpers';

defineReadMeter();

/** A fake observer that the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  disconnected = false;
  callback: (entries: { isIntersecting: boolean }[]) => void;
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('read-meter must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The height of the window of happy-dom. */
const windowHeight = window.innerHeight;

/**
 * Puts a text on the page.
 *
 * @param words - How many words.
 * @param tag - The element.
 * @param height - Its height, in pixels.
 * @returns The element and a function that scrolls it: the pixels scrolled past its top.
 */
const place = (words: number, tag = 'article', height = windowHeight * 4) => {
  const element = document.createElement(tag);
  element.textContent = Array.from({ length: words }, () => 'word').join(' ');
  let top = 0;
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(
    () => ({ top, height, bottom: top + height }) as DOMRect,
  );
  document.body.append(element);
  return {
    element,
    scrollTo: (past: number) => {
      top = -past;
      window.dispatchEvent(new Event('scroll'));
    },
    room: height - windowHeight,
  };
};

const settle = () => vi.advanceTimersByTimeAsync(0);
const near = async () => {
  FakeObserver.all.at(-1)!.fire(true);
  await settle();
};
const big = (root: ShadowRoot) => root.querySelector('.left')?.textContent;
const total = (root: ShadowRoot) => root.querySelector('.total')?.textContent;
const pct = (root: ShadowRoot) => root.querySelector('.pct')?.textContent;
const meter = (root: ShadowRoot) => root.querySelector('[role="meter"]')!;

describe('the target of <read-meter> (AC-04)', () => {
  it('takes the selector, else the first article, else main, and nothing for a selector that is no selector', () => {
    const main = document.createElement('main');
    main.id = 'story';
    document.body.append(main);
    expect(readTarget('')).toBe(main);
    expect(readTarget('  ')).toBe(main);
    const first = document.createElement('article');
    const second = document.createElement('article');
    document.body.prepend(second, first);
    expect(readTarget('')).toBe(second);
    expect(readTarget('#story')).toBe(main);
    expect(readTarget('#none')).toBeNull();
    expect(readTarget('??[')).toBeNull();
    document.body.replaceChildren();
    expect(readTarget('')).toBeNull();
  });
});

describe('the article of the total line (D223)', () => {
  it.each([
    [8, 'an'],
    [11, 'an'],
    [18, 'an'],
    [80, 'an'],
    [89, 'an'],
    [800, 'an'],
    [899, 'an'],
    [8000, 'an'],
    [11000, 'an'],
    [18000, 'an'],
    [80000, 'an'],
    [11000000, 'an'],
    [0, 'a'],
    [1, 'a'],
    [5, 'a'],
    [7, 'a'],
    [9, 'a'],
    [10, 'a'],
    [12, 'a'],
    [17, 'a'],
    [19, 'a'],
    [79, 'a'],
    [90, 'a'],
    [100, 'a'],
    [108, 'a'],
    [111, 'a'],
    [118, 'a'],
    [180, 'a'],
    [900, 'a'],
    [1800, 'a'],
    [8.7, 'an'],
    [-11, 'an'],
  ])('writes %s as "%s"', (value, article) => expect(articleFor(value)).toBe(article));

  it('gives the board line for 11 minutes and "a" for 5, and a page can set its own words', async () => {
    place(2100, 'article');
    const eleven = await mountWidget('read-meter', { target: 'article' });
    await near();
    expect(total(eleven.root)).toBe('of an 11 min read');
    document.body.replaceChildren();
    place(1000, 'article');
    const five = await mountWidget('read-meter', { target: 'article' });
    await near();
    expect(total(five.root)).toBe('of a 5 min read');
    const own = await mountWidget('read-meter', { target: 'article', 'total-text': 'out of {n}' });
    await near();
    expect(total(own.root)).toBe('out of 5');
  });
});

describe('<read-meter> as the board draws it (D223)', () => {
  it('centres a ring of 150, with the track and the percentage as the board has them', async () => {
    const { root } = await mountWidget('read-meter', { target: '#story' });
    const sheet = [...(root.host.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toMatch(/\.ring \{[^}]*align-self: center[^}]*flex-basis: 150px/);
    expect(sheet).toMatch(/\.track[^}]*stroke: var\(--w-track, #c3cfb2\)/);
    expect(sheet).toMatch(/\.left \{[^}]*font-size: 30px[^}]*line-height: 1;/);
    expect(sheet).toMatch(
      /box-shadow: var\(--w-shadow, 0(px)? 34px 60px -24px #3a2a1a66, 0(px)? 10px 20px -10px #0000002e\)/,
    );
    expect(root.querySelector('.ring svg text.pct')).not.toBeNull();
    expect(root.querySelector('.group .left')).not.toBeNull();
    expect(root.querySelector('.group .slot')).not.toBeNull();
  });
});

describe('<read-meter> (AC-04)', () => {
  it('shows the share that was scrolled past and the minutes left, from the length of the text', async () => {
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    await near();
    expect(root.querySelector('.label')?.textContent).toBe('read-meter');
    expect(pct(root)).toBe('0%');
    expect(big(root)).toBe('5 min left');
    expect(total(root)).toBe('of a 5 min read');
    page.scrollTo(page.room / 2);
    expect(pct(root)).toBe('50%');
    expect(big(root)).toBe('3 min left');
    expect(total(root)).toBe('of a 5 min read');
    page.scrollTo(page.room / 4);
    expect(pct(root)).toBe('25%');
    expect(big(root)).toBe('4 min left');
  });

  it('draws the ring from the share, with a line that does not draw at nothing', async () => {
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    await near();
    const arc = root.querySelector('.done')!;
    expect(arc.getAttribute('stroke-dasharray')).toBe('0 100');
    expect(arc.getAttribute('stroke-opacity')).toBe('0');
    page.scrollTo(page.room * 0.62);
    expect(arc.getAttribute('stroke-dasharray')).toBe('62 100');
    expect(arc.getAttribute('stroke-opacity')).toBe('1');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('is a meter with a name and its value, and says the end politely once', async () => {
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    await near();
    expect(meter(root).getAttribute('aria-label')).toBe('read-meter');
    expect(meter(root).getAttribute('aria-valuemin')).toBe('0');
    expect(meter(root).getAttribute('aria-valuemax')).toBe('100');
    expect(meter(root).getAttribute('aria-valuenow')).toBe('0');
    expect(meter(root).getAttribute('aria-valuetext')).toBe('0% · 5 min left');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
    page.scrollTo(page.room);
    expect(meter(root).getAttribute('aria-valuenow')).toBe('100');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('read to the end');
  });

  it('sends done once at the end, and again after the reader went back up', async () => {
    const page = place(1000);
    const done = vi.fn();
    const { root } = await mountWidget('read-meter', {}, { done });
    await near();
    page.scrollTo(page.room - 1);
    expect(done).not.toHaveBeenCalled();
    page.scrollTo(page.room);
    expect(done).toHaveBeenCalledTimes(1);
    page.scrollTo(page.room + 50);
    page.scrollTo(page.room);
    expect(done).toHaveBeenCalledTimes(1);
    expect(big(root)).toBe('read to the end');
    expect(total(root)).toBe('of a 5 min read');
    page.scrollTo(100);
    page.scrollTo(page.room);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['wpm', '100', '10 min left', 'of a 10 min read'],
    ['wpm', '0', '5 min left', 'of a 5 min read'],
    ['wpm', '-20', '5 min left', 'of a 5 min read'],
    ['wpm', 'fast', '5 min left', 'of a 5 min read'],
    ['wpm', '<b>1</b>', '5 min left', 'of a 5 min read'],
  ])('reads %s=%s as the speed, with 200 for no usable number', async (name, value, left, all) => {
    place(1000);
    const { element, root } = await mountWidget('read-meter');
    await near();
    element.setAttribute(name, value);
    await settle();
    expect(big(root)).toBe(left);
    expect(total(root)).toBe(all);
  });

  it('follows the target attribute without a reload', async () => {
    place(1000);
    const story = place(2000, 'section');
    story.element.id = 'story';
    const { element, root } = await mountWidget('read-meter');
    await near();
    expect(total(root)).toBe('of a 5 min read');
    element.setAttribute('target', '#story');
    await settle();
    expect(total(root)).toBe('of a 10 min read');
  });
});

describe('<read-meter> with a target that cannot be read (AC-06, S06)', () => {
  it.each([
    ['no element', ''],
    ['a selector that matches nothing', '#none'],
    ['a selector that is no selector', '??['],
  ])('shows the read state for %s and divides by nothing', async (_, target) => {
    const done = vi.fn();
    const { root, text } = await mountWidget('read-meter', { target }, { done });
    await near();
    expect(pct(root)).toBe('100%');
    expect(big(root)).toBe('read to the end');
    expect(root.querySelector('.total')).toBeNull();
    expect(text()).not.toMatch(/NaN|Infinity/);
    expect(done).not.toHaveBeenCalled();
  });

  it('shows the read state for an empty element, with no minutes and no done', async () => {
    place(0);
    const done = vi.fn();
    const { root } = await mountWidget('read-meter', {}, { done });
    await near();
    expect(pct(root)).toBe('100%');
    expect(root.querySelector('.total')).toBeNull();
    expect(done).not.toHaveBeenCalled();
  });

  it('shows the read state, with its minutes, for a text not taller than the window', async () => {
    place(300, 'article', windowHeight - 10);
    const done = vi.fn();
    const { root } = await mountWidget('read-meter', {}, { done });
    await near();
    expect(pct(root)).toBe('100%');
    expect(big(root)).toBe('read to the end');
    expect(total(root)).toBe('of a 2 min read');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('keeps to its default for hostile values', async () => {
    place(1000);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const target of ['<img src=x onerror=alert(1)>', '5', '', '[', '*,*']) {
      const { root } = await mountWidget('read-meter', { target, wpm: '<b>' });
      await near();
      expect(root.querySelector('img')).toBeNull();
      expect(pct(root)).toMatch(/^\d+%$/);
    }
    expect(error).not.toHaveBeenCalled();
  });
});

describe('<read-meter> out of view and removed (P04, S07, B01)', () => {
  it('measures nothing while it is out of view, and measures again when it comes back', async () => {
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    await near();
    FakeObserver.all.at(-1)!.fire(false);
    page.scrollTo(page.room / 2);
    expect(pct(root)).toBe('0%');
    await near();
    expect(pct(root)).toBe('50%');
  });

  it('still sends done at the end of the text while it is out of view, and draws nothing', async () => {
    const page = place(1000);
    const done = vi.fn();
    const { root } = await mountWidget('read-meter', {}, { done });
    await near();
    FakeObserver.all.at(-1)!.fire(false);
    page.scrollTo(page.room / 2);
    expect(done).not.toHaveBeenCalled();
    page.scrollTo(page.room);
    expect(done).toHaveBeenCalledTimes(1);
    page.scrollTo(page.room);
    expect(done).toHaveBeenCalledTimes(1);
    await near();
    expect(pct(root)).toBe('100%');
  });

  it('does not round a share of 99.6 percent up to all', async () => {
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    await near();
    page.scrollTo(page.room * 0.996);
    expect(pct(root)).toBe('99%');
    expect(meter(root).getAttribute('aria-valuenow')).toBe('99');
  });

  it('measures at once where there is no observer', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const page = place(1000);
    const { root } = await mountWidget('read-meter');
    page.scrollTo(page.room / 2);
    expect(pct(root)).toBe('50%');
  });

  it('runs no timer, and drops its observer and its listeners when it is removed', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const timers = vi.getTimerCount();
    const page = place(1000);
    const { element } = await mountWidget('read-meter');
    await near();
    expect(vi.getTimerCount()).toBe(timers);
    expect(add.mock.calls.filter(([name]) => name === 'scroll' || name === 'resize')).toHaveLength(
      2,
    );
    element.remove();
    await settle();
    expect(FakeObserver.all.every((observer) => observer.disconnected)).toBe(true);
    expect(remove.mock.calls.map(([name]) => name).sort()).toEqual(
      expect.arrayContaining(['resize', 'scroll']),
    );
    page.scrollTo(page.room);
    expect(vi.getTimerCount()).toBe(timers);
  });

  it('has no animation of its own', async () => {
    const { element } = await mountWidget('read-meter');
    const rules = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])];
    expect(rules.every((rule) => !/animation|transition/.test(rule.cssText))).toBe(true);
  });
});

describe('the words of <read-meter> (S08)', () => {
  it('changes every word with its attribute', async () => {
    const page = place(1000);
    const { element, root } = await mountWidget('read-meter');
    await near();
    const set = async (name: string, value: string) => {
      element.setAttribute(name, value);
      await settle();
    };
    await set('top-label', 'progress');
    expect(root.querySelector('.label')?.textContent).toBe('progress');
    expect(meter(root).getAttribute('aria-label')).toBe('progress');
    await set('left-text', '{n} to go');
    expect(big(root)).toBe('5 to go');
    await set('total-text', '{n} in total');
    expect(total(root)).toBe('5 in total');
    await set('done-text', 'finished');
    page.scrollTo(page.room);
    expect(big(root)).toBe('finished');
    expect(meter(root).getAttribute('aria-valuetext')).toBe('100% · finished');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('finished');
  });
});

describe('the custom properties of <read-meter> (L05)', () => {
  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-font',
    '--w-display',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('read-meter');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });
});
