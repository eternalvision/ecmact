import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineReaderControls, readSizes, readThemes } from '@site/widgets/readerControls';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, stubNear } from '@tests/widgets/network';

defineReaderControls();

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
  NearObserver.near = true;
  localStorage.clear();
  vi.stubGlobal('fetch', () => {
    throw new Error('this widget contacts nothing');
  });
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.lang = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** An article of so many words, whose box is `height` high and starts `top` from the window. */
const article = (words: number, box = { top: 0, height: 100 }) => {
  const element = document.createElement('article');
  element.textContent = Array.from({ length: words }, () => 'word').join(' ');
  element.getBoundingClientRect = () => box as DOMRect;
  document.body.append(element);
  return element;
};

/** Mounts the widget and collects its changes. */
const mounted = async (attributes: Record<string, string> = { target: 'article' }) => {
  const changes: { size: number; theme: string }[] = [];
  const widget = await mountWidget('reader-controls', attributes, {
    change: (event) => changes.push(event.detail as { size: number; theme: string }),
  });
  return { ...widget, changes };
};

const $ = <E extends Element = HTMLElement>(root: ShadowRoot, selector: string) =>
  root.querySelector<E>(selector)!;
const smaller = (root: ShadowRoot) => $<HTMLButtonElement>(root, '.c-step button:first-child');
const larger = (root: ShadowRoot) => $<HTMLButtonElement>(root, '.c-step button:last-child');
const percent = (root: ShadowRoot) => $(root, 'output').textContent;
const radios = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('[role=radio]')];
const checked = (root: ShadowRoot) =>
  radios(root).find((radio) => radio.getAttribute('aria-checked') === 'true')?.textContent;
const line = (root: ShadowRoot) => $(root, '.line');
const fill = (root: ShadowRoot) => $(root, '.fill').style.width;
const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const click = async (button: HTMLElement) => {
  button.click();
  await wait();
};

describe('reading the attributes', () => {
  it('sorts the sizes, keeps each once and falls back to the default', () => {
    expect(readSizes('124, 88,100,100')).toEqual([88, 100, 124]);
    ['', 'big', '0,-5,5000', '<b>'].forEach((value) =>
      expect(readSizes(value)).toEqual([88, 94, 100, 112, 124]),
    );
    expect(readSizes(Array.from({ length: 2000 }, (_, at) => at + 1).join())).toHaveLength(12);
  });

  it('reads the names of the themes and falls back to the default', () => {
    expect(readThemes(' day , dusk,day,')).toEqual(['day', 'dusk']);
    expect(readThemes(' , ')).toEqual(['night', 'paper', 'sepia']);
  });
});

