import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dayCount,
  defineUptimeBar,
  groupDays,
  parseDays,
  downTime,
  parseIncidents,
  parseStatus,
  readIncidents,
  sampleDays,
  windowDays,
} from '@site/widgets/uptimeBar';
import { requestLimitMs } from '@site/widgets/net';
import { mountWidget, stubFetch } from '@tests/widgets/helpers';

defineUptimeBar();

/** A fake observer that the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  callback: (entries: { isIntersecting: boolean }[]) => void;
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe() {}
  disconnect() {}
  fire(near: boolean) {
    this.callback([{ isIntersecting: near }]);
  }
}

/** The moment of the tests: noon on 22 December 2026, UTC. */
const now = Date.UTC(2026, 11, 22, 12);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.lang = '';
});

const bars = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('.bar')];
const states = (root: ShadowRoot) => bars(root).map((bar) => bar.className.replace('bar ', ''));
const caption = (root: ShadowRoot) => root.querySelector('.caption')?.textContent;
const chart = (root: ShadowRoot) => root.querySelector('.bars');
const settle = () => vi.advanceTimersByTimeAsync(0);
const nearWindow = async () => {
  FakeObserver.all.at(-1)!.fire(true);
  await settle();
};
/** Makes the JSON of the host data for the last days, newest last, with the states given by index from the end. */
const dataOf = (count: number, bad: Record<number, string> = {}) =>
  JSON.stringify({
    days: windowDays(count, now, () => 'ok').map((day, index) => ({
      date: day.date,
      state: bad[count - 1 - index] ?? 'ok',
    })),
  });

describe('the days of the chart (B10)', () => {
  it('counts days from 1 to 365 and takes 90 for anything else', () => {
    expect([1, 29, 30, 31, 90, 365].map(dayCount)).toEqual([1, 29, 30, 31, 90, 365]);
    expect(dayCount(29.9)).toBe(29);
    [0, 0.5, -3, 366, 1000, NaN, Infinity].forEach((value) => expect(dayCount(value)).toBe(90));
  });

  it.each([1, 29, 30, 31, 45, 90, 100, 365])('draws the groups of %i days', (count) => {
    const grouped = groupDays(windowDays(count, now, () => 'ok'));
    expect(grouped).toHaveLength(Math.min(count, 30));
    const sizes = grouped.map(
      (bar) => (Date.parse(bar.to) - Date.parse(bar.from)) / 86_400_000 + 1,
    );
    expect(sizes.reduce((a, b) => a + b)).toBe(count);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(grouped[grouped.length - 1]!.to).toBe('2026-12-22');
    grouped
      .slice(1)
      .forEach((bar, index) =>
        expect((Date.parse(bar.from) - Date.parse(grouped[index]!.to)) / 86_400_000).toBe(1),
      );
  });

  it('gives the oldest groups the extra day: 31 days make one group of two, first', () => {
    const grouped = groupDays(windowDays(31, now, () => 'ok'));
    expect(grouped[0]!.from).toBe('2026-11-22');
    expect(grouped[0]!.to).toBe('2026-11-23');
    expect(grouped[1]!.from).toBe(grouped[1]!.to);
  });

  it('shows the worst state of a group, with an unknown day worse than a good one', () => {
    const days = windowDays(60, now, (_, index) => {
      if (index === 1) return 'degraded';
      if (index === 0) return 'down';
      return index === 2 || index === 3 ? 'unknown' : 'ok';
    });
    const grouped = groupDays(days);
    expect(grouped[0]!.state).toBe('down');
    expect(grouped[1]!.state).toBe('unknown');
    expect(grouped[2]!.state).toBe('ok');
    expect(
      groupDays(windowDays(60, now, (_, index) => (index === 2 ? 'degraded' : 'ok')))[1]!.state,
    ).toBe('degraded');
  });

  it('makes the sample with a degraded day and a down day, and one incident for one day', () => {
    expect(
      sampleDays(90, now)
        .filter((day) => day.state !== 'ok')
        .map((day) => day.state),
    ).toEqual(['degraded', 'down']);
    expect(sampleDays(1, now)).toEqual([{ date: '2026-12-22', state: 'down' }]);
  });
});

