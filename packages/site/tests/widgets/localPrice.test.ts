import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defineLocalPrice,
  offered,
  parseRate,
  readCurrency,
  regionCurrency,
  regionOf,
  targetOf,
} from '@site/widgets/localPrice';
import { origins, requestLimitMs } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, answerOnce, hang, settle, stubNear } from '@tests/widgets/network';

defineLocalPrice();

/**
 * Makes the answer of the service.
 *
 * @param base - The base currency.
 * @param to - The currency of the rate.
 * @param rate - The rate.
 * @param date - The day.
 * @returns The answer.
 */
const answer = (base: string, to: string, rate: number, date = '2026-12-21') => ({
  amount: 1,
  base,
  date,
  rates: { [to]: rate },
});

/**
 * Sets the language of the browser for a test.
 *
 * @param tag - The language tag.
 */
const browserLanguage = (tag: string) => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(tag);
};

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
  browserLanguage('cs-CZ');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.lang = '';
});

const retry = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.again .c-btn');
const caption = (root: ShadowRoot) =>
  root.querySelector('.caption')?.textContent?.replace(/\s/g, ' ');
const price = (root: ShadowRoot) => root.querySelector('.price')?.textContent;
const spoken = (root: ShadowRoot) => root.querySelector('[role="status"]')?.textContent;

describe('the currency of the line (AC-04, N05)', () => {
  it('names the currencies that the service offers, and a region for each of them', () => {
    expect(offered).toHaveLength(30);
    expect(new Set(offered).size).toBe(30);
    expect(new Set(Object.values(regionCurrency))).toEqual(new Set(offered));
    Object.keys(regionCurrency).forEach((region) => expect(region).toMatch(/^[A-Z]{2}$/));
  });

  it.each([
    ['cs-CZ', 'CZK'],
    ['en-US', 'USD'],
    ['de-DE', 'EUR'],
    ['pt-BR', 'BRL'],
    ['en-GB', 'GBP'],
    ['zh-Hans-CN', 'CNY'],
  ])('takes the region of %s as %s', (tag, currency) => expect(regionOf(tag)).toBe(currency));

  it.each(['en', 'cs', 'ru', '', 'x', 'en-UA', 'ru-RU', 'not a tag', 'en-ZZ'])(
    'finds no currency for the tag %j, so the line is not shown',
    (tag) => expect(regionOf(tag)).toBeUndefined(),
  );

  it('chooses `to` when the service offers it, and otherwise the region', () => {
    expect(targetOf('EUR', 'usd', 'cs-CZ')).toBe('USD');
    expect(targetOf('EUR', ' GBP ', 'en')).toBe('GBP');
    expect(targetOf('EUR', '', 'cs-CZ')).toBe('CZK');
  });

  it('gives no line for the same currency, an unknown or unoffered one, and a missing region', () => {
    expect(targetOf('EUR', 'eur', 'cs-CZ')).toBeUndefined();
    expect(targetOf('CZK', '', 'cs-CZ')).toBeUndefined();
    expect(targetOf('EUR', 'XYZ', 'cs-CZ')).toBeUndefined();
    expect(targetOf('EUR', 'UAH', 'cs-CZ')).toBeUndefined();
    expect(targetOf('EUR', '', 'en')).toBeUndefined();
    expect(targetOf('EUR', '', 'ru-RU')).toBeUndefined();
    expect(targetOf('XYZ', 'USD', 'en')).toBeUndefined();
  });

  it('reads `currency` as a code the service offers and anything else as EUR', () => {
    expect(readCurrency('usd')).toBe('USD');
    expect(readCurrency(' czk ')).toBe('CZK');
    ['', 'dollars', '€', 'EUR/../x', 'EU'].forEach((value) =>
      expect(readCurrency(value)).toBe('EUR'),
    );
    expect(readCurrency('uah')).toBe('UAH');
  });

  it('shows a price in a currency the service does not offer as it was given, asks nothing and shows no line', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5));
    const { root } = await mountWidget('local-price', { amount: '500', currency: 'UAH' });
    NearObserver.say(true);
    await settle();
    expect(price(root)).toContain('UAH');
    expect(price(root)).not.toContain('€');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(caption(root)).toBeUndefined();
  });

  it('writes the decimals the currency has, and no negative zero', async () => {
    const yen = await mountWidget('local-price', { amount: '0.5', currency: 'JPY' });
    expect(price(yen.root)).not.toContain('.');
    document.body.replaceChildren();
    stubNear();
    const zero = await mountWidget('local-price', { amount: '-0' });
    expect(price(zero.root)).not.toContain('-');
  });

  it('keeps the live rate when a value is written another way, and asks nothing again', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5), 429);
    const { element, root } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    element.setAttribute('currency', 'eur');
    element.setAttribute('to', 'CZK');
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(caption(root)).toBe('≈ CZK 588 where you are');
  });

  it('keeps the focus on the price when the retry is pressed', async () => {
    answerOnce(429, 429);
    const { root } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    retry(root)!.click();
    await settle();
    const big = root.querySelector<HTMLElement>('.price')!;
    expect(big.getAttribute('tabindex')).toBe('-1');
    expect(root.activeElement).toBe(big);
    big.dispatchEvent(new FocusEvent('blur'));
    expect(big.hasAttribute('tabindex')).toBe(false);
  });
});

