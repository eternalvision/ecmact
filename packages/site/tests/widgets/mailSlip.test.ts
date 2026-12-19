import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineMailSlip, isAddress } from '@site/widgets/mailSlip';
import { mountWidget } from '@tests/widgets/helpers';

defineMailSlip();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const field = (root: ShadowRoot) => root.querySelector<HTMLInputElement>('input')!;
const form = (root: ShadowRoot) => root.querySelector<HTMLFormElement>('form')!;
const status = (root: ShadowRoot) => root.querySelector('[role="status"]')?.textContent;

/** Types an address and submits the form, as a visitor does. */
const subscribe = (root: ShadowRoot, address: string) => {
  const input = field(root);
  input.value = address;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const event = new Event('submit', { bubbles: true, cancelable: true });
  form(root).dispatchEvent(event);
  return event;
};

describe('mail-slip', () => {
  it('shows the letter, the field and the button, and says that it is a demo', async () => {
    const { root, text } = await mountWidget('mail-slip');
    expect(text()).toContain('One letter when a release lands');
    expect(text()).toContain('Release notes and nothing else. Leave with one click.');
    expect(text()).toContain('Subscribe');
    expect(text()).toContain('Demo only. No email is sent.');
    expect(field(root).type).toBe('email');
    expect(field(root).getAttribute('aria-label')).toBe('Email address');
  });

  it('takes its words from the attributes, and an empty one counts as the default', async () => {
    const custom = await mountWidget('mail-slip', {
      heading: 'Monthly notes',
      text: 'One mail a month.',
      button: 'Join',
    });
    expect(custom.text()).toContain('Monthly notes');
    expect(custom.text()).toContain('One mail a month.');
    expect(custom.root.querySelector('button')?.textContent).toBe('Join');
    const empty = await mountWidget('mail-slip', { heading: ' ', text: '', button: '' });
    expect(empty.text()).toContain('One letter when a release lands');
    expect(empty.root.querySelector('button')?.textContent).toBe('Subscribe');
  });

  it('sends nothing: a valid address fires one event, says so in a live region, and no request is made', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const sent: unknown[] = [];
    const { root } = await mountWidget(
      'mail-slip',
      {},
      { subscribe: (event) => sent.push(event.detail) },
    );
    const event = subscribe(root, '  ada@example.com ');
    expect(event.defaultPrevented).toBe(true);
    expect(sent).toEqual([{ email: 'ada@example.com' }]);
    expect(status(root)).toBe('Thanks. This is a demo, so nothing was sent to ada@example.com.');
    expect(field(root).getAttribute('aria-invalid')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses an address that is not valid, in text and to assistive technology, and fires nothing', async () => {
    const sent: unknown[] = [];
    const { root } = await mountWidget(
      'mail-slip',
      {},
      { subscribe: (event) => sent.push(event.detail) },
    );
    subscribe(root, 'not an address');
    expect(status(root)).toBe('Enter an address like you@example.com.');
    expect(field(root).getAttribute('aria-invalid')).toBe('true');
    expect(field(root).getAttribute('aria-describedby')).toBe(
      root.querySelector('[role="status"]')?.id,
    );
    subscribe(root, '');
    expect(status(root)).toBe('Enter an address like you@example.com.');
    expect(sent).toEqual([]);
    subscribe(root, 'ada@example.com');
    expect(field(root).getAttribute('aria-invalid')).toBeNull();
    expect(field(root).getAttribute('aria-describedby')).toBeNull();
    expect(sent).toHaveLength(1);
  });

  it('clears the message when the visitor types again', async () => {
    const { root } = await mountWidget('mail-slip');
    subscribe(root, 'x');
    expect(status(root)).not.toBe('');
    field(root).value = 'xy';
    field(root).dispatchEvent(new Event('input', { bubbles: true }));
    expect(status(root)).toBe('');
    expect(field(root).getAttribute('aria-invalid')).toBeNull();
  });

  it('judges an address by one at-sign, a name, and a host with a dot, without a space or a long text', () => {
    expect(isAddress('a@b.co')).toBe(true);
    expect(isAddress('a.b+c@sub.example.org')).toBe(true);
    ['', 'a', 'a@b', 'a@b.', '@b.co', 'a@@b.co', 'a b@c.de', `${'a'.repeat(250)}@b.co`].forEach(
      (value) => expect(isAddress(value), value).toBe(false),
    );
  });

  it('sets the words as text, never as markup', async () => {
    const { root } = await mountWidget('mail-slip', { heading: '<img src=x onerror=alert(1)>' });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('h4')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('says a repeated refusal again: the region is cleared first, so that a screen reader speaks it', async () => {
    const { root } = await mountWidget('mail-slip');
    subscribe(root, 'x');
    form(root).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(status(root)).toBe('');
    await vi.advanceTimersByTimeAsync(100);
    expect(status(root)).toBe('Enter an address like you@example.com.');
  });

  it('stops a message that is waiting when the widget is removed', async () => {
    const { element, root } = await mountWidget('mail-slip');
    subscribe(root, 'x');
    subscribe(root, 'x');
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
