import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fanOpen,
  isLit,
  motionKey,
  followPause,
  motionEvent,
  progress,
  readPaused,
  tiltOf,
  startMotion,
  writePaused,
} from '@site/lib/motion';
import { signal } from 'ecmact';

/** The number of words that are lit at a progress. */
const litAt = (total: number, value: number) =>
  Array.from({ length: total }, (_, index) => isLit(index, total, value)).filter(Boolean).length;

describe('the tilt of the code card', () => {
  it('is 1 at the top, 0 after 40% of the window, linear between and never outside', () => {
    expect(tiltOf(0, 800)).toBe(1);
    expect(tiltOf(160, 800)).toBe(0.5);
    expect(tiltOf(320, 800)).toBe(0);
    expect(tiltOf(5000, 800)).toBe(0);
    expect(tiltOf(-50, 800)).toBe(1);
  });
});

describe('the progress rule (M03, section 7.5)', () => {
  it('is 0 at the bottom edge, 1 after 90% of the window, and 0.5 between', () => {
    expect(progress(800, 800)).toBe(0);
    expect(progress(900, 800)).toBe(0);
    expect(progress(80, 800)).toBe(1);
    expect(progress(-50, 800)).toBe(1);
    expect(progress(800 - 360, 800)).toBeCloseTo(0.5);
  });

  it('lights the last of the 14 English words at the end point 0.863, and not one step before (H04)', () => {
    expect(litAt(14, 0.863)).toBe(14);
    expect(litAt(14, 0.862)).toBe(13);
    expect(isLit(13, 14, 0.862)).toBe(false);
    const top = 0.22 * 800;
    expect(litAt(14, progress(top - 1, 800))).toBe(14);
  });

  it('lights the last of the 13 Russian words at the end point 0.858, and not one step before (H04)', () => {
    expect(litAt(13, 0.8585)).toBe(13);
    expect(litAt(13, 0.858)).toBe(12);
  });

  it('lights the first word from a progress of 0.12 and none before it, in reading order', () => {
    expect(litAt(14, 0.12)).toBe(0);
    expect(litAt(14, 0.121)).toBe(1);
    expect(litAt(14, 0)).toBe(0);
    const counts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((value) => litAt(14, value));
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('opens the fan by 1.4 progress - 0.2, from a stack to the whole fan', () => {
    expect(fanOpen(0)).toBe(0);
    expect(fanOpen(0.14)).toBe(0);
    expect(fanOpen(0.5)).toBeCloseTo(0.5);
    expect(fanOpen(0.858)).toBe(1);
    expect(fanOpen(1)).toBe(1);
  });
});

describe('the pause choice (M09)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('is kept under ecmact-site-motion and read back', () => {
    expect(motionKey).toBe('ecmact-site-motion');
    expect(readPaused()).toBe(false);
    writePaused(true);
    expect(localStorage.getItem('ecmact-site-motion')).toBe('paused');
    expect(readPaused()).toBe(true);
    writePaused(false);
    expect(localStorage.getItem('ecmact-site-motion')).toBeNull();
    expect(readPaused()).toBe(false);
  });

  it('tells the controls of this tab when another tab changed the choice, and only then', () => {
    const heard = vi.fn();
    const listener = (event: Event) => heard((event as CustomEvent<boolean>).detail);
    window.addEventListener(motionEvent, listener);
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(heard).not.toHaveBeenCalled();
    localStorage.setItem(motionKey, 'paused');
    window.dispatchEvent(new StorageEvent('storage', { key: motionKey }));
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(heard.mock.calls).toEqual([[true], [false]]);
    window.removeEventListener(motionEvent, listener);
  });

  it('keeps a control in step while its element is in the page, and stops as soon as it leaves', () => {
    const paused = signal(false);
    const removed = vi.spyOn(window, 'removeEventListener');
    const element = followPause(paused);
    document.body.append(element);
    writePaused(true);
    expect(paused.value).toBe(true);
    element.remove();
    expect(removed).toHaveBeenCalledWith(motionEvent, expect.any(Function));
    writePaused(false);
    expect(paused.value).toBe(true);
  });

  it('reads and writes nothing, and throws nothing, when the storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readPaused()).toBe(false);
    expect(() => writePaused(true)).not.toThrow();
    expect(() => writePaused(false)).not.toThrow();
  });
});