describe('the text size and the theme (AC-03)', () => {
  it('sets the size in the steps and says which step is at a limit', async () => {
    const target = article(100);
    const { root, changes } = await mounted();
    expect(percent(root)).toBe('100%');
    expect(target.style.fontSize).toBe('');
    expect(smaller(root).getAttribute('aria-label')).toBe('Smaller text');
    expect(larger(root).getAttribute('aria-label')).toBe('Larger text');
    expect(smaller(root).textContent).toBe('A−');
    expect(larger(root).textContent).toBe('A+');
    await click(larger(root));
    expect(target.style.fontSize).toBe('112%');
    await click(larger(root));
    await click(larger(root));
    expect(percent(root)).toBe('124%');
    expect(larger(root).getAttribute('aria-disabled')).toBe('true');
    expect(changes).toEqual([
      { size: 112, theme: 'night' },
      { size: 124, theme: 'night' },
    ]);
    for (let at = 0; at < 6; at++) await click(smaller(root));
    expect(percent(root)).toBe('88%');
    expect(smaller(root).getAttribute('aria-disabled')).toBe('true');
    expect(target.style.fontSize).toBe('88%');
  });

  it('marks the element with the theme of the radio group, by click and by arrow', async () => {
    const target = article(100);
    const { root, changes } = await mounted();
    expect(target.getAttribute('data-reader-theme')).toBe('night');
    expect($(root, '[role=radiogroup]').getAttribute('aria-label')).toBe('Page theme');
    expect(radios(root).map((radio) => radio.textContent)).toEqual(['Night', 'Paper', 'Sepia']);
    await click(radios(root)[2]!);
    expect(target.getAttribute('data-reader-theme')).toBe('sepia');
    radios(root)[2]!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    await wait();
    expect(checked(root)).toBe('Night');
    expect(changes.map((change) => change.theme)).toEqual(['sepia', 'night']);
  });

  it('keeps the size of the element at 100 and gives everything back when it leaves', async () => {
    const target = article(100);
    target.style.fontSize = '18px';
    target.setAttribute('data-reader-theme', 'mine');
    const { element, root } = await mounted();
    await click(larger(root));
    // 112% of the 18px of the element, written against the 16px of its parent.
    expect(target.style.fontSize).toBe('126%');
    await click(smaller(root));
    expect(target.style.fontSize).toBe('18px');
    element.remove();
    await wait();
    expect(target.style.fontSize).toBe('18px');
    expect(target.getAttribute('data-reader-theme')).toBe('mine');
  });

  it('scales from the size that the element has of its own', async () => {
    const target = article(100);
    target.style.fontSize = '20px';
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          fontSize: (element as HTMLElement).style.fontSize === '100%' ? '16px' : '20px',
        }) as CSSStyleDeclaration,
    );
    const { root } = await mounted();
    await click(larger(root));
    expect(target.style.fontSize).toBe('140%');
    await click(smaller(root));
    expect(target.style.fontSize).toBe('20px');
  });

  it('writes the step as it is when the size of the parent cannot be read', async () => {
    const target = article(100);
    target.style.fontSize = '20px';
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          fontSize: (element as HTMLElement).style.fontSize === '100%' ? '' : '20px',
        }) as CSSStyleDeclaration,
    );
    const { root } = await mounted();
    await click(larger(root));
    expect(target.style.fontSize).toBe('112%');
  });

  it('reads the size again when the window changes, and keeps the transition of the element', async () => {
    const target = article(100);
    target.style.fontSize = '20px';
    target.style.transition = 'all 1s';
    let own = '20px';
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (element) =>
        ({
          fontSize: (element as HTMLElement).style.fontSize === '100%' ? '16px' : own,
        }) as CSSStyleDeclaration,
    );
    const { element, root } = await mounted();
    await click(larger(root));
    own = '24px';
    window.dispatchEvent(new Event('resize'));
    expect(target.style.fontSize).toBe('168%');
    expect(target.style.transition).toBe('all 1s');
    element.remove();
    await wait();
    window.dispatchEvent(new Event('resize'));
    expect(target.style.fontSize).toBe('20px');
  });

  it('leaves the transition longhands of the element as they were', async () => {
    const target = article(100);
    target.style.transitionDuration = '2s';
    target.style.transitionProperty = 'color';
    const { element, root } = await mounted();
    await click(larger(root));
    element.remove();
    await wait();
    expect(target.style.transitionDuration).toBe('2s');
    expect(target.style.transitionProperty).toBe('color');
  });

  it('keeps a transition that is written with a variable', async () => {
    const target = article(100);
    target.style.setProperty('transition', 'all var(--t)');
    const { element, root } = await mounted();
    await click(larger(root));
    element.remove();
    await wait();
    expect(target.style.getPropertyValue('transition')).toBe('all var(--t)');
  });

  it('leaves a size that the page set, at 100, after a resize', async () => {
    const target = article(100);
    await mounted();
    target.style.fontSize = '30px';
    window.dispatchEvent(new Event('resize'));
    expect(target.style.fontSize).toBe('30px');
  });

  it('lets the bar that wrote last write last after a resize', async () => {
    const target = article(100);
    await mounted({ target: 'article', size: '124' });
    await mounted({ target: 'article', size: '100' });
    window.dispatchEvent(new Event('resize'));
    expect(target.style.fontSize).toBe('');
  });

  it('gives the element back when the last of two bars leaves', async () => {
    const target = article(100);
    target.style.fontSize = '18px';
    const first = await mounted({ target: 'article', size: '112' });
    const second = await mounted({ target: 'article', size: '124' });
    first.element.remove();
    await wait();
    expect(target.getAttribute('data-reader-theme')).toBe('night');
    second.element.remove();
    await wait();
    expect(target.style.fontSize).toBe('18px');
    expect(target.hasAttribute('data-reader-theme')).toBe(false);
  });

  it('keeps the wanted size and theme through steps and names that come late', async () => {
    const target = article(100);
    localStorage.setItem('ecmact-reader:late', '{"size":150,"theme":"dusk"}');
    const { element, root } = await mounted();
    element.setAttribute('storage-key', 'late');
    await wait();
    element.setAttribute('sizes', '100,150,200');
    element.setAttribute('themes', 'day,dusk');
    await wait();
    expect(percent(root)).toBe('150%');
    expect(target.getAttribute('data-reader-theme')).toBe('dusk');
  });

  it('holds the places inside lists that shrink, and says nothing', async () => {
    const target = article(100);
    const errors = vi.spyOn(console, 'error');
    const { element, root } = await mounted();
    await click(radios(root)[2]!);
    element.setAttribute('size', '124');
    await wait();
    element.setAttribute('themes', 'a,b');
    element.setAttribute('sizes', '90,100');
    await wait();
    expect(percent(root)).toBe('100%');
    expect(target.getAttribute('data-reader-theme')).toBe('a');
    expect(errors).not.toHaveBeenCalled();
  });

  it('takes size, theme, sizes, themes and words from the page and follows their change', async () => {
    const target = article(100);
    const { element, root, changes } = await mounted({
      target: 'article',
      size: '112',
      theme: 'sepia',
    });
    expect(percent(root)).toBe('112%');
    expect(checked(root)).toBe('Sepia');
    element.setAttribute('size', '95');
    element.setAttribute('theme', 'paper');
    await wait();
    expect(percent(root)).toBe('94%');
    expect(checked(root)).toBe('Paper');
    element.setAttribute('sizes', '50,150');
    element.setAttribute('themes', 'paper,dusk');
    element.setAttribute('theme-labels', 'Sheet');
    element.setAttribute('themes-name', 'Look');
    element.setAttribute('smaller-name', 'Less');
    element.setAttribute('larger-name', 'More');
    await wait();
    expect(percent(root)).toBe('50%');
    expect(radios(root).map((radio) => radio.textContent)).toEqual(['Sheet', 'dusk']);
    expect($(root, '[role=radiogroup]').getAttribute('aria-label')).toBe('Look');
    expect(smaller(root).getAttribute('aria-label')).toBe('Less');
    expect(larger(root).getAttribute('aria-label')).toBe('More');
    expect(target.getAttribute('data-reader-theme')).toBe('paper');
    expect(changes).toEqual([]);
  });

  it('shows the minutes and the share read, computed as read-meter computes them', async () => {
    const box = { top: -500, height: 1768 };
    const target = article(2000, box);
    const { element, root } = await mounted();
    expect(line(root).textContent).toBe('5 min left · 50% read');
    expect(fill(root)).toBe('50%');
    box.top = -1000;
    window.dispatchEvent(new Event('scroll'));
    await wait();
    expect(line(root).textContent).toBe('0 min left · 100% read');
    box.top = 0;
    window.dispatchEvent(new Event('resize'));
    await wait();
    element.setAttribute('wpm', '100');
    element.setAttribute('left-text', '{n} minutes');
    element.setAttribute('read-text', '{n} percent');
    await wait();
    expect(line(root).textContent).toBe('20 minutes · 0 percent');
    target.textContent = 'one two three';
    await wait();
    expect(line(root).textContent).toBe('1 minutes · 0 percent');
  });

  it('draws nothing while it is out of view and the right state when it comes back', async () => {
    const box = { top: 0, height: 1768 };
    article(2000, box);
    const { root } = await mounted();
    NearObserver.say(false);
    box.top = -500;
    window.dispatchEvent(new Event('scroll'));
    await wait();
    expect(fill(root)).toBe('0%');
    NearObserver.say(true);
    await wait();
    expect(fill(root)).toBe('50%');
  });

  it('measures on a browser with no intersection observer', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const box = { top: 0, height: 1768 };
    article(2000, box);
    const { root } = await mounted();
    box.top = -500;
    window.dispatchEvent(new Event('scroll'));
    await wait();
    expect(fill(root)).toBe('50%');
  });
});

