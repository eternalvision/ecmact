import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openContext } from '@site/lib/gl';
import {
  castFollow,
  castFragment,
  castRelease,
  castRest,
  castStep,
  castVertex,
  fanOpen,
  isLit,
  motionKey,
  parseColour,
  pixelRatio,
  progress,
  readPaused,
  startCast,
  tiltOf,
  startMotion,
  writePaused,
} from '@site/lib/motion';

vi.mock('@site/lib/gl', () => ({ openContext: vi.fn() }));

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

describe('the pointer of the cast panel (M02, section 7.5)', () => {
  it('rests in the middle of the width, 22% of the height from the top, with nothing followed', () => {
    expect(castRest).toEqual({
      pos: [0.5, 0.78],
      target: [0.5, 0.78],
      hover: 0,
      hoverTarget: 0,
      vel: [0, 0],
      velTarget: [0, 0],
    });
  });

  it('eases the place and the strength by 1 - 0.004^dt', () => {
    const next = castStep(castFollow(castRest, [0.9, 0.3], [0, 0]), 0.5);
    const k = 1 - 0.004 ** 0.5;
    expect(next.pos[0]).toBeCloseTo(0.5 + 0.4 * k);
    expect(next.pos[1]).toBeCloseTo(0.78 - 0.48 * k);
    expect(next.hover).toBeCloseTo(k);
    expect(next.target).toEqual([0.9, 0.3]);
    expect(next.hoverTarget).toBe(1);
  });

  it('eases the velocity by 1 - 0.05^dt towards a target that fades by 0.02^dt', () => {
    const next = castStep(castFollow(castRest, [0.5, 0.5], [1, -1]), 0.1);
    const fade = 0.02 ** 0.1;
    const kv = 1 - 0.05 ** 0.1;
    expect(next.velTarget[0]).toBeCloseTo(fade);
    expect(next.velTarget[1]).toBeCloseTo(-fade);
    expect(next.vel[0]).toBeCloseTo(fade * kv);
    expect(next.vel[1]).toBeCloseTo(-fade * kv);
  });

  it('holds the velocity to two panel units a second', () => {
    const next = castFollow(castRest, [0.5, 0.5], [50, -50]);
    expect(next.velTarget).toEqual([2, -2]);
  });

  it('is under 2% of the velocity target a second after the last move, and at 2% exactly', () => {
    let state = castFollow(castRest, [0.5, 0.5], [2, 2]);
    state = castStep(state, 1);
    expect(state.velTarget[0]).toBeCloseTo(2 * 0.02);
    expect(state.velTarget[0]! / 2).toBeLessThanOrEqual(0.02 + 1e-12);
  });

  it('lets go at once on leave: the light goes back to its rest point, the strength and the velocity target to zero', () => {
    const state = castRelease(castFollow(castRest, [0.9, 0.3], [1, 1]));
    expect(state.target).toEqual([0.5, 0.78]);
    expect(state.hoverTarget).toBe(0);
    expect(state.velTarget).toEqual([0, 0]);
  });

  it('draws at no more than 1.5 of the device ratio, and at 1 where the ratio is unknown', () => {
    expect([1, 1.5, 2, 3].map(pixelRatio)).toEqual([1, 1.5, 1.5, 1.5]);
    expect(pixelRatio(0)).toBe(1);
    expect(pixelRatio(Number.NaN)).toBe(1);
  });

  it('reads a six digit colour of a token and nothing else', () => {
    expect(parseColour(' #6B2d12 ')).toEqual([0x6b / 255, 0x2d / 255, 0x12 / 255]);
    expect(parseColour('#fff')).toBeUndefined();
    expect(parseColour('')).toBeUndefined();
    expect(parseColour('rgb(1, 2, 3)')).toBeUndefined();
  });

  it('has two shader sources that hold no colour of the tokens and cap the luminance', () => {
    expect(castVertex).toContain('gl_Position');
    expect(castFragment).toContain('gl_FragColor');
    expect(castFragment).toContain('uniform vec3 uDeep');
    for (const hex of ['6b2d12', 'b0651f', 'f2b66b', 'c97a2c', '0b0806']) {
      expect(castFragment.toLowerCase()).not.toContain(hex);
    }
    expect(castFragment).toContain('0.0793');
    expect(castFragment).toContain('gl_FragColor = vec4(toSrgb(lin), 1.0)');
  });

  it('dissolves into the page colour across the bottom strip, exactly the page at the bottom row and untouched above the strip (D127)', () => {
    expect(castFragment).toContain('uniform float uFade');
    expect(castFragment).toContain('uniform vec3 uPage');
    for (const piece of [
      'float y = clamp(uv.y / max(uFade, 0.0001), 0.0, 1.0)',
      'vec2 s = gl_FragCoord.xy / max(uFade * uRes.y, 1.0)',
      'float bell = 4.0 * y * (1.0 - y)',
      'wave * bell + (hash - 0.5) * 0.05 * bell',
      'lin = mix(toLin(uPage), lin, d)',
    ]) {
      expect(castFragment).toContain(piece);
    }
    expect(castFragment.indexOf('lin = mix(toLin(uPage), lin, d)')).toBeGreaterThan(
      castFragment.indexOf('lin *= min(1.0, cap / max(lum, 0.00001))'),
    );
    expect(castFragment.indexOf('lin = mix(toLin(uPage), lin, d)')).toBeLessThan(
      castFragment.indexOf('gl_FragColor = vec4(toSrgb(lin), 1.0)'),
    );
  });

  it('pins the reaction constants of cast.js and the cap, so that no tuning passes the gate (M02, A01)', () => {
    for (const piece of [
      'exp(-dot(m, m) / 0.045) * uHover',
      'uVel * near * 0.02',
      'near * 0.35',
      '* 0.82',
      'glow * 0.3',
      'glow * 0.35',
      'min(col, vec3(alpha)) + (1.0 - alpha) * uBase',
      'mix(1.0, 0.0793, smoothstep(uLine.x - uLine.y, uLine.x, uv.y))',
      'lin *= min(1.0, cap / max(lum, 0.00001))',
    ]) {
      expect(castFragment).toContain(piece);
    }
  });

  it('needs highp and says so for the compiler, so that mediump gets the CSS lights (M08)', () => {
    expect(castFragment).toContain('precision highp float');
    expect(castFragment).not.toContain('mediump');
    expect(castFragment).toContain('#error');
  });
});

