import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defineRepoPulse,
  levels,
  parseStars,
  parseWeeks,
  readRepo,
  samplePulse,
  weekCount,
} from '@site/widgets/repoPulse';
import { origins, requestLimitMs } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, answerOnce, hang, settle, stubNear } from '@tests/widgets/network';

defineRepoPulse();

/**
 * Makes the weeks that GitHub answers: `count` weeks of `{ days, total, week }`.
 *
 * @param count - How many weeks.
 * @param each - The commits of every day.
 * @returns The weeks.
 */
const weeks = (count: number, each = 1) =>
  Array.from({ length: count }, (_, week) => ({
    days: Array.from({ length: 7 }, () => each),
    total: each * 7,
    week: 1_700_000_000 + week * 604_800,
  }));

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

const retry = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.again .c-btn');
const label = (root: ShadowRoot) => root.querySelector('.label')?.textContent;
const footer = (root: ShadowRoot) => root.querySelector('.caption')?.textContent;
const cells = (root: ShadowRoot) => [...root.querySelectorAll('.cell')];
const chartName = (root: ShadowRoot) => root.querySelector('.grid')?.getAttribute('aria-label');

describe('the repository name (AC-02)', () => {
  it.each(['eternalvision/ecmact', 'a/b', 'a-b/c.d_e-f', ' owner/name ', 'A1/Z9'])(
    'takes %j as a repository',
    (value) => expect(readRepo(value)).toBe(value.trim()),
  );

  it.each([
    '',
    'owner',
    'owner/',
    '/name',
    'a/b/c',
    '-a/b',
    'a-/b',
    'a--b/c',
    'a_b/c',
    'a b/c',
    'owner/na me',
    'owner/..',
    'owner/.',
    '../etc',
    'owner/name?x=1',
    'owner/name#x',
    'о/р',
    `${'a'.repeat(40)}/b`,
    `a/${'b'.repeat(101)}`,
  ])('takes %j as no repository', (value) => expect(readRepo(value)).toBeUndefined());

  it('fits an owner of 39 characters and a name of 100', () => {
    expect(readRepo(`${'a'.repeat(39)}/${'b'.repeat(100)}`)).toBe(
      `${'a'.repeat(39)}/${'b'.repeat(100)}`,
    );
  });
});

