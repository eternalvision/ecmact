import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { defineFilmStrip, filmPath, formatTime } from '@site/widgets/filmStrip';
import { origins, requestLimitMs } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';

defineFilmStrip();

const filmAddress = `${origins.film}${filmPath}`;
let fetchMock: ReturnType<typeof vi.fn>;
let created: string[];
let revoked: string[];
let plays: Mock<() => Promise<void>>;
let pauses: Mock<() => void>;
let originals: { create: typeof URL.createObjectURL; revoke: typeof URL.revokeObjectURL };
let visibility: 'visible' | 'hidden';

beforeEach(() => {
  vi.useFakeTimers();
  visibility = 'visible';
  created = [];
  revoked = [];
  fetchMock = vi.fn(async () => new Response(new Blob(['film'], { type: 'video/mp4' })));
  vi.stubGlobal('fetch', fetchMock);
  originals = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = () => {
    created.push(`blob:film-${created.length}`);
    return created[created.length - 1] as string;
  };
  URL.revokeObjectURL = (address: string) => {
    revoked.push(address);
  };
  plays = vi.fn<() => Promise<void>>(async () => undefined);
  pauses = vi.fn<() => void>();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(plays);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pauses);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  URL.createObjectURL = originals.create;
  URL.revokeObjectURL = originals.revoke;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.lang = '';
});

const settle = () => vi.advanceTimersByTimeAsync(0);
const big = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.big')!;
const mute = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.mute')!;
const scrub = (root: ShadowRoot) => root.querySelector<HTMLElement>('.scrub')!;
const video = (root: ShadowRoot) => root.querySelector('video')!;
const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

/**
 * Presses Play and lets the film arrive.
 *
 * @param root - The shadow root of the widget.
 */
const load = async (root: ShadowRoot) => {
  big(root).click();
  await settle();
};

describe('formatTime', () => {
  it('writes minutes and two digits of seconds, and a bad number as zero', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5.9)).toBe('0:05');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(-3)).toBe('0:00');
  });
});

describe('film-strip: the sample state', () => {
  it('shows a still poster and says that the clip loads on Play, and asks nothing', async () => {
    const { root, text } = await mountWidget('film-strip');
    expect(root.querySelector('.poster')).not.toBeNull();
    expect(video(root).hidden).toBe(true);
    expect(video(root).getAttribute('src')).toBeNull();
    expect(text()).toContain('The clip loads when you press Play.');
    expect(text()).toContain('Sample data');
    expect(text()).toContain('0:00');
    expect(text()).toContain('of 0:05');
    expect(big(root).getAttribute('aria-label')).toBe('Play');
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(requestLimitMs * 2);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not move the scrubber before the clip is there', async () => {
    const { root } = await mountWidget('film-strip');
    expect(scrub(root).getAttribute('aria-disabled')).toBe('true');
    press(scrub(root), 'ArrowRight');
    scrub(root).click();
    expect(video(root).currentTime).toBe(0);
  });
});

describe('film-strip: Play (N04, PL21)', () => {
  it('fetches the film without credentials and without a referrer, and plays it from a blob address', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [address, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(address).toBe(filmAddress);
    expect(init.credentials).toBe('omit');
    expect(init.referrerPolicy).toBe('no-referrer');
    expect(video(root).getAttribute('src')).toBe('blob:film-0');
    expect(video(root).hidden).toBe(false);
    expect(video(root).muted).toBe(true);
    expect(root.querySelector('.poster')?.hasAttribute('hidden')).toBe(true);
    expect(plays).toHaveBeenCalledTimes(1);
  });

  it('ignores a second press while the film is on its way', async () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    const { root, text } = await mountWidget('film-strip');
    big(root).click();
    await settle();
    big(root).click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(big(root).getAttribute('aria-label')).toBe('Loading');
    expect(text()).toContain('Loading the clip');
  });

  it('pauses and plays again by the same button once the film is there', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    video(root).dispatchEvent(new Event('play'));
    await settle();
    expect(big(root).getAttribute('aria-label')).toBe('Pause');
    big(root).click();
    expect(pauses).toHaveBeenCalledTimes(1);
    video(root).dispatchEvent(new Event('pause'));
    await settle();
    expect(big(root).getAttribute('aria-label')).toBe('Play');
    big(root).click();
    expect(plays).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus on the big button while the film loads, so that the keyboard still works', async () => {
    const { root } = await mountWidget('film-strip');
    big(root).focus();
    big(root).click();
    await settle();
    expect(root.activeElement).toBe(big(root));
    expect(big(root).getAttribute('aria-disabled')).toBe('false');
  });

  it('does not start the film in a tab that was hidden while it arrived', async () => {
    let arrive: (answer: Response) => void = () => undefined;
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (arrive = resolve)));
    const { root } = await mountWidget('film-strip');
    big(root).click();
    await settle();
    visibility = 'hidden';
    arrive(new Response(new Blob(['film'])));
    await settle();
    expect(video(root).getAttribute('src')).toBe('blob:film-0');
    expect(plays).not.toHaveBeenCalled();
  });

  it('survives a browser that refuses to play by itself', async () => {
    plays.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    const { root } = await mountWidget('film-strip');
    await load(root);
    expect(big(root).getAttribute('aria-label')).toBe('Play');
  });

  it('shows the source line and "Live" when the clip is there', async () => {
    const { root, text } = await mountWidget('film-strip');
    await load(root);
    expect(text()).toContain('CC0 clip from MDN interactive examples');
    expect(text()).not.toContain('Sample data');
  });

  it('keeps nothing in a storage and no cookie', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });
});