describe('the tone of the bar (AC-04)', () => {
  it('takes the light glass in the Paper theme only, unless tone is given', async () => {
    article(10);
    const { element, root } = await mounted();
    expect(element.getAttribute('data-tone')).toBeNull();
    await click(radios(root)[1]!);
    expect(element.getAttribute('data-tone')).toBe('light');
    await click(radios(root)[2]!);
    expect(element.getAttribute('data-tone')).toBeNull();
    await click(radios(root)[1]!);
    element.setAttribute('tone', 'dark');
    await wait();
    expect(element.getAttribute('data-tone')).toBeNull();
  });

  it('keeps the dark glass of the board in every theme under clear', async () => {
    article(10);
    const { element, root } = await mounted({ target: 'article', theme: 'paper' });
    expect(element.getAttribute('data-tone')).toBe('light');
    element.setAttribute('clear', '');
    await wait();
    expect(element.getAttribute('data-tone')).toBeNull();
    await click(radios(root)[1]!);
    expect(element.getAttribute('data-tone')).toBeNull();
  });
});

describe('the storage (AC-05)', () => {
  it('stores the choice under the key, and only with a key', async () => {
    article(10);
    const set = vi.spyOn(Storage.prototype, 'setItem');
    const first = await mounted();
    await click(larger(first.root));
    expect(set).not.toHaveBeenCalled();
    first.element.remove();
    const { root } = await mounted({ target: 'article', 'storage-key': 'docs' });
    expect(set).not.toHaveBeenCalled();
    await click(larger(root));
    await click(radios(root)[1]!);
    expect(localStorage.getItem('ecmact-reader:docs')).toBe('{"size":112,"theme":"paper"}');
    expect(localStorage.length).toBe(1);
  });

  it('reads the stored choice over the attributes, and ignores what it cannot use', async () => {
    article(10);
    localStorage.setItem('ecmact-reader:docs', '{"size":124,"theme":"sepia"}');
    const { element, root } = await mounted({
      target: 'article',
      'storage-key': 'docs',
      size: '94',
    });
    expect(percent(root)).toBe('124%');
    expect(checked(root)).toBe('Sepia');
    element.setAttribute('size', '88');
    await wait();
    expect(percent(root)).toBe('88%');
    expect(localStorage.getItem('ecmact-reader:docs')).toBe('{"size":124,"theme":"sepia"}');
  });

  it.each(['not json', '7', 'null', '{"size":"124","theme":3}', '{"theme":"gone"}'])(
    'takes nothing from the stored %s',
    async (value) => {
      article(10);
      localStorage.setItem('ecmact-reader:docs', value);
      const { root } = await mounted({ target: 'article', 'storage-key': 'docs', size: '94' });
      expect(percent(root)).toBe('94%');
      expect(checked(root)).toBe('Night');
    },
  );

  it('works for the visit when the storage throws', async () => {
    const target = article(10);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const { root, changes } = await mounted({ target: 'article', 'storage-key': 'docs' });
    await click(larger(root));
    expect(target.style.fontSize).toBe('112%');
    expect(changes).toHaveLength(1);
  });
});

