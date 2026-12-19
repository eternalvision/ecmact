import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defineMarketChart,
  parseCandles,
  plot,
  readProduct,
  readRange,
  sampleSeries,
} from '@site/widgets/marketChart';
import { origins, requestLimitMs } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, answerOnce, hang, settle, stubNear } from '@tests/widgets/network';

defineMarketChart();

/**
 * Makes the rows that Coinbase answers: newest first, `[time, low, high, open, close, volume]`.
 *
 * @param count - How many rows.
 * @param close - The close of the newest row.
 * @returns The rows.
 */
const candles = (count: number, close = 100000) =>
  Array.from({ length: count }, (_, i) => [1_700_000_000 - i * 900, 1, 2, 3, close - i, 5]);

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.lang = '';
});

const tabs = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('.range button')];
const retry = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.retry');

describe('market-chart reading attributes', () => {
  it('takes a pair of codes as the product and anything else as BTC-USD', () => {
    expect(readProduct('eth-eur')).toBe('ETH-EUR');
    expect(readProduct('')).toBe('BTC-USD');
    expect(readProduct('BTC-USD/../../x')).toBe('BTC-USD');
    expect(readProduct('BTC')).toBe('BTC-USD');
  });

  it('takes one of the four ranges and anything else as 1D', () => {
    expect(readRange('1w')).toBe('1W');
    expect(readRange('3M')).toBe('3M');
    expect(readRange('1Y')).toBe('1D');
    expect(readRange('')).toBe('1D');
  });
});

describe('market-chart reading an answer', () => {
  it('keeps the closes of the newest candles, oldest first', () => {
    const series = parseCandles(candles(300), 96)!;
    expect(series.prices).toHaveLength(96);
    expect(series.prices.at(-1)).toBe(100000);
    expect(series.prices[0]).toBe(100000 - 95);
  });

  it('refuses anything that is not rows of numbers', () => {
    expect(parseCandles({ message: 'x' }, 96)).toBeUndefined();
    expect(parseCandles([], 96)).toBeUndefined();
    expect(parseCandles([[1, 1, 1, 1, 5, 1]], 96)).toBeUndefined();
    expect(parseCandles(['x', 'y'], 96)).toBeUndefined();
    expect(
      parseCandles(
        [
          [1, 1, 1, 1, '5', 1],
          [2, 1, 1, 1, 5, 1],
        ],
        96,
      ),
    ).toBeUndefined();
    expect(
      parseCandles(
        [
          [1, 1, 1, 1, 0, 1],
          [2, 1, 1, 1, 5, 1],
        ],
        96,
      ),
    ).toBeUndefined();
    expect(
      parseCandles(
        [
          [NaN, 1, 1, 1, 5, 1],
          [2, 1, 1, 1, 5, 1],
        ],
        96,
      ),
    ).toBeUndefined();
  });

  it('draws the same sample walk every time, and a plot with a line and a pen', () => {
    expect(sampleSeries(96)).toEqual(sampleSeries(96));
    expect(sampleSeries(96)).toHaveLength(96);
    const svg = plot([1, 2, 3]);
    expect(svg.querySelector('.line')?.getAttribute('d')).toMatch(/^M/);
    expect(svg.querySelector('.pen')).not.toBeNull();
    expect(plot([5, 5]).querySelector('.line')).not.toBeNull();
  });
});

