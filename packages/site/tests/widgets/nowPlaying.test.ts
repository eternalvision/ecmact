import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineNowPlaying, playerSandbox } from '@site/widgets/nowPlaying';
import { origins, requestLimitMs } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';

/** A fake observer that the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  disconnected = false;
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;

  /**
   * Creates the observer and keeps it.
   *
   * @param callback - What the widget gave the observer.
   */
  constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }

  /** Starts watching; the test fires the observer itself. */
  observe() {}

  /** Stops watching. */
  disconnect() {
    this.disconnected = true;
  }

  /**
   * Says that the widget came near the window or left it.
   *
   * @param near - Whether it is near now.
   */
  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

defineNowPlaying();

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  fetchMock = vi.fn();
  // happy-dom reports that it does not load a page into a frame; the test fires `load` itself.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.lang = '';
});

const frame = (root: ShadowRoot) => root.querySelector('iframe');
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('now-playing: the sample state', () => {
  it('draws its own idle panel and the words "Sample data" without asking anything', async () => {
    const { root, text } = await mountWidget('now-playing');
    expect(text()).toContain('Not playing');
    expect(text()).toContain('Sample data');
    expect(text()).toContain('Sample until the player loads');
    expect(frame(root)).toBeNull();
    expect(root.querySelector('.wg')?.classList.contains('is-live')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('puts no frame in before the widget is near the window', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(false);
    await settle();
    expect(frame(root)).toBeNull();
  });
});

describe('now-playing: the frame (N04, N07)', () => {
  it('puts the /embed page of the owner into a sandboxed frame without a referrer when it is near', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    const element = frame(root) as HTMLIFrameElement;
    expect(element.getAttribute('src')).toBe(`${origins.player}/embed`);
    expect(element.getAttribute('sandbox')).toBe(playerSandbox);
    expect(playerSandbox).toBe('allow-scripts allow-same-origin');
    expect(element.referrerPolicy).toBe('no-referrer');
    expect(element.style.getPropertyValue('color-scheme')).toBe('light');
    expect(element.getAttribute('title')).toBeTruthy();
    expect(root.querySelector('script')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the sample until the frame has loaded, then never says Live (a bare load proves nothing, D121)', async () => {
    const { root, text } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    expect(root.querySelector('.wg')?.classList.contains('is-live')).toBe(false);
    expect(text()).toContain('Sample data');
    frame(root)!.dispatchEvent(new Event('load'));
    await settle();
    expect(root.querySelector('.wg')?.classList.contains('is-live')).toBe(true);
    expect(text()).toContain('Player from Spotify');
    expect(text()).not.toContain('Live');
    expect(root.querySelector('.flag')).toBeNull();
    expect(root.querySelector('.idle')).not.toBeNull();
    expect(text()).not.toContain('Sample data');
    expect(text()).toContain('Not playing');
    expect(frame(root)).not.toBeNull();
  });

  it('does not ask again by itself once live', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    frame(root)!.dispatchEvent(new Event('load'));
    await settle();
    FakeObserver.all[0]!.fire(false);
    FakeObserver.all[0]!.fire(true);
    await settle();
    expect(root.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('removes the frame when the widget leaves the window before it has loaded, and asks again when it returns', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    FakeObserver.all[0]!.fire(false);
    await settle();
    expect(frame(root)).toBeNull();
    FakeObserver.all[0]!.fire(true);
    await settle();
    expect(frame(root)).not.toBeNull();
  });

  it('stops watching and takes its frame out when the widget is taken out of the page', async () => {
    const { element, root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    frame(root)!.dispatchEvent(new Event('load'));
    await settle();
    element.remove();
    await settle();
    expect(FakeObserver.all[0]!.disconnected).toBe(true);
    expect(root.querySelector('iframe')).toBeNull();
  });

  it('keeps nothing in a storage and no cookie', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    frame(root)!.dispatchEvent(new Event('load'));
    await settle();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });
});

describe('now-playing: when the player does not answer (AC-06)', () => {
  it('shows the unavailable line after the time limit, removes the frame and throws nothing', async () => {
    const { root, text } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    expect(frame(root)).toBeNull();
    expect(text()).toContain('Live data is unavailable');
    expect(text()).toContain('Try again');
    expect(text()).toContain('Not playing');
  });

  it('asks once more when the visitor presses "Try again"', async () => {
    const { root } = await mountWidget('now-playing');
    FakeObserver.all[0]!.fire(true);
    await settle();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    root.querySelector<HTMLButtonElement>('.down button')!.click();
    await settle();
    expect(root.querySelectorAll('iframe')).toHaveLength(1);
    expect(root.activeElement).toBe(root.querySelector('.stage'));
  });

  it('says it in Russian on a Russian page', async () => {
    document.documentElement.lang = 'ru';
    const { text, root } = await mountWidget('now-playing');
    expect(text()).toContain('Пример данных');
    FakeObserver.all[0]!.fire(true);
    await settle();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    expect(text()).toContain('Живые данные недоступны');
    expect(root.querySelector('.down button')?.textContent).toBe('Повторить');
  });
});