describe('the shape of the host data (section 7.5)', () => {
  it('reads the days that it can and counts another shape as none', () => {
    expect(
      parseDays({
        days: [
          { date: '2026-12-21', state: 'ok' },
          { date: '2026-12-22', state: 'down' },
          { date: 'yesterday', state: 'ok' },
          { date: '2026-12-20', state: 'fine' },
          null,
          7,
        ],
      }),
    ).toEqual(
      new Map([
        ['2026-12-21', 'ok'],
        ['2026-12-22', 'down'],
      ]),
    );
    [undefined, null, 3, 'x', [], {}, { days: 'x' }, { days: [] }, { days: [{ date: 1 }] }].forEach(
      (raw) => expect(parseDays(raw)).toBeUndefined(),
    );
  });
});

/** A fixture in the shape of `/api/v2/incidents.json` of Atlassian Statuspage (read on 2026-12-22, trimmed). */
const statuspage = (list: unknown[]) => ({ page: { name: 'GitHub' }, incidents: list });
const incident = (impact: string, from: string, to: string | null) => ({
  id: from + impact,
  name: 'x',
  status: to ? 'resolved' : 'investigating',
  impact,
  created_at: `${from}T10:00:00.000Z`,
  resolved_at: to ? `${to}T09:00:00.000Z` : null,
});

describe('the Statuspage shape of incidents.json (D222)', () => {
  it('maps the impact to a state and spreads an incident over the days it spans', () => {
    const got = parseIncidents(
      statuspage([
        incident('none', '2026-12-10', '2026-12-10'),
        incident('minor', '2026-12-12', '2026-12-13'),
        incident('major', '2026-12-13', '2026-12-13'),
        incident('critical', '2026-12-15', '2026-12-16'),
      ]),
      now,
    );
    expect(got).toEqual(
      new Map([
        ['2026-12-10', 'degraded'],
        ['2026-12-12', 'degraded'],
        ['2026-12-13', 'down'],
        ['2026-12-15', 'down'],
        ['2026-12-16', 'down'],
      ]),
    );
  });

  it('runs an unresolved incident to today, takes the worst impact of a day, and skips what it cannot read', () => {
    const got = parseIncidents(
      statuspage([
        incident('minor', '2026-12-20', null),
        incident('critical', '2026-12-21', '2026-12-21'),
        incident('minor', '2026-12-21', '2026-12-21'),
        { impact: 'minor', created_at: 'not a date', resolved_at: null },
        { impact: 'weird', created_at: '2026-12-01T00:00:00Z', resolved_at: null },
        { impact: 'minor', created_at: '2026-12-02T00:00:00Z', resolved_at: 'never' },
        { impact: 'minor', created_at: 5 },
        { impact: 'minor', created_at: '2026-12-02T00:00:00Z', resolved_at: 5 },
        { impact: 'constructor', created_at: '2026-12-02T00:00:00Z', resolved_at: null },
        null,
        7,
      ]),
      now,
    );
    expect(got).toEqual(
      new Map([
        ['2026-12-20', 'degraded'],
        ['2026-12-21', 'down'],
        ['2026-12-22', 'degraded'],
      ]),
    );
  });

  it('keeps a hostile span short, and refuses another shape; no incident at all is a whole page', () => {
    const long = parseIncidents(
      statuspage([incident('major', '1970-01-01', '2999-01-01')]),
      now,
    ) as Map<string, string>;
    expect(long.size).toBeLessThanOrEqual(366);
    expect(long.get('2026-12-22')).toBe('down');
    expect(parseIncidents(statuspage([]), now)).toEqual(new Map());
    [undefined, null, 3, {}, { incidents: 'x' }, { days: [] }].forEach((raw) =>
      expect(parseIncidents(raw, now)).toBeUndefined(),
    );
  });

  it('counts the days that no incident names as ok, at an address and in the data attribute', async () => {
    const answer = statuspage([incident('minor', '2026-12-10', '2026-12-10')]);
    const fetched = stubFetch(() => answer);
    const live = await mountWidget('uptime-bar', { src: '/api/v2/incidents.json', days: '30' });
    await nearWindow();
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(states(live.root).filter((state) => state !== 'ok')).toEqual(['degraded']);
    expect(caption(live.root)).toBe('1 INCIDENT');
    const inline = await mountWidget('uptime-bar', { data: JSON.stringify(answer), days: '30' });
    expect(states(inline.root)[17]).toBe('degraded');
    expect(inline.root.querySelector('.head')?.textContent).toBe('ALL SYSTEMS GO');
    const none = await mountWidget('uptime-bar', {
      data: JSON.stringify(statuspage([])),
      days: '30',
    });
    expect(states(none.root).every((state) => state === 'ok')).toBe(true);
  });
});

