import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { countAt, defineBigStat, readStat } from '@site/widgets/bigStat';
import { mountWidget } from '@tests/widgets/helpers';

defineBigStat();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('big-stat must not use the network');
});

/** The frames that are waiting, by their id. */
let frames = new Map<number, FrameRequestCallback>();
let ids = 0;

/** Draws the waiting frames as at a time. */
const frame = async (time: number) => {
  const waiting = [...frames.values()];
  frames = new Map();
  waiting.forEach((draw) => draw(time));
  await vi.advanceTimersByTimeAsync(0);
};

/** What the replaced observer was told, and how often it was stopped. */
let report: ((entries: Partial<IntersectionObserverEntry>[]) => void) | undefined;
let stopped = 0;
let options: IntersectionObserverInit | undefined;

/** Says how much of the widget is in the window, for a widget and a window of the given heights. */
const seen = async (ratio: number, height = 400, window_: number | null = 800) => {
  report?.([
    {
      isIntersecting: ratio > 0,
      intersectionRatio: ratio,
      boundingClientRect: { height } as DOMRectReadOnly,
      intersectionRect: { height: height * ratio } as DOMRectReadOnly,
      rootBounds: window_ === null ? null : ({ height: window_ } as DOMRectReadOnly),
    },
  ]);
  await vi.advanceTimersByTimeAsync(0);
};

/** Whether the page asks for less motion. */
let reduced = false;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('FontFace', undefined);
  frames = new Map();
  stopped = 0;
  reduced = false;
  report = undefined;
  options = undefined;
  vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => {
    ids += 1;
    frames.set(ids, draw);
    return ids;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof report, given?: IntersectionObserverInit) {
        report = callback;
        options = given;
      }
      observe() {}
      disconnect() {
        stopped += 1;
      }
    },
  );
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: reduced && query.includes('reduce') }) as MediaQueryList,
  );
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The attributes of the gallery instance. */
const given = {
  before: 'Along',
  value: '6226',
  unit: 'km',
  after: 'of coastline',
};

/** Reads the parts of a mounted widget. */
const parts = (root: ShadowRoot) => ({
  visible: root.querySelector('.sentence') as HTMLElement,
  now: () => (root.querySelector('.now') as HTMLElement).textContent,
  room: () => (root.querySelector('.room') as HTMLElement).textContent,
  sentence: () => (root.querySelector('.sr') as HTMLElement).textContent,
  act: () => root.querySelector('.act') as HTMLElement | null,
});

describe('the sentence (AC-01)', () => {
  it('is one line around the number, with the whole sentence for assistive technology', async () => {
    const { root } = await mountWidget('big-stat', given);
    const { visible, sentence, now, room } = parts(root);
    expect(visible.getAttribute('aria-hidden')).toBe('true');
    expect(sentence()).toBe('Along 6226km of coastline');
    expect(now()).toBe('0');
    expect(room()).toBe('6226');
    expect(visible.querySelector('b')?.style.getPropertyValue('--chars')).toBe('6');
  });

  it('gives the number and its unit the direction of the unit', async () => {
    const { root } = await mountWidget('big-stat', given);
    expect(parts(root).visible.querySelector('b')?.getAttribute('dir')).toBe('auto');
  });

  it('shows a template without a number and counts nothing (B04, AC-04)', async () => {
    const { element, root } = await mountWidget('big-stat');
    const { sentence, now } = parts(root);
    expect(sentence()).toBe('[Before] [Number] [After]');
    expect(now()).toBe('[Number]');
    expect(report).toBeUndefined();
    expect(frames.size).toBe(0);
    element.setAttribute('value', 'many');
    element.setAttribute('after', 'things');
    await vi.advanceTimersByTimeAsync(0);
    expect(sentence()).toBe('[Before] [Number] things');
  });

  it('leaves out the words that the page did not give with its number', async () => {
    const { root } = await mountWidget('big-stat', { value: '7' });
    expect(parts(root).sentence()).toBe('7');
    expect(root.querySelectorAll('.part')).toHaveLength(0);
    expect(root.querySelector('.note')).toBeNull();
    expect(parts(root).act()).toBeNull();
  });

  it('keeps a long line whole in its title and draws markup as text', async () => {
    const long = '<i>coast</i> '.repeat(20).trim();
    const { root } = await mountWidget('big-stat', { ...given, after: long });
    const line = root.querySelectorAll('.part')[1] as HTMLElement;
    expect(root.querySelector('i')).toBeNull();
    expect(line.title).toBe(long);
    expect(parts(root).sentence()).toContain(long);
  });

  it('keeps a number of twelve digits as written (AC-05)', async () => {
    reduced = true;
    const { root } = await mountWidget('big-stat', { value: '123456789012' });
    expect(parts(root).now()).toBe('123456789012');
  });

  it.each([
    ['of coastline', ''],
    ['of coastline that was walked', 'mid'],
    ['of coastline that the surveyors have walked and measured since spring', 'long'],
  ])('sets the type for %j', async (after, step) => {
    const { root } = await mountWidget('big-stat', { ...given, after });
    expect(parts(root).visible.className).toBe(`ed-display sentence ${step}`);
  });

  it('writes the note', async () => {
    const { element, root } = await mountWidget('big-stat', { ...given, note: 'sample number' });
    expect(root.querySelector('.note')?.textContent).toBe('sample number');
    element.setAttribute('note', '  ');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.note')).toBeNull();
  });
});

