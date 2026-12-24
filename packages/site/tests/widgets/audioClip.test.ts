import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineAudioClip, formatTime, readPeaks } from '@site/widgets/audioClip';
import { mountWidget } from '@tests/widgets/helpers';

defineAudioClip();

/** Replaces `fetch` with a function that fails the test (B01): the widget itself asks for nothing. */
const noFetch = vi.fn(() => {
  throw new Error('audio-clip must not use fetch');
});

const src = '/audio/roar.mp3';

/** The calls of the media element, which happy-dom cannot play. */
let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
let load: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
});

afterEach(() => {
  document.body.replaceChildren();
  expect(noFetch).not.toHaveBeenCalled();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Mounts the widget, records its events and replaces the clock and the length of its media element.
 *
 * @param attributes - The attributes.
 * @returns The widget, its parts and the names of the events in order.
 */
const mount = async (attributes: Record<string, string> = { src }) => {
  const events: string[] = [];
  const note = (event: CustomEvent) => events.push(event.type);
  const widget = await mountWidget('audio-clip', attributes, {
    play: note,
    pause: note,
    ended: note,
  });
  const audio = widget.root.querySelector('audio') as HTMLAudioElement;
  const media = { currentTime: 0, duration: NaN, ended: false };
  (['currentTime', 'duration', 'ended'] as const).forEach((key) =>
    Object.defineProperty(audio, key, {
      configurable: true,
      get: () => media[key],
      set: (value: never) => {
        media[key] = value;
      },
    }),
  );
  const button = widget.root.querySelector('button') as HTMLButtonElement;
  const range = widget.root.querySelector('input') as HTMLInputElement;
  const wave = widget.root.querySelector('.wave') as HTMLElement;
  vi.spyOn(wave, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 320 } as DOMRect);
  /**
   * Fires a media event.
   *
   * @param type - The name.
   */
  const fire = (type: string) => audio.dispatchEvent(new Event(type));
  /** Gives the clip its length, as the browser does once the metadata is read. */
  const known = (duration = 2.1159) => {
    media.duration = duration;
    fire('loadedmetadata');
  };
  return { ...widget, audio, media, button, range, wave, events, fire, known };
};

/**
 * Counts the lit bars.
 *
 * @param root - The shadow root.
 * @returns How many bars are lit.
 */
const lit = (root: ShadowRoot) => root.querySelectorAll('.wave .on').length;

/**
 * Reads the heights of the bars.
 *
 * @param root - The shadow root.
 * @returns The heights.
 */
const heights = (root: ShadowRoot) =>
  [...root.querySelectorAll<HTMLElement>('.wave .bar')].map((bar) => bar.style.height);

/**
 * Reads the two lines beside the button.
 *
 * @param root - The shadow root.
 * @returns The texts.
 */
const lines = (root: ShadowRoot) =>
  [...root.querySelectorAll('.info p')].map((line) => line.textContent);

/**
 * Moves the range to a bar, as its keys do.
 *
 * @param range - The range.
 * @param value - The bar.
 */
const seek = (range: HTMLInputElement, value: number) => {
  range.value = String(value);
  range.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('the readers', () => {
  it('writes a time as minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(2.9)).toBe('0:02');
    expect(formatTime(42)).toBe('0:42');
    expect(formatTime(3725)).toBe('62:05');
  });

  it('takes thirty-two bars from the peaks that fit, and nothing from others (AC-05)', () => {
    expect(readPeaks('[0.5]')).toEqual(Array(32).fill(0.5));
    const many = readPeaks(JSON.stringify(Array.from({ length: 200 }, (_, i) => (i < 64 ? 1 : 0))));
    expect(many).toEqual(Array(32).fill(1));
    expect(readPeaks('[2, -1]')).toEqual([...Array(16).fill(1), ...Array(16).fill(0)]);
    ['', '[]', '{}', 'nope', '["a"]', '[0.5, null]'].forEach((value) =>
      expect(readPeaks(value), value).toBeUndefined(),
    );
  });
});

describe('<audio-clip> without a clip', () => {
  it('draws the card of the board', async () => {
    const { root, button, range, text } = await mount({});
    expect(text()).toContain('audio-clip');
    expect(lines(root)).toEqual(['[EPISODE]', '0:42 clip · 1x']);
    expect(heights(root)).toHaveLength(32);
    // the shape of the board: `18 + |sin(0.8 i) 50 + cos(1.9 i) 18|` pixels.
    expect(heights(root).slice(0, 3)).toEqual(['36px', '48px', '54px']);
    expect(lit(root)).toBe(13);
    expect(button.getAttribute('aria-label')).toBe('Play the clip');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(range.getAttribute('aria-disabled')).toBe('true');
  });

  it('does nothing on a press, a key or a drag', async () => {
    const { root, button, range, wave, events } = await mount({});
    button.click();
    seek(range, 0);
    wave.dispatchEvent(
      new PointerEvent('pointerdown', { button: 0, pointerId: 1, isPrimary: true, clientX: 320 }),
    );
    expect(play).not.toHaveBeenCalled();
    expect(lit(root)).toBe(13);
    expect(range.value).toBe('13');
    expect(events).toEqual([]);
  });
});

describe('<audio-clip> with a clip', () => {
  it('loads nothing before the first press (AC-03)', async () => {
    const { audio, root } = await mount({ src, label: 'A roar' });
    expect(audio.getAttribute('preload')).toBe('none');
    expect(audio.hasAttribute('src')).toBe(false);
    expect(audio.hasAttribute('controls')).toBe(false);
    expect(audio.hasAttribute('autoplay')).toBe(false);
    expect(play).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
    expect(lines(root)).toEqual(['A roar', '–:–– clip']);
    expect(lit(root)).toBe(0);
  });

  it('draws even bars without peaks, and the peaks when there are some (AC-02)', async () => {
    const { element, root } = await mount();
    expect(new Set(heights(root))).toEqual(new Set(['45px']));
    element.setAttribute('peaks', '[1, 0]');
    expect(heights(root)[0]).toBe('90px');
    expect(heights(root)[31]).toBe('4px');
  });

  it('plays on a press and pauses on the next, with `play` and `pause` (AC-02)', async () => {
    const { audio, button, events, fire, known, root } = await mount();
    button.click();
    expect(audio.getAttribute('src')).toBe(src);
    expect(play).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-label')).toBe('Pause the clip');
    known();
    fire('playing');
    fire('playing');
    expect(events).toEqual(['play']);
    expect(lines(root)).toEqual(['0:02 clip']);
    button.click();
    expect(pause).toHaveBeenCalled();
    expect(button.getAttribute('aria-label')).toBe('Play the clip');
    fire('pause');
    fire('pause');
    expect(events).toEqual(['play', 'pause']);
  });

  it('follows the clip over the bars, and ends with `ended` alone', async () => {
    const { button, events, fire, known, media, root, range } = await mount();
    button.click();
    known(32);
    fire('playing');
    media.currentTime = 8;
    fire('timeupdate');
    expect(lit(root)).toBe(8);
    expect(range.getAttribute('aria-valuetext')).toBe('0:08 of 0:32');
    media.currentTime = 32;
    media.ended = true;
    fire('pause');
    fire('ended');
    expect(lit(root)).toBe(32);
    expect(button.getAttribute('aria-label')).toBe('Play the clip');
    expect(events).toEqual(['play', 'ended']);
  });

  it('seeks by the keys of the range and by a drag over the bars (AC-02)', async () => {
    const { button, known, media, range, wave, root } = await mount();
    expect([range.type, range.min, range.max, range.step]).toEqual(['range', '0', '32', '1']);
    expect(range.getAttribute('aria-label')).toBe('Position in the clip');
    button.click();
    known(32);
    seek(range, 4);
    expect(media.currentTime).toBe(4);
    expect(lit(root)).toBe(4);
    wave.dispatchEvent(
      new PointerEvent('pointerdown', { button: 0, pointerId: 1, isPrimary: true, clientX: 160 }),
    );
    expect(media.currentTime).toBe(16);
    wave.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }));
    expect(media.currentTime).toBe(4);
    expect(lit(root)).toBe(4);
  });

  it('keeps a place sought before the clip was read, and asks for nothing by it', async () => {
    const { audio, button, known, media, range, root } = await mount();
    seek(range, 16);
    expect(audio.hasAttribute('src')).toBe(false);
    expect(range.getAttribute('aria-valuetext')).toBe('–:–– of –:––');
    expect(lit(root)).toBe(16);
    button.click();
    media.currentTime = 0;
    known(32);
    expect(media.currentTime).toBe(16);
  });

  it('goes on from where it was paused, without reading the address again', async () => {
    const { audio, button } = await mount();
    button.click();
    button.click();
    const set = vi.spyOn(audio, 'setAttribute');
    button.click();
    expect(set).not.toHaveBeenCalledWith('src', src);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('moves no bar before the length is known, and ignores an error without a clip', async () => {
    const { audio, button, fire, media, root } = await mount();
    fire('error');
    expect(lines(root)).toEqual(['–:–– clip']);
    button.click();
    media.currentTime = 1;
    fire('timeupdate');
    expect(lit(root)).toBe(0);
    expect(audio.getAttribute('src')).toBe(src);
  });

  it('takes a length that is no number as unknown', async () => {
    const { button, known, root } = await mount();
    button.click();
    known(Infinity);
    expect(lines(root)).toEqual(['–:–– clip']);
  });

  it('says in one line that a clip that fails is unavailable, and tries again (AC-04)', async () => {
    const { audio, button, events, fire, root } = await mount();
    button.click();
    fire('error');
    expect(button.getAttribute('aria-label')).toBe('Play the clip');
    expect(lines(root)).toEqual(['clip unavailable']);
    expect(root.querySelector('[role="status"]')?.textContent).toBe('clip unavailable');
    const set = vi.spyOn(audio, 'setAttribute');
    button.click();
    expect(set).toHaveBeenCalledWith('src', src);
    expect(play).toHaveBeenCalledTimes(2);
    expect(lines(root)).toEqual(['–:–– clip']);
    expect(events).toEqual([]);
  });

  it('sends `pause` for a clip that fails while it sounds, and starts its retry at the same place', async () => {
    const { button, events, fire, known, media, root } = await mount();
    button.click();
    known(32);
    fire('playing');
    media.currentTime = 8;
    fire('timeupdate');
    fire('error');
    expect(events).toEqual(['play', 'pause']);
    button.click();
    // the reload puts the clip at its start before its metadata is read.
    media.currentTime = 0;
    fire('timeupdate');
    expect(lit(root)).toBe(8);
    known(32);
    expect(media.currentTime).toBe(8);
  });

  it('sends no `ended` for a paused clip that is sought to its end', async () => {
    const { button, events, fire, known, media, range, root } = await mount();
    button.click();
    known(32);
    fire('playing');
    button.click();
    fire('pause');
    seek(range, 32);
    media.ended = true;
    fire('ended');
    expect(lit(root)).toBe(32);
    expect(events).toEqual(['play', 'pause']);
  });

  it('takes a cancelled drag back to the time, not to the bar', async () => {
    const { button, known, media, wave, fire } = await mount();
    button.click();
    known(3200);
    media.currentTime = 1010;
    fire('timeupdate');
    const at = { button: 0, pointerId: 1, isPrimary: true, clientX: 320 };
    wave.dispatchEvent(new PointerEvent('pointerdown', at));
    wave.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }));
    expect(media.currentTime).toBe(1010);
  });

  it('takes a drag that began before the length was known back to its bar', async () => {
    const { button, known, media, wave, root } = await mount();
    const at = { button: 0, pointerId: 1, isPrimary: true, clientX: 80 };
    const cancel = () =>
      wave.dispatchEvent(new PointerEvent('pointercancel', { pointerId: at.pointerId }));
    wave.dispatchEvent(new PointerEvent('pointerdown', at));
    cancel();
    expect(lit(root)).toBe(0);
    button.click();
    wave.dispatchEvent(new PointerEvent('pointerdown', at));
    known(32);
    cancel();
    expect(media.currentTime).toBe(0);
    expect(lit(root)).toBe(0);
  });

  it('keeps a new `src` clean when the page sets it in its `pause` listener', async () => {
    const { element, button, fire, known, root } = await mount();
    element.addEventListener('pause', () => element.setAttribute('src', '/audio/next.mp3'));
    button.click();
    known(32);
    fire('playing');
    fire('error');
    expect(lines(root)).toEqual(['–:–– clip']);
  });

  it('says the time of a clip under half a second', async () => {
    const { button, known, range } = await mount();
    button.click();
    known(0.4);
    expect(range.getAttribute('aria-valuetext')).toBe('0:00 of 0:00');
  });

  it('says the time of the last bar as the length', async () => {
    const { button, known, range } = await mount();
    button.click();
    known(2.6);
    seek(range, 32);
    expect(range.getAttribute('aria-valuetext')).toBe('0:03 of 0:03');
  });

  it.each(['NotSupportedError', 'NotAllowedError', 'SecurityError'])(
    'takes a play that is refused with %s as unavailable (AC-04)',
    async (name) => {
      play.mockRejectedValue(new DOMException('no', name));
      const { button, root } = await mount();
      button.click();
      await vi.advanceTimersByTimeAsync(0);
      expect(button.getAttribute('aria-label')).toBe('Play the clip');
      expect(lines(root)).toEqual(['clip unavailable']);
    },
  );

  it('takes a play that a pause interrupted for no failure', async () => {
    play.mockRejectedValue(new DOMException('no', 'AbortError'));
    const { button, root } = await mount();
    button.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(lines(root)).toEqual(['–:–– clip']);
  });

  it('refuses an address that is not of the web, and plays none (AC-03)', async () => {
    for (const bad of [
      'javascript:alert(1)',
      'data:audio/mp3;base64,AA==',
      'http://a.test/x.mp3',
    ]) {
      document.body.replaceChildren();
      const { audio, button, root } = await mount({ src: bad });
      button.click();
      expect(audio.hasAttribute('src'), bad).toBe(false);
      expect(lines(root), bad).toEqual(['clip unavailable']);
    }
    expect(play).not.toHaveBeenCalled();
  });

  it('stops and starts over when the page changes `src`', async () => {
    const { element, audio, button, events, fire, known, root } = await mount();
    button.click();
    known(32);
    fire('playing');
    element.setAttribute('src', '/audio/other.mp3');
    expect(pause).toHaveBeenCalled();
    expect(audio.hasAttribute('src')).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('Play the clip');
    expect(lines(root)).toEqual(['–:–– clip']);
    expect(events).toEqual(['play', 'pause']);
    element.removeAttribute('src');
    expect(lines(root)).toEqual(['[EPISODE]', '0:42 clip · 1x']);
    expect(lit(root)).toBe(13);
  });

  it('stops the playback when the element is removed (AC-05)', async () => {
    const { element, audio, button } = await mount();
    button.click();
    pause.mockClear();
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(pause).toHaveBeenCalled();
    expect(audio.hasAttribute('src')).toBe(false);
  });

  it('sets its words as text and follows a change of them', async () => {
    const { element, root, button, range, text } = await mount({
      src,
      label: '<b>x</b>',
      'top-label': 'listen',
      'clip-text': '{time} long',
      'play-name': 'Start',
      'seek-name': 'Place',
    });
    expect(text()).toContain('listen');
    expect(lines(root)).toEqual(['<b>x</b>', '–:–– long']);
    expect(button.getAttribute('aria-label')).toBe('Start');
    expect(range.getAttribute('aria-label')).toBe('Place');
    element.setAttribute('play-name', 'Go');
    expect(button.getAttribute('aria-label')).toBe('Go');
  });
});
