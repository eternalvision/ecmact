import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clockText,
  defineTeamClock,
  insideHours,
  knownZone,
  mostZones,
  offsetAt,
  readHours,
  readZones,
  standing,
} from '@site/widgets/teamClock';
import { mountWidget } from '@tests/widgets/helpers';

defineTeamClock();

/** A fake observer that the test drives by hand. */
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

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('team-clock must not use the network');
});

/** A winter noon in Greenwich: Prague, New York and Tokyo (the sample) are at 13:00, 07:00 and 21:00. */
const noon = '2027-01-15T12:00:00Z';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(noon));
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Reads the rows of the list.
 *
 * @param root - The shadow root.
 * @returns The city, the time and the state word of each row.
 */
const rows = (root: ShadowRoot) =>
  [...root.querySelectorAll('.zone')].map((row) => [
    row.querySelector('.city')?.textContent,
    row.querySelector('.time')?.textContent,
    row.querySelector('.c-vh')?.textContent,
  ]);

/**
 * Reads the caption.
 *
 * @param root - The shadow root.
 * @returns Its text.
 */
const caption = (root: ShadowRoot) => root.querySelector('.caption')?.textContent;

/**
 * Makes the attribute `zones`.
 *
 * @param list - The places.
 * @returns The JSON.
 */
const zones = (...list: [string, string][]) =>
  JSON.stringify(list.map(([city, zone]) => ({ city, zone })));