describe('film-strip: time, scrubber and mute by keyboard (AC-03)', () => {
  it('follows the clip: time, length and the slider values', async () => {
    const { root, text } = await mountWidget('film-strip');
    await load(root);
    const element = video(root);
    Object.defineProperty(element, 'duration', { value: 10, configurable: true });
    element.dispatchEvent(new Event('durationchange'));
    Object.defineProperty(element, 'currentTime', { value: 2, writable: true, configurable: true });
    element.dispatchEvent(new Event('timeupdate'));
    await settle();
    expect(text()).toContain('0:02');
    expect(text()).toContain('of 0:10');
    expect(scrub(root).getAttribute('aria-valuenow')).toBe('2');
    Object.defineProperty(element, 'currentTime', {
      value: 4.6,
      writable: true,
      configurable: true,
    });
    element.dispatchEvent(new Event('timeupdate'));
    await settle();
    expect(scrub(root).getAttribute('aria-valuenow')).toBe('4');
    Object.defineProperty(element, 'currentTime', { value: 2, writable: true, configurable: true });
    element.dispatchEvent(new Event('timeupdate'));
    await settle();
    expect(scrub(root).getAttribute('aria-valuemax')).toBe('10');
    expect(scrub(root).getAttribute('aria-valuetext')).toBe('0:02 of 0:10');
    expect(root.querySelector<HTMLElement>('.fill')!.style.width).toBe('20%');
  });

  it('keeps the known length for a clip whose length is not a number yet', async () => {
    const { root, text } = await mountWidget('film-strip');
    await load(root);
    Object.defineProperty(video(root), 'duration', { value: Number.NaN, configurable: true });
    video(root).dispatchEvent(new Event('durationchange'));
    await settle();
    expect(text()).toContain('of 0:05');
  });

  it('moves with the arrow keys, Home and End, and ignores other keys', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    const element = video(root);
    Object.defineProperty(element, 'duration', { value: 5, configurable: true });
    element.dispatchEvent(new Event('durationchange'));
    Object.defineProperty(element, 'currentTime', { value: 2, writable: true, configurable: true });
    press(scrub(root), 'ArrowRight');
    expect(element.currentTime).toBe(3);
    press(scrub(root), 'ArrowLeft');
    press(scrub(root), 'ArrowLeft');
    press(scrub(root), 'ArrowLeft');
    press(scrub(root), 'ArrowLeft');
    expect(element.currentTime).toBe(0);
    press(scrub(root), 'End');
    expect(element.currentTime).toBe(5);
    press(scrub(root), 'ArrowRight');
    expect(element.currentTime).toBe(5);
    press(scrub(root), 'Home');
    expect(element.currentTime).toBe(0);
    press(scrub(root), 'a');
    expect(element.currentTime).toBe(0);
  });

  it('seeks to the place that is clicked', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    const element = video(root);
    Object.defineProperty(element, 'currentTime', { value: 0, writable: true, configurable: true });
    vi.spyOn(scrub(root), 'getBoundingClientRect').mockReturnValue({
      left: 100,
      width: 200,
    } as DOMRect);
    scrub(root).dispatchEvent(new MouseEvent('click', { clientX: 200, bubbles: true }));
    expect(element.currentTime).toBe(2.5);
    scrub(root).dispatchEvent(new MouseEvent('click', { clientX: 900, bubbles: true }));
    expect(element.currentTime).toBe(5);
    scrub(root).dispatchEvent(new MouseEvent('click', { clientX: 0, bubbles: true }));
    expect(element.currentTime).toBe(0);
  });

  it('ignores a click on a scrubber that has no width', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    const element = video(root);
    Object.defineProperty(element, 'currentTime', { value: 1, writable: true, configurable: true });
    scrub(root).click();
    expect(element.currentTime).toBe(1);
  });

  it('mutes and unmutes', async () => {
    const { root } = await mountWidget('film-strip');
    expect(mute(root).getAttribute('aria-label')).toBe('Unmute');
    expect(mute(root).getAttribute('aria-pressed')).toBe('true');
    await load(root);
    mute(root).click();
    await settle();
    expect(video(root).muted).toBe(false);
    expect(mute(root).getAttribute('aria-label')).toBe('Mute');
    expect(mute(root).getAttribute('aria-pressed')).toBe('false');
    mute(root).click();
    await settle();
    expect(video(root).muted).toBe(true);
  });

  it('shows Play again when the clip ends', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    video(root).dispatchEvent(new Event('play'));
    await settle();
    video(root).dispatchEvent(new Event('ended'));
    await settle();
    expect(big(root).getAttribute('aria-label')).toBe('Play');
  });
});

