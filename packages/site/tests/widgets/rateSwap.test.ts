import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineRateSwap, readAmount, readCurrency, sampleRates } from '@site/widgets/rateSwap';
import { mountWidget } from '@tests/widgets/helpers';

defineRateSwap();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const field = (root: ShadowRoot) => root.querySelector<HTMLInputElement>('.amt')!;
const sum = (root: ShadowRoot) => root.querySelector('.sum')!;
const currencies = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('.cur')];
const swapButton = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.flip')!;
const type = async (root: ShadowRoot, value: string) => {
  field(root).value = value;
  field(root).dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(0);
};

describe('rate-swap', () => {
  it('converts the default amount from euro to koruna at a sample rate, and says so', async () => {
    const { root, text } = await mountWidget('rate-swap');
    expect(field(root).value).toBe('100');
    expect(sum(root).textContent).toBe('2,430.00');
    expect(sum(root).getAttribute('aria-label')).toBe('2,430.00 CZK');
    expect(text()).toContain('1 EUR is 24.30 CZK, a sample rate');
    expect(sampleRates.CZK).toBe(24.3);
  });

  it('rolls the digits in one by one and keeps the marks plain', async () => {
    const { root } = await mountWidget('rate-swap');
    const digits = [...root.querySelectorAll<HTMLElement>('.sum .d')];
    expect(digits.map((digit) => digit.textContent).join('')).toBe('243000');
    expect(digits[1]!.style.getPropertyValue('--i')).toBe('2');
    expect(root.querySelectorAll('.sum .p')).toHaveLength(2);
  });

  it('follows the amount that is typed, with a comma as a point and spaces ignored', async () => {
    const { root } = await mountWidget('rate-swap');
    await type(root, '1 000,5');
    expect(sum(root).textContent).toBe('24,312.15');
  });

  it('shrinks a long result so that it fits the box, and keeps the full size for a short one', async () => {
    const { root } = await mountWidget('rate-swap');
    const size = () => (sum(root) as HTMLElement).style.getPropertyValue('--fs');
    expect(size()).toBe('42px');
    await type(root, '999999999');
    expect(sum(root).textContent).toBe('24,299,999,975.70');
    expect(size()).toBe('28px');
  });

  it('keeps what the visitor chose when another attribute changes', async () => {
    const { element, root } = await mountWidget('rate-swap');
    currencies(root)[0]!.click();
    await vi.advanceTimersByTimeAsync(0);
    element.setAttribute('amount', '7');
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).value).toBe('7');
    expect(currencies(root)[0]!.textContent).toBe('$USD');
  });

  it('answers an amount that is not a number in text and to assistive technology', async () => {
    const { root, text } = await mountWidget('rate-swap');
    for (const bad of ['abc', '', '-5', '1e5', '12.3.4', '99999999999']) {
      await type(root, bad);
      expect(text(), bad).toContain('Enter the amount as a number');
      expect(sum(root).textContent).toBe('-');
      expect(sum(root).getAttribute('aria-label')).toBe('No result');
      expect(root.querySelector('[role="alert"]')).not.toBeNull();
      expect(field(root).getAttribute('aria-invalid')).toBe('true');
    }
    await type(root, '2');
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(field(root).getAttribute('aria-invalid')).toBe('false');
  });

  it('swaps the two currencies and tells the page', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'rate-swap',
      {},
      { convert: (event) => seen.push(event.detail) },
    );
    swapButton(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(currencies(root).map((button) => button.textContent)).toEqual(['KčCZK', '€EUR']);
    expect(sum(root).textContent).toBe('4.12');
    expect(seen).toEqual([
      { from: 'CZK', to: 'EUR', amount: 100, result: 100 / 24.3, rate: 1 / 24.3 },
    ]);
  });

  it('steps a currency to the next of the list on a press, wrapping round', async () => {
    const { root } = await mountWidget('rate-swap', { from: 'CHF', to: 'EUR' });
    currencies(root)[0]!.click();
    currencies(root)[1]!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(currencies(root).map((button) => button.textContent)).toEqual(['€EUR', '$USD']);
    expect(currencies(root)[1]!.getAttribute('aria-label')).toBe(
      'Currency to receive: US dollar, press to change',
    );
  });

  it('says what the visitor typed with null for an amount that is no number', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'rate-swap',
      {},
      { convert: (event) => seen.push(event.detail) },
    );
    await type(root, 'x');
    expect(seen).toEqual([{ from: 'EUR', to: 'CZK', amount: null, result: null, rate: 24.3 }]);
  });

  it('reads its attributes, and falls back for a missing, empty or malformed one', async () => {
    const { element, root } = await mountWidget('rate-swap', {
      amount: '5,5',
      from: 'usd',
      to: 'gbp',
    });
    expect(field(root).value).toBe('5,5');
    expect(currencies(root).map((button) => button.textContent)).toEqual(['$USD', '£GBP']);
    element.setAttribute('amount', 'oops');
    element.setAttribute('from', 'XXX');
    element.setAttribute('to', '');
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).value).toBe('100');
    expect(currencies(root).map((button) => button.textContent)).toEqual(['€EUR', 'KčCZK']);
  });

  it('is built from controls with names, a labelled field and a result tied to it', async () => {
    const { root } = await mountWidget('rate-swap');
    expect(root.querySelector('label')?.getAttribute('for')).toBe(field(root).id);
    expect(field(root).hasAttribute('aria-label')).toBe(false);
    expect(swapButton(root).getAttribute('aria-label')).toBe('Swap currencies');
    expect(swapButton(root).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(currencies(root)[0]!.getAttribute('aria-label')).toBe(
      'Currency to send: euro, press to change',
    );
    expect(root.querySelector('output')?.getAttribute('for')).toBe('amount');
  });

  it('contacts no service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await mountWidget('rate-swap');
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('readCurrency and readAmount', () => {
  it('accept the known codes in any case and refuse the rest', () => {
    expect(readCurrency(' pln ', 'EUR')).toBe('PLN');
    expect(readCurrency('JPY', 'EUR')).toBe('EUR');
    expect(readAmount('1.')).toBe(1);
    expect(readAmount('.5')).toBe(0.5);
    expect(readAmount('1e3')).toBeUndefined();
    expect(readAmount('1,000')).toBe(1000);
    expect(readAmount('1,234,567.5')).toBe(1234567.5);
    expect(readAmount('1,5')).toBe(1.5);
    expect(readAmount('1,2345')).toBe(1.2345);
  });
});