describe('reading the answers (AC-02, N05)', () => {
  it('takes the stars as a whole number from 0 up', () => {
    expect(parseStars({ stargazers_count: 0 })).toBe(0);
    expect(parseStars({ stargazers_count: 1284 })).toBe(1284);
    [
      {},
      null,
      7,
      'x',
      { stargazers_count: '5' },
      { stargazers_count: -1 },
      { stargazers_count: 1.5 },
      { stargazers_count: Infinity },
    ].forEach((raw) => expect(parseStars(raw)).toBeUndefined());
  });

  it('keeps the last fourteen weeks of seven days', () => {
    const kept = parseWeeks(weeks(52))!;
    expect(kept).toHaveLength(weekCount);
    kept.forEach((week) => expect(week).toHaveLength(7));
    expect(parseWeeks(weeks(14))).toHaveLength(14);
  });

  it.each([
    ['fewer than fourteen weeks', weeks(13)],
    ['the empty answer of a pending count', {}],
    ['null', null],
    ['text', 'x'],
    ['a week with six days', [...weeks(13), { days: [1, 2, 3, 4, 5, 6] }]],
    ['a negative day', [...weeks(13), { days: [1, 1, 1, 1, 1, 1, -1] }]],
    ['a day that is text', [...weeks(13), { days: [1, 1, 1, 1, 1, 1, '1'] }]],
    ['a week that is null', [...weeks(13), null]],
  ])('does not take %s', (_name, raw) => expect(parseWeeks(raw)).toBeUndefined());

  it('makes the same sample every time, with fourteen weeks of seven days', () => {
    const sample = samplePulse();
    expect(sample).toEqual(samplePulse());
    expect(sample.weeks).toHaveLength(14);
    sample.weeks.forEach((week) => expect(week).toHaveLength(7));
    expect(sample.stars).toBe(842);
  });

  it('gives each day a level from 0 to 3 against the busiest day, and a commit is at least 1', () => {
    expect(levels([[0, 1, 50, 100, 25, 75, 0]])).toEqual([0, 1, 2, 3, 1, 3, 0]);
    expect(levels([[0, 0, 0, 0, 0, 0, 0]])).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('the sample (AC-02, N04)', () => {
  it('shows the sample from the first frame, marked in its label, and asks nothing without a repo', async () => {
    const fetchMock = answerOnce({});
    const { root, text } = await mountWidget('repo-pulse');
    NearObserver.say(true);
    await settle();
    expect(label(root)).toBe('REPO-PULSE');
    expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
    expect(text()).toContain('★ 842');
    expect(cells(root)).toHaveLength(98);
    expect(root.querySelector('.weeks')?.textContent).toBe('14 WEEKS');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['not a repo', 'a/b/c', '../x', 'owner/..'])(
    'keeps the sample and asks nothing for the repo %j',
    async (repo) => {
      const fetchMock = answerOnce({});
      const { root } = await mountWidget('repo-pulse', { repo });
      NearObserver.say(true);
      await settle();
      expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('keeps the sample under the footer of the sample while it waits for a repository', async () => {
    answerOnce(hang);
    const { root } = await mountWidget('repo-pulse', { repo: 'eternalvision/ecmact' });
    expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
    NearObserver.say(true);
    await settle();
    expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
  });

  it('names what the chart shows, with the commits in all', async () => {
    const { root } = await mountWidget('repo-pulse');
    expect(chartName(root)).toMatch(/^Commits a day over 14 WEEKS, [\d,]+ commits in all$/);
    expect(root.querySelector('.grid')?.getAttribute('role')).toBe('img');
  });
});

describe('the live answer (AC-02, AC-05)', () => {
  it('replaces the sample with a whole answer and shows the repository in the footer', async () => {
    const fetchMock = answerOnce({ stargazers_count: 123456 }, weeks(52, 2));
    const { root, text } = await mountWidget('repo-pulse', { repo: 'eternalvision/ecmact' });
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]![0])).toBe(
      `${origins.github}/repos/eternalvision/ecmact`,
    );
    expect(String(fetchMock.mock.calls[1]![0])).toBe(
      `${origins.github}/repos/eternalvision/ecmact/stats/commit_activity`,
    );
    expect(label(root)).toBe('REPO-PULSE');
    expect(footer(root)).toBe('eternalvision/ecmact');
    expect(text()).toContain('★ 123,456');
    expect(root.querySelector('.stars')?.getAttribute('title')).toBe('123,456 stars');
    expect(chartName(root)).toBe('Commits a day over 14 WEEKS, 196 commits in all');
    expect(cells(root).every((cell) => cell.classList.contains('l3'))).toBe(true);
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('asks with no credentials, no referrer, no redirect and no key, and once', async () => {
    const fetchMock = answerOnce({ stargazers_count: 5 }, weeks(14));
    await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    NearObserver.say(false);
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    fetchMock.mock.calls.forEach(([, init]) => {
      expect(init).toMatchObject({
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        mode: 'cors',
      });
      expect(init?.headers).toBeUndefined();
    });
  });

  it('asks only when the widget is near the window and the tab is visible', async () => {
    const fetchMock = answerOnce({ stargazers_count: 5 }, weeks(14));
    await mountWidget('repo-pulse', { repo: 'a/b' });
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    NearObserver.say(true);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shortens the count of six digits and keeps its full name', async () => {
    answerOnce({ stargazers_count: 999_999_999 }, weeks(14));
    const { root } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('.stars')?.className).toBe('stars long');
    expect(root.querySelector('.stars')?.getAttribute('title')).toBe('999,999,999 stars');
  });

  it('sizes the count by its length: 40 pixels up to five characters, then smaller', async () => {
    answerOnce({ stargazers_count: 1284 }, weeks(14));
    const { root } = await mountWidget('repo-pulse', { repo: 'a/b' });
    expect(root.querySelector('.stars')?.className).toBe('stars');
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('.stars')?.className).toBe('stars mid');
    document.body.replaceChildren();
    answerOnce({ stargazers_count: 12345 }, weeks(14));
    const large = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(large.root.querySelector('.stars')?.className).toBe('stars long');
    document.body.replaceChildren();
    answerOnce({ stargazers_count: 12 }, weeks(14));
    const small = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(small.root.querySelector('.stars')?.className).toBe('stars');
  });

  it('shows the full name of a repository of 39 and 100 characters in the footer, shortened by the card', async () => {
    const name = `${'a'.repeat(39)}/${'b'.repeat(100)}`;
    answerOnce({ stargazers_count: 1 }, weeks(14));
    const { root } = await mountWidget('repo-pulse', { repo: name });
    NearObserver.say(true);
    await settle();
    expect(footer(root)).toBe(name);
    expect(root.querySelector('.caption .clamp')?.getAttribute('title')).toBe(name);
    expect(root.querySelector('.caption .clamp')?.textContent).toBe(name);
  });

  it('follows a change of repo with a new request and goes back to the sample', async () => {
    const fetchMock = answerOnce(
      { stargazers_count: 5 },
      weeks(14),
      { stargazers_count: 9 },
      weeks(14),
    );
    const { element, root } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(footer(root)).toBe('a/b');
    NearObserver.say(false);
    element.setAttribute('repo', 'c/d');
    await settle();
    expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
    NearObserver.say(true);
    await settle();
    expect(String(fetchMock.mock.calls[2]![0])).toBe(`${origins.github}/repos/c/d`);
    expect(footer(root)).toBe('c/d');
    element.setAttribute('repo', 'nonsense');
    await settle();
    expect(footer(root)).toBe('OWNER/REPO · SAMPLE');
  });

  it('writes the words the host page sets, and the shared words of the language of the page', async () => {
    document.documentElement.lang = 'ru';
    answerOnce(500);
    const { element, root, text } = await mountWidget('repo-pulse', {
      repo: 'a/b',
      'top-label': 'РЕПО',
      'weeks-text': '{n} НЕДЕЛЬ',
      'sample-footer': 'ВЛАДЕЛЕЦ/РЕПО · ПРИМЕР',
    });
    NearObserver.say(true);
    await settle();
    expect(label(root)).toBe('РЕПО');
    expect(root.querySelector('.weeks')?.textContent).toBe('14 НЕДЕЛЬ');
    expect(text()).toContain('Живые данные недоступны');
    expect(retry(root)!.textContent).toBe('Повторить');
    element.setAttribute('unavailable-text', 'нет связи');
    element.setAttribute('retry-label', 'ещё раз');
    await settle();
    expect(text()).toContain('нет связи');
    expect(retry(root)!.textContent).toBe('ещё раз');
  });
});

describe('failures (AC-06, N06)', () => {
  it.each([
    ['an error status', 500],
    ['403', 403],
    ['429', 429],
    ['404', 404],
    ['another shape of the repository', { name: 'x' }],
    ['text', 'x'],
  ])(
    'keeps the sample with one line and a retry after %s of the first request',
    async (_n, answer) => {
      const fetchMock = answerOnce(answer, { stargazers_count: 7 }, weeks(14));
      const { root, text } = await mountWidget('repo-pulse', { repo: 'a/b' });
      NearObserver.say(true);
      await settle();
      expect(footer(root)).toBe('OWNER/REPO · SAMPLE · Live data is unavailable');
      expect(root.querySelector('[role="status"]')?.textContent).toBe('Live data is unavailable');
      expect(text()).toContain('★ 842');
      expect(retry(root)!.textContent).toBe('Try again');
      vi.advanceTimersByTime(60_000);
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['the 202 of a pending count with its empty body', {}],
    ['an error status', 429],
    ['too few weeks', weeks(5)],
    ['weeks of another shape', [{ days: 'x' }]],
  ])(
    'keeps the sample after %s of the activity, with the stars of the first request left out',
    async (_n, answer) => {
      answerOnce({ stargazers_count: 7 }, answer);
      const { root, text } = await mountWidget('repo-pulse', { repo: 'a/b' });
      NearObserver.say(true);
      await settle();
      expect(footer(root)).toBe('OWNER/REPO · SAMPLE · Live data is unavailable');
      expect(text()).toContain('★ 842');
      expect(text()).not.toContain('★ 7');
      expect(text()).toContain('Live data is unavailable');
    },
  );

  it('asks once more only when the visitor presses the retry, and shows the live answer then', async () => {
    const fetchMock = answerOnce(429, { stargazers_count: 7 }, weeks(14));
    const { root, text } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    retry(root)!.click();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(footer(root)).toBe('a/b');
    expect(text()).toContain('★ 7');
    expect(retry(root)).toBeNull();
  });

  it('keeps the focus on the chart when the retry is pressed', async () => {
    answerOnce(429, 429);
    const { root } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    retry(root)!.click();
    await settle();
    const chart = root.querySelector<HTMLElement>('.grid')!;
    expect(chart.getAttribute('tabindex')).toBe('-1');
    expect(root.activeElement).toBe(chart);
    chart.dispatchEvent(new FocusEvent('blur'));
    expect(chart.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps the live answer when the repo is written another way, and asks nothing again', async () => {
    const fetchMock = answerOnce({ stargazers_count: 7 }, weeks(14), 429);
    const { element, text } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    element.setAttribute('repo', ' a/b ');
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(text()).toContain('★ 7');
  });

  it('keeps the sample when the policy of the page refuses the request, and when it takes too long', async () => {
    answerOnce(() => Promise.reject(new TypeError('blocked')));
    const first = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(first.text()).toContain('Live data is unavailable');
    document.body.replaceChildren();
    stubNear();
    answerOnce(hang);
    const second = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await vi.advanceTimersByTimeAsync(requestLimitMs + 10);
    expect(second.text()).toContain('Live data is unavailable');
  });

  it('shows the retry only for a repository, never for the sample of an empty repo', async () => {
    const { root } = await mountWidget('repo-pulse');
    NearObserver.say(true);
    await settle();
    expect(retry(root)).toBeNull();
  });
});

describe('leaving the page (AC-05)', () => {
  it('aborts the request when the widget leaves the window, and when it is removed', async () => {
    let signal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      signal = init?.signal;
      return new Promise<Response>(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);
    const { element } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(signal?.aborted).toBe(false);
    NearObserver.say(false);
    await settle();
    expect(signal?.aborted).toBe(true);
    NearObserver.say(true);
    await settle();
    expect(signal?.aborted).toBe(false);
    element.remove();
    await settle();
    expect(signal?.aborted).toBe(true);
  });

  it('keeps nothing of an answer in a storage or a cookie', async () => {
    const set = vi.spyOn(Storage.prototype, 'setItem');
    answerOnce({ stargazers_count: 5 }, weeks(14));
    await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(set).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});

describe('an answer that is not trusted (N05)', () => {
  it('writes markup and long text as text, never as elements', async () => {
    answerOnce({ stargazers_count: 5, name: '<img src=x onerror=alert(1)>' }, weeks(14));
    const { root } = await mountWidget('repo-pulse', { repo: 'a/b' });
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('img')).toBeNull();
  });
});
