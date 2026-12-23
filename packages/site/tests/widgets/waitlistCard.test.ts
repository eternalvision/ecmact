import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineWaitlistCard, readAddress, readPosition } from '@site/widgets/waitlistCard';
import { mountWidget } from '@tests/widgets/helpers';

defineWaitlistCard();

/** Replaces `fetch` and the storage with functions that fail the test (B01, B07): nothing leaves the widget. */
const noFetch = vi.fn(() => {
  throw new Error('waitlist-card must not use the network');
});
const noStorage = vi.fn(() => {
  throw new Error('waitlist-card must not use a storage');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('localStorage', new Proxy({}, { get: noStorage, set: noStorage }));
  vi.stubGlobal('sessionStorage', new Proxy({}, { get: noStorage, set: noStorage }));
  vi.stubGlobal('XMLHttpRequest', noStorage);
  vi.stubGlobal('navigator', { ...navigator, sendBeacon: noStorage });
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  expect(noStorage).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Types into the field and lets the card draw.
 *
 * @param root - The shadow root.
 * @param value - The text.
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
 * Presses the action and lets the card draw.
 *
 * @param root - The shadow root.
 */
const send = async (root: ShadowRoot) => {
  (root.querySelector('.cta .c-btn') as HTMLElement).click();
  await vi.advanceTimersByTimeAsync(0);
};

describe('the readers', () => {
  it('takes a whole address and refuses the rest', () => {
    expect(readAddress(' ada@example.com ')).toBe('ada@example.com');
    expect(readAddress('a.b+c@mail.example.co.uk')).toBe('a.b+c@mail.example.co.uk');
    [
      '',
      'ada',
      'ada@',
      '@example.com',
      'ada@example',
      'ada@example.c',
      'ada@.com',
      'ada @example.com',
      'ada@exam ple.com',
      'a@b@example.com',
      'ada@example..com',
      `${'a'.repeat(250)}@example.com`,
    ].forEach((text) => expect(readAddress(text), text).toBeUndefined());
  });

  it('reads a position as a whole number from 1 up', () => {
    expect(readPosition('42')).toBe(42);
    expect(readPosition(' 1 ')).toBe(1);
    ['', ' ', '0', '-3', '2.5', 'many', '1e12', '<b>4</b>'].forEach((text) =>
      expect(readPosition(text), text).toBeUndefined(),
    );
  });
});

describe('<waitlist-card>', () => {
  it('has a real input with a visible label, and the words of the board (AC-02)', async () => {
    const { root, text } = await mountWidget('waitlist-card');
    const field = root.querySelector('input') as HTMLInputElement;
    expect(field.type).toBe('email');
    expect(field.autocomplete).toBe('email');
    expect(field.placeholder).toBe('you@domain.com');
    const label = root.querySelector(`label[for="${field.id}"]`);
    expect(label?.textContent).toBe('EMAIL');
    expect(field.getAttribute('aria-invalid')).toBe('false');
    expect(root.querySelector('.heading')?.textContent).toBe('Join the line.');
    expect(root.querySelector('.cta .c-btn')?.textContent).toBe('GET MY SPOT →');
    expect(text()).toContain('WAITLIST');
  });

  it('refuses a value, marks the field and names the reason, tied to the field', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'waitlist-card',
      {},
      { join: (event) => seen.push(event.detail) },
    );
    const field = await type(root, 'ada@');
    await send(root);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const error = root.querySelector('.c-error') as HTMLElement;
    expect(error.textContent).toBe('ENTER A FULL EMAIL ADDRESS');
    expect(field.getAttribute('aria-describedby')).toBe(error.id);
    expect(error.getAttribute('role')).toBe('alert');
    expect(seen).toEqual([]);
    await type(root, 'ada@example.com');
    expect(field.getAttribute('aria-invalid')).toBe('false');
    expect(error.textContent).toBe('');
  });

  it('sends `join` with the address by the action and by Enter, and not twice in a row (AC-02)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'waitlist-card',
      {},
      { join: (event) => seen.push(event.detail) },
    );
    const field = await type(root, ' ada@example.com ');
    await send(root);
    expect(seen).toEqual([{ email: 'ada@example.com' }]);
    expect(root.querySelector('.line')?.textContent).toBe("YOU'RE ON THE LIST");
    await send(root);
    expect(seen).toHaveLength(1);
    await type(root, 'grace@example.com');
    expect(root.querySelector('.line')?.textContent).toBe("YOU'LL BE #[N] IN LINE");
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    expect(seen).toEqual([{ email: 'ada@example.com' }, { email: 'grace@example.com' }]);
    await type(root, 'ada@example.com');
    await send(root);
    expect(seen).toHaveLength(3);
  });

  it('does not send the same address twice in a row, also after an edit that comes back to it', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'waitlist-card',
      {},
      { join: (event) => seen.push(event.detail) },
    );
    await type(root, 'ada@example.com');
    await send(root);
    await type(root, 'ada@example.co');
    await type(root, 'ada@example.com');
    await send(root);
    expect(seen).toHaveLength(1);
    expect(root.querySelector('.line')?.textContent).toBe("YOU'RE ON THE LIST");
  });

  it('names a reason even when the page empties the error word (AC-02)', async () => {
    const { root } = await mountWidget('waitlist-card', { 'error-text': '  ' });
    await type(root, 'nope');
    await send(root);
    expect(root.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('[role="alert"]')?.textContent).not.toBe('');
  });

  it('shows the line of the board, with a number only when the page gives one (B04)', async () => {
    const { element, root } = await mountWidget('waitlist-card');
    const line = () => root.querySelector('.line')?.textContent;
    expect(line()).toBe("YOU'LL BE #[N] IN LINE");
    element.setAttribute('position', '42');
    await vi.advanceTimersByTimeAsync(0);
    expect(line()).toBe("YOU'LL BE #42 IN LINE");
    element.setAttribute('position', '1234');
    await vi.advanceTimersByTimeAsync(0);
    expect(line()).toBe("YOU'LL BE #1,234 IN LINE");
    ['0', 'soon', '<b>3</b>', ''].forEach((bad) => {
      element.setAttribute('position', bad);
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(line()).toBe("YOU'LL BE #[N] IN LINE");
    expect(root.querySelector('b')).toBeNull();
  });

  it('says it was sent on the line without a number, and only to a reader when there is one', async () => {
    const { element, root } = await mountWidget('waitlist-card');
    await type(root, 'ada@example.com');
    await send(root);
    expect(root.querySelector('.line')?.textContent).toBe("YOU'RE ON THE LIST");
    element.setAttribute('position', '7');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.line')?.textContent).toBe("YOU'LL BE #7 IN LINE");
    expect(root.querySelector('[role="status"]')?.textContent).toBe(
      "YOU'RE ON THE LIST. YOU'LL BE #7 IN LINE",
    );
  });

  it('keeps the address in the event only: nothing is stored, logged or sent (AC-05)', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { root } = await mountWidget('waitlist-card');
    await type(root, 'ada@example.com');
    await send(root);
    await type(root, 'nope');
    await send(root);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });

  it('tells a screen reader that it was sent, and nothing about the placeholder', async () => {
    const { element, root } = await mountWidget('waitlist-card');
    const status = () => root.querySelector('[role="status"]')?.textContent;
    expect(root.querySelector('[aria-live="polite"]')).toBeNull();
    expect(status()).toBe('');
    await type(root, 'ada@example.com');
    await send(root);
    expect(status()).toBe("YOU'RE ON THE LIST");
    element.setAttribute('position', '7');
    await vi.advanceTimersByTimeAsync(0);
    expect(status()).toBe("YOU'RE ON THE LIST. YOU'LL BE #7 IN LINE");
    await type(root, 'grace@example.com');
    expect(status()).toBe('');
  });

  it('writes the general form with the placeholder of a position with plural forms', async () => {
    const { root } = await mountWidget('waitlist-card', {
      'position-text': '{n} person ahead|{n} people ahead',
    });
    expect(root.querySelector('.line')?.textContent).toBe('[N] people ahead');
  });

  it('shows a long heading cut at two lines with the whole of it in its title (AC-07)', async () => {
    const long = 'Join the line and be the first one to know about everything '.repeat(4);
    const { root } = await mountWidget('waitlist-card', { heading: long });
    const heading = root.querySelector('.heading') as HTMLElement;
    expect(heading.classList.contains('clamp')).toBe(true);
    expect(heading.title).toBe(long);
    expect(root.querySelector('b')).toBeNull();
  });

  it('changes the text for every word attribute, without a reload (W-2)', async () => {
    const { element, root } = await mountWidget('waitlist-card');
    const field = () => root.querySelector('input') as HTMLInputElement;
    const words: Record<string, () => string | null | undefined> = {
      'top-label': () => root.querySelector('.label')?.textContent,
      heading: () => root.querySelector('.heading')?.textContent,
      'field-label': () => root.querySelector('label')?.textContent,
      placeholder: () => field().placeholder,
      cta: () => root.querySelector('.cta .c-btn')?.textContent,
    };
    for (const [name, read] of Object.entries(words)) {
      element.setAttribute(name, `other ${name}`);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toBe(`other ${name}`);
    }
    element.setAttribute('error-text', 'other error-text');
    element.setAttribute('done-text', 'other done-text');
    element.setAttribute('position-text', 'other {n}');
    element.setAttribute('position', '7');
    await type(root, 'nope');
    await send(root);
    expect(root.querySelector('.c-error')?.textContent).toBe('other error-text');
    await type(root, 'ada@example.com');
    await send(root);
    expect(root.querySelector('.line')?.textContent).toBe('other 7');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('other done-text. other 7');
  });

  it('keeps no timer and nothing after it is removed', async () => {
    const { element } = await mountWidget('waitlist-card');
    expect(vi.getTimerCount()).toBe(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-font',
    '--w-display',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('waitlist-card');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });
});
