import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineWeatherStrip, forecasts } from '@site/widgets/weatherStrip';
import { mountWidget } from '@tests/widgets/helpers';

defineWeatherStrip();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const cities = (root: ShadowRoot) => [
  ...root.querySelectorAll<HTMLButtonElement>('.cities button'),
];
const days = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('.days button')];
const pressed = (buttons: HTMLButtonElement[]) =>
  buttons.map((button) => button.getAttribute('aria-pressed'));
const deg = (root: ShadowRoot) => root.querySelector('.deg')?.textContent;

describe('weather-strip', () => {
  it('shows the sample forecast of Prague, says that it is a sample and asks for nothing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { root, text } = await mountWidget('weather-strip');
    expect(text()).toContain('Sample forecast, not live weather');
    expect(cities(root).map((button) => button.textContent)).toEqual(['Prague', 'Oslo', 'Lisbon']);
    expect(pressed(cities(root))).toEqual(['true', 'false', 'false']);
    expect(days(root)).toHaveLength(5);
    expect(pressed(days(root))).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(deg(root)).toBe('2°');
    expect(text()).toContain('Overcast');
    expect(text()).toContain('Feels like -1°');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('has the same five days for each of three cities', () => {
    expect(Object.keys(forecasts)).toEqual(['Prague', 'Oslo', 'Lisbon']);
    Object.values(forecasts).forEach((list) => expect(list).toHaveLength(5));
  });

  it('names each day with its weather and temperature for assistive technology', async () => {
    const { root } = await mountWidget('weather-strip');
    expect(days(root)[1]?.getAttribute('aria-label')).toBe('Thu, Partly cloudy, 4°');
  });

  it('chooses a day and shows it, with the day in a live region', async () => {
    const changes: unknown[] = [];
    const { root, text } = await mountWidget(
      'weather-strip',
      {},
      { change: (event) => changes.push(event.detail) },
    );
    days(root)[2]?.click();
    expect(pressed(days(root))).toEqual(['false', 'false', 'true', 'false', 'false']);
    expect(deg(root)).toBe('1°');
    expect(text()).toContain('Light snow');
    expect(text()).toContain('High 2°, low -3°');
    expect(root.querySelector('.pane')?.getAttribute('aria-live')).toBe('polite');
    expect(changes).toEqual([{ city: 'Prague', day: 'Fri', units: 'c' }]);
  });

  it('chooses another city and goes back to its first day', async () => {
    const changes: unknown[] = [];
    const { root } = await mountWidget(
      'weather-strip',
      {},
      { change: (event) => changes.push(event.detail) },
    );
    days(root)[3]?.click();
    cities(root)[2]?.click();
    expect(pressed(cities(root))).toEqual(['false', 'false', 'true']);
    expect(pressed(days(root))[0]).toBe('true');
    expect(deg(root)).toBe('16°');
    expect(changes.at(-1)).toEqual({ city: 'Lisbon', day: 'Today', units: 'c' });
  });

  it('reads the city attribute in any case, and an unknown or empty one counts as Prague', async () => {
    const oslo = await mountWidget('weather-strip', { city: 'oslo' });
    expect(pressed(cities(oslo.root))).toEqual(['false', 'true', 'false']);
    expect(deg(oslo.root)).toBe('-3°');
    const unknown = await mountWidget('weather-strip', { city: 'Atlantis' });
    expect(pressed(cities(unknown.root))[0]).toBe('true');
    const empty = await mountWidget('weather-strip', { city: '' });
    expect(pressed(cities(empty.root))[0]).toBe('true');
  });

  it('follows a change of the city attribute and drops the choice of the visitor', async () => {
    const { element, root } = await mountWidget('weather-strip');
    days(root)[4]?.click();
    element.setAttribute('city', 'Lisbon');
    await vi.advanceTimersByTimeAsync(0);
    expect(pressed(cities(root))).toEqual(['false', 'false', 'true']);
    expect(pressed(days(root))[0]).toBe('true');
  });

  it('keeps the city that the visitor chose over the attribute until the attribute changes', async () => {
    const { element, root } = await mountWidget('weather-strip', { city: 'Oslo' });
    cities(root)[0]?.click();
    expect(deg(root)).toBe('2°');
    element.setAttribute('units', 'f');
    await vi.advanceTimersByTimeAsync(0);
    expect(pressed(cities(root))).toEqual(['true', 'false', 'false']);
    expect(deg(root)).toBe('36°');
  });

  it('reads the whole pane when it changes', async () => {
    const { root } = await mountWidget('weather-strip');
    expect(root.querySelector('.pane')?.getAttribute('aria-atomic')).toBe('true');
  });

  it('shows Fahrenheit for units="f" and Celsius for anything else', async () => {
    const f = await mountWidget('weather-strip', { units: 'F' });
    expect(deg(f.root)).toBe('36°');
    expect(f.text()).toContain('Feels like 30°');
    const other = await mountWidget('weather-strip', { units: 'kelvin' });
    expect(deg(other.root)).toBe('2°');
  });

  it('says the unit that is shown in the change event', async () => {
    const changes: unknown[] = [];
    const { root } = await mountWidget(
      'weather-strip',
      { units: 'f' },
      { change: (event) => changes.push(event.detail) },
    );
    days(root)[1]?.click();
    expect(changes).toEqual([{ city: 'Prague', day: 'Thu', units: 'f' }]);
  });
});