/** A fake observer of attributes, fed by the test. */
class FakeMutation {
  static all: FakeMutation[] = [];
  disconnected = false;
  observed: { target: Node; options: MutationObserverInit | undefined }[] = [];
  callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeMutation.all.push(this);
  }
  observe(target: Node, options?: MutationObserverInit) {
    this.observed.push({ target, options });
  }
  disconnect() {
    this.disconnected = true;
  }
}

/** A fake observer of size, fed by the test. */
class FakeResize {
  static all: FakeResize[] = [];
  disconnected = false;
  observed: Element[] = [];
  callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeResize.all.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.disconnected = true;
  }
}

/** The options of a fake drawing context. */
interface FakeOptions {
  compiled?: boolean;
  linked?: boolean;
  noShader?: boolean;
  noProgram?: boolean;
  noExtension?: boolean;
}

/** A drawing context that records its calls; a uniform location is `{ name }`. */
const fakeGl = (options: FakeOptions = {}) => {
  const lose = vi.fn();
  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    FLOAT: 7,
    TRIANGLES: 8,
    createShader: vi.fn(() => (options.noShader ? null : { shader: true })),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => options.compiled ?? true),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => (options.noProgram ? null : { program: true })),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => options.linked ?? true),
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({ buffer: true })),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    getUniformLocation: vi.fn((_: unknown, name: string) => ({ name })),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    getExtension: vi.fn(() => (options.noExtension ? null : { loseContext: lose })),
  };
  return { gl, lose };
};

/** The values a uniform was given, in order. */
const uniformCalls = (
  gl: ReturnType<typeof fakeGl>['gl'],
  method: 'uniform1f' | 'uniform2f' | 'uniform3f',
  name: string,
) =>
  gl[method].mock.calls
    .filter((call) => (call[0] as unknown as { name: string }).name === name)
    .map((call) => (call as unknown as unknown[]).slice(1));