describe('Statuspage details of the card (D222)', () => {
  it('counts incidents, not days, and an unreadable list is another shape', () => {
    expect(readIncidents(statuspage([{ severity: 'high', start: '2026-12-20' }]))).toBeUndefined();
    expect(readIncidents(statuspage([]))).toEqual([]);
    expect(parseStatus({ days: [{ date: '2026-12-22', state: 'ok' }], incidents: [] })?.rest).toBe(
      'unknown',
    );
  });

  it('merges down time and ignores what lies outside the window', () => {
    const hour = 3_600_000;
    const down = (from: number, to: number | null) => ({ from, to, state: 'down' as const });
    expect(downTime([down(10 * hour, 14 * hour), down(11 * hour, 12 * hour)], 0, 100 * hour)).toBe(
      4 * hour,
    );
    expect(downTime([down(10 * hour, 12 * hour), down(11 * hour, 14 * hour)], 0, 100 * hour)).toBe(
      4 * hour,
    );
    expect(downTime([down(-5 * hour, 2 * hour), down(99 * hour, null)], 0, 100 * hour)).toBe(
      3 * hour,
    );
    expect(
      downTime(
        [{ from: 0, to: 50 * hour, state: 'degraded' }, down(60 * hour, 60 * hour)],
        0,
        100 * hour,
      ),
    ).toBe(0);
  });

  it('says one incident for two days, the open ones in the headline, and the dates for assistive technology', async () => {
    const answer = statuspage([
      incident('critical', '2026-12-18', '2026-12-19'),
      incident('minor', '2026-12-20', '2026-12-20'),
    ]);
    const done = await mountWidget('uptime-bar', { data: JSON.stringify(answer), days: '30' });
    expect(caption(done.root)).toBe('2 INCIDENTS');
    expect(done.root.querySelector('.head')?.textContent).toBe('ALL SYSTEMS GO');
    expect(done.root.querySelectorAll('ul.c-vh li')).toHaveLength(3);
    expect(chart(done.root)?.getAttribute('aria-label')).toMatch(
      /^Uptime 9\d\.\d% in the last 30 days/,
    );
    const open = statuspage([incident('critical', '2026-12-22', null)]);
    const now2 = await mountWidget('uptime-bar', { data: JSON.stringify(open), days: '30' });
    expect(now2.root.querySelector('.head')?.textContent).toBe('DOWN');
    const minor = statuspage([incident('minor', '2026-12-22', null)]);
    const minorNow = await mountWidget('uptime-bar', { data: JSON.stringify(minor), days: '30' });
    expect(minorNow.root.querySelector('.head')?.textContent).toBe('DEGRADED');
  });
});

