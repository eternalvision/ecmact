/*
 * The answers of the two services of the new set (US2.2, N08): what the scripts of the session give `repo-pulse` and
 * `local-price` instead of the real services. The shapes are the ones that were read from the services on
 * 22 December 2026 (see `measure/us2.2-record.md`); the numbers are the planted ones of a fixture, not real data.
 */

/** The stars that the fixture of GitHub answers: six digits, the longest count the widget has to fit (AC-07). */
export const fixtureStars = 123456;

/**
 * Makes the fifty-two weeks that `stats/commit_activity` answers: each `{ days, total, week }`, with the days
 * Sunday first.
 *
 * @returns {{days: number[], total: number, week: number}[]} The weeks.
 */
export const fixtureWeeks = () =>
  Array.from({ length: 52 }, (_, index) => {
    const days = Array.from(
      { length: 7 },
      (_, day) => ((index * 3 + day * 5) % 7) * (day === 0 || day === 6 ? 0 : 1),
    );
    return { days, total: days.reduce((a, b) => a + b, 0), week: 1_700_000_000 + index * 604_800 };
  });

/**
 * Answers a request to `api.github.com`: the repository, the commit activity, or, with `pending`, the `202` with an
 * empty object that GitHub gives while it counts the statistics.
 *
 * @param {URL} url - The address.
 * @param {{pending?: boolean}} [options] - `pending` makes the commit activity answer 202.
 * @returns {{status?: number, contentType: string, body: string}} The answer.
 */
export const githubAnswer = (url, { pending = false } = {}) => {
  if (url.pathname.endsWith('/stats/commit_activity'))
    return pending
      ? { status: 202, contentType: 'application/json; charset=utf-8', body: '{}' }
      : { contentType: 'application/json; charset=utf-8', body: JSON.stringify(fixtureWeeks()) };
  return {
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({
      full_name: 'octo/sample',
      stargazers_count: fixtureStars,
      forks_count: 56,
      pushed_at: '2026-12-15T09:30:00Z',
      open_issues_count: 7,
    }),
  };
};

/** The rates of the fixture of Frankfurter, against the euro. */
const perEuro = { EUR: 1, CZK: 24.3, USD: 1.06, GBP: 0.85 };

/**
 * Answers a request to `api.frankfurter.dev`: `/v1/latest?base=<from>&symbols=<to>` in the shape of the service, with
 * the rates cross-computed from the table; a currency the table does not know is a 404, as the service answers.
 *
 * @param {URL} url - The address.
 * @returns {{status?: number, contentType: string, body: string}} The answer.
 */
export const frankfurterAnswer = (url) => {
  const from = url.searchParams.get('base') ?? 'EUR';
  const wanted = (url.searchParams.get('symbols') ?? 'CZK,USD,GBP').split(',');
  if (!(from in perEuro) || wanted.some((code) => !(code in perEuro)))
    return { status: 404, contentType: 'application/json', body: '{"message":"not found"}' };
  const rates = Object.fromEntries(wanted.map((code) => [code, perEuro[code] / perEuro[from]]));
  return {
    contentType: 'application/json',
    body: JSON.stringify({ amount: 1, base: from, date: '2026-12-21', rates }),
  };
};
