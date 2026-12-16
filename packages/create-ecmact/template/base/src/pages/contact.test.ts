import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setup } from '../setup';
import { Contact } from './contact';

/**
 * Types into a control the way a user does: sets the value and fires `input`.
 *
 * @param control - The control.
 * @param value - What the user entered.
 */
const type = (control: HTMLInputElement | HTMLTextAreaElement | null, value: string) => {
  control!.value = value;
  control!.dispatchEvent(new Event('input', { bubbles: true }));
};

let page: HTMLElement;

beforeEach(() => {
  setup();
  page = Contact();
  document.body.append(page);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('the contact page', () => {
  it('is invalid while the fields are empty or the email is not an address', () => {
    const form = page.querySelector('form')!;
    expect(form.checkValidity()).toBe(false);

    type(page.querySelector('[name=name]'), 'Ada');
    type(page.querySelector('[name=email]'), 'not an address');
    type(page.querySelector('[name=message]'), 'Hello');
    expect(page.querySelector<HTMLInputElement>('[name=email]')!.checkValidity()).toBe(false);
    expect(form.checkValidity()).toBe(false);

    form.requestSubmit();
    expect(page.querySelector('form')).toBe(form);
    expect(page.querySelector('[role=status]')).toBeNull();
  });

  it('replaces the form with the entered values after a valid submit', () => {
    type(page.querySelector('[name=name]'), 'Ada');
    type(page.querySelector('[name=email]'), 'ada@example.com');
    type(page.querySelector('[name=message]'), 'Hello');
    const form = page.querySelector('form')!;
    expect(form.checkValidity()).toBe(true);

    form.requestSubmit();
    expect(page.querySelector('form')).toBeNull();
    const result = page.querySelector('[role=status]')!;
    expect(result.textContent).toContain('Ada');
    expect(result.textContent).toContain('ada@example.com');
    expect(result.textContent).toContain('Hello');
  });

  it('brings back an empty form on "Write another message"', () => {
    type(page.querySelector('[name=name]'), 'Ada');
    type(page.querySelector('[name=email]'), 'ada@example.com');
    type(page.querySelector('[name=message]'), 'Hello');
    page.querySelector('form')!.requestSubmit();

    page.querySelector<HTMLButtonElement>('[role=status] button')!.click();
    expect(page.querySelector('[role=status]')).toBeNull();
    expect(page.querySelector<HTMLInputElement>('[name=name]')!.value).toBe('');
    expect(page.querySelector('form')!.checkValidity()).toBe(false);
  });
});