describe('<uptime-bar> without data (AC-03, B03)', () => {
  it('shows thirty sample bars, the headline, the ends and the sample line', async () => {
    const { root, text } = await mountWidget('uptime-bar');
    expect(bars(root)).toHaveLength(30);
    expect(states(root).filter((state) => state !== 'ok')).toEqual(['degraded', 'down']);
    expect(states(root)[9]).toBe('degraded');
    expect(states(root)[21]).toBe('down');
    expect(root.querySelector('.label')?.textContent).toBe('UPTIME-BAR // API');
    expect(root.querySelector('.head')?.textContent).toBe('ALL SYSTEMS GO');
    expect(root.querySelector('.ends')?.textContent).toBe('90 DAYS AGOTODAY');
    expect(caption(root)).toBe('Sample data · 2 INCIDENTS');
    expect(text()).not.toContain('unavailable');
  });

  it('names the dates of each bar, and the word of an incident', async () => {
    const { root } = await mountWidget('uptime-bar');
    const all = bars(root);
    expect(all[0]!.title).toBe('2026-09-24 – 2026-09-26');
    expect(all[9]!.title).toBe('2026-10-21 – 2026-10-23 · DEGRADED');
    expect(all[21]!.title).toContain('· DOWN');
    expect(all[29]!.title).toBe('2026-12-20 – 2026-12-22');
  });

  it('draws the bars as the board does: one height, the ok bars at 85%, an unknown day hollow', async () => {
    const { root } = await mountWidget('uptime-bar');
    const sheet = [...(root.host.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).not.toMatch(/\.bar\.(degraded|down)[^}]*height/);
    expect(sheet).toMatch(/\.bar\.ok[^}]*opacity: 0\.85/);
    expect(sheet).toMatch(/\.bar\.unknown[^}]*dashed/);
    expect(sheet).toMatch(/\.card \{[^}]*padding: 26px/);
    expect(sheet).toMatch(
      /box-shadow: var\(--w-shadow, 0(px)? 34px 60px -24px #3a2a1a66, 0(px)? 10px 20px -10px #0000002e\)/,
    );
  });

  it('has a chart with a text that says the uptime and the incidents, and hides the rest', async () => {
    const { root } = await mountWidget('uptime-bar');
    expect(chart(root)?.getAttribute('role')).toBe('img');
    expect(chart(root)?.getAttribute('aria-label')).toBe(
      'Uptime 97.8% in the last 90 days, 2 INCIDENTS',
    );
    expect(root.querySelector('.ends')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    [1, '1 DAY AGO', 1],
    [29, '29 DAYS AGO', 29],
    [45, '45 DAYS AGO', 30],
    [365, '365 DAYS AGO', 30],
    ['0', '90 DAYS AGO', 30],
    ['400', '90 DAYS AGO', 30],
    ['many', '90 DAYS AGO', 30],
  ])('follows days=%s without a reload', async (value, ends, count) => {
    const { element, root } = await mountWidget('uptime-bar');
    element.setAttribute('days', String(value));
    await settle();
    expect(root.querySelector('.ends span')?.textContent).toBe(ends);
    expect(bars(root)).toHaveLength(count);
  });

  it('says one day in the singular and 1 incident', async () => {
    const { element, root } = await mountWidget('uptime-bar', { days: '1' });
    expect(caption(root)).toBe('Sample data · 1 INCIDENT');
    expect(chart(root)?.getAttribute('aria-label')).toBe(
      'Uptime 0.0% in the last 1 day, 1 INCIDENT',
    );
    expect(root.querySelector('.head')?.textContent).toBe('DOWN');
    element.remove();
  });
});

describe('<uptime-bar> with data (AC-03)', () => {
  it('shows the days of the data, a day that it does not name as unknown, and its count', async () => {
    const json = JSON.stringify({
      days: [
        { date: '2026-12-22', state: 'degraded' },
        { date: '2026-12-20', state: 'ok' },
        { date: '2026-12-19', state: 'down' },
      ],
    });
    const { root } = await mountWidget('uptime-bar', { days: '5', data: json });
    expect(states(root)).toEqual(['unknown', 'down', 'ok', 'unknown', 'degraded']);
    expect(root.querySelector('.head')?.textContent).toBe('DEGRADED');
    expect(caption(root)).toBe('2 INCIDENTS');
    expect(chart(root)?.getAttribute('aria-label')).toBe(
      'Uptime 33.3% in the last 5 days, 2 INCIDENTS',
    );
  });

  it('says down for a down day today, all go for a good one, and a dash for an unknown one', async () => {
    const down = await mountWidget('uptime-bar', { days: '30', data: dataOf(30, { 0: 'down' }) });
    expect(down.root.querySelector('.head')?.textContent).toBe('DOWN');
    const ok = await mountWidget('uptime-bar', { days: '30', data: dataOf(30) });
    expect(ok.root.querySelector('.head')?.textContent).toBe('ALL SYSTEMS GO');
    expect(ok.root.querySelector('.caption')?.textContent).toBe('0 INCIDENTS');
    const none = await mountWidget('uptime-bar', {
      days: '3',
      data: JSON.stringify({ days: [{ date: '2026-12-01', state: 'ok' }] }),
    });
    expect(none.root.querySelector('.head')?.textContent).toBe('–');
    expect(chart(none.root)?.getAttribute('aria-label')).toBe(
      'Uptime – in the last 3 days, 0 INCIDENTS',
    );
  });

  it('follows a change of the data attribute, and the inline text wins over the address', async () => {
    const fetched = stubFetch(() => ({ days: [] }));
    const { element, root } = await mountWidget('uptime-bar', {
      data: dataOf(90, { 0: 'down' }),
      src: '/status.json',
    });
    expect(root.querySelector('.head')?.textContent).toBe('DOWN');
    element.setAttribute('data', dataOf(90));
    await settle();
    expect(root.querySelector('.head')?.textContent).toBe('ALL SYSTEMS GO');
    expect(fetched).not.toHaveBeenCalled();
  });

  it('shows 90 days of an inline list of two thousand days, in thirty bars', async () => {
    const big = JSON.stringify({
      days: Array.from({ length: 2000 }, (_, index) => ({
        date: new Date(now - index * 86_400_000).toISOString().slice(0, 10),
        state: 'ok',
      })),
    });
    const { root } = await mountWidget('uptime-bar', { data: big });
    expect(bars(root)).toHaveLength(30);
    expect(states(root).every((state) => state === 'ok')).toBe(true);
  });
});

