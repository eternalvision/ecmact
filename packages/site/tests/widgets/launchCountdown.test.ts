import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineLaunchCountdown, readMoment, timeLeft } from '@site/widgets/launchCountdown';
import { mountWidget } from '@tests/widgets/helpers';

defineLaunchCountdown();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('launch-countdown must not use the network');
});

/** The moment the tests stand at. */
const start = new Date('2027-01-15T12:00:00Z').getTime();

/** A moment four days, twelve hours and thirty-three minutes after `start`. */
const board = '2027-01-20T00:33:00Z';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(start);
  vi.stubGlobal('fetch', noFetch);
  // happy-dom has an observer that never reports; without one the card counts as near.
  vi.stubGlobal('IntersectionObserver', undefined);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  document.documentElement.lang = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Reads the three numbers.
 *
 * @param root - The shadow root.
 * @returns The days, the hours and the minutes.
 */
const numbers = (root: ShadowRoot) =>
  [...root.querySelectorAll('.number')].map((node) => node.textContent);

/**
 * Reads the caption.
 *
 * @param root - The shadow root.
 * @returns The text.
 */
const caption = (root: ShadowRoot) => root.querySelector('.foot')?.textContent;

/**
 * Stands in for `IntersectionObserver` so that a test says when the card is near.
 *
 * @returns A function that reports the card as near or far.
 */
const stubObserver = () => {
  let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof report) {
        report = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  return (near: boolean) => report([{ isIntersecting: near }]);
};