describe('the value', () => {
  it.each(['0', '-3', '12.50', '123456789012'])('reads %s', (value) => {
    expect(readStat(` ${value} `)).toBe(value);
  });

  it.each(['', 'ten', '1,000', '1e3', '.5', 'Infinity', '1'.repeat(17), '1 2'.repeat(700)])(
    'refuses %j',
    (value) => {
      expect(readStat(value)).toBeUndefined();
    },
  );

  it('counts with the decimals of the final number and ends on it', () => {
    expect(countAt('12.50', 0)).toBe('0.00');
    expect(countAt('100', 0.5)).toBe('88');
    expect(countAt('-8', 0.5)).toBe('-7');
    expect(countAt('007', 1)).toBe('007');
  });
});

describe('the count (AC-01, AC-04)', () => {
  it('starts when half of the widget is in the window and ends in the duration', async () => {
    const { root } = await mountWidget('big-stat', { ...given, value: '1000', duration: '1000' });
    const { now } = parts(root);
    expect(options?.threshold).toEqual(Array.from({ length: 11 }, (_, at) => at / 20));
    await seen(0.3);
    expect(frames.size).toBe(0);
    await seen(0.5);
    expect(frames.size).toBe(1);
    await frame(100);
    expect(now()).toBe('0');
    await frame(600);
    expect(now()).toBe('875');
    await frame(1100);
    expect(now()).toBe('1000');
    expect(frames.size).toBe(0);
    expect(stopped).toBeGreaterThan(0);
  });

  it.each([
    ['', 1200],
    ['nonsense', 1200],
    ['60000', 2000],
  ])('takes %j as a duration of %i milliseconds', async (duration, length) => {
    const { root } = await mountWidget('big-stat', { value: '1000', duration });
    const { now } = parts(root);
    await seen(1);
    await frame(0);
    await frame(length / 2);
    expect(now()).toBe('875');
    await frame(length);
    expect(now()).toBe('1000');
  });

  it('stands at its end at once with a duration of nothing', async () => {
    const { root } = await mountWidget('big-stat', { value: '5', duration: '0' });
    await seen(1);
    await frame(0);
    expect(parts(root).now()).toBe('5');
  });

  it('counts once: a new number afterwards is shown whole', async () => {
    const { element, root } = await mountWidget('big-stat', { value: '10' });
    await seen(1);
    await frame(0);
    await frame(2000);
    element.setAttribute('value', '99');
    await vi.advanceTimersByTimeAsync(0);
    expect(parts(root).now()).toBe('99');
    expect(frames.size).toBe(0);
  });

  it('draws nothing out of view and shows the right number when it is back (W-3)', async () => {
    const { root } = await mountWidget('big-stat', { value: '1000', duration: '1000' });
    const { now } = parts(root);
    await seen(1);
    await frame(0);
    await seen(0);
    expect(frames.size).toBe(0);
    await seen(0.1);
    await frame(1000);
    expect(now()).toBe('1000');
  });

  it.each([
    ['under reduced motion', () => (reduced = true)],
    ['without an observer', () => vi.stubGlobal('IntersectionObserver', undefined)],
  ])('shows the final number at once %s', async (_, set) => {
    set();
    const { root } = await mountWidget('big-stat', given);
    expect(parts(root).now()).toBe('6226');
    expect(frames.size).toBe(0);
  });

  it('asks for no frame after it is removed (S07)', async () => {
    const { element } = await mountWidget('big-stat', given);
    await seen(1);
    expect(frames.size).toBe(1);
    const before = stopped;
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(frames.size).toBe(0);
    expect(stopped).toBeGreaterThan(before);
  });
});