describe('startCast (M01, M02, M04, M05, M07, M08, M09, P02, P03)', () => {
  let reduced: FakeMedia;
  let fine: FakeMedia;
  let scheme: FakeMedia;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;
  let page: HTMLElement;
  let panel: HTMLElement;
  let canvas: HTMLCanvasElement;
  let copy: HTMLElement;
  let reads: number;
  let paused: boolean;
  let fake: ReturnType<typeof fakeGl>;
  const stops: (() => void)[] = [];
  const logged = ['log', 'info', 'warn', 'error', 'debug'].map((name) =>
    vi.spyOn(console, name as 'log'),
  );

  const tokens: Record<string, string> = {
    '--cast-deep': '#6b2d12',
    '--cast-mid': '#b0651f',
    '--cast-vein': '#f2b66b',
    '--cast-light': '#c97a2c',
    '--cast-ink': '#0b0806',
    '--page': '#0b0806',
  };

  const mountPanel = (withTokens = true) => {
    page = document.createElement('main');
    page.innerHTML =
      '<section class="cast"><canvas class="cast-gl"></canvas><div class="cast-copy">copy</div></section>';
    document.body.append(page);
    panel = page.querySelector<HTMLElement>('.cast')!;
    canvas = page.querySelector<HTMLCanvasElement>('.cast-gl')!;
    copy = page.querySelector<HTMLElement>('.cast-copy')!;
    if (withTokens) {
      for (const [name, value] of Object.entries(tokens)) panel.style.setProperty(name, value);
      panel.style.setProperty('--fade', '160px');
    }
    Object.defineProperty(panel, 'clientWidth', { configurable: true, value: 1000 });
    Object.defineProperty(panel, 'clientHeight', { configurable: true, value: 800 });
    panel.getBoundingClientRect = () => {
      reads += 1;
      return { left: 100, top: 50, width: 1000, height: 800, bottom: 850 } as DOMRect;
    };
    copy.getBoundingClientRect = () => ({ bottom: 450 }) as DOMRect;
  };

  const start = (isPaused = () => paused) => {
    const handle = startCast(page, isPaused);
    stops.push(handle.stop);
    return handle;
  };

  const flush = (now = 1000) => {
    const run = [...frames.values()];
    frames.clear();
    run.forEach((frame) => frame(now));
    return run.length;
  };
  const see = (isIntersecting: boolean) => FakeObserver.all[0]!.see(isIntersecting);
  const move = (x: number, y: number, time: number) => {
    const event = new Event('pointermove', { bubbles: true });
    Object.defineProperties(event, {
      clientX: { value: x },
      clientY: { value: y },
      timeStamp: { value: time },
    });
    panel.dispatchEvent(event);
  };
  const draws = () => fake.gl.drawArrays.mock.calls.length;
  /** Changes the width of the panel and lets the observer of size report it. */
  const resize = (width: number) => {
    Object.defineProperty(panel, 'clientWidth', { configurable: true, value: width });
    FakeResize.all[0]!.callback();
  };

  beforeEach(() => {
    reduced = new FakeMedia(false);
    fine = new FakeMedia(true);
    scheme = new FakeMedia(false);
    frames = new Map();
    nextFrame = 0;
    reads = 0;
    paused = false;
    FakeObserver.all = [];
    FakeResize.all = [];
    FakeMutation.all = [];
    fake = fakeGl();
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    vi.stubGlobal('matchMedia', (query: string) =>
      query.includes('reduced') ? reduced : query.includes('color-scheme') ? scheme : fine,
    );
    vi.stubGlobal('MutationObserver', FakeMutation);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeResize);
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      nextFrame += 1;
      frames.set(nextFrame, frame);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    logged.forEach((spy) => spy.mockClear());
    mountPanel();
  });

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.unstubAllGlobals();
    vi.mocked(openContext).mockReset();
    Reflect.deleteProperty(document, 'fonts');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.body.replaceChildren();
  });

  it('names the part that is missing from a page that cannot be lit', () => {
    const bare = document.createElement('main');
    expect(() => startCast(bare, () => false)).toThrow('.cast');
    bare.innerHTML = '<section class="cast"></section>';
    expect(() => startCast(bare, () => false)).toThrow('.cast-gl');
  });

  it('compiles and links the two sources, hands the token colours to the program and shows the canvas (M01)', () => {
    start();
    const { gl } = fake;
    expect(gl.shaderSource).toHaveBeenCalledWith(expect.anything(), castVertex);
    expect(gl.shaderSource).toHaveBeenCalledWith(expect.anything(), castFragment);
    expect(gl.linkProgram).toHaveBeenCalledTimes(1);
    expect(gl.useProgram).toHaveBeenCalledTimes(1);
    expect(gl.deleteProgram).not.toHaveBeenCalled();
    expect(panel.classList.contains('has-gl')).toBe(true);
    const rgb = (hex: string) => parseColour(hex)!;
    expect(uniformCalls(gl, 'uniform3f', 'uDeep')).toEqual([rgb('#6b2d12')]);
    expect(uniformCalls(gl, 'uniform3f', 'uMid')).toEqual([rgb('#b0651f')]);
    expect(uniformCalls(gl, 'uniform3f', 'uHot')).toEqual([rgb('#f2b66b')]);
    expect(uniformCalls(gl, 'uniform3f', 'uGlow')).toEqual([rgb('#c97a2c')]);
    expect(uniformCalls(gl, 'uniform3f', 'uBase')).toEqual([rgb('#0b0806')]);
    expect(uniformCalls(gl, 'uniform3f', 'uPage')).toEqual([rgb('#0b0806')]);
    expect(gl.bufferData).toHaveBeenCalledTimes(1);
  });

  it('sizes the canvas by the device ratio, at most 1.5, and the viewport and the size uniform with it (P03)', () => {
    start();
    expect(canvas.width).toBe(1500);
    expect(canvas.height).toBe(1200);
    expect(fake.gl.viewport).toHaveBeenLastCalledWith(0, 0, 1500, 1200);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes').at(-1)).toEqual([1500, 1200]);
  });

  it('shows the CSS lights and logs and throws nothing where WebGL is missing or the page cannot be watched (M08, PL8)', () => {
    vi.mocked(openContext).mockReturnValue(null);
    expect(() => start().refresh()).not.toThrow();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(FakeObserver.all).toHaveLength(0);

    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    vi.stubGlobal('IntersectionObserver', undefined);
    start();
    expect(panel.classList.contains('has-gl')).toBe(false);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', undefined);
    start();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(openContext).toHaveBeenCalledTimes(1);
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it('shows the CSS lights where a token is missing or is not a colour the program can take', () => {
    document.body.replaceChildren();
    mountPanel(false);
    start();
    expect(panel.classList.contains('has-gl')).toBe(false);
    for (const [name, value] of Object.entries(tokens)) panel.style.setProperty(name, value);
    panel.style.setProperty('--cast-mid', 'rebeccapurple');
    start();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(openContext).not.toHaveBeenCalled();
  });

  it.each([
    ['a source that does not compile', { compiled: false }],
    ['a program that does not link', { linked: false }],
    ['a shader the context will not make', { noShader: true }],
    ['a program the context will not make', { noProgram: true }],
  ])('shows the CSS lights, cleans up and logs nothing for %s (M08, PL8)', (_, options) => {
    fake = fakeGl(options);
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    expect(() => start()).not.toThrow();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(fake.gl.useProgram).not.toHaveBeenCalled();
    expect(fake.lose).toHaveBeenCalledTimes(1);
    expect(FakeObserver.all).toHaveLength(0);
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it('asks for no frame, and draws none, while the panel is outside the window, with a pointer event in it (M05, AC-04)', () => {
    start();
    expect(frames.size).toBe(0);
    move(600, 450, 10);
    expect(frames.size).toBe(0);
    see(true);
    expect(flush()).toBe(1);
    expect(draws()).toBe(1);
    see(false);
    expect(frames.size).toBe(0);
    move(600, 450, 20);
    window.dispatchEvent(new Event('resize'));
    resize(900);
    expect(frames.size).toBe(0);
    expect(draws()).toBe(1);
  });

  it('asks for no frame and draws none in a hidden tab, and goes on when the tab is shown (M05)', () => {
    start();
    see(true);
    flush();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    move(600, 450, 10);
    expect(frames.size).toBe(0);
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(flush()).toBe(1);
    expect(draws()).toBe(2);
  });

  it('draws every frame while it is in the window, asks for the next one, and counts time from the second frame (M01)', () => {
    start();
    see(true);
    flush(1000);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime').at(-1)).toEqual([0]);
    expect(frames.size).toBe(1);
    flush(1016);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime').at(-1)![0]).toBeCloseTo(0.016);
    flush(1016 + 500);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime').at(-1)![0]).toBeCloseTo(0.016 + 0.05);
    expect(draws()).toBe(3);
  });

  it('gives each value to the program once per frame and reads the layout once per frame, and none in the handler (P02, PL7)', () => {
    start();
    see(true);
    flush(1000);
    reads = 0;
    const before = (name: string, method: 'uniform1f' | 'uniform2f') =>
      uniformCalls(fake.gl, method, name).length;
    const counts = [
      before('uTime', 'uniform1f'),
      before('uHover', 'uniform1f'),
      before('uMouse', 'uniform2f'),
      before('uVel', 'uniform2f'),
    ];
    for (let i = 0; i < 5; i += 1) move(300 + i * 10, 400, 1000 + i);
    expect(reads).toBe(0);
    expect(frames.size).toBe(1);
    flush(1016);
    expect(reads).toBe(1);
    expect([
      before('uTime', 'uniform1f'),
      before('uHover', 'uniform1f'),
      before('uMouse', 'uniform2f'),
      before('uVel', 'uniform2f'),
    ]).toEqual(counts.map((count) => count + 1));
  });

  it('follows a fine pointer: the place in the unit square of the panel, y up, eased by the step (M02)', () => {
    start();
    see(true);
    flush(1000);
    move(600, 450, 1000);
    flush(1016);
    const expected = castStep(castFollow(castRest, [0.5, 0.5], [0, 0]), 0.016);
    const [x, y] = uniformCalls(fake.gl, 'uniform2f', 'uMouse').at(-1) as number[];
    expect(x).toBeCloseTo(expected.pos[0]);
    expect(y).toBeCloseTo(expected.pos[1]);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBeCloseTo(expected.hover);
  });

  it('takes the velocity from two samples, holds it to its limit and lets it fade (M02)', () => {
    start();
    see(true);
    flush(1000);
    move(300, 450, 1000);
    flush(1016);
    move(1000, 450, 1010);
    flush(1032);
    const [vx] = uniformCalls(fake.gl, 'uniform2f', 'uVel').at(-1) as number[];
    expect(vx).toBeGreaterThan(0);
    expect(vx).toBeLessThanOrEqual(2);
    for (let i = 0; i < 40; i += 1) flush(1032 + (i + 1) * 50);
    const [fadedX] = uniformCalls(fake.gl, 'uniform2f', 'uVel').at(-1) as number[];
    expect(Math.abs(fadedX!)).toBeLessThan(0.02 * 2);
  });

  it('lets go on leave: the light returns to its rest point and the strength to zero (M02)', () => {
    start();
    see(true);
    flush(1000);
    move(900, 150, 1000);
    for (let i = 0; i < 20; i += 1) flush(1016 + i * 50);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBeGreaterThan(0.9);
    panel.dispatchEvent(new Event('pointerleave'));
    for (let i = 0; i < 40; i += 1) flush(3000 + i * 50);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBeLessThan(0.01);
    const [x, y] = uniformCalls(fake.gl, 'uniform2f', 'uMouse').at(-1) as number[];
    expect(x).toBeCloseTo(0.5, 1);
    expect(y).toBeCloseTo(0.78, 1);
  });

  it('follows no pointer that is not fine: the light stays at rest and no frame is asked for by it (M02, AC-02)', () => {
    fine.matches = false;
    start();
    see(true);
    flush(1000);
    move(900, 150, 1000);
    expect(frames.size).toBe(1);
    flush(1016);
    flush(1032);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBe(0);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uMouse').at(-1)).toEqual([0.5, 0.78]);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uVel').at(-1)).toEqual([0, 0]);
  });

  it('draws one still frame under reduced motion, the light at rest, and follows nothing (M04, AC-03)', () => {
    reduced.matches = true;
    start();
    see(true);
    expect(flush()).toBe(1);
    expect(draws()).toBe(1);
    expect(frames.size).toBe(0);
    move(900, 150, 1000);
    expect(frames.size).toBe(0);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBe(0);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uMouse').at(-1)).toEqual([0.5, 0.78]);
    see(false);
    see(true);
    expect(frames.size).toBe(0);
    expect(draws()).toBe(1);
  });

  it('draws again in the still state only when the panel changes its size or the state changes (M05, AC-03)', () => {
    reduced.matches = true;
    start();
    see(true);
    flush();
    resize(900);
    expect(flush()).toBe(1);
    expect(draws()).toBe(2);
    expect(flush()).toBe(0);
    resize(800);
    see(false);
    expect(frames.size).toBe(0);
    see(true);
    expect(flush()).toBe(1);
    expect(draws()).toBe(3);
  });

  it('draws no second still frame for the size the observer reports when it starts watching, nor for the fonts that did not move the text (AC-03)', async () => {
    reduced.matches = true;
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: Promise.resolve() },
    });
    start();
    see(true);
    expect(flush()).toBe(1);
    FakeResize.all[0]!.callback();
    await Promise.resolve();
    await Promise.resolve();
    expect(flush()).toBe(0);
    expect(draws()).toBe(1);
  });

  it('draws the still frame once the panel is in the window, though the size changed outside it', () => {
    reduced.matches = true;
    start();
    resize(700);
    expect(frames.size).toBe(0);
    see(true);
    expect(flush()).toBe(1);
    expect(draws()).toBe(1);
  });

  it('stops the band when the pause control is pressed, draws one still frame at rest, and goes on when it is released (M09)', () => {
    const handle = start();
    see(true);
    flush(1000);
    move(900, 150, 1000);
    flush(1016);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBeGreaterThan(0);
    paused = true;
    handle.refresh();
    expect(flush(1032)).toBe(1);
    expect(frames.size).toBe(0);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uHover').at(-1)![0]).toBe(0);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uMouse').at(-1)).toEqual([0.5, 0.78]);
    move(900, 150, 1040);
    expect(frames.size).toBe(0);
    paused = false;
    handle.refresh();
    flush(2000);
    flush(2016);
    expect(frames.size).toBe(1);
  });

  it('follows the preference for reduced motion when it changes (M04)', () => {
    start();
    see(true);
    flush(1000);
    reduced.set(true);
    expect(flush(1016)).toBe(1);
    expect(frames.size).toBe(0);
    reduced.set(false);
    flush(1032);
    expect(frames.size).toBe(1);
  });

  it('measures the line under the lowest text without a background once, and again on a change of size or after the fonts (PL5)', () => {
    start();
    // the copy ends 400 px under the top of the panel; 24 px of margin: 1 - 424/800 = 0.47
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine').at(-1)![0]).toBeCloseTo(0.47);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine').at(-1)![1]).toBeCloseTo(48 / 800);
    const count = uniformCalls(fake.gl, 'uniform2f', 'uLine').length;
    see(true);
    flush(1000);
    flush(1016);
    flush(1032);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine')).toHaveLength(count);
    copy.getBoundingClientRect = () => ({ bottom: 650 }) as DOMRect;
    FakeResize.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine').at(-1)![0]).toBeCloseTo(1 - 624 / 800);
    expect(FakeResize.all[0]!.observed).toEqual([panel, copy]);
  });

  it('measures again after document.fonts.ready, and not after it was stopped (PL5)', async () => {
    let ready!: () => void;
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: new Promise<void>((resolve) => (ready = resolve)) },
    });
    const handle = start();
    const count = uniformCalls(fake.gl, 'uniform2f', 'uLine').length;
    copy.getBoundingClientRect = () => ({ bottom: 500 }) as DOMRect;
    ready();
    await Promise.resolve();
    await Promise.resolve();
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine')).toHaveLength(count + 1);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine').at(-1)![0]).toBeCloseTo(1 - 474 / 800);

    let late!: () => void;
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: new Promise<void>((resolve) => (late = resolve)) },
    });
    document.body.replaceChildren();
    mountPanel();
    const other = start();
    other.stop();
    copy.getBoundingClientRect = () => ({ bottom: 520 }) as DOMRect;
    const total = uniformCalls(fake.gl, 'uniform2f', 'uLine').length;
    late();
    await Promise.resolve();
    await Promise.resolve();
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine')).toHaveLength(total);
    handle.stop();
  });

  it('caps the luminance over the whole panel where it cannot find the copy, and does not divide by an empty panel (A01)', () => {
    copy.remove();
    Object.defineProperty(panel, 'clientHeight', { configurable: true, value: 0 });
    start();
    const [line, ramp] = uniformCalls(fake.gl, 'uniform2f', 'uLine').at(-1) as number[];
    expect(line).toBe(-1);
    expect(Number.isFinite(ramp)).toBe(true);
  });

  it('gives the program the strip of the bottom transition as a fraction of the height, and counts it in the move of the line (D127)', () => {
    start();
    expect(uniformCalls(fake.gl, 'uniform1f', 'uFade').at(-1)).toEqual([160 / 800]);
    const placed = uniformCalls(fake.gl, 'uniform2f', 'uLine').length;
    panel.style.setProperty('--fade', '80px');
    FakeResize.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine')).toHaveLength(placed + 1);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uFade').at(-1)).toEqual([80 / 800]);
    panel.style.setProperty('--fade', 'none');
    FakeResize.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform1f', 'uFade').at(-1)).toEqual([0]);
  });

  it('reads the colours again and draws again when the theme attribute changes or the system scheme does (D127)', () => {
    start();
    expect(FakeMutation.all).toHaveLength(1);
    expect(FakeMutation.all[0]!.observed).toEqual([
      {
        target: document.documentElement,
        options: { attributes: true, attributeFilter: ['data-theme'] },
      },
    ]);
    see(true);
    flush(1000);
    flush(1100);
    paused = true;
    flush(1200);
    expect(frames.size).toBe(0);
    const page = (hex: string) => panel.style.setProperty('--page', hex);
    page('#f4efe6');
    FakeMutation.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform3f', 'uPage').at(-1)).toEqual(parseColour('#f4efe6'));
    expect(frames.size).toBe(1);
    flush(1300);
    page('#101010');
    scheme.set(true);
    expect(uniformCalls(fake.gl, 'uniform3f', 'uPage').at(-1)).toEqual(parseColour('#101010'));
    expect(frames.size).toBe(1);
  });

  it('keeps the old colours where the colours cannot be read again (D127)', () => {
    start();
    panel.style.setProperty('--page', 'rebeccapurple');
    const calls = uniformCalls(fake.gl, 'uniform3f', 'uPage').length;
    FakeMutation.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform3f', 'uPage')).toHaveLength(calls);
    expect(frames.size).toBe(0);
  });

  it('lets go of the theme observer and the scheme query on stop, and shows the CSS lights where no attribute can be watched (D127)', () => {
    const { stop } = start();
    expect(scheme.listeners.size).toBe(1);
    stop();
    expect(FakeMutation.all[0]!.disconnected).toBe(true);
    expect(scheme.listeners.size).toBe(0);
    vi.stubGlobal('MutationObserver', undefined);
    start();
    expect(panel.classList.contains('has-gl')).toBe(false);
  });

  it('shows the CSS lights when the context is lost, and builds the program again when it is restored (M08)', () => {
    start();
    see(true);
    flush(1000);
    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(frames.size).toBe(0);
    const drawn = draws();
    move(600, 450, 10);
    expect(frames.size).toBe(0);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    expect(draws()).toBe(drawn);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(fake.gl.linkProgram).toHaveBeenCalledTimes(2);
    expect(panel.classList.contains('has-gl')).toBe(true);
    expect(uniformCalls(fake.gl, 'uniform3f', 'uDeep')).toHaveLength(2);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uLine')).toHaveLength(2);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes')).toHaveLength(2);
    expect(flush(2000)).toBe(1);
    expect(draws()).toBe(drawn + 1);
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it('stays on the CSS lights when the program cannot be built again after a restore, and throws nothing (M08)', () => {
    start();
    see(true);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    fake.gl.getProgramParameter.mockReturnValue(false);
    expect(() => canvas.dispatchEvent(new Event('webglcontextrestored'))).not.toThrow();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(flush()).toBe(0);
  });

  it('stops: the listeners and the observers go, the frame is cancelled, the CSS lights show and the context is released', () => {
    const handle = start();
    see(true);
    expect(frames.size).toBe(1);
    handle.stop();
    expect(frames.size).toBe(0);
    expect(FakeObserver.all[0]!.disconnected).toBe(true);
    expect(FakeResize.all[0]!.disconnected).toBe(true);
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(fake.lose).toHaveBeenCalledTimes(1);
    expect(reduced.listeners.size).toBe(0);
    move(600, 450, 10);
    panel.dispatchEvent(new Event('pointerleave'));
    document.dispatchEvent(new Event('visibilitychange'));
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    expect(frames.size).toBe(0);
  });

  it('draws the still frame on return when the pause came while the panel was outside the window (AC-03)', () => {
    const handle = start();
    paused = true;
    handle.refresh();
    expect(frames.size).toBe(0);
    see(true);
    expect(flush()).toBe(1);
    expect(draws()).toBe(1);
    expect(flush()).toBe(0);
  });

  it('stops without a context extension, and without a frame that was asked for', () => {
    fake = fakeGl({ noExtension: true });
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const handle = start();
    expect(() => handle.stop()).not.toThrow();
    expect(fake.lose).not.toHaveBeenCalled();
  });
});
