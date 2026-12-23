import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clockOf, defineOtpInput, mostDigits, readLength, readWait } from '@site/widgets/otpInput';
import { controlsCss } from '@site/widgets/controls';
import { mountWidget } from '@tests/widgets/helpers';

defineOtpInput();

/** The source of the widget, as the bundler reads it. */
const source = import.meta.glob<string>('/src/widgets/otpInput.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** A stand-in for `IntersectionObserver` that the test fires by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  disconnected = false;
  observed: Element[] = [];
  callback: (entries: { isIntersecting: boolean }[]) => void;
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.disconnected = true;
  }
  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

/** Replaces the network and the storages with functions that fail the test (B01, B07): nothing leaves the widget. */
const noWay = vi.fn(() => {
  throw new Error('otp-input must not use the network or a storage');
});

const start = '2027-01-15T12:00:00Z';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(start));
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('fetch', noWay);
  vi.stubGlobal('XMLHttpRequest', noWay);
  vi.stubGlobal('localStorage', new Proxy({}, { get: noWay, set: noWay }));
  vi.stubGlobal('sessionStorage', new Proxy({}, { get: noWay, set: noWay }));
  vi.stubGlobal('navigator', { ...navigator, sendBeacon: noWay });
});

afterEach(() => {
  expect(noWay).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Types into the field and lets the card draw.
 *
 * @param root - The shadow root.
 * @param value - The text that the field holds after the key.
 * @returns The field.
 */
const type = async (root: ShadowRoot, value: string) => {
  const field = root.querySelector('input') as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(0);
  return field;
};

/**
 * Pastes a text into the field.
 *
 * @param root - The shadow root.
 * @param text - The text on the clipboard.
 * @returns The paste event.
 */
const paste = async (root: ShadowRoot, text: string) => {
  const field = root.querySelector('input') as HTMLInputElement;
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  field.dispatchEvent(event);
  await vi.advanceTimersByTimeAsync(0);
  return event;
};

/**
 * Reads the digits that the cells show.
 *
 * @param root - The shadow root.
 * @returns The text of the cells.
 */
const cells = (root: ShadowRoot) =>
  [...root.querySelectorAll('.c-code span')].map((cell) => cell.textContent);

/**
 * Reads the line under the action: the wait and the hint, or the hint alone.
 *
 * @param root - The shadow root.
 * @returns The text.
 */
const foot = (root: ShadowRoot) => root.querySelector('.foot')?.textContent ?? '';

/**
 * Presses the action that confirms.
 *
 * @param root - The shadow root.
 */
const confirm = async (root: ShadowRoot) => {
  (root.querySelector('.cta .c-btn') as HTMLElement).click();
  await vi.advanceTimersByTimeAsync(0);
};

describe('the readers', () => {
  it('takes a whole number of digits from 1 to 8 and gives the usual 6 for the rest (AC-05)', () => {
    expect(mostDigits).toBe(8);
    expect(['1', '4', '6', '8', ' 5 '].map(readLength)).toEqual([1, 4, 6, 8, 5]);
    expect(
      ['0', '9', '12', '-1', '4.5', '', ' ', 'NaN', '0x4', '1e1', 'six', '00000'].map(readLength),
    ).toEqual(Array(12).fill(6));
  });

  it('takes a whole wait from 0 to an hour in seconds and gives 30 for the rest', () => {
    expect(['0', '1', '30', '3600', ' 7'].map(readWait)).toEqual([0, 1, 30, 3600, 7]);
    expect(['-1', '3601', '2.5', '', ' ', 'NaN', '1e2', 'soon', '99999'].map(readWait)).toEqual(
      Array(9).fill(30),
    );
  });

  it('writes the time that is left as minutes and seconds', () => {
    expect(clockOf(24)).toBe('0:24');
    expect(clockOf(5)).toBe('0:05');
    expect(clockOf(60)).toBe('1:00');
    expect(clockOf(3600)).toBe('60:00');
  });
});

describe('the field (C07, AC-01)', () => {
  it('is one numeric one-time-code input under drawn cells, with a name', async () => {
    const { root } = await mountWidget('otp-input');
    const fields = root.querySelectorAll('input');
    expect(fields).toHaveLength(1);
    const field = fields[0] as HTMLInputElement;
    expect(field.getAttribute('inputmode')).toBe('numeric');
    expect(field.getAttribute('autocomplete')).toBe('one-time-code');
    expect(field.getAttribute('aria-label')).toBe('Verification code');
    expect(cells(root)).toHaveLength(6);
    root
      .querySelectorAll('.c-code span')
      .forEach((cell) => expect(cell.getAttribute('aria-hidden')).toBe('true'));
  });

  it('fills the cells from the left as digits are typed, and clears with Backspace', async () => {
    const { root } = await mountWidget('otp-input');
    await type(root, '41');
    expect(cells(root)).toEqual(['4', '1', '', '', '', '']);
    await type(root, '4');
    expect(cells(root)).toEqual(['4', '', '', '', '', '']);
    await type(root, '');
    expect(cells(root)).toEqual(['', '', '', '', '', '']);
  });

  it('takes only digits, from typing and from a paste that fills all cells (AC-05)', async () => {
    const { root } = await mountWidget('otp-input');
    const field = await type(root, '4a1 7-');
    expect(field.value).toBe('417');
    const event = await paste(root, ' 123 456 ');
    expect(event.defaultPrevented).toBe(true);
    expect(cells(root)).toEqual(['1', '2', '3', '4', '5', '6']);
    await paste(root, 'ab12');
    expect(cells(root)).toEqual(['1', '2', '', '', '', '']);
    await paste(root, 'x');
    expect(cells(root)).toEqual(['', '', '', '', '', '']);
  });

  it('takes the digits that fit of a longer paste and no more of a shorter one', async () => {
    const { root } = await mountWidget('otp-input');
    await paste(root, '1234567890');
    expect(cells(root)).toEqual(['1', '2', '3', '4', '5', '6']);
    await paste(root, '98');
    expect(cells(root)).toEqual(['9', '8', '', '', '', '']);
  });

  it('draws as many cells as `length` says, the usual six for a length that is not allowed (AC-05)', async () => {
    const { element, root } = await mountWidget('otp-input', { length: '4' });
    expect(cells(root)).toHaveLength(4);
    element.setAttribute('length', '8');
    await vi.advanceTimersByTimeAsync(0);
    expect(cells(root)).toHaveLength(8);
    for (const bad of ['0', '12', 'many', '', '3.5', '-2']) {
      element.setAttribute('length', bad);
      await vi.advanceTimersByTimeAsync(0);
      expect(cells(root), bad).toHaveLength(6);
    }
  });

  it('keeps the digits that still fit when `length` gets shorter', async () => {
    const { element, root } = await mountWidget('otp-input');
    await type(root, '123456');
    element.setAttribute('length', '4');
    await vi.advanceTimersByTimeAsync(0);
    expect(cells(root)).toEqual(['1', '2', '3', '4']);
    expect((root.querySelector('input') as HTMLInputElement).value).toBe('1234');
  });
});

describe('the code leaves in `complete` (AC-01, AC-04)', () => {
  it('sends it once when the last cell is filled, by typing or by paste', async () => {
    const complete = vi.fn();
    const { root } = await mountWidget('otp-input', {}, { complete });
    await type(root, '12345');
    expect(complete).not.toHaveBeenCalled();
    await type(root, '123456');
    await type(root, '1234567');
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0]?.[0].detail).toEqual({ code: '123456' });
    await paste(root, '654 321');
    expect(complete).toHaveBeenCalledTimes(2);
    expect(complete.mock.calls[1]?.[0].detail).toEqual({ code: '654321' });
  });

  it('keeps the action unavailable until the code is whole, then sends the code again on a press', async () => {
    const complete = vi.fn();
    const { root } = await mountWidget('otp-input', {}, { complete });
    expect(root.querySelector('.cta .c-btn')?.getAttribute('aria-disabled')).toBe('true');
    await confirm(root);
    expect(complete).not.toHaveBeenCalled();
    await type(root, '123456');
    expect(root.querySelector('.cta .c-btn')?.getAttribute('aria-disabled')).toBeNull();
    await confirm(root);
    expect(complete).toHaveBeenCalledTimes(2);
    expect(complete.mock.calls[1]?.[0].detail).toEqual({ code: '123456' });
    await type(root, '12345');
    expect(root.querySelector('.cta .c-btn')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('sends the code on Enter while it is whole, and only then', async () => {
    const complete = vi.fn();
    const { root } = await mountWidget('otp-input', {}, { complete });
    const field = root.querySelector('input') as HTMLInputElement;
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      field.dispatchEvent(event);
      return event;
    };
    press({ key: 'Enter' });
    expect(complete).not.toHaveBeenCalled();
    await type(root, '123456');
    expect(complete).toHaveBeenCalledTimes(1);
    press({ key: 'a' });
    press({ key: 'Enter', isComposing: true });
    expect(complete).toHaveBeenCalledTimes(1);
    const event = press({ key: 'Enter' });
    expect(event.defaultPrevented).toBe(true);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('does not store, log, send or keep the code in an attribute (B07)', async () => {
    const log = vi.spyOn(console, 'log');
    const warn = vi.spyOn(console, 'warn');
    const error = vi.spyOn(console, 'error');
    const complete = vi.fn();
    const { element, root } = await mountWidget(
      'otp-input',
      { 'sent-to': '+420 ••• 21' },
      { complete },
    );
    await type(root, '482913');
    await paste(root, '135790');
    await confirm(root);
    [log, warn, error].forEach((spy) => expect(spy).not.toHaveBeenCalled());
    for (const node of [element, ...root.querySelectorAll('*')])
      for (const attribute of node.getAttributeNames())
        expect(node.getAttribute(attribute), `${node.localName}[${attribute}]`).not.toMatch(
          /482913|135790/,
        );
    expect(complete).toHaveBeenCalledTimes(3);
  });
});

describe('the words and the line of the sender', () => {
  it('shows the default words', async () => {
    const { text } = await mountWidget('otp-input');
    expect(text()).toContain('OTP-INPUT // VERIFY');
    expect(text()).toContain('[ CONFIRM ]');
    expect(text()).toContain('RESEND IN 0:30 · PASTE WORKS');
    expect(text()).not.toContain('Code sent to');
  });

  it('shows the line of the sender only for a `sent-to` that has text, as text and not as markup', async () => {
    const { element, root, text } = await mountWidget('otp-input', { 'sent-to': '+420 ••• •• 21' });
    expect(text()).toContain('Code sent to +420 ••• •• 21');
    element.setAttribute('sent-to', '<img src=x onerror=alert(1)>');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('img')).toBeNull();
    expect(text()).toContain('Code sent to <img src=x onerror=alert(1)>');
    element.setAttribute('sent-to', '   ');
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).not.toContain('Code sent to');
    expect(root.querySelector('.sent')).toBeNull();
  });

  it.each([
    ['top-label', 'CHECK // YOU', 'CHECK // YOU'],
    ['cta', 'GO', 'GO'],
    ['hint', 'PASTE IT', 'PASTE IT'],
    ['wait-text', 'WAIT {time}', 'WAIT 0:30'],
    ['sent-text', 'Sent: {to}', 'Sent: me'],
  ])('changes the word %s with the attribute', async (name, value, shown) => {
    const { element, text } = await mountWidget('otp-input', { 'sent-to': 'me' });
    element.setAttribute(name, value);
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain(shown);
  });

  it('names the field and the resend with the words of the page', async () => {
    const { element, root } = await mountWidget('otp-input', { resend: '0' });
    element.setAttribute('field-name', 'Code from the text message');
    element.setAttribute('resend-label', 'SEND AGAIN');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('input')?.getAttribute('aria-label')).toBe(
      'Code from the text message',
    );
    expect(root.querySelector('.foot .c-btn')?.textContent).toBe('SEND AGAIN');
    expect(root.querySelector('.foot .c-btn')?.getAttribute('title')).toBe('SEND AGAIN');
  });

  it('keeps a long text whole in its title', async () => {
    const long = 'LONG '.repeat(30);
    const { root } = await mountWidget('otp-input', { cta: long, 'sent-to': long });
    expect(root.querySelector('.cta .c-btn')?.getAttribute('title')).toBe(long);
    expect(root.querySelector('.sent')?.getAttribute('title')).toBe(`Code sent to ${long.trim()}`);
  });
});

describe('the resend (AC-02, AC-07)', () => {
  it('counts the wait down, offers the resend when it is over, and sends `resend` on a press', async () => {
    const resend = vi.fn();
    const { root } = await mountWidget('otp-input', { resend: '3' }, { resend });
    FakeObserver.all[0]?.fire(true);
    expect(foot(root)).toBe('RESEND IN 0:03 · PASTE WORKS');
    await vi.advanceTimersByTimeAsync(1000);
    expect(foot(root)).toBe('RESEND IN 0:02 · PASTE WORKS');
    await vi.advanceTimersByTimeAsync(1000);
    expect(foot(root)).toBe('RESEND IN 0:01 · PASTE WORKS');
    expect(root.querySelector('.foot .c-btn')).toBeNull();
    await vi.advanceTimersByTimeAsync(1000);
    expect(foot(root)).toBe('RESENDPASTE WORKS');
    expect(vi.getTimerCount()).toBe(0);
    (root.querySelector('.foot .c-btn') as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(resend).toHaveBeenCalledTimes(1);
    expect(resend.mock.calls[0]?.[0].detail ?? null).toBeNull();
    expect(foot(root)).toBe('RESEND IN 0:03 · PASTE WORKS');
    expect(root.querySelector('.foot .c-btn')).toBeNull();
  });

  it('returns to the field when the resend is pressed, where the next code goes', async () => {
    const { element, root } = await mountWidget('otp-input', { resend: '0' });
    document.body.focus();
    (root.querySelector('.foot .c-btn') as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(element.shadowRoot?.activeElement).toBe(root.querySelector('input'));
  });

  it('does not announce the countdown, and says the resend label once when the wait is over (AC-02)', async () => {
    const { root } = await mountWidget('otp-input', { resend: '3' });
    FakeObserver.all[0]?.fire(true);
    const status = () => root.querySelector('[role="status"]')?.textContent;
    expect(root.querySelectorAll('[aria-live], [role="alert"], [role="timer"]')).toHaveLength(0);
    expect(root.querySelectorAll('[role="status"]')).toHaveLength(1);
    for (let second = 0; second < 2; second += 1) {
      await vi.advanceTimersByTimeAsync(1000);
      expect(status()).toBe('');
    }
    await vi.advanceTimersByTimeAsync(1000);
    expect(status()).toBe('RESEND');
    (root.querySelector('.foot .c-btn') as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(status()).toBe('');
  });

  it('selects the old code on a resend, so that the new one replaces it and none is cut off', async () => {
    const complete = vi.fn();
    const { element, root } = await mountWidget('otp-input', { resend: '0' }, { complete });
    const field = await type(root, '123456');
    (root.querySelector('.foot .c-btn') as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(element.shadowRoot?.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 6]);
    await type(root, '6');
    expect(cells(root)[0]).toBe('6');
  });

  it('offers the resend at once for a wait of 0, and follows a change of `resend`', async () => {
    const { element, root } = await mountWidget('otp-input', { resend: '0' });
    expect(root.querySelector('.foot .c-btn')).not.toBeNull();
    element.setAttribute('resend', '90');
    await vi.advanceTimersByTimeAsync(0);
    expect(foot(root)).toBe('RESEND IN 1:30 · PASTE WORKS');
    for (const bad of ['', 'soon', '-5', '99999']) {
      element.setAttribute('resend', bad);
      await vi.advanceTimersByTimeAsync(0);
      expect(foot(root), bad).toBe('RESEND IN 0:30 · PASTE WORKS');
    }
  });

  it('draws nothing out of view and keeps its end: back in view it shows the time that is left (P04)', async () => {
    const { root } = await mountWidget('otp-input', { resend: '30' });
    const observer = FakeObserver.all[0] as FakeObserver;
    expect(observer.observed).toHaveLength(1);
    observer.fire(false);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(foot(root)).toBe('RESEND IN 0:30 · PASTE WORKS');
    observer.fire(true);
    expect(foot(root)).toBe('RESEND IN 0:20 · PASTE WORKS');
    expect(vi.getTimerCount()).toBe(1);
    observer.fire(false);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(foot(root)).toBe('RESEND IN 0:20 · PASTE WORKS');
    observer.fire(true);
    expect(foot(root)).toBe('RESENDPASTE WORKS');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops while the tab is hidden and goes on when it is shown', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { root } = await mountWidget('otp-input');
    FakeObserver.all[0]?.fire(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(foot(root)).toBe('RESEND IN 0:30 · PASTE WORKS');
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(foot(root)).toBe('RESEND IN 0:25 · PASTE WORKS');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('counts with no observer at all, as soon as it is on the page', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { root } = await mountWidget('otp-input', { resend: '2' });
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(root.querySelector('.foot .c-btn')).not.toBeNull();
  });

  it('shows a second that is left until the whole second is over', async () => {
    const { root } = await mountWidget('otp-input', { resend: '2' });
    FakeObserver.all[0]?.fire(true);
    await vi.advanceTimersByTimeAsync(400);
    expect(foot(root)).toBe('RESEND IN 0:02 · PASTE WORKS');
    await vi.advanceTimersByTimeAsync(600);
    expect(foot(root)).toBe('RESEND IN 0:01 · PASTE WORKS');
  });

  it('stops the timer, the observer and the listener when it is removed (AC-06)', async () => {
    const { element } = await mountWidget('otp-input');
    const observer = FakeObserver.all[0] as FakeObserver;
    observer.fire(true);
    expect(vi.getTimerCount()).toBe(1);
    const remove = vi.spyOn(document, 'removeEventListener');
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(observer.disconnected).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});

describe('a change from the page', () => {
  it('keeps the field, its focus and its code when the name or the length changes (no rebuild)', async () => {
    const { element, root } = await mountWidget('otp-input');
    const field = await type(root, '123');
    field.focus();
    element.setAttribute('field-name', 'Code');
    element.setAttribute('length', '8');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('input')).toBe(field);
    expect(root.activeElement).toBe(field);
    expect(field.getAttribute('aria-label')).toBe('Code');
    expect(cells(root)).toEqual(['1', '2', '3', '', '', '', '', '']);
  });

  it('does not send `complete` for a change of the page: a shorter `length` makes the code whole in silence', async () => {
    const complete = vi.fn();
    const { element, root } = await mountWidget('otp-input', {}, { complete });
    await type(root, '12345');
    element.setAttribute('length', '4');
    await vi.advanceTimersByTimeAsync(0);
    expect(cells(root)).toEqual(['1', '2', '3', '4']);
    expect(complete).not.toHaveBeenCalled();
    expect(root.querySelector('.cta .c-btn')?.getAttribute('aria-disabled')).toBeNull();
  });
});

describe('what a page can throw at it (W-3)', () => {
  it('stays on its default for empty, markup and number-like values, and logs nothing', async () => {
    const error = vi.spyOn(console, 'error');
    const warn = vi.spyOn(console, 'warn');
    const { element, root } = await mountWidget('otp-input');
    for (const value of [
      '',
      '<b>x</b>',
      '[1,2]',
      '{"a":1}',
      '1e9',
      '0x10',
      'NaN',
      'x'.repeat(2000),
    ])
      for (const name of ['length', 'resend', 'sent-to', 'top-label', 'cta', 'hint']) {
        element.setAttribute(name, value);
        await vi.advanceTimersByTimeAsync(0);
      }
    expect(root.querySelector('b')).toBeNull();
    expect(cells(root).length).toBeGreaterThanOrEqual(1);
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('the look of <otp-input>', () => {
  /**
   * Reads the stylesheet of the widget.
   *
   * @returns Its text.
   */
  const sheet = async () => {
    const { element } = await mountWidget('otp-input');
    return [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
  };

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-font',
    '--w-radius',
    '--w-shadow',
    '--w-control-radius',
  ])('reads %s in its stylesheet', async (name) => {
    expect(await sheet()).toContain(`var(${name}`);
  });

  it('reads --w-focus in the focus mark of the pattern', () => {
    expect(controlsCss).toContain('var(--w-focus');
  });

  it('draws the rules of the hi-tech family and the cells of the pattern', async () => {
    const rules = await sheet();
    expect(rules).toContain('repeating-linear-gradient');
    expect(rules).toContain('#0B0F0C');
    expect(rules).toContain('Chakra Petch');
    expect(rules).toContain('.c-code');
  });

  /**
   * Computes the contrast of two colours as WCAG writes it.
   *
   * @param a - The first colour, as [r, g, b] from 0 to 255.
   * @param b - The second colour.
   * @returns The ratio.
   */
  const ratio = (a: number[], b: number[]) => {
    const light = (c: number[]) => {
      const [r, g, bl] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  it('draws the border of an idle cell in the colour of the board, 33% of the accent (owner: "Совсем 1:1", D217)', () => {
    const own = source['/src/widgets/otpInput.ts'] as string;
    // happy-dom drops `color-mix`, so the rule is read from the source.
    expect(own).toContain('color-mix(in srgb, var(--w-accent, ${neon}) 33.3%, transparent)');
    expect(/\.c-code span \{[^}]*border: 1px solid #9DFF6A55/.test(own)).toBe(true);
    const ground = [0x0b, 0x0f, 0x0c];
    const green = [0x9d, 0xff, 0x6a];
    const board = green.map((v, i) =>
      Math.round(v * (0x55 / 255) + (ground[i] as number) * (1 - 0x55 / 255)),
    );
    // the pair is 2.63:1, under the 3:1 of spec 2.6 row 4; the owner chose the board colour over the limit.
    expect(ratio(board, ground)).toBeGreaterThan(2.6);
    expect(ratio(board, ground)).toBeLessThan(3);
  });

  it('blurs what lies behind the action and the active cell, and takes the shadow of the board card', async () => {
    const own = source['/src/widgets/otpInput.ts'] as string;
    const blur =
      '-webkit-backdrop-filter: blur(12px) saturate(150%); backdrop-filter: blur(12px) saturate(150%);';
    expect(own.split(blur)).toHaveLength(3);
    expect(await sheet()).toContain('#3a2a1a66');
  });

  it('draws all four brackets of the board, the one in the grip corner as drawing only (D217)', () => {
    const own = source['/src/widgets/otpInput.ts'] as string;
    expect(own).toContain('hiTechBoardFrame');
  });
});
