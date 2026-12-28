import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineScrollBadge } from '@site/widgets/scrollBadge';
import { mountWidget } from '@tests/widgets/helpers';

defineScrollBadge();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('scroll-badge must not use the network');
});

/** The width of one character of a probe, in the units of the box. */
let charWidth = 7;

/** How often the hidden text was measured. */
let measured = 0;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  // happy-dom has an observer that never reports; without one the badge counts as near.
  vi.stubGlobal('IntersectionObserver', undefined);
  vi.stubGlobal('scrollY', 0);
  charWidth = 7;
  measured = 0;
  vi.spyOn(SVGTextElement.prototype, 'getComputedTextLength').mockImplementation(function measure(
    this: SVGTextElement,
  ) {
    measured += 1;
    return [...(this.textContent as string)].length * charWidth;
  });
  // happy-dom has no `document.fonts`: a plain target stands for it.
  vi.stubGlobal('FontFace', undefined);
  Object.defineProperty(document, 'fonts', { configurable: true, value: new EventTarget() });
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  Reflect.deleteProperty(document, 'fonts');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Reads the parts of a mounted badge.
 *
 * @param root - The shadow root.
 * @returns The link, the words on the ring, their text element and the turning part.
 */
const parts = (root: ShadowRoot) => ({
  link: root.querySelector('a') as HTMLAnchorElement,
  ring: root.querySelector('textPath') as SVGElement,
  text: root.querySelector('textPath')?.parentElement as Element & ElementCSSInlineStyle,
  turn: root.querySelector('.turn') as HTMLElement,
});

/**
 * Reads the stylesheet of the widget as text.
 *
 * @param root - The shadow root.
 * @returns The rules.
 */
const sheet = (root: ShadowRoot) =>
  [...(root.adoptedStyleSheets[0]?.cssRules ?? [])].map((rule) => rule.cssText).join('\n');

/** The length of the circle of the words. */
const circle = 2 * Math.PI * 46;

/**
 * Stands in for `IntersectionObserver` so that a test says when the badge is near.
 *
 * @returns The report and a count of how often the observer was stopped.
 */
const stubObserver = () => {
  let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
  const stopped = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof report) {
        report = callback;
      }
      observe() {}
      disconnect() {
        stopped();
      }
    },
  );
  return { near: (near: boolean) => report([{ isIntersecting: near }]), stopped };
};

describe('the badge (AC-03)', () => {
  it('is one link named by the words once, with the ring and the arrow hidden', async () => {
    const { root, text } = await mountWidget('scroll-badge');
    const { link, ring } = parts(root);
    expect(root.querySelectorAll('a')).toHaveLength(1);
    expect(link.getAttribute('aria-label')).toBe('SCROLL TO EXPLORE');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.arrow')?.getAttribute('aria-hidden')).toBe('true');
    expect(ring.getAttribute('href')).toBe('#ring');
    expect(text()).toContain('↓');
  });

  it('writes the default words as the board does: twice, and cut by the path', async () => {
    const { root } = await mountWidget('scroll-badge');
    const { ring, text } = parts(root);
    expect(ring.textContent).toBe('SCROLL TO EXPLORE · SCROLL TO EXPLORE ·');
    expect(text.style.letterSpacing).toBe('');
  });

  it('writes other words whole, as often as the circle holds them, and closes the ring', async () => {
    const { element, root } = await mountWidget('scroll-badge', {
      text: 'GO',
      label: 'Onwards',
    });
    const { link, ring, text } = parts(root);
    const content = ring.textContent as string;
    expect(content.replaceAll('\u00a0', ' ')).toBe('GO · '.repeat(content.length / 5));
    const length = content.length * (charWidth + Number.parseFloat(text.style.letterSpacing));
    expect(length).toBeCloseTo(circle, 0);
    expect(link.getAttribute('aria-label')).toBe('Onwards');
    element.setAttribute('label', 'Further');
    await vi.advanceTimersByTimeAsync(0);
    expect(link.getAttribute('aria-label')).toBe('Further');
    element.removeAttribute('label');
    await vi.advanceTimersByTimeAsync(0);
    expect(link.getAttribute('aria-label')).toBe('GO');
  });

  it('shortens two hundred characters and keeps them whole in the name (AC-06)', async () => {
    const long = 'A'.repeat(200);
    const { root } = await mountWidget('scroll-badge', { text: long });
    const { link, ring, text } = parts(root);
    const content = ring.textContent as string;
    expect(content).toContain('…');
    expect(content.length * (charWidth + 3.2)).toBeLessThanOrEqual(circle + charWidth + 3.2);
    expect(Number.parseFloat(text.style.letterSpacing)).toBeGreaterThanOrEqual(0);
    expect(link.getAttribute('aria-label')).toBe(long);
  });

  it('measures two thousand characters no more than a few times', async () => {
    await mountWidget('scroll-badge', { text: 'word '.repeat(400) });
    expect(measured).toBeLessThan(40);
  });

  it('writes one copy where nothing can be measured, and again when the faces load', async () => {
    charWidth = 0;
    const { root } = await mountWidget('scroll-badge', { text: 'GO' });
    const { ring, text } = parts(root);
    expect(ring.textContent?.replaceAll('\u00a0', ' ')).toBe('GO · ');
    expect(text.style.letterSpacing).toBe('');
    charWidth = 7;
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await vi.advanceTimersByTimeAsync(0);
    expect((ring.textContent as string).length).toBeGreaterThan(5);
  });

  it('falls back to its words for an empty text and draws markup as text', async () => {
    const { element, root } = await mountWidget('scroll-badge', { text: '  ', label: '  ' });
    expect(parts(root).link.getAttribute('aria-label')).toBe('SCROLL TO EXPLORE');
    element.setAttribute('text', '<b>x</b>');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('b')).toBeNull();
    expect(parts(root).ring.textContent).toContain('<b>x</b>');
  });
});