describe('reading the answer (AC-03, N05)', () => {
  it('keeps the rate and its day, and nothing else', () => {
    expect(parseRate(answer('EUR', 'CZK', 24.4), 'EUR', 'CZK')).toEqual({
      rate: 24.4,
      date: '2026-12-21',
    });
  });

  it.each([
    ['another base', answer('USD', 'CZK', 24)],
    ['another currency', answer('EUR', 'USD', 1)],
    ['no rates', { base: 'EUR', date: '2026-12-21' }],
    ['rates that are text', { base: 'EUR', date: '2026-12-21', rates: 'x' }],
    ['a rate that is text', answer('EUR', 'CZK', '24' as unknown as number)],
    ['a rate of 0', answer('EUR', 'CZK', 0)],
    ['a negative rate', answer('EUR', 'CZK', -2)],
    ['an infinite rate', answer('EUR', 'CZK', Infinity)],
    ['a day that is not a date', answer('EUR', 'CZK', 24, 'yesterday')],
    ['a day that is no day', answer('EUR', 'CZK', 24, '2026-13-45')],
    ['a day that is a number', { ...answer('EUR', 'CZK', 24), date: 20261221 }],
    ['an inherited name for the currency', { base: 'EUR', date: '2026-12-21', rates: {} }],
    ['null', null],
    ['text', 'x'],
  ])('does not take %s', (_name, raw) => expect(parseRate(raw, 'EUR', 'CZK')).toBeUndefined());

  it('does not take an inherited property as a rate', () => {
    expect(
      parseRate({ base: 'EUR', date: '2026-12-21', rates: {} }, 'EUR', 'constructor'),
    ).toBeUndefined();
  });
});

describe('the price (AC-03, N04)', () => {
  it('shows the price it was given from the first frame, with no converted line', async () => {
    answerOnce(hang);
    const { root, text } = await mountWidget('local-price', { amount: '24', currency: 'EUR' });
    expect(price(root)).toBe('€24');
    expect(caption(root)).toBeUndefined();
    expect(text()).not.toContain('≈');
    expect(text()).toContain('local-price');
    NearObserver.say(true);
    await settle();
    expect(price(root)).toBe('€24');
    expect(caption(root)).toBeUndefined();
  });

  it('shows the template price without attributes: 24 euros', async () => {
    const { root } = await mountWidget('local-price');
    expect(price(root)).toBe('€24');
  });

  it.each([
    ['', '€24'],
    ['abc', '€24'],
    ['-5', '€24'],
    ['Infinity', '€24'],
    ['0', '€0'],
    ['12.5', '€12.50'],
    ['1000', '€1,000'],
  ])('reads amount %j as %s', async (amount, shown) => {
    const { root } = await mountWidget('local-price', { amount });
    expect(price(root)).toBe(shown);
  });

  it('writes a long amount whole in its title and in a smaller size', async () => {
    const { root } = await mountWidget('local-price', { amount: '123456789012', currency: 'CZK' });
    const big = root.querySelector('.price')!;
    expect(big.classList.contains('long')).toBe(true);
    expect(big.getAttribute('title')).toBe(big.textContent);
    expect(big.classList.contains('clamp')).toBe(true);
    expect(big.textContent!.length).toBeGreaterThan(10);
  });

  it('caps the amount so that no result passes what a number can hold', async () => {
    const { root } = await mountWidget('local-price', { amount: '1e300' });
    expect(price(root)).toContain('1,000,000,000,000');
  });

  it('sizes a price of a medium length', async () => {
    const { root } = await mountWidget('local-price', { amount: '1234.5' });
    expect(root.querySelector('.price')?.classList.contains('mid')).toBe(true);
  });

  it('follows a change of the attributes without a reload', async () => {
    const { element, root } = await mountWidget('local-price');
    element.setAttribute('currency', 'usd');
    element.setAttribute('amount', '9');
    element.setAttribute('top-label', 'PRICE');
    await settle();
    expect(price(root)).toBe('$9');
    expect(root.querySelector('.label')?.textContent).toBe('PRICE');
  });
});