describe('<uptime-bar> at an address (AC-05, B02, B08)', () => {
  it('asks only when it is near the window, and shows the days that arrive', async () => {
    const fetched = stubFetch(() => JSON.parse(dataOf(90, { 3: 'degraded' })));
    const { root } = await mountWidget('uptime-bar', { src: '/status.json' });
    expect(fetched).not.toHaveBeenCalled();
    expect(caption(root)).toContain('Sample data');
    await nearWindow();
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(caption(root)).toBe('1 INCIDENT');
    expect(states(root).filter((state) => state !== 'ok')).toEqual(['degraded']);
  });

  it.each([
    ['status', () => stubFetch(() => 500)],
    ['shape', () => stubFetch(() => ({ rows: [] }))],
    [
      'offline',
      () => {
        vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
      },
    ],
    [
      'timeout',
      () => {
        vi.stubGlobal(
          'fetch',
          (_: unknown, init?: RequestInit) =>
            new Promise((_resolve, reject) =>
              init?.signal?.addEventListener('abort', () =>
                reject(new DOMException('Aborted', 'AbortError')),
              ),
            ),
        );
      },
    ],
  ])(
    'keeps its sample, says the data is unavailable and offers a retry after a %s failure',
    async (_, prepare) => {
      prepare();
      const { root } = await mountWidget('uptime-bar', { src: '/status.json' });
      await nearWindow();
      await vi.advanceTimersByTimeAsync(requestLimitMs + 10);
      expect(caption(root)).toBe('Sample data · Live data is unavailable');
      expect(root.querySelector('[role="status"]')?.textContent).toBe('Live data is unavailable');
      expect(bars(root)).toHaveLength(30);
      expect(states(root).filter((state) => state !== 'ok')).toEqual(['degraded', 'down']);
      expect(root.querySelector('.again button')?.textContent).toBe('Try again');
    },
  );

  it('refuses an address that is not https, with nothing asked', async () => {
    const fetched = stubFetch(() => ({}));
    const { root } = await mountWidget('uptime-bar', { src: 'http://status.example/a.json' });
    await nearWindow();
    expect(fetched).not.toHaveBeenCalled();
    expect(caption(root)).toBe('Sample data · Live data is unavailable');
  });

  it('asks again when the retry is pressed, and moves the focus to the chart', async () => {
    let answer: unknown = 500;
    const fetched = stubFetch(() => answer);
    const { root } = await mountWidget('uptime-bar', { src: '/status.json' });
    document.body.append(root.host);
    await nearWindow();
    const retry = root.querySelector<HTMLButtonElement>('.again button')!;
    answer = JSON.parse(dataOf(90));
    retry.click();
    await settle();
    expect(fetched).toHaveBeenCalledTimes(2);
    expect(caption(root)).toBe('0 INCIDENTS');
    expect(root.querySelector('.again')).toBeNull();
    expect(root.activeElement).toBe(chart(root));
    (chart(root) as HTMLElement).blur();
    expect(chart(root)?.hasAttribute('tabindex')).toBe(false);
  });

  it('shows no retry for an inline text that cannot be used, only the line', async () => {
    const { root } = await mountWidget('uptime-bar', { data: '{"days": 5}' });
    expect(caption(root)).toBe('Sample data · Live data is unavailable');
    expect(root.querySelector('.again button')).toBeNull();
    expect(bars(root)).toHaveLength(30);
  });
});