describe('the fitting (AC-06)', () => {
  /**
   * The words on the ring of a mounted badge.
   *
   * @param text - The attribute.
   * @returns The content with plain spaces.
   */
  const ringOf = async (text: string) => {
    const { root } = await mountWidget('scroll-badge', { text });
    return (parts(root).ring.textContent as string).replaceAll('\u00a0', ' ');
  };

  it('counts a letter with its accent once and never parts them', async () => {
    const content = await ringOf('и\u0306'.repeat(40));
    expect(content).toMatch(/^(и\u0306)+… · /);
  });

  it('never parts an emoji of several code points', async () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    const content = await ringOf(family.repeat(40));
    expect(content.slice(0, content.indexOf('…')).replaceAll(family, '')).toBe('');
  });

  it('counts a run of spaces as the one that is drawn', async () => {
    expect(await ringOf('GO     NOW')).toMatch(/^GO NOW · /);
  });

  it('parts words by code points where the browser has no segmenter', async () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    expect(await ringOf('😀'.repeat(60))).toMatch(/^(😀)+… · /u);
  });

  it('closes the ring by the spaces that the engine adds', async () => {
    // an engine that counts the spacing, in a script where only the spaces between words take it.
    vi.spyOn(SVGTextElement.prototype, 'getComputedTextLength').mockImplementation(function measure(
      this: SVGTextElement,
    ) {
      const content = this.textContent as string;
      const places = content.split(/\s/).length - 1;
      return (
        content.length * charWidth + places * (Number.parseFloat(this.style.letterSpacing) || 0)
      );
    });
    const { root } = await mountWidget('scroll-badge', { text: 'سلام' });
    const { ring, text } = parts(root);
    const content = ring.textContent as string;
    const places = content.split(/\s/).length - 1;
    const length =
      content.length * charWidth + places * Number.parseFloat(text.style.letterSpacing);
    expect(length).toBeCloseTo(circle, 0);
  });

  it('counts no fewer places than the code points of joined characters', async () => {
    const { root } = await mountWidget('scroll-badge', { text: 'नीचे' });
    const { ring, text } = parts(root);
    const points = [...(ring.textContent as string)].length;
    const length = points * (charWidth + Number.parseFloat(text.style.letterSpacing));
    expect(length).toBeCloseTo(circle, 0);
  });

  it('draws from the left on a page written from the right', async () => {
    const { root } = await mountWidget('scroll-badge');
    expect(sheet(root)).toContain('direction: ltr');
  });
});