describe('the converted line (AC-03, AC-05)', () => {
  it('asks for the rate of the region, adds the line with the day of the rate and sends convert', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5));
    const events: unknown[] = [];
    const { root, text } = await mountWidget(
      'local-price',
      { amount: '24', currency: 'EUR' },
      { convert: (event) => events.push(event.detail) },
    );
    NearObserver.say(true);
    await settle();
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      `${origins.rates}/v1/latest?base=EUR&symbols=CZK`,
    );
    expect(caption(root)).toBe('≈ CZK 588 where you are');
    expect(text()).toContain('rate of the day, cached');
    expect(text()).toContain('Dec 21, 2026');
    expect(spoken(root)).toBe('Rate of Dec 21, 2026: 1 EUR is 24.5 CZK');
    expect(events).toEqual([
      { from: 'EUR', to: 'CZK', amount: 24, result: 588, rate: 24.5, date: '2026-12-21' },
    ]);
  });

  it('asks with no credentials, no referrer, no redirect and no key, and once per view', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5));
    await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    NearObserver.say(false);
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      mode: 'cors',
    });
    expect(fetchMock.mock.calls[0]![1]?.headers).toBeUndefined();
  });

  it('asks only when the widget is near the window and the tab is visible', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5));
    await mountWidget('local-price');
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    NearObserver.say(true);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses `to` before the region, and the base from `currency`', async () => {
    const fetchMock = answerOnce(answer('USD', 'JPY', 150.25));
    const { root } = await mountWidget('local-price', { amount: '10', currency: 'usd', to: 'jpy' });
    NearObserver.say(true);
    await settle();
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      `${origins.rates}/v1/latest?base=USD&symbols=JPY`,
    );
    expect(caption(root)).toContain('1,503');
  });

  it('writes a small result with two decimals', async () => {
    answerOnce(answer('CZK', 'EUR', 0.04));
    const { root } = await mountWidget('local-price', {
      amount: '100',
      currency: 'CZK',
      to: 'EUR',
    });
    NearObserver.say(true);
    await settle();
    expect(caption(root)).toBe('≈ €4.00 where you are');
  });

  it('sends convert again when the amount changes, and not twice for the same result', async () => {
    answerOnce(answer('EUR', 'CZK', 25));
    const events: { amount: number; result: number }[] = [];
    const { element } = await mountWidget(
      'local-price',
      { amount: '2' },
      { convert: (event) => events.push(event.detail) },
    );
    NearObserver.say(true);
    await settle();
    element.setAttribute('amount', '4');
    await settle();
    element.setAttribute('top-label', 'x');
    await settle();
    expect(events.map((e) => [e.amount, e.result])).toEqual([
      [2, 50],
      [4, 100],
    ]);
  });

  it('writes the words of the host page and the language of the page', async () => {
    document.documentElement.lang = 'ru';
    answerOnce(answer('EUR', 'CZK', 24.5));
    const { root } = await mountWidget('local-price', {
      'local-text': 'около {price} у вас',
      note: 'курс дня',
      'rate-name': 'Курс на {date}: 1 {from} = {rate} {to}',
    });
    NearObserver.say(true);
    await settle();
    expect(caption(root)).toMatch(/^около .* у вас$/);
    expect(root.querySelector('.note')?.textContent).toMatch(/^курс дня · .*2026/);
    expect(spoken(root)).toMatch(/^Курс на .*: 1 EUR = 24.5 CZK$/);
  });

  it('falls back to the written date for a language the browser rejects', async () => {
    document.documentElement.lang = 'not a language tag';
    answerOnce(answer('EUR', 'CZK', 24.5));
    const { root } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('.note')?.textContent).toBe('rate of the day, cached · 2026-12-21');
  });
});