describe('market-chart', () => {
  it('shows the sample from the first frame, says so, and asks nothing before it is near', async () => {
    const fetchMock = answerOnce(candles(96));
    const { root, text } = await mountWidget('market-chart');
    expect(text()).toContain('Sample data');
    expect(text()).toContain('Bitcoin');
    expect(text()).toContain('BTC / USD');
    expect(text()).toContain('Coinbase Exchange');
    expect(root.querySelector('.plot')).not.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the service of the list once when near, with no credentials and no referrer, and shows the answer', async () => {
    const fetchMock = answerOnce(candles(96, 97210));
    const { root, text } = await mountWidget('market-chart');
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [address, init] = fetchMock.mock.calls[0]!;
    expect(String(address)).toBe(`${origins.market}/products/BTC-USD/candles?granularity=900`);
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(text()).not.toContain('Sample data');
    expect(text()).toContain('$97,210.00');
    expect(text()).toMatch(/updated \d\d:\d\d/);
    expect(retry(root)).toBeNull();
    vi.advanceTimersByTime(10 * 60_000);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a fall in its own class and with a minus', async () => {
    const down = candles(96, 100).map((row, i) => [row[0], 1, 2, 3, 100 + i, 5]);
    answerOnce(down);
    const { root, text } = await mountWidget('market-chart');
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('.chg')?.className).toBe('chg down');
    expect(text()).toContain('−');
  });

  it('reads the product and the range from the attributes and writes the product into the address only when it is a pair', async () => {
    const fetchMock = answerOnce(candles(168), candles(10));
    await mountWidget('market-chart', { product: 'eth-eur', range: '1W' });
    NearObserver.say(true);
    await settle();
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      `${origins.market}/products/ETH-EUR/candles?granularity=3600`,
    );
    document.body.replaceChildren();
    await mountWidget('market-chart', { product: '../x?y=1' });
    NearObserver.say(true);
    await settle();
    expect(String(fetchMock.mock.calls[1]![0])).toContain('/products/BTC-USD/');
  });

  it('shows another coin without the bitcoin mark and in its own currency', async () => {
    answerOnce(candles(96, 3000));
    const { root, text } = await mountWidget('market-chart', { product: 'ETH-EUR' });
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('.coin')?.textContent).toBe('E');
    expect(text()).toContain('ETH / EUR');
    expect(text()).toContain('€');
  });

  it('asks once for each range that the visitor picks, says so, and goes back to a range without asking again', async () => {
    const fetchMock = answerOnce(candles(96), candles(168, 90000));
    const changes: unknown[] = [];
    const { root } = await mountWidget(
      'market-chart',
      {},
      { 'range-change': (event) => changes.push(event.detail) },
    );
    NearObserver.say(true);
    await settle();
    expect(tabs(root).map((tab) => tab.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ]);
    tabs(root)[1]!.click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1]![0])).toContain('granularity=3600');
    expect(tabs(root)[1]!.getAttribute('aria-pressed')).toBe('true');
    tabs(root)[1]!.click();
    tabs(root)[0]!.click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(changes).toEqual([{ range: '1W' }, { range: '1D' }]);
  });

  it('asks again only for the range that is shown, after it left the window and came back', async () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => hang(init));
    vi.stubGlobal('fetch', fetchMock);
    const { root } = await mountWidget('market-chart');
    NearObserver.say(true);
    tabs(root)[1]!.click();
    tabs(root)[2]!.click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    NearObserver.say(false);
    await settle();
    fetchMock.mockClear();
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('granularity=21600');
  });

  it('keeps its feed when an attribute changes to the same product', async () => {
    const fetchMock = answerOnce(candles(96), candles(96));
    const { element } = await mountWidget('market-chart');
    NearObserver.say(true);
    await settle();
    element.setAttribute('product', 'btc-usd');
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('follows a change of the range attribute', async () => {
    answerOnce(candles(96), candles(90));
    const { element, root } = await mountWidget('market-chart');
    element.setAttribute('range', '3M');
    await settle();
    expect(tabs(root)[3]!.getAttribute('aria-pressed')).toBe('true');
  });

  it('does not start a second request while one is in flight', async () => {
    const fetchMock = answerOnce(hang);
    await mountWidget('market-chart');
    NearObserver.say(true);
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an error status', 500],
    ['429', 429],
    ['another shape', { error: 'rate' }],
    ['rows that are not candles', [['a'], ['b']]],
  ])(
    'keeps the sample with the unavailable line after %s, and Try again asks once more',
    async (_name, answer) => {
      const fetchMock = answerOnce(answer, candles(96, 5000));
      const { root, text } = await mountWidget('market-chart');
      NearObserver.say(true);
      await settle();
      expect(text()).toContain('Sample data');
      expect(text()).toContain('Live data is unavailable');
      expect(retry(root)!.textContent).toBe('Try again');
      expect(root.querySelector('.plot')).not.toBeNull();
      vi.advanceTimersByTime(60_000);
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      retry(root)!.click();
      expect(root.activeElement?.classList.contains('flag')).toBe(true);
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(text()).toContain('$5,000.00');
      expect(text()).not.toContain('unavailable');
    },
  );

  it('keeps the sample when the request is refused by the policy of the page, and when it takes too long', async () => {
    answerOnce(() => Promise.reject(new TypeError('blocked')));
    const first = await mountWidget('market-chart');
    NearObserver.say(true);
    await settle();
    expect(first.text()).toContain('Live data is unavailable');
    document.body.replaceChildren();
    stubNear();
    answerOnce(hang);
    const second = await mountWidget('market-chart');
    NearObserver.say(true);
    await vi.advanceTimersByTimeAsync(requestLimitMs + 10);
    expect(second.text()).toContain('Live data is unavailable');
  });

  it('aborts a request that is in flight when the widget leaves the page, and sets nothing afterwards', async () => {
    let signal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      signal = init?.signal;
      return new Promise<Response>(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);
    const { element } = await mountWidget('market-chart');
    NearObserver.say(true);
    await settle();
    expect(signal?.aborted).toBe(false);
    element.remove();
    await settle();
    expect(signal?.aborted).toBe(true);
  });

  it('writes the texts in Russian on a Russian page and keeps nothing in a storage', async () => {
    document.documentElement.lang = 'ru';
    const set = vi.spyOn(Storage.prototype, 'setItem');
    answerOnce(500);
    const { text } = await mountWidget('market-chart');
    expect(text()).toContain('Пример данных');
    NearObserver.say(true);
    await settle();
    expect(text()).toContain('Живые данные недоступны');
    expect(text()).toContain('Повторить');
    answerOnce(candles(96));
    document
      .querySelector('market-chart')!
      .shadowRoot!.querySelector<HTMLButtonElement>('.retry')!
      .click();
    await settle();
    expect(text()).toMatch(/updated \d\d:\d\d/);
    expect(set).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