describe('the words of <uptime-bar> (S08)', () => {
  it('changes every word with its attribute', async () => {
    const { element, root } = await mountWidget('uptime-bar', {
      data: dataOf(30, { 0: 'degraded' }),
      days: '30',
    });
    const set = async (name: string, value: string) => {
      element.setAttribute(name, value);
      await settle();
    };
    await set('top-label', 'STATUS');
    await set('label', 'WEB');
    expect(root.querySelector('.label')?.textContent).toBe('STATUS // WEB');
    await set('degraded-text', 'SLOW');
    expect(root.querySelector('.head')?.textContent).toBe('SLOW');
    expect(bars(root).at(-1)!.title).toContain('· SLOW');
    await set('from-text', 'last {n} days');
    expect(root.querySelector('.ends span')?.textContent).toBe('last 30 days');
    await set('to-text', 'now');
    expect(root.querySelector('.ends')?.textContent).toBe('last 30 daysnow');
    await set('incidents-text', '{n} bad');
    expect(caption(root)).toBe('1 bad');
    await set('chart-name', '{uptime} of {n} days, {incidents}');
    expect(chart(root)?.getAttribute('aria-label')).toBe('96.7% of 30 days, 1 bad');
    const down = await mountWidget('uptime-bar', { data: dataOf(30, { 0: 'down' }), days: '30' });
    down.element.setAttribute('down-text', 'OUT');
    down.element.setAttribute('ok-text', 'FINE');
    await settle();
    expect(down.root.querySelector('.head')?.textContent).toBe('OUT');
    expect(bars(down.root).at(-1)!.title).toContain('· OUT');
    const ok = await mountWidget('uptime-bar', { data: dataOf(30), days: '30', 'ok-text': 'FINE' });
    expect(ok.root.querySelector('.head')?.textContent).toBe('FINE');
  });

  it('says the three shared words from the attributes, and from the language of the page without them', async () => {
    const { element, root } = await mountWidget('uptime-bar');
    element.setAttribute('sample-text', 'DEMO');
    await settle();
    expect(caption(root)).toBe('DEMO · 2 INCIDENTS');
    document.documentElement.lang = 'ru';
    element.removeAttribute('sample-text');
    await settle();
    const russian = await mountWidget('uptime-bar');
    expect(russian.root.querySelector('.caption')?.textContent).toBe('Пример данных · 2 INCIDENTS');
    const down = await mountWidget('uptime-bar', {
      data: 'nope',
      'unavailable-text': 'No data',
      'retry-label': 'Again',
    });
    expect(down.root.querySelector('.caption')?.textContent).toBe('Пример данных · No data');
  });

  it('uses the retry label for the button', async () => {
    stubFetch(() => 500);
    const { root } = await mountWidget('uptime-bar', { src: '/s.json', 'retry-label': 'Again' });
    await nearWindow();
    expect(root.querySelector('.again button')?.textContent).toBe('Again');
  });
});

describe('<uptime-bar> hostile values and the end of its life (S06, S07, P04)', () => {
  it('keeps its sample for an empty text, markup and a number where a list is expected', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const data of [
      '',
      '<img src=x onerror=alert(1)>',
      '5',
      '[1,2,3]',
      'null',
      '{"days":[null]}',
    ]) {
      const { root } = await mountWidget('uptime-bar', {
        data,
        days: '<b>x</b>',
        label: '<i>x</i>',
      });
      expect(bars(root)).toHaveLength(30);
      expect(root.querySelector('i')).toBeNull();
      expect(root.querySelector('.label')?.textContent).toBe('UPTIME-BAR // <i>x</i>');
    }
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('asks nothing and runs no timer of its own, and stops its request when it is removed', async () => {
    const timers = vi.getTimerCount();
    const signals: AbortSignal[] = [];
    vi.stubGlobal('fetch', (_: unknown, init?: RequestInit) => {
      signals.push(init?.signal as AbortSignal);
      return new Promise(() => {});
    });
    const { element } = await mountWidget('uptime-bar', { src: '/status.json' });
    expect(vi.getTimerCount()).toBe(timers);
    await nearWindow();
    expect(signals).toHaveLength(1);
    element.remove();
    await settle();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
  });

  it('uses no network without an address', async () => {
    const fetched = stubFetch(() => ({}));
    await mountWidget('uptime-bar');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('moves only where motion is allowed, and has no animation of its own', async () => {
    const { element } = await mountWidget('uptime-bar');
    const rules = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])];
    expect(rules.every((rule) => !/animation|transition/.test(rule.cssText))).toBe(true);
  });
});

describe('the custom properties of <uptime-bar> (L05)', () => {
  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-font',
    '--w-display',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('uptime-bar');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });

  it('keeps the retry button on one line with an ellipsis, so that WebKit does not push the card apart (US2.3)', async () => {
    const { element } = await mountWidget('uptime-bar');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toMatch(/\.again \.c-btn \{[^}]*white-space: nowrap/);
    expect(sheet).toMatch(/\.again \.c-btn \{[^}]*text-overflow: ellipsis/);
  });
});