describe('the readers', () => {
  it('reads an ISO moment, a date as the start of that day, and nothing else', () => {
    expect(readMoment('2027-01-20T00:33:00Z')).toBe(Date.parse('2027-01-20T00:33:00Z'));
    expect(readMoment(' 2027-01-20 10:00+0100 ')).toBe(Date.parse('2027-01-20T09:00:00Z'));
    expect(readMoment('2027-01-20T10:00:00.500+01:00')).toBe(
      Date.parse('2027-01-20T09:00:00.500Z'),
    );
    expect(readMoment('2027-01-20T10:00')).toBe(new Date(2027, 0, 20, 10, 0).getTime());
    expect(readMoment('2027-01-20')).toBe(new Date(2027, 0, 20).getTime());
    ['', 'soon', '2027-13-01', '2027-02-30', '2027-01-20T25:00Z', '12/24/2027', '1'].forEach(
      (text) => expect(readMoment(text), text).toBeUndefined(),
    );
  });

  it('counts the minutes left up, so the last minute still shows one', () => {
    const minute = 60_000;
    expect(timeLeft(start + 1, start)).toEqual({ days: 0, hours: 0, minutes: 1 });
    expect(timeLeft(start + (4 * 1440 + 12 * 60 + 33) * minute, start)).toEqual({
      days: 4,
      hours: 12,
      minutes: 33,
    });
    expect(timeLeft(start - 1, start)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });

  it('keeps the count across the change of the clock for summer time (AC-06)', () => {
    const left = timeLeft(
      readMoment('2027-03-28T03:00:00+02:00') as number,
      readMoment('2027-03-27T02:00:00+01:00') as number,
    );
    expect(left).toEqual({ days: 1, hours: 0, minutes: 0 });
  });
});

describe('<launch-countdown>', () => {
  it('shows the template of the board without `to`, or with one that is no date', async () => {
    for (const attributes of [{}, { to: 'soon' }] as Record<string, string>[]) {
      const { root, text } = await mountWidget('launch-countdown', attributes);
      expect(text()).toContain('launch-countdown');
      expect(numbers(root)).toEqual(['04', '12', '33']);
      expect(text()).toContain('DAYS');
      expect(text()).toContain('HRS');
      expect(text()).toContain('MIN');
      expect(caption(root)).toBe('TO LAUNCH · [DATE]');
      expect(vi.getTimerCount()).toBe(0);
      document.body.replaceChildren();
    }
  });

  it('counts to the moment of `to` and shows its date', async () => {
    const { root } = await mountWidget('launch-countdown', { to: board });
    expect(numbers(root)).toEqual(['04', '12', '33']);
    expect(caption(root)).toMatch(/^TO LAUNCH · .*2027$/);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(numbers(root)).toEqual(['04', '12', '32']);
    expect(root.querySelector('[aria-live], [role="status"], [role="timer"]')).toBeNull();
  });

  it('writes the date the way the language of the page does, and English for a bad tag', async () => {
    document.documentElement.lang = 'de';
    const german = await mountWidget('launch-countdown', { to: '2027-03-15T12:00:00Z' });
    expect(caption(german.root)).toContain('März');
    document.documentElement.lang = '!!';
    const odd = await mountWidget('launch-countdown', { to: '2027-03-15T12:00:00Z' });
    expect(caption(odd.root)).toContain('Mar');
  });

  it('shows the launched state and sends `done` once when the moment passes (AC-05)', async () => {
    const seen = vi.fn();
    const { root, text } = await mountWidget(
      'launch-countdown',
      { to: '2027-01-15T12:02:00Z' },
      { done: seen },
    );
    expect(numbers(root)).toEqual(['00', '00', '02']);
    await vi.advanceTimersByTimeAsync(119_999);
    expect(numbers(root)).toEqual(['00', '00', '01']);
    expect(seen).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(numbers(root)).toEqual([]);
    expect(text()).toContain('LAUNCHED');
    expect(caption(root)).toMatch(/2027$/);
    expect(caption(root)).not.toContain('TO LAUNCH');
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows the launched state for a moment that has passed, and sends no `done`', async () => {
    const seen = vi.fn();
    const { element, text } = await mountWidget(
      'launch-countdown',
      { to: '2027-01-01T00:00:00Z' },
      { done: seen },
    );
    expect(text()).toContain('LAUNCHED');
    element.setAttribute('to', '2027-01-02T00:00:00Z');
    await vi.advanceTimersByTimeAsync(120_000);
    expect(seen).not.toHaveBeenCalled();
  });

  it('waits for a moment further off than one timer can hold', async () => {
    // a hidden tab draws nothing, so the only timers are the ones that wait for the moment.
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const seen = vi.fn();
    const { root } = await mountWidget(
      'launch-countdown',
      { to: '2027-03-15T12:00:00Z' },
      { done: seen },
    );
    await vi.advanceTimersByTimeAsync(2 ** 31);
    expect(seen).not.toHaveBeenCalled();
    expect(numbers(root)).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(Date.parse('2027-03-15T12:00:00Z') - Date.now());
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('keeps more than 999 days in a smaller size (AC-06)', async () => {
    const { element, root } = await mountWidget('launch-countdown', { to: '2030-01-15T12:00:00Z' });
    expect(numbers(root)[0]).toBe('1096');
    expect(root.querySelector('.count')?.classList.contains('long')).toBe(true);
    element.setAttribute('to', '9999-01-01');
    expect(root.querySelector('.count')?.classList.contains('longest')).toBe(true);
  });

  it('keeps three digits of days in a smaller size (AC-06)', async () => {
    const { root } = await mountWidget('launch-countdown', { to: '2027-09-15T12:00:00Z' });
    expect(numbers(root)[0]).toBe('243');
    expect(root.querySelector('.count')?.classList.contains('mid')).toBe(true);
  });

  it('draws nothing while it is out of view or the tab is hidden, and catches up', async () => {
    const report = stubObserver();
    const { root } = await mountWidget('launch-countdown', { to: board });
    report(false);
    await vi.advanceTimersByTimeAsync(180_000);
    expect(numbers(root)).toEqual(['04', '12', '33']);
    // the one timer left is the one that waits for `done`.
    expect(vi.getTimerCount()).toBe(1);
    report(true);
    expect(numbers(root)).toEqual(['04', '12', '30']);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(vi.getTimerCount()).toBe(1);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(vi.getTimerCount()).toBe(2);
  });

  it('takes its words from the attributes, as text', async () => {
    const { root, text } = await mountWidget('launch-countdown', {
      'top-label': 'countdown',
      label: 'TO <b>SHIP</b>',
      'days-label': 'D',
      'hours-label': 'H',
      'minutes-label': 'M',
    });
    expect(text()).toContain('countdown');
    expect(caption(root)).toBe('TO <b>SHIP</b> · [DATE]');
    expect([...root.querySelectorAll('.unit')].map((u) => u.textContent)).toEqual(['D', 'H', 'M']);
    expect(root.querySelector('b')).toBeNull();
    const done = await mountWidget('launch-countdown', {
      to: '2027-01-01',
      'done-label': 'OUT NOW',
    });
    expect(done.text()).toContain('OUT NOW');
  });

  it('reads the custom properties that it documents, and cuts its perforations inside `@supports`', async () => {
    const { root } = await mountWidget('launch-countdown');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'font', 'display', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
    expect(css).toContain('@supports');
    expect(root.querySelector('.paper > .card')).not.toBeNull();
  });
});

describe('removal', () => {
  it('stops the timers, the observer and the listener when it is removed (S07)', async () => {
    const disconnect = vi.fn();
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const { element } = await mountWidget('launch-countdown', { to: board });
    report([{ isIntersecting: true }]);
    expect(vi.getTimerCount()).toBe(2);
    const remove = vi.spyOn(document, 'removeEventListener');
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(disconnect).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});
