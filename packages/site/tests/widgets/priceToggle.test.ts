import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  definePriceToggle,
  plans,
  priceText,
  readCurrency,
  readPrice,
} from '@site/widgets/priceToggle';
import { mountWidget } from '@tests/widgets/helpers';

definePriceToggle();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('price-toggle must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const both = { monthly: '19', yearly: '190' };

/**
 * Reads the segments of the group.
 *
 * @param root - The shadow root.
 * @returns The buttons.
 */
const segments = (root: ShadowRoot) => [
  ...root.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
];

/**
 * Presses a key on the focused segment.
 *
 * @param root - The shadow root.
 * @param key - The key.
 */
const press = (root: ShadowRoot, key: string) => {
  const group = root.querySelector('[role="radiogroup"]') as HTMLElement;
  group.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};

describe('the readers', () => {
  it('reads a price as a number from 0 up, and nothing else', () => {
    expect(readPrice('19')).toBe(19);
    expect(readPrice(' 19.5 ')).toBe(19.5);
    expect(readPrice('0')).toBe(0);
    ['', '  ', 'free', '-1', 'NaN', 'Infinity', '1e12', '12 EUR'].forEach((text) =>
      expect(readPrice(text), text).toBeUndefined(),
    );
  });

  it('reads a currency as three letters, or EUR', () => {
    expect(readCurrency('usd')).toBe('USD');
    expect(readCurrency(' czk ')).toBe('CZK');
    ['', 'EURO', '€', '12', 'a b'].forEach((text) => expect(readCurrency(text), text).toBe('EUR'));
  });

  it('writes a whole price with no decimals and another with two, or the template', () => {
    expect(priceText(19, 'EUR')).toMatch(/19/);
    expect(priceText(19, 'EUR')).not.toMatch(/\./);
    expect(priceText(19.5, 'USD')).toMatch(/19\.50/);
    expect(priceText(undefined, 'EUR')).toBe('[PRICE]');
    expect(plans).toEqual(['monthly', 'yearly']);
  });
});

describe('<price-toggle>', () => {
  it('shows the template state with no price, the monthly plan chosen', async () => {
    const { root, text } = await mountWidget('price-toggle');
    expect(root.querySelector('.price')?.textContent).toBe('[PRICE]');
    expect(root.querySelector('.note')?.textContent).toBe('a month, cancel any time');
    expect(segments(root).map((s) => s.textContent)).toEqual(['Monthly', 'Yearly']);
    expect(segments(root).map((s) => s.title)).toEqual(['Monthly', 'Yearly']);
    expect(segments(root).map((s) => s.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    expect(text()).toContain('Start the trial');
    expect(text()).toContain('price-toggle');
  });

  it('shows the price of the chosen plan, in the currency', async () => {
    const { element, root } = await mountWidget('price-toggle', { ...both, currency: 'usd' });
    expect(root.querySelector('.price')?.textContent).toBe('$19');
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.price')?.textContent).toBe('$190');
    expect(root.querySelector('.note')?.textContent).toBe('a year, two months free');
    element.setAttribute('yearly', '190.5');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.price')?.textContent).toBe('$190.50');
  });

  it('is a radio group of two segments with one Tab stop and a name', async () => {
    const { root } = await mountWidget('price-toggle', both);
    const group = root.querySelector('[role="radiogroup"]');
    expect(group?.getAttribute('aria-label')).toBe('Billing period');
    expect(segments(root).map((s) => s.tabIndex)).toEqual([0, -1]);
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(segments(root).map((s) => s.tabIndex)).toEqual([-1, 0]);
  });

  it('moves and chooses with the arrows, Home and End', async () => {
    const { root } = await mountWidget('price-toggle', both);
    press(root, 'ArrowRight');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.price')?.textContent).toMatch(/190/);
    press(root, 'Home');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.price')?.textContent).toMatch(/19(?!0)/);
    press(root, 'End');
    await vi.advanceTimersByTimeAsync(0);
    expect(segments(root)[1]?.getAttribute('aria-checked')).toBe('true');
    press(root, 'ArrowLeft');
    await vi.advanceTimersByTimeAsync(0);
    expect(segments(root)[0]?.getAttribute('aria-checked')).toBe('true');
  });

  it('speaks the price politely when it changes', async () => {
    const { root } = await mountWidget('price-toggle', both);
    expect(root.querySelector('[aria-live="polite"] .price')).not.toBeNull();
  });

  it('sends `plan` with the plan and the price when the visitor chooses, and not when the page does', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget('price-toggle', both, {
      plan: (event) => seen.push(event.detail),
    });
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual([{ plan: 'yearly', price: 190 }]);
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toHaveLength(1);
    element.setAttribute('plan', 'monthly');
    await vi.advanceTimersByTimeAsync(0);
    expect(segments(root)[0]?.getAttribute('aria-checked')).toBe('true');
    expect(seen).toHaveLength(1);
    element.setAttribute('plan', 'yearly');
    await vi.advanceTimersByTimeAsync(0);
    expect(segments(root)[1]?.getAttribute('aria-checked')).toBe('true');
    expect(seen).toHaveLength(1);
    segments(root)[0]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.at(-1)).toEqual({ plan: 'monthly', price: 19 });
  });

  it('sends a null price while it shows the template', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'price-toggle',
      {},
      { plan: (event) => seen.push(event.detail) },
    );
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual([{ plan: 'yearly', price: null }]);
  });

  it('starts with a button that sends `start`', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget('price-toggle', both, {
      start: (event) => seen.push(event.detail),
    });
    const cta = root.querySelector('.cta button') as HTMLButtonElement;
    expect(cta.textContent).toBe('Start the trial');
    cta.click();
    expect(seen).toEqual([{ plan: 'monthly', price: 19 }]);
  });

  it('is a link when `href` passes the check, and `start` can cancel it', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'price-toggle',
      { ...both, href: 'https://example.com/start' },
      { start: (event) => seen.push(event.detail) },
    );
    const link = root.querySelector('.cta a') as HTMLAnchorElement;
    expect(link.href).toBe('https://example.com/start');
    const free = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(free);
    expect(free.defaultPrevented).toBe(false);
    expect(seen).toEqual([{ plan: 'monthly', price: 19 }]);
    const { root: other } = await mountWidget(
      'price-toggle',
      { ...both, href: '/start' },
      { start: (event) => event.preventDefault() },
    );
    const held = new MouseEvent('click', { bubbles: true, cancelable: true });
    (other.querySelector('.cta a') as HTMLAnchorElement).dispatchEvent(held);
    expect(held.defaultPrevented).toBe(true);
  });

  it('makes an address that is refused an unavailable button that does nothing', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'price-toggle',
      { ...both, href: 'javascript:alert(1)' },
      { start: (event) => seen.push(event.detail) },
    );
    const cta = root.querySelector('.cta button') as HTMLButtonElement;
    expect(root.querySelector('.cta a')).toBeNull();
    expect(cta.getAttribute('aria-disabled')).toBe('true');
    cta.click();
    expect(seen).toEqual([]);
  });

  it('falls back to the template or the defaults for a price, a currency or a plan that is not valid', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { root } = await mountWidget('price-toggle', {
      monthly: 'free',
      yearly: '<b>9</b>',
      currency: '???',
      plan: 'weekly',
    });
    expect(root.querySelector('.price')?.textContent).toBe('[PRICE]');
    expect(segments(root)[0]?.getAttribute('aria-checked')).toBe('true');
    segments(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.price')?.textContent).toBe('[PRICE]');
    expect(root.querySelector('b')).toBeNull();
    const { root: cash } = await mountWidget('price-toggle', { monthly: '9', currency: 'zz9' });
    expect(cash.querySelector('.price')?.textContent).toBe('€9');
    expect(log).not.toHaveBeenCalled();
  });

  it('shortens a long price and keeps the whole of it in a title', async () => {
    const { root } = await mountWidget('price-toggle', { monthly: '123456789', currency: 'CZK' });
    const price = root.querySelector('.price') as HTMLElement;
    expect(price.classList.contains('long')).toBe(true);
    expect(price.title).toBe(price.textContent);
    const { root: mid } = await mountWidget('price-toggle', {
      monthly: '1234567',
      currency: 'EUR',
    });
    expect(mid.querySelector('.price')?.classList.contains('mid')).toBe(true);
    const { root: short } = await mountWidget('price-toggle', { monthly: '19' });
    expect(short.querySelector('.price')?.className).toBe('price clamp');
  });

  it('changes the text for every word attribute, without a reload', async () => {
    const { element, root } = await mountWidget('price-toggle', both);
    const words: Record<string, () => string | null | undefined> = {
      'top-label': () => root.querySelector('.label')?.textContent,
      'group-name': () => root.querySelector('[role="radiogroup"]')?.getAttribute('aria-label'),
      'monthly-label': () => segments(root)[0]?.textContent,
      'yearly-label': () => segments(root)[1]?.textContent,
      'monthly-note': () => root.querySelector('.note')?.textContent,
      cta: () => root.querySelector('.cta .c-btn')?.textContent,
    };
    for (const [name, read] of Object.entries(words)) {
      element.setAttribute(name, `other ${name}`);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toBe(`other ${name}`);
    }
    segments(root)[1]?.click();
    element.setAttribute('yearly-note', 'other yearly-note');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.note')?.textContent).toBe('other yearly-note');
    element.setAttribute('href', 'https://example.com/');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.cta a')).not.toBeNull();
  });

  it('keeps no timer, and leaves nothing running after it is removed', async () => {
    const { element } = await mountWidget('price-toggle', both);
    expect(vi.getTimerCount()).toBe(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-on-accent',
    '--w-font',
    '--w-display',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('price-toggle');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });

  it('draws the card of the board: a lower case label of weight 500, the shadow and the sizes', async () => {
    const { element } = await mountWidget('price-toggle');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    for (const part of [
      'text-transform: none',
      'font-weight: 500',
      '#3a2a1a66',
      'padding: 26px',
      'line-height: 42px',
      'padding: 4px',
    ])
      expect(sheet, part).toContain(part);
  });
});

describe('the code of <price-toggle> (PL9)', () => {
  it('holds one pair of marks around its render function, and that function reads alone', async () => {
    const source = (await import('@site/widgets/priceToggle?raw')).default as string;
    expect(source.match(/\/\/ deck:code/g)).toHaveLength(1);
    expect(source.match(/\/\/ deck:end/g)).toHaveLength(1);
    const cut = source.slice(
      source.indexOf('// deck:code') + '// deck:code'.length,
      source.indexOf('// deck:end'),
    );
    expect(cut).toContain('({ props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