/** A media query list that tests can flip. */
class FakeMedia {
  matches: boolean;
  listeners = new Set<() => void>();
  constructor(matches: boolean) {
    this.matches = matches;
  }
  addEventListener(_: string, listener: () => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_: string, listener: () => void) {
    this.listeners.delete(listener);
  }
  set(matches: boolean) {
    this.matches = matches;
    [...this.listeners].forEach((listener) => listener());
  }
}

/** An observer that tests can feed. */
class FakeObserver {
  static all: FakeObserver[] = [];
  disconnected = false;
  observed: Element[] = [];
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;
  constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.disconnected = true;
  }
  see(isIntersecting: boolean) {
    this.callback([{ isIntersecting }]);
  }
}

describe('startMotion (M03, M04, M08, M10, P02)', () => {
  let media: FakeMedia;
  let frames: FrameRequestCallback[];
  let page: HTMLElement;
  let words: HTMLElement[];
  let cards: HTMLElement;
  let closing: HTMLElement;
  let wordsTop: number;
  let fanTop: number;
  let reads: string[];
  const stops: (() => void)[] = [];
  const start = (target: HTMLElement) => {
    const stop = startMotion(target);
    stops.push(stop);
    return stop;
  };

  const mountPage = (count = 14) => {
    page = document.createElement('main');
    page.innerHTML = `<section class="reveal"><p>${Array.from({ length: count }, (_, i) => `<span class="on">w${i}</span>`).join(' ')}</p></section>
      <section class="fan"><div class="cards"><a class="cd" href="#a">a</a><a class="cd" href="#b">b</a></div></section>
      <section class="closing"><h2>x</h2></section><div class="float"></div>`;
    document.body.append(page);
    words = [...page.querySelectorAll<HTMLElement>('.reveal span')];
    cards = page.querySelector<HTMLElement>('.cards')!;
    closing = page.querySelector<HTMLElement>('.closing')!;
    page.querySelector<HTMLElement>('.reveal p')!.getBoundingClientRect = () => {
      reads.push('words');
      return { top: wordsTop } as DOMRect;
    };
    cards.getBoundingClientRect = () => {
      reads.push('fan');
      return { top: fanTop } as DOMRect;
    };
  };

  /** Runs every frame that was asked for, in order. */
  const flush = () => {
    const run = frames.splice(0);
    run.forEach((frame) => frame(0));
  };
  const scroll = () => window.dispatchEvent(new Event('scroll'));
  const lit = () => words.filter((word) => word.classList.contains('on')).length;

  beforeEach(() => {
    media = new FakeMedia(false);
    frames = [];
    reads = [];
    wordsTop = 800;
    fanTop = 800;
    FakeObserver.all = [];
    vi.stubGlobal('matchMedia', () => media);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.splice(id - 1, 1));
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('scrollY', 0);
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 5000,
    });
    mountPage();
  });

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.unstubAllGlobals();
    document.body.replaceChildren();
    delete (document.documentElement as { scrollHeight?: number }).scrollHeight;
  });

  it('names the part that is missing from a page that cannot be moved', () => {
    const bare = document.createElement('main');
    expect(() => startMotion(bare)).toThrow('The motion needs .reveal p on the page');
    bare.innerHTML = '<div class="reveal"><p></p></div>';
    expect(() => startMotion(bare)).toThrow('.cards');
    bare.innerHTML += '<div class="cards"></div>';
    expect(() => startMotion(bare)).toThrow('.closing');
    bare.innerHTML += '<div class="closing"></div>';
    expect(() => startMotion(bare)).toThrow('.float');
  });

  it('stands the code card up as the page goes up, driven by the scroll and back (tilt)', () => {
    const float = page.querySelector<HTMLElement>('.float')!;
    expect(float.style.getPropertyValue('--tilt')).toBe('');
    start(page);
    expect(float.style.getPropertyValue('--tilt')).toBe('1');
    vi.stubGlobal('scrollY', 160);
    scroll();
    flush();
    expect(float.style.getPropertyValue('--tilt')).toBe('0.5');
    vi.stubGlobal('scrollY', 400);
    scroll();
    flush();
    expect(float.style.getPropertyValue('--tilt')).toBe('0');
    vi.stubGlobal('scrollY', 0);
    scroll();
    flush();
    expect(float.style.getPropertyValue('--tilt')).toBe('1');
  });

  it('writes the tilt once for the same value, and leaves the card upright under reduced motion and after stop', () => {
    const float = page.querySelector<HTMLElement>('.float')!;
    const write = vi.spyOn(float.style, 'setProperty');
    const stop = start(page);
    scroll();
    flush();
    expect(write.mock.calls.filter(([name]) => name === '--tilt')).toHaveLength(1);
    stop();
    expect(float.style.getPropertyValue('--tilt')).toBe('');
    media.matches = true;
    start(page);
    expect(float.style.getPropertyValue('--tilt')).toBe('');
    media.set(false);
    expect(float.style.getPropertyValue('--tilt')).toBe('1');
    media.set(true);
    expect(float.style.getPropertyValue('--tilt')).toBe('');
    media.set(false);
    expect(float.style.getPropertyValue('--tilt')).toBe('1');
  });

  it('rounds the tilt to a thousandth', () => {
    const float = page.querySelector<HTMLElement>('.float')!;
    vi.stubGlobal('scrollY', 1);
    start(page);
    expect(float.style.getPropertyValue('--tilt')).toBe('0.997');
  });

  it('lights the words by the scroll position, forward and back (M03, AC-01)', () => {
    const stop = start(page);
    expect(page.dataset.motion).toBe('live');
    expect(lit()).toBe(0);
    wordsTop = 800 - 0.5 * 0.9 * 800;
    scroll();
    flush();
    const half = lit();
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(14);
    expect(words.slice(0, half).every((word) => word.classList.contains('on'))).toBe(true);
    wordsTop = 0.22 * 800 - 1;
    scroll();
    flush();
    expect(lit()).toBe(14);
    wordsTop = 800;
    scroll();
    flush();
    expect(lit()).toBe(0);
    stop();
  });

  it('lights every word at the end of the scroll wherever the paragraph stands (AC-07)', () => {
    start(page);
    wordsTop = 790;
    fanTop = 790;
    vi.stubGlobal('scrollY', 5000 - 800);
    scroll();
    flush();
    expect(lit()).toBe(14);
    expect(cards.style.getPropertyValue('--open')).toBe('1');
    expect(cards.hasAttribute('data-stacked')).toBe(false);
  });

  it('opens the fan by the same progress, and marks it stacked while it is not open (AC-02, H11)', () => {
    start(page);
    expect(cards.style.getPropertyValue('--open')).toBe('0');
    expect(cards.hasAttribute('data-stacked')).toBe(true);
    fanTop = 800 - 0.5 * 0.9 * 800;
    scroll();
    flush();
    expect(Number(cards.style.getPropertyValue('--open'))).toBeCloseTo(0.5);
    expect(cards.hasAttribute('data-stacked')).toBe(true);
    fanTop = 0.2 * 800;
    scroll();
    flush();
    expect(cards.style.getPropertyValue('--open')).toBe('1');
    expect(cards.hasAttribute('data-stacked')).toBe(false);
  });

  it('opens the fan at once when focus enters it, and follows the scroll again when it leaves (H11, AC-07)', () => {
    start(page);
    const [first, second] = [...cards.querySelectorAll<HTMLElement>('.cd')];
    first!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(cards.style.getPropertyValue('--open')).toBe('1');
    expect(cards.hasAttribute('data-stacked')).toBe(false);
    first!.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: second ?? null }),
    );
    flush();
    expect(cards.style.getPropertyValue('--open')).toBe('1');
    first!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    flush();
    expect(cards.style.getPropertyValue('--open')).toBe('0');
    expect(cards.hasAttribute('data-stacked')).toBe(true);
  });

  it('does not open the fan from under the pointer when focus comes from a press (H11)', () => {
    start(page);
    const first = cards.querySelector<HTMLElement>('.cd')!;
    first.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    first.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(cards.style.getPropertyValue('--open')).toBe('0');
    first.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    first.dispatchEvent(new Event('pointerup', { bubbles: true }));
    first.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(cards.style.getPropertyValue('--open')).toBe('1');
    first.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    flush();
    first.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    first.dispatchEvent(new Event('pointercancel', { bubbles: true }));
    first.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(cards.style.getPropertyValue('--open')).toBe('1');
  });

  it('keeps the cards a target while they do not cover each other: stacked only below 0.7 (H11)', () => {
    start(page);
    fanTop = 800 - 0.5 * 0.9 * 800 - 0.2 * 800 * 0;
    // open = 1.4 * p - 0.2 with p = 0.5 gives 0.5; p = 0.64 gives 0.696, p = 0.65 gives 0.71.
    fanTop = 800 - 0.64 * 0.9 * 800;
    scroll();
    flush();
    expect(cards.hasAttribute('data-stacked')).toBe(true);
    fanTop = 800 - 0.65 * 0.9 * 800;
    scroll();
    flush();
    expect(cards.hasAttribute('data-stacked')).toBe(false);
  });

  it('asks for one frame and reads once when a scroll, a focus and a scroll come together (P02)', () => {
    start(page);
    reads.length = 0;
    scroll();
    cards.querySelector('.cd')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    scroll();
    expect(frames).toHaveLength(1);
    flush();
    expect(reads.filter((read) => read === 'words')).toHaveLength(2);
    expect(frames).toHaveLength(0);
  });

  it('puts the fan back in the open state when the motion stops while it is stacked', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const addCards = vi.spyOn(cards, 'addEventListener');
    const removeCards = vi.spyOn(cards, 'removeEventListener');
    start(page);
    expect(add).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true });
    expect(add).toHaveBeenCalledWith('resize', expect.any(Function), { passive: true });
    expect(cards.hasAttribute('data-stacked')).toBe(true);
    scroll();
    media.set(true);
    expect(frames).toHaveLength(0);
    expect(cards.hasAttribute('data-stacked')).toBe(false);
    ['pointerdown', 'pointerup', 'pointercancel', 'focusin', 'focusout'].forEach((type) => {
      expect(addCards).toHaveBeenCalledWith(type, expect.any(Function));
      expect(removeCards).toHaveBeenCalledWith(type, expect.any(Function));
    });
    fanTop = 800;
    media.set(false);
    expect(cards.style.getPropertyValue('--open')).toBe('0');
    expect(cards.hasAttribute('data-stacked')).toBe(true);
  });

  it('reads the layout before it writes anything in a frame (P02)', () => {
    start(page);
    const log: string[] = [];
    const observer = new MutationObserver(() => undefined);
    observer.observe(page, { attributes: true, subtree: true });
    page.querySelector<HTMLElement>('.reveal p')!.getBoundingClientRect = () => {
      log.push('read');
      return { top: 100 } as DOMRect;
    };
    cards.getBoundingClientRect = () => {
      log.push(observer.takeRecords().length ? 'write' : 'read');
      return { top: 100 } as DOMRect;
    };
    let scrollReads = 0;
    vi.stubGlobal('scrollY', 0);
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: () => {
        scrollReads += 1;
        log.push(observer.takeRecords().length ? 'write' : 'read');
        return 0;
      },
    });
    scroll();
    flush();
    expect(log).toEqual(['read', 'read', 'read']);
    expect(scrollReads).toBe(1);
    observer.disconnect();
  });

  it('reads the layout once per frame however many events came, and writes only classes and a custom property (P02, AC-05)', () => {
    start(page);
    reads.length = 0;
    wordsTop = 300;
    fanTop = 300;
    scroll();
    scroll();
    window.dispatchEvent(new Event('resize'));
    scroll();
    expect(frames).toHaveLength(1);
    expect(reads).toEqual([]);
    flush();
    expect(reads).toEqual(['words', 'fan']);
    const written: string[] = [];
    const observer = new MutationObserver(() => undefined);
    observer.observe(page, { attributes: true, subtree: true });
    wordsTop = 100;
    fanTop = 100;
    scroll();
    flush();
    observer.takeRecords().forEach((record) => written.push(record.attributeName!));
    expect(written).toContain('class');
    expect(written.every((name) => ['class', 'style', 'data-stacked'].includes(name))).toBe(true);
    observer.disconnect();
  });

  it('writes nothing when a frame finds nothing changed', () => {
    start(page);
    const spy = vi.spyOn(cards.style, 'setProperty');
    scroll();
    flush();
    expect(spy).not.toHaveBeenCalled();
  });

  it('lets the closing call rise once, when it first enters the window (AC-03, M10)', () => {
    start(page);
    const [observer] = FakeObserver.all;
    expect(observer!.observed).toEqual([closing]);
    expect(closing.dataset.rise).toBe('wait');
    observer!.see(false);
    expect(closing.dataset.rise).toBe('wait');
    observer!.see(true);
    expect(closing.dataset.rise).toBe('in');
    expect(observer!.disconnected).toBe(true);
  });

  it('does not hide a closing call that has risen when the motion is engaged again', () => {
    start(page);
    FakeObserver.all[0]!.see(true);
    media.set(true);
    expect(closing.dataset.rise).toBeUndefined();
    closing.dataset.rise = 'in';
    media.set(false);
    expect(closing.dataset.rise).toBe('in');
    expect(FakeObserver.all).toHaveLength(1);
  });

  it('leaves the page in its final state under reduced motion and does not listen (M04, AC-06)', () => {
    media.matches = true;
    const add = vi.spyOn(window, 'addEventListener');
    start(page);
    expect(page.dataset.motion).toBeUndefined();
    expect(lit()).toBe(14);
    expect(cards.style.getPropertyValue('--open')).toBe('');
    expect(closing.dataset.rise).toBeUndefined();
    expect(FakeObserver.all).toHaveLength(0);
    expect(add).not.toHaveBeenCalledWith('scroll', expect.anything(), expect.anything());
    expect(frames).toHaveLength(0);
  });

  it('leaves the page in its final state, and throws nothing, where IntersectionObserver is missing (M08, AC-06)', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    expect(() => start(page)).not.toThrow();
    expect(page.dataset.motion).toBeUndefined();
    expect(lit()).toBe(14);
    expect(closing.dataset.rise).toBeUndefined();
  });

  it('follows the preference when it changes, and puts the final state back when it turns on', () => {
    start(page);
    wordsTop = 800;
    scroll();
    flush();
    expect(lit()).toBe(0);
    frames.push(() => undefined);
    scroll();
    media.set(true);
    expect(page.dataset.motion).toBeUndefined();
    expect(lit()).toBe(14);
    expect(cards.style.getPropertyValue('--open')).toBe('');
    expect(closing.dataset.rise).toBeUndefined();
    media.set(true);
    media.set(false);
    media.set(false);
    expect(page.dataset.motion).toBe('live');
    expect(FakeObserver.all).toHaveLength(2);
    expect(lit()).toBe(0);
  });

  it('stops listening and restores the page when stopped, and stops twice without harm', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const stop = start(page);
    scroll();
    stop();
    expect(remove).toHaveBeenCalledWith('scroll', expect.anything());
    expect(remove).toHaveBeenCalledWith('resize', expect.anything());
    expect(page.dataset.motion).toBeUndefined();
    expect(lit()).toBe(14);
    expect(FakeObserver.all[0]!.disconnected).toBe(true);
    expect(media.listeners.size).toBe(0);
    scroll();
    expect(() => stop()).not.toThrow();
  });
});