describe('the error cases (AC-06)', () => {
  it.each([
    ['no target', {}],
    ['a target that matches nothing', { target: '#none' }],
    ['a selector that is rejected', { target: '[' }],
  ] as [string, Record<string, string>][])('shows no numbers with %s', async (_, attributes) => {
    const other = article(100);
    const { root } = await mounted(attributes);
    await click(larger(root));
    await click(radios(root)[1]!);
    expect(line(root).hidden).toBe(true);
    expect(fill(root)).toBe('0%');
    expect(other.style.fontSize).toBe('');
    expect(other.hasAttribute('data-reader-theme')).toBe(false);
  });

  it('drops the numbers when the target leaves the page and takes them up when it returns', async () => {
    const target = article(100);
    const { root } = await mounted();
    expect(line(root).hidden).toBe(false);
    target.remove();
    await wait();
    expect(line(root).hidden).toBe(true);
    expect(target.hasAttribute('data-reader-theme')).toBe(false);
    document.body.append(target);
    await wait();
    expect(line(root).hidden).toBe(false);
    expect(target.getAttribute('data-reader-theme')).toBe('night');
  });

  it('moves to another element when target changes', async () => {
    const first = article(100);
    const second = article(100);
    second.id = 'two';
    const { element } = await mounted();
    element.setAttribute('target', '#two');
    await wait();
    expect(first.hasAttribute('data-reader-theme')).toBe(false);
    expect(second.getAttribute('data-reader-theme')).toBe('night');
  });

  it('leaves no listener and no observer after the element is removed', async () => {
    const box = { top: 0, height: 1768 };
    article(2000, box);
    const removed = vi.spyOn(window, 'removeEventListener');
    const seen = vi.spyOn(NearObserver.prototype, 'disconnect');
    const changes = vi.spyOn(MutationObserver.prototype, 'disconnect');
    const { element, root } = await mounted();
    element.setAttribute('target', 'article ');
    await wait();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(changes).toHaveBeenCalledTimes(1);
    const bar = $(root, '.fill');
    element.remove();
    await wait();
    expect(removed.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['scroll', 'resize']),
    );
    box.top = -500;
    window.dispatchEvent(new Event('scroll'));
    await wait();
    expect(bar.style.width).toBe('0%');
    expect(seen).toHaveBeenCalledTimes(2);
    expect(changes).toHaveBeenCalledTimes(2);
  });

  it('measures a text that changes in place', async () => {
    const target = article(2000, { top: 0, height: 1768 });
    const { root } = await mounted();
    const before = line(root).textContent;
    (target.firstChild as Text).data = 'one two';
    await wait();
    expect(line(root).textContent).not.toBe(before);
  });
});
