import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { codeLength, definePinPad, readCode } from '@site/widgets/pinPad';
import { mountWidget } from '@tests/widgets/helpers';

definePinPad();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const key = (root: ShadowRoot, name: string) =>
  [...root.querySelectorAll<HTMLButtonElement>('.k')].find(
    (button) => button.textContent === name || button.getAttribute('aria-label') === name,
  )!;
const press = async (root: ShadowRoot, ...names: string[]) => {
  names.forEach((name) => key(root, name).click());
  await vi.advanceTimersByTimeAsync(0);
};
const filled = (root: ShadowRoot) => root.querySelectorAll('.wells i.f').length;

describe('pin-pad', () => {
  it('starts with empty wells, the next one marked, and twelve keys', async () => {
    const { root, text } = await mountWidget('pin-pad');
    expect(text()).toContain('Enter the code');
    expect(text()).toContain('0 of 4');
    expect(text()).toContain('Demo only. Nothing is stored.');
    expect(root.querySelectorAll('.k')).toHaveLength(12);
    expect(root.querySelectorAll('.wells i')).toHaveLength(codeLength);
    expect(root.querySelector('.wells i.next')).not.toBeNull();
    expect(root.querySelector('.wells')?.getAttribute('aria-label')).toBe('0 of 4 digits entered');
  });

  it('fills a well for each digit, never beyond four, and takes digits back', async () => {
    const { root, text } = await mountWidget('pin-pad');
    await press(root, '1', '2');
    expect(filled(root)).toBe(2);
    expect(text()).toContain('2 of 4');
    expect(root.querySelector('.wells')?.getAttribute('aria-label')).toBe('2 of 4 digits entered');
    await press(root, '3', '4', '5');
    expect(filled(root)).toBe(4);
    expect(root.querySelector('.wells i.next')).toBeNull();
    await press(root, 'Delete the last digit', 'Delete the last digit');
    expect(filled(root)).toBe(2);
  });

  it('accepts the right code, says so, and tells the page without the digits', async () => {
    const seen: unknown[] = [];
    const { root, text } = await mountWidget(
      'pin-pad',
      {},
      { check: (event) => seen.push(event.detail) },
    );
    await press(root, '2', '5', '8', '0', 'Enter the code');
    expect(text()).toContain('Code accepted.');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Code accepted.');
    expect(seen).toEqual([{ correct: true }]);
  });

  it('answers a wrong code in text and to assistive technology, and clears the wells', async () => {
    const seen: unknown[] = [];
    const { root, text } = await mountWidget(
      'pin-pad',
      {},
      { check: (event) => seen.push(event.detail) },
    );
    await press(root, '1', '1', '1', '1', 'Enter the code');
    expect(text()).toContain('Wrong code, try again.');
    expect(root.querySelector('.note.bad')).not.toBeNull();
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Wrong code, try again.');
    expect(filled(root)).toBe(0);
    expect(seen).toEqual([{ correct: false }]);
    await press(root, '1', '1', '1', '1', 'Enter the code');
    await vi.advanceTimersByTimeAsync(100);
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Wrong code, try again.');
  });

  it('asks for four digits when fewer are typed, and the message goes when a digit is added', async () => {
    const seen: unknown[] = [];
    const { root, text } = await mountWidget(
      'pin-pad',
      {},
      { check: (event) => seen.push(event.detail) },
    );
    await press(root, '1', 'Enter the code');
    expect(text()).toContain('Enter 4 digits first.');
    expect(seen).toEqual([]);
    await press(root, '2');
    expect(text()).toContain('Demo only. Nothing is stored.');
    await press(root, 'Delete the last digit');
    expect(text()).toContain('Demo only.');
  });

  it('works from the keyboard: digits, Backspace and Enter', async () => {
    const seen: unknown[] = [];
    const { root, text } = await mountWidget(
      'pin-pad',
      { code: '1234' },
      { check: (event) => seen.push(event.detail) },
    );
    const box = root.querySelector('.pad-box')!;
    const send = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      box.dispatchEvent(event);
      return event;
    };
    '1234'.split('').forEach((digit) => expect(send({ key: digit }).defaultPrevented).toBe(true));
    send({ key: 'Backspace' });
    send({ key: '4' });
    const digitKey = key(root, '4');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    digitKey.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    expect(send({ key: 'Enter' }).defaultPrevented).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('Code accepted.');
    expect(seen).toEqual([{ correct: true }]);
    expect(send({ key: 'a' }).defaultPrevented).toBe(false);
    expect(send({ key: '5', ctrlKey: true }).defaultPrevented).toBe(false);
  });

  it('leaves Enter on the check and delete keys to the keys themselves', async () => {
    const { root } = await mountWidget('pin-pad');
    ['Enter the code', 'Delete the last digit'].forEach((name) => {
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      key(root, name).dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    });
  });

  it('reads the code and the heading from attributes, with a fallback for a bad one', async () => {
    const { element, root, text } = await mountWidget('pin-pad', { code: '12', heading: 'Locker' });
    expect(text()).toContain('Locker');
    await press(root, '2', '5', '8', '0', 'Enter the code');
    expect(text()).toContain('Code accepted.');
    await press(root, ...Array<string>(4).fill('Delete the last digit'));
    element.setAttribute('code', ' 9999 ');
    element.setAttribute('heading', '');
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('Enter the code');
    await press(root, '9', '9', '9', '9', 'Enter the code');
    expect(text()).toContain('Code accepted.');
  });
});

describe('readCode', () => {
  it('takes exactly four digits', () => {
    expect(readCode('1234', 'x')).toBe('1234');
    expect(readCode('12345', 'x')).toBe('x');
    expect(readCode('12a4', 'x')).toBe('x');
  });
});