describe('the address (AC-03, AC-05)', () => {
  it('goes to an https address or a path of the host, and follows a change', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    const { element, root } = await mountWidget('scroll-badge', { href: '/next' });
    const { link } = parts(root);
    expect(link.getAttribute('href')).toBe('/next');
    element.setAttribute('href', 'https://site.example/a');
    await vi.advanceTimersByTimeAsync(0);
    expect(link.getAttribute('href')).toBe('https://site.example/a');
    const press = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.addEventListener('click', (event) => event.preventDefault(), { once: true });
    link.dispatchEvent(press);
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it.each(['', 'javascript:alert(1)', 'http://site.example', '//other.example'])(
    'scrolls one window height down for %j',
    async (href) => {
      const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
      vi.stubGlobal('innerHeight', 640);
      const { root } = await mountWidget('scroll-badge', { href });
      const { link } = parts(root);
      expect(link.getAttribute('href')).toBe('#');
      const press = new MouseEvent('click', { bubbles: true, cancelable: true });
      link.dispatchEvent(press);
      expect(press.defaultPrevented).toBe(true);
      expect(scrollBy).toHaveBeenCalledWith({ top: 640 });
    },
  );
});

describe('the turning (AC-04, AC-05, D148)', () => {
  /** Scrolls the page to a place. */
  const scroll = (y: number) => {
    vi.stubGlobal('scrollY', y);
    window.dispatchEvent(new Event('scroll'));
  };

  it('turns with the scroll of the page, a turn in 1800 pixels', async () => {
    const { root } = await mountWidget('scroll-badge');
    const { turn } = parts(root);
    expect(turn.style.getPropertyValue('--turn')).toBe('0deg');
    scroll(500);
    expect(turn.style.getPropertyValue('--turn')).toBe('100deg');
    scroll(2300);
    expect(turn.style.getPropertyValue('--turn')).toBe('100deg');
  });

  it('turns only out of reduced motion, and spins only under the pointer or the focus', async () => {
    const { root } = await mountWidget('scroll-badge');
    const css = sheet(root);
    const motion = css.slice(css.indexOf('@media (prefers-reduced-motion: no-preference)'));
    expect(motion).toContain('transform: rotate(var(--turn, 0deg))');
    expect(motion).toContain('animation: badge-turn 22s linear infinite paused');
    expect(motion).toContain(
      '.badge:focus-visible:not([data-away]) svg { animation-play-state: running; }',
    );
    // a tap leaves `:hover` behind on a touch screen, where nothing is over the badge.
    const hover = motion.slice(motion.indexOf('@media (hover: hover)'));
    expect(hover).toContain('.badge:hover:not([data-away])');
    expect(css.slice(0, css.indexOf('@media'))).not.toContain('animation');
  });

  it('draws nothing while it is out of view and shows the right angle when it is back (W-3)', async () => {
    const { near } = stubObserver();
    const { root } = await mountWidget('scroll-badge');
    const { turn, link } = parts(root);
    near(false);
    scroll(500);
    expect(turn.style.getPropertyValue('--turn')).toBe('');
    expect(link.hasAttribute('data-away')).toBe(true);
    near(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(turn.style.getPropertyValue('--turn')).toBe('100deg');
    expect(link.hasAttribute('data-away')).toBe(false);
  });

  it('stops listening when it is removed (AC-06)', async () => {
    const { near, stopped } = stubObserver();
    const added = vi.spyOn(document.fonts, 'addEventListener');
    const removed = vi.spyOn(document.fonts, 'removeEventListener');
    const { element, root } = await mountWidget('scroll-badge');
    const { turn } = parts(root);
    near(true);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped).toHaveBeenCalled();
    expect(removed.mock.calls[0]).toEqual(added.mock.calls[0]);
    scroll(500);
    expect(turn.style.getPropertyValue('--turn')).toBe('0deg');
  });

  it('follows the scroll again after it is moved in the page', async () => {
    const { element, root } = await mountWidget('scroll-badge');
    const room = document.body.appendChild(document.createElement('div'));
    room.append(element);
    await vi.advanceTimersByTimeAsync(0);
    scroll(500);
    expect(parts(root).turn.style.getPropertyValue('--turn')).toBe('100deg');
  });
});

describe('the look (AC-01, W-2)', () => {
  it('reads the documented custom properties', async () => {
    const { root } = await mountWidget('scroll-badge');
    const css = sheet(root);
    ['--w-bg', '--w-fg', '--w-font', '--w-radius', '--w-focus'].forEach((name) =>
      expect(css).toContain(`var(${name}`),
    );
  });
});