describe('film-strip: when the film cannot be had (AC-06)', () => {
  it.each([
    ['an error status', async () => new Response('x', { status: 500 })],
    ['429', async () => new Response('x', { status: 429 })],
    [
      'a request that fails',
      async () => {
        throw new TypeError('Failed to fetch');
      },
    ],
  ])(
    'shows the sample with the unavailable line after %s, and "Try again" asks once more',
    async (_name, answer) => {
      fetchMock.mockImplementationOnce(answer);
      const { root, text } = await mountWidget('film-strip');
      await load(root);
      expect(text()).toContain('Live data is unavailable');
      expect(video(root).hidden).toBe(true);
      expect(root.querySelector('.poster')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('.down button')!.click();
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(text()).not.toContain('Live data is unavailable');
      expect(video(root).getAttribute('src')).toBe('blob:film-0');
    },
  );

  it('gives up after the time limit', async () => {
    fetchMock.mockImplementation(
      (_address: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new DOMException('a', 'AbortError')));
        }),
    );
    const { root, text } = await mountWidget('film-strip');
    big(root).click();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    expect(text()).toContain('Live data is unavailable');
  });

  it('shows the unavailable line when the clip cannot be decoded, and lets the visitor try again', async () => {
    const { root, text } = await mountWidget('film-strip');
    await load(root);
    video(root).dispatchEvent(new Event('error'));
    await settle();
    expect(text()).toContain('Live data is unavailable');
    expect(revoked).toEqual(['blob:film-0']);
    expect(video(root).hidden).toBe(true);
    big(root).click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(video(root).getAttribute('src')).toBe('blob:film-1');
  });

  it('says it in Russian on a Russian page', async () => {
    document.documentElement.lang = 'ru';
    fetchMock.mockResolvedValueOnce(new Response('x', { status: 500 }));
    const { root, text } = await mountWidget('film-strip');
    expect(text()).toContain('Пример данных');
    await load(root);
    expect(text()).toContain('Живые данные недоступны');
    expect(root.querySelector('.down button')?.textContent).toBe('Повторить');
  });
});

describe('film-strip: leaving the page and hiding the tab (AC-07)', () => {
  it('pauses the film when the tab is hidden, and only then', async () => {
    const { root } = await mountWidget('film-strip');
    await load(root);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pauses).not.toHaveBeenCalled();
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pauses).toHaveBeenCalledTimes(1);
  });

  it('stops the film and releases the blob address when the widget is removed', async () => {
    const { element, root } = await mountWidget('film-strip');
    await load(root);
    pauses.mockClear();
    element.remove();
    await settle();
    expect(pauses).toHaveBeenCalled();
    expect(revoked).toEqual(['blob:film-0']);
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pauses).toHaveBeenCalledTimes(1);
  });

  it('aborts the request that is on its way when the widget is removed, and sets nothing afterwards', async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation(
      (_address: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal = init.signal as AbortSignal;
          signal.addEventListener('abort', () => reject(new DOMException('a', 'AbortError')));
        }),
    );
    const { element, root } = await mountWidget('film-strip');
    big(root).click();
    await settle();
    element.remove();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(created).toEqual([]);
  });
});
