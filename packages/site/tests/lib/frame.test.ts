import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitFrame } from '@site/lib/frame';

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Creates a frame whose page has a given document and whose box has a given border.
 *
 * @param document - What `contentDocument` returns.
 * @param border - The border of the frame in pixels, on top and bottom together.
 * @returns The frame.
 */
const frameWith = (document: unknown, border = 0) => {
  const frame = window.document.createElement('iframe');
  Object.defineProperty(frame, 'contentDocument', { get: () => document });
  Object.defineProperty(frame, 'offsetHeight', { get: () => 500 + border });
  Object.defineProperty(frame, 'clientHeight', { get: () => 500 });
  return frame;
};

/**
 * Replaces ResizeObserver with a recording one.
 *
 * @returns What the observers did.
 */
const stubObserver = () => {
  const log = { created: 0, observed: [] as unknown[], disconnected: 0, notify: () => {} };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      /**
       * Keeps the callback.
       *
       * @param callback - The callback.
       */
      constructor(callback: () => void) {
        log.created++;
        log.notify = callback;
      }
      /**
       * Records what is observed.
       *
       * @param target - The element.
       */
      observe(target: unknown) {
        log.observed.push(target);
      }
      /** Records that the observer was disconnected. */
      disconnect() {
        log.disconnected++;
      }
    },
  );
  return log;
};

describe('fitFrame', () => {
  it('turns the scrollbar off, takes the height of the page plus the border, and follows the page both ways', () => {
    const log = stubObserver();
    const page = { documentElement: { offsetHeight: 700 } };
    const frame = frameWith(page, 2);
    fitFrame(frame);
    expect(frame.getAttribute('scrolling')).toBe('no');
    frame.dispatchEvent(new Event('load'));
    expect(frame.style.height).toBe('702px');
    expect(log.observed).toEqual([page.documentElement]);
    page.documentElement.offsetHeight = 900;
    log.notify();
    expect(frame.style.height).toBe('902px');
    page.documentElement.offsetHeight = 400;
    log.notify();
    expect(frame.style.height).toBe('402px');
  });

  it('observes the new page after a reload and lets the old observer go', () => {
    const log = stubObserver();
    const frame = frameWith({ documentElement: { offsetHeight: 100 } });
    fitFrame(frame);
    frame.dispatchEvent(new Event('load'));
    frame.dispatchEvent(new Event('load'));
    expect(log.created).toBe(2);
    expect(log.disconnected).toBe(1);
  });

  it('fits the frame once and watches nothing where there is no ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const frame = frameWith({ documentElement: { offsetHeight: 700 } }, 2);
    fitFrame(frame);
    frame.dispatchEvent(new Event('load'));
    expect(frame.style.height).toBe('702px');
  });

  it('does nothing while the page is not reachable', () => {
    const log = stubObserver();
    const frame = frameWith(null);
    fitFrame(frame);
    frame.dispatchEvent(new Event('load'));
    expect(frame.style.height).toBe('');
    expect(log.created).toBe(0);
  });

  describe('for a page of another origin, which tells its height', () => {
    const origin = 'https://hosts.example';

    /**
     * Makes a frame at another origin, whose window is a given object, and sends a message to the page.
     *
     * @param data - The data of the message.
     * @param sender - What `source` says: the window of the frame, another window or nothing.
     * @param from - The origin of the message.
     * @returns The frame.
     */
    const tell = (data: unknown, sender: 'frame' | 'other' | 'none' = 'frame', from = origin) => {
      const frame = frameWith(null, 2);
      const win = {};
      frame.src = `${origin}/cafe.html`;
      Object.defineProperty(frame, 'contentWindow', { get: () => win });
      fitFrame(frame);
      const source = sender === 'frame' ? win : sender === 'other' ? {} : null;
      window.dispatchEvent(
        new MessageEvent('message', { data, origin: from, source: source as MessageEventSource }),
      );
      return frame;
    };

    it('lets go of its listener once the frame has loaded and been removed', () => {
      const frame = frameWith(null, 2);
      const win = {};
      frame.src = `${origin}/cafe.html`;
      Object.defineProperty(frame, 'contentWindow', { get: () => win });
      fitFrame(frame);
      frame.dispatchEvent(new Event('load'));
      const send = () =>
        window.dispatchEvent(
          new MessageEvent('message', {
            data: { ecmactHostHeight: 300 },
            origin,
            source: win as MessageEventSource,
          }),
        );
      Object.defineProperty(frame, 'isConnected', { get: () => false, configurable: true });
      send();
      expect(frame.style.height).toBe('');
      Object.defineProperty(frame, 'isConnected', { get: () => true, configurable: true });
      send();
      expect(frame.style.height).toBe('');
    });

    it('takes the height it tells, plus the border', () => {
      expect(tell({ ecmactHostHeight: 640 }).style.height).toBe('642px');
    });

    it.each([
      ['a message from another window', { ecmactHostHeight: 640 }, 'other', origin],
      ['a message with no source', { ecmactHostHeight: 640 }, 'none', origin],
      ['a message from another origin', { ecmactHostHeight: 640 }, 'frame', 'https://evil.example'],
      ['a height that is not a number', { ecmactHostHeight: '640' }, 'frame', origin],
      ['a height that is not finite', { ecmactHostHeight: Infinity }, 'frame', origin],
      ['a message with other data', { other: 1 }, 'frame', origin],
      ['a message with no data', null, 'frame', origin],
    ] as const)('ignores %s', (_name, data, sender, from) => {
      expect(tell(data, sender, from).style.height).toBe('');
    });
  });
});