describe('the rule', () => {
  it('reads hours, across midnight too, and refuses what is no range', () => {
    expect(readHours('08:00-22:00')).toEqual({ from: 480, to: 1320 });
    expect(readHours(' 8:30 – 17:45 ')).toEqual({ from: 510, to: 1065 });
    expect(readHours('22:00-06:00')).toEqual({ from: 1320, to: 360 });
    expect(readHours('00:00-24:00')).toEqual({ from: 0, to: 1440 });
    [
      '',
      'late',
      '08:00',
      '08:00-22:00-23:00',
      '08:00-08:00',
      '24:00-06:00',
      '08:60-22:00',
      '08:00-25:00',
      '8-22',
    ].forEach((text) => expect(readHours(text), text).toBeUndefined());
  });

  it('puts a minute inside a range that may cross midnight, and not at its end', () => {
    const day = { from: 480, to: 1320 };
    expect([479, 480, 1319, 1320].map((m) => insideHours(m, day))).toEqual([
      false,
      true,
      true,
      false,
    ]);
    const night = { from: 1320, to: 360 };
    expect([1319, 1320, 0, 359, 360].map((m) => insideHours(m, night))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it('writes minutes as HH:MM', () => {
    expect([0, 59, 60, 725, 1439].map(clockText)).toEqual([
      '00:00',
      '00:59',
      '01:00',
      '12:05',
      '23:59',
    ]);
  });

  it('knows the zones of the browser and no others', () => {
    expect(knownZone('Europe/Prague')).toBe(true);
    expect(knownZone('Mars/Olympus')).toBe(false);
    expect(knownZone('Mars/Olympus')).toBe(false);
  });

  it('finds the offset of a zone, with summer time', () => {
    const winter = Date.parse('2027-01-15T12:00:00Z');
    const summer = Date.parse('2027-07-15T12:00:00Z');
    expect(offsetAt('Europe/Prague', winter)).toBe(60);
    expect(offsetAt('Europe/Prague', summer)).toBe(120);
    expect(offsetAt('America/New_York', winter)).toBe(-300);
    expect(offsetAt('Pacific/Kiritimati', winter)).toBe(840);
    expect(offsetAt('Asia/Kolkata', winter)).toBe(330);
  });

  it('reads zones: one to eight known places, or nothing', () => {
    expect(readZones(zones(['Prague', 'Europe/Prague']))).toEqual([
      { city: 'Prague', zone: 'Europe/Prague' },
    ]);
    expect(readZones('[{"city":" Rome ","zone":"Europe/Rome"}]')).toEqual([
      { city: 'Rome', zone: 'Europe/Rome' },
    ]);
    const nine = Array.from({ length: mostZones + 1 }, () => ['A', 'UTC'] as [string, string]);
    [
      '',
      'not json',
      '5',
      '{"city":"A","zone":"UTC"}',
      '[]',
      zones(...nine),
      zones(['', 'UTC']),
      zones(['Mars', 'Mars/Olympus']),
      '[{"city":"A"}]',
      '[{"city":1,"zone":"UTC"}]',
      '[{"city":"A","zone":5}]',
      '["UTC"]',
      '[5,"x",{"city":"Rome","zone":"Europe/Rome"}]',
      zones(['A', 'UTC'], ['B', 'Mars/Olympus']),
    ].forEach((text) => expect(readZones(text), text).toBeUndefined());
  });

  it('counts who is awake and finds the hours that all share', () => {
    const places = [
      { city: 'London', zone: 'Europe/London' },
      { city: 'Prague', zone: 'Europe/Prague' },
      { city: 'Tokyo', zone: 'Asia/Tokyo' },
    ];
    const hours = { from: 480, to: 1320 };
    const at = (iso: string) => standing(places, hours, Date.parse(iso));
    const inside = at('2027-01-15T12:00:00Z');
    expect(inside.awake).toEqual([true, true, true]);
    expect(inside.shared).toEqual({
      from: Date.parse('2027-01-15T08:00:00Z') / 60000,
      to: Date.parse('2027-01-15T13:00:00Z') / 60000,
      whole: false,
    });
    const after = at('2027-01-15T13:30:00Z');
    expect(after.awake).toEqual([true, true, false]);
    expect(after.shared?.from).toBe(Date.parse('2027-01-16T08:00:00Z') / 60000);
    const edge = at('2027-01-15T13:00:00Z');
    expect(edge.awake[2]).toBe(false);
    expect(edge.shared?.from).toBe(Date.parse('2027-01-16T08:00:00Z') / 60000);
  });

  it('ends the hours on time on the day of the autumn clock change, which has 25 hours', () => {
    const london = [{ city: 'London', zone: 'Europe/London' }];
    const late = standing(london, { from: 480, to: 1320 }, Date.parse('2027-10-31T21:30:00Z'));
    expect(late.shared?.to).toBe(Date.parse('2027-10-31T22:00:00Z') / 60000);
    const short = standing(london, { from: 540, to: 570 }, Date.parse('2027-10-30T08:40:00Z'));
    expect(short.shared).toBeDefined();
    const sunday = standing(london, { from: 0, to: 1440 }, Date.parse('2027-10-31T12:00:00Z'));
    expect(sunday.shared?.whole).toBe(true);
    const almost = standing(london, { from: 0, to: 1439 }, Date.parse('2027-10-31T12:00:00Z'));
    expect(almost.shared?.whole).toBe(false);
  });

  it('finds the hours on the day of the spring clock change, which has 23 hours', () => {
    const london = [{ city: 'London', zone: 'Europe/London' }];
    const result = standing(london, { from: 480, to: 1320 }, Date.parse('2027-03-28T12:00:00Z'));
    expect(result.shared?.from).toBe(Date.parse('2027-03-28T07:00:00Z') / 60000);
    expect(result.shared?.to).toBe(Date.parse('2027-03-28T21:00:00Z') / 60000);
  });

  it('shows only the first of two shared runs in a day', () => {
    const places = [
      { city: 'London', zone: 'Europe/London' },
      { city: 'Auckland', zone: 'Pacific/Auckland' },
    ];
    const result = standing(places, { from: 480, to: 1320 }, Date.parse('2027-01-15T08:30:00Z'));
    expect(result.shared?.from).toBe(Date.parse('2027-01-15T08:00:00Z') / 60000);
    expect(result.shared?.to).toBe(Date.parse('2027-01-15T09:00:00Z') / 60000);
  });

  it('finds no shared hour when the ranges only touch', () => {
    const places = [
      { city: 'Tokyo', zone: 'Asia/Tokyo' },
      { city: 'London', zone: 'Europe/London' },
      { city: 'New York', zone: 'America/New_York' },
    ];
    const result = standing(places, { from: 480, to: 1320 }, Date.parse(noon));
    expect(result.shared).toBeUndefined();
    expect(result.awake).toEqual([true, true, false]);
  });
});

describe('<team-clock>', () => {
  it('shows the sample with the time of each place, the count and the shared hours', async () => {
    const { root, text } = await mountWidget('team-clock');
    expect(rows(root)).toEqual([
      ['Prague', '13:00', 'awake now'],
      ['New York', '07:00', 'awake now'],
      ['Tokyo', '21:00', 'awake now'],
    ]);
    expect(root.querySelector('.big')?.textContent).toBe('3 of 3awake now');
    expect(caption(root)).toBe('overlap 12:00–14:00 CET');
    expect(text()).toContain('team-clock');
  });

  it('counts who is inside the hours, and names the next shared hours when it is outside them', async () => {
    vi.setSystemTime(new Date('2027-01-15T13:30:00Z'));
    const { root } = await mountWidget('team-clock');
    expect(root.querySelector('.big')?.textContent).toBe('2 of 3awake now');
    expect(rows(root).map((row) => row[2])).toEqual(['awake now', 'awake now', 'away']);
    expect(rows(root)[2]?.[1]).toBe('22:30');
    expect(caption(root)).toBe('overlap 12:00–14:00 CET');
    expect(root.querySelectorAll('.zone.awake')).toHaveLength(2);
  });

  it('counts two of three at the time of the board card: Prague asleep, New York and Tokyo awake', async () => {
    vi.setSystemTime(new Date('2027-01-15T21:14:00Z'));
    const { root } = await mountWidget('team-clock');
    expect(rows(root)).toEqual([
      ['Prague', '22:14', 'away'],
      ['New York', '16:14', 'awake now'],
      ['Tokyo', '06:14', 'awake now'],
    ]);
    expect(root.querySelector('.big')?.textContent).toBe('2 of 3awake now');
  });

  it('says that there are no shared hours when there are none', async () => {
    const { root } = await mountWidget('team-clock', {
      zones: zones(
        ['Tokyo', 'Asia/Tokyo'],
        ['London', 'Europe/London'],
        ['New York', 'America/New_York'],
      ),
      hours: '08:00-22:00',
    });
    expect(caption(root)).toBe('no shared hours');
    expect(root.querySelector('.big')?.textContent).toBe('2 of 3awake now');
  });

  it('keeps a range that crosses midnight, and writes the whole day as 00:00 to 24:00', async () => {
    const night = await mountWidget('team-clock', {
      zones: zones(['London', 'Europe/London']),
      hours: '22:00-06:00',
    });
    expect(rows(night.root)[0]?.[2]).toBe('away');
    expect(caption(night.root)).toBe('overlap 22:00–06:00 GMT');
    vi.setSystemTime(new Date('2027-01-15T23:30:00Z'));
    const late = await mountWidget('team-clock', {
      zones: zones(['London', 'Europe/London']),
      hours: '22:00-06:00',
    });
    expect(rows(late.root)[0]?.[2]).toBe('awake now');
    const whole = await mountWidget('team-clock', {
      zones: zones(['London', 'Europe/London']),
      hours: '00:00-24:00',
    });
    expect(caption(whole.root)).toBe('overlap 00:00–24:00 GMT');
  });

  it('keeps the times right on both sides of the date line', async () => {
    const { root } = await mountWidget('team-clock', {
      zones: zones(['Kiritimati', 'Pacific/Kiritimati'], ['Pago Pago', 'Pacific/Pago_Pago']),
    });
    expect(rows(root)).toEqual([
      ['Kiritimati', '02:00', 'away'],
      ['Pago Pago', '01:00', 'away'],
    ]);
    expect(root.querySelector('.big')?.textContent).toBe('0 of 2awake now');
    expect(caption(root)).toMatch(/^overlap 07:00–22:00 /);
  });

  it('shows the minute after midnight as 00:00', async () => {
    vi.setSystemTime(new Date('2027-01-15T23:59:30Z'));
    const { root } = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    FakeObserver.all[0]?.fire(true);
    expect(rows(root)[0]?.[1]).toBe('23:59');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(rows(root)[0]?.[1]).toBe('00:00');
  });

  it('falls back to the sample, or to the usual hours, with nothing thrown or logged', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const nine = Array.from({ length: 2000 }, () => ['A', 'UTC'] as [string, string]);
    for (const value of [
      zones(['Mars', 'Mars/Olympus']),
      '<b>x</b>',
      '5',
      zones(...nine),
      '[{"city":"<b>x</b>","zone":"Mars"}]',
    ]) {
      const { root } = await mountWidget('team-clock', { zones: value, hours: 'late' });
      expect(rows(root).map((row) => row[0])).toEqual(['Prague', 'New York', 'Tokyo']);
      expect(caption(root)).toBe('overlap 12:00–14:00 CET');
    }
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('shows a city name as text, never as markup', async () => {
    const { root } = await mountWidget('team-clock', {
      zones: zones(['<img src=x onerror=alert(1)>', 'UTC']),
    });
    expect(root.querySelector('.city')?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(root.querySelector('img')).toBeNull();
  });

  it('names the zone in the language of the page, and in English for a tag the browser rejects', async () => {
    document.documentElement.lang = 'cs';
    const czech = await mountWidget('team-clock', { zones: zones(['Praha', 'Europe/Prague']) });
    expect(caption(czech.root)).toBe('overlap 06:00–22:00 SEČ');
    document.documentElement.lang = 'not a language tag';
    const odd = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    expect(caption(odd.root)).toBe('overlap 06:00–22:00 GMT');
    document.documentElement.lang = '';
  });

  it('writes the short name that English has for a zone, American or British, before an offset', async () => {
    for (const language of ['', 'en-US']) {
      document.documentElement.lang = language;
      const prague = await mountWidget('team-clock', { zones: zones(['Prague', 'Europe/Prague']) });
      expect(caption(prague.root)).toBe('overlap 06:00–22:00 CET');
      const york = await mountWidget('team-clock', {
        zones: zones(['New York', 'America/New_York']),
      });
      expect(caption(york.root)).toBe('overlap 06:00–22:00 EST');
      const tokyo = await mountWidget('team-clock', { zones: zones(['Tokyo', 'Asia/Tokyo']) });
      expect(caption(tokyo.root)).toBe('overlap 06:00–22:00 GMT+9');
    }
    document.documentElement.lang = '';
  });

  it('keeps its layout for a team of eight places, and shortens it', async () => {
    const eight = Array.from(
      { length: mostZones },
      (_, at) => [`City ${at}`, 'UTC'] as [string, string],
    );
    const { root } = await mountWidget('team-clock', { zones: zones(...eight) });
    expect(root.querySelectorAll('.zone')).toHaveLength(8);
    expect(root.querySelector('.zones')?.classList.contains('many')).toBe(true);
    expect(root.querySelector('.big')?.classList.contains('many')).toBe(true);
    const few = await mountWidget('team-clock');
    expect(few.root.querySelector('.zones')?.classList.contains('many')).toBe(false);
  });

  it('follows an attribute changed on the page, and every word attribute', async () => {
    const { element, root } = await mountWidget('team-clock');
    element.setAttribute('zones', zones(['Rome', 'Europe/Rome']));
    await vi.advanceTimersByTimeAsync(0);
    expect(rows(root)).toEqual([['Rome', '13:00', 'awake now']]);
    element.setAttribute('hours', '14:00-16:00');
    await vi.advanceTimersByTimeAsync(0);
    expect(rows(root)[0]?.[2]).toBe('away');
    const words: Record<string, [string, () => string | null | undefined]> = {
      'top-label': ['Crew', () => root.querySelector('.label')?.textContent],
      'count-text': ['{n}/{total} up', () => root.querySelector('.big i')?.textContent],
      'awake-text': ['online', () => root.querySelector('.big > span')?.textContent],
      'away-text': ['off', () => rows(root)[0]?.[2]],
      'overlap-text': ['both {from}-{to} {zone}', () => caption(root)],
      'zones-name': ['Crew times', () => root.querySelector('.zones')?.getAttribute('aria-label')],
    };
    for (const [name, [value, read]] of Object.entries(words)) {
      element.setAttribute(name, value);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toContain(
        value === '{n}/{total} up' ? '0/1 up' : value.replace(/\{.*$/, ''),
      );
    }
    element.setAttribute('hours', '20:00-22:00');
    element.setAttribute('no-overlap-text', 'never');
    element.setAttribute('zones', zones(['A', 'Asia/Tokyo'], ['B', 'America/New_York']));
    await vi.advanceTimersByTimeAsync(0);
    expect(caption(root)).toBe('never');
  });

  it('announces nothing by itself: no live region, and a name for the list', async () => {
    const { root } = await mountWidget('team-clock');
    expect(root.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    expect(root.querySelector('.zones')?.getAttribute('aria-label')).toBe('Local time of the team');
    expect(root.querySelector('.dot')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('the clock of <team-clock>', () => {
  it('changes once a minute, at the turn of the minute', async () => {
    vi.setSystemTime(new Date('2027-01-15T12:00:20Z'));
    const { root } = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    FakeObserver.all[0]?.fire(true);
    expect(rows(root)[0]?.[1]).toBe('12:00');
    await vi.advanceTimersByTimeAsync(39_000);
    expect(rows(root)[0]?.[1]).toBe('12:00');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(rows(root)[0]?.[1]).toBe('12:01');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rows(root)[0]?.[1]).toBe('12:02');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('runs no timer while it is out of view, and shows the time of that moment when it is back', async () => {
    const { root } = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    const observer = FakeObserver.all[0] as FakeObserver;
    expect(observer.observed).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(rows(root)[0]?.[1]).toBe('12:00');
    observer.fire(true);
    expect(rows(root)[0]?.[1]).toBe('12:10');
    expect(vi.getTimerCount()).toBe(1);
    observer.fire(false);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(rows(root)[0]?.[1]).toBe('12:10');
    observer.fire(true);
    expect(rows(root)[0]?.[1]).toBe('12:15');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rows(root)[0]?.[1]).toBe('12:16');
  });

  it('stops while the tab is hidden, and goes on when it is shown', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { root } = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    FakeObserver.all[0]?.fire(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(rows(root)[0]?.[1]).toBe('12:00');
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(rows(root)[0]?.[1]).toBe('12:03');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('ticks with no observer at all, as soon as it is on the page', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { root } = await mountWidget('team-clock', { zones: zones(['London', 'Europe/London']) });
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(rows(root)[0]?.[1]).toBe('12:01');
  });

  it('stops everything when it is removed', async () => {
    const { element } = await mountWidget('team-clock');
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

describe('the look of <team-clock>', () => {
  it.each(['--w-bg', '--w-fg', '--w-font', '--w-display', '--w-radius', '--w-shadow'])(
    'reads %s in its stylesheet',
    async (name) => {
      const { element } = await mountWidget('team-clock');
      const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
        .map((rule) => rule.cssText)
        .join('\n');
      expect(sheet).toContain(`var(${name}`);
    },
  );

  it('draws the card of the board: the label, the corners, the shadow, the stars and the second dot', async () => {
    const { element } = await mountWidget('team-clock');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    for (const part of [
      'font-size: 18px',
      'text-transform: none',
      '34px',
      '#3a2a1a66',
      'at 20% 70%',
      'at 86% 40%',
      '#FFB347',
    ])
      expect(sheet, part).toContain(part);
  });
});