describe('no line, no request (AC-04, N05)', () => {
  it.each([
    ['no region in the language of the browser', 'en', {}],
    ['a region that is not in the table', 'ru-RU', {}],
    ['the same currency as the price', 'cs-CZ', { currency: 'CZK' }],
    ['a currency that the service does not offer in `to`', 'cs-CZ', { to: 'UAH' }],
    ['a `to` that is not a code', 'cs-CZ', { to: '../x' }],
  ])('shows only the price with %s', async (_name, language, attributes) => {
    browserLanguage(language);
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24));
    const { root } = await mountWidget('local-price', attributes);
    NearObserver.say(true);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(caption(root)).toBeUndefined();
    expect(retry(root)).toBeNull();
    expect(spoken(root)).toBe('');
  });

  it('drops the line and asks again when `to` changes to another currency', async () => {
    const fetchMock = answerOnce(answer('EUR', 'CZK', 24.5), answer('EUR', 'USD', 1.1));
    const { element, root } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(caption(root)).toContain('CZK');
    NearObserver.say(false);
    element.setAttribute('to', 'USD');
    await settle();
    expect(caption(root)).toBeUndefined();
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(caption(root)).toBe('≈ $26.40 where you are');
    NearObserver.say(false);
    element.setAttribute('to', 'EUR');
    await settle();
    expect(caption(root)).toBeUndefined();
  });
});

describe('a result that is not a number', () => {
  it('shows no line and sends no event when the rate is so large that the result overflows', async () => {
    answerOnce(answer('EUR', 'CZK', 1e308));
    const events: unknown[] = [];
    const { root } = await mountWidget(
      'local-price',
      { amount: '1000000000000' },
      { convert: (event) => events.push(event.detail) },
    );
    NearObserver.say(true);
    await settle();
    expect(caption(root)).toBeUndefined();
    expect(events).toEqual([]);
  });
});

describe('failures (AC-06, N06)', () => {
  it.each([
    ['an error status', 500],
    ['403', 403],
    ['404 of a currency that is gone', 404],
    ['429', 429],
    ['another shape', { error: 'x' }],
    ['another base', answer('USD', 'CZK', 24)],
    ['a rate that is not a number', answer('EUR', 'CZK', 'x' as unknown as number)],
  ])('keeps the price with one line and a retry after %s', async (_n, reply) => {
    const fetchMock = answerOnce(reply, answer('EUR', 'CZK', 24.5));
    const { root, text } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(price(root)).toBe('€24');
    expect(caption(root)).toBe('Live data is unavailable');
    expect(spoken(root)).toBe('Live data is unavailable');
    expect(text()).not.toContain('Sample data');
    expect(retry(root)!.textContent).toBe('Try again');
    vi.advanceTimersByTime(60_000);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    retry(root)!.click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(caption(root)).toBe('≈ CZK 588 where you are');
    expect(retry(root)).toBeNull();
  });

  it('keeps the price when the policy of the page refuses the request, and when it takes too long', async () => {
    answerOnce(() => Promise.reject(new TypeError('blocked')));
    const first = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(caption(first.root)).toBe('Live data is unavailable');
    document.body.replaceChildren();
    stubNear();
    answerOnce(hang);
    const second = await mountWidget('local-price');
    NearObserver.say(true);
    await vi.advanceTimersByTimeAsync(requestLimitMs + 10);
    expect(caption(second.root)).toBe('Live data is unavailable');
    expect(price(second.root)).toBe('€24');
  });

  it('says its unavailable line in the words of the host page and in Russian', async () => {
    document.documentElement.lang = 'ru';
    answerOnce(500);
    const { element, root } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(caption(root)).toBe('Живые данные недоступны');
    expect(retry(root)!.textContent).toBe('Повторить');
    element.setAttribute('unavailable-text', 'нет связи');
    element.setAttribute('retry-label', 'ещё раз');
    await settle();
    expect(caption(root)).toBe('нет связи');
    expect(retry(root)!.textContent).toBe('ещё раз');
  });
});

describe('leaving the page (AC-05)', () => {
  it('aborts the request when the widget leaves the window, and when it is removed', async () => {
    let signal: AbortSignal | null | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        signal = init?.signal;
        return new Promise<Response>(() => {});
      }),
    );
    const { element } = await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(signal?.aborted).toBe(false);
    NearObserver.say(false);
    await settle();
    expect(signal?.aborted).toBe(true);
    NearObserver.say(true);
    await settle();
    element.remove();
    await settle();
    expect(signal?.aborted).toBe(true);
  });

  it('keeps nothing of an answer in a storage or a cookie', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem');
    answerOnce(answer('EUR', 'CZK', 24.5));
    await mountWidget('local-price');
    NearObserver.say(true);
    await settle();
    expect(set).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