describe('a count in a low window, and its digits', () => {
  it('starts for a tall widget that fills half of the window, never half itself', async () => {
    await mountWidget('big-stat', given);
    await seen(0.2, 1000, 400);
    expect(frames.size).toBe(1);
  });

  it('takes the height of the window where the observer does not name it, as in a frame', async () => {
    await mountWidget('big-stat', given);
    await seen(0.2, window.innerHeight * 3, null);
    expect(frames.size).toBe(1);
  });

  it('waits while the part of a tall widget in the window is smaller', async () => {
    await mountWidget('big-stat', given);
    await seen(0.1, 1000, 400);
    expect(frames.size).toBe(0);
  });

  it('waits for half of a widget that fits, however low the window', async () => {
    await mountWidget('big-stat', given);
    await seen(0.45, 400, 300);
    expect(frames.size).toBe(0);
  });

  it('keeps digits of one width while they change, and no longer', async () => {
    const { root } = await mountWidget('big-stat', given);
    const number = root.querySelector('.number') as HTMLElement;
    expect(number.getAttribute('dir')).toBe('ltr');
    expect(number.hasAttribute('data-counting')).toBe(true);
    await seen(1);
    await frame(0);
    await frame(600);
    expect(number.hasAttribute('data-counting')).toBe(true);
    await frame(1200);
    expect(number.hasAttribute('data-counting')).toBe(false);
  });
});

describe('the button (AC-01)', () => {
  it('is a button that sends a cancelable action', async () => {
    const action = vi.fn();
    const { root } = await mountWidget('big-stat', { ...given, cta: 'See the route' }, { action });
    const button = parts(root).act() as HTMLButtonElement;
    expect(button.localName).toBe('button');
    expect(button.textContent).toBe('See the route');
    button.click();
    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0]?.[0] as CustomEvent).cancelable).toBe(true);
  });

  it('is a link with an address, which a cancelled action stops', async () => {
    let cancel = false;
    const { element, root } = await mountWidget(
      'big-stat',
      { ...given, cta: 'Go', href: '/route' },
      { action: (event) => cancel && event.preventDefault() },
    );
    const link = parts(root).act() as HTMLAnchorElement;
    expect(link.localName).toBe('a');
    expect(link.getAttribute('href')).toBe('/route');
    /** Presses the link and says whether it would have been followed. */
    const press = () => {
      let prevented = false;
      element.addEventListener(
        'click',
        (event) => {
          prevented = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true },
      );
      link.click();
      return !prevented;
    };
    expect(press()).toBe(true);
    cancel = true;
    expect(press()).toBe(false);
  });

  it.each(['javascript:alert(1)', 'http://site.example', '//other.example'])(
    'is a plain button for %s (B05)',
    async (href) => {
      const { root } = await mountWidget('big-stat', { ...given, cta: 'Go', href });
      expect(parts(root).act()?.localName).toBe('button');
    },
  );
});

describe('the look (W-2)', () => {
  it('reads the custom properties and keeps the figure in place', async () => {
    const { root } = await mountWidget('big-stat', given);
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    ['--w-bg', '--w-fg', '--w-font', '--w-display', '--w-radius'].forEach((name) =>
      expect(css).toContain(`var(${name}`),
    );
    expect(css).toContain('tabular-nums');
  });
});
