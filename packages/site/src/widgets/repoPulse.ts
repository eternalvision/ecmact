import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { brutalCss, brutalFace, brutalLoud, brutalMono, useBrutal } from '@site/widgets/brutal';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss } from '@site/widgets/controls';
import { sharedWordAttributes, sharedWords } from '@site/widgets/hostData';
import { plain, widgetCss } from '@site/widgets/kit';
import { createFeed, origins, requestJson, type Feed } from '@site/widgets/net';
import { say, wordAttributes } from '@site/widgets/words';

const { div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'REPO-PULSE',
  'sample-footer': 'OWNER/REPO · SAMPLE',
  'weeks-text': '{n} WEEK|{n} WEEKS',
  'stars-name': '{n} star|{n} stars',
  'activity-name':
    'Commits a day over {weeks}, {n} commit in all|Commits a day over {weeks}, {n} commits in all',
};

/**
 * The sample of the widget (D202): the stars, and the commits of a day as the busiest hours of a week (`profile`)
 * times the busyness of each of the fourteen weeks (`weeks`). The scan of the words skips a record of this name.
 */
const sampleData = {
  stars: 842,
  profile: [0, 2, 4, 5, 4, 3, 1],
  weeks: [1, 2, 1, 3, 2, 1, 0, 2, 3, 3, 1, 2, 4, 2],
};

/** How many weeks the widget shows, and so the answer must hold. */
export const weekCount = 14;

/** What a whole answer holds: the stars, and the commits of every day of fourteen weeks, oldest week first. */
export interface Pulse {
  /** The stars of the repository. */
  stars: number;
  /** The weeks, each with the commits of its seven days, Sunday first. */
  weeks: number[][];
}

/**
 * Reads the attribute `repo` (AC-02): `owner/name` with the characters GitHub allows. An owner has up to 39 letters,
 * digits and single hyphens, and does not start or end with a hyphen; a name has up to 100 letters, digits, dots,
 * hyphens and underscores, and is not `.` or `..`. Anything else is not a repository, so no text of the page reaches
 * the address of a request.
 *
 * @param value - The value of the attribute.
 * @returns The repository as `owner/name`, or `undefined` for anything else.
 */
export const readRepo = (value: string) => {
  const [owner = '', name = '', ...rest] = value.trim().split('/');
  const fits =
    rest.length === 0 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(owner) &&
    /^[A-Za-z0-9._-]{1,100}$/.test(name) &&
    name !== '.' &&
    name !== '..';
  return fits ? `${owner}/${name}` : undefined;
};

/**
 * Checks the answer for a repository (N05): a number `stargazers_count` that is a whole number from 0 up.
 *
 * @param raw - The parsed JSON.
 * @returns The stars, or `undefined` for another shape.
 */
export const parseStars = (raw: unknown) => {
  const count = (raw as { stargazers_count?: unknown } | null)?.stargazers_count;
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : undefined;
};

/**
 * Checks the answer for the commit activity (N05): a list of weeks, each with seven whole numbers from 0 up in `days`.
 * The last fourteen weeks are kept. A list with fewer weeks, a week of another shape and the empty answer that GitHub
 * gives with the status 202 while it counts are not a whole answer.
 *
 * @param raw - The parsed JSON.
 * @returns The last fourteen weeks, or `undefined` for another shape.
 */
export const parseWeeks = (raw: unknown) => {
  if (!Array.isArray(raw) || raw.length < weekCount) return undefined;
  const weeks = (raw as unknown[]).slice(-weekCount).map((week) => {
    const days = (week as { days?: unknown } | null)?.days;
    return Array.isArray(days) &&
      days.length === 7 &&
      days.every((n) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
      ? (days as number[])
      : undefined;
  });
  return weeks.every((week) => week !== undefined) ? (weeks as number[][]) : undefined;
};

/**
 * Makes the sample: the same stars and the same fourteen weeks on every load, so that it never changes under the eye.
 *
 * @returns The sample, in the shape of an answer.
 */
export const samplePulse = (): Pulse => ({
  stars: sampleData.stars,
  weeks: sampleData.weeks.map((busy) => sampleData.profile.map((day) => day * busy)),
});

/**
 * Gives each day a level from 0 to 3 against the busiest day of the fourteen weeks: a day with a commit is at least 1.
 * The levels are the four colours of the board: white, the loud colour, red and black.
 *
 * @param weeks - The weeks.
 * @returns The levels, week by week, day by day.
 */
export const levels = (weeks: number[][]) => {
  const busiest = Math.max(1, ...weeks.flat());
  return weeks.flatMap((week) =>
    week.map((count) => (count === 0 ? 0 : Math.max(1, Math.ceil((count / busiest) * 3)))),
  );
};

const css = `
  .card { gap: 8px; padding: 26px 26px 0; font-size: 12px; }
  .label { padding-inline-end: 15px; font-size: 15px; line-height: 1; letter-spacing: 0; text-transform: none; }
  .body { display: contents; }
  .grid { display: grid; flex: none; grid-template-columns: repeat(${weekCount}, minmax(0, 1fr)); grid-template-rows: repeat(7, auto); grid-auto-flow: column; gap: 3px; }
  .cell { box-sizing: border-box; aspect-ratio: 1; border: 1.5px solid var(--w-fg, #000000); background: var(--w-bg, #ffffff); }
  .cell.l1 { background: var(--w-accent, ${brutalLoud}); }
  .cell.l2 { background: #ff3b1f; }
  .cell.l3 { background: var(--w-fg, #000000); }
  .row { display: flex; flex: none; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 4px 8px; }
  .stars { flex: 0 1 auto; max-width: 100%; font-family: var(--w-display, ${brutalFace}); font-size: 40px; font-weight: 400; line-height: 1; white-space: nowrap; }
  .stars.mid { font-size: 28px; }
  .stars.long { font-size: 20px; white-space: normal; overflow-wrap: anywhere; }
  .weeks { flex: none; max-width: 100%; margin-inline-start: auto; font-family: ${brutalMono}; font-size: 12px; font-weight: 700; line-height: normal; text-align: end; overflow-wrap: anywhere; }
  .caption { flex: none; margin: 0 -26px; padding: 10px 26px; background: var(--w-fg, #000000); color: var(--w-bg, #ffffff); font-size: 12px; font-weight: 400; line-height: normal; }
  .slot { display: contents; }
  .again { align-self: flex-start; max-width: 100%; }
  .again .c-btn { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; max-width: 100%; text-align: center; padding-block: 10px; line-height: 1.2; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<repo-pulse>`: a card of the brutal family with the stars of a public repository on GitHub and its
 * commits, a cell a day for fourteen weeks. It shows its sample from the first frame, marked in the label, and
 * replaces it only with a whole answer (the stars and the fourteen weeks). It asks GitHub with no key, no credentials,
 * no referrer and no redirect, only when it is near the window and the tab is visible, once, and again only when the
 * visitor retries after a failure; whatever the service says, a failure leaves the sample with one line and a retry.
 * The chart has a text that says what it shows.
 * It matches the board (D226): the label, the cells in four colours, the star count with the weeks beside it and a
 * black footer band with the repository, or the marked sample, or the line that says live data is unavailable.
 * Attributes: `repo` (`owner/name`; empty or anything else shows the sample), the words of the table of defaults
 * (`top-label`, `sample-footer`, `weeks-text`, `stars-name`, `activity-name`) and the two shared words
 * `unavailable-text` and `retry-label`, which follow the language of the page.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineRepoPulse = () =>
  defineWidget(
    'repo-pulse',
    ({ host, props }) => {
      useBrutal();
      const slug = computed(() => readRepo(props.repo), Object.is);
      const feed = signal<Feed<Pulse> | undefined>(undefined);
      effect(() => {
        const repo = slug.value;
        if (repo === undefined) return undefined;
        const next = untracked(() =>
          createFeed<Pulse>(host, async (cancel) => {
            const stars = await requestJson(`${origins.github}/repos/${repo}`, parseStars, cancel);
            const weeks = await requestJson(
              `${origins.github}/repos/${repo}/stats/commit_activity`,
              parseWeeks,
              cancel,
            );
            return { stars, weeks };
          }),
        );
        feed.value = next;
        untracked(() => {
          next.start();
        });
        return () => {
          next.stop();
          feed.value = undefined;
        };
      });
      const words = computed(() => sharedWords({ ...props, sampleText: '' }));
      const live = computed(() => feed.value?.data.value);
      const unavailable = computed(() => feed.value?.state.value === 'unavailable');
      const pulse = computed(() => live.value ?? samplePulse());
      const total = computed(() => pulse.value.weeks.flat().reduce((sum, count) => sum + count, 0));
      const footer = computed(() => {
        if (unavailable.value) return `${props.sampleFooter} · ${words.value.unavailable}`;
        return live.value && slug.value ? slug.value : props.sampleFooter;
      });
      const starsName = computed(() => say(props.starsName, { n: pulse.value.stars }));
      const big = computed(() => `★ ${plain(pulse.value.stars)}`);
      const weeksText = computed(() => say(props.weeksText, { n: weekCount }));
      const activityName = computed(() =>
        say(props.activityName, { n: total.value, weeks: weeksText.value }),
      );
      /** Asks again after a failure, and keeps the focus where the button was. */
      const again = () => {
        feed.peek()?.retry();
        // the chart takes the focus only now, so that a press on it elsewhere still holds the card.
        chart.tabIndex = -1;
        chart.addEventListener('blur', () => chart.removeAttribute('tabindex'), { once: true });
        chart.focus();
      };
      /**
       * Makes the retry button, whole in its title when a long label is shortened.
       *
       * @returns The button.
       */
      const retryButton = () => {
        const button = action({ label: words.value.retry, onpress: again });
        button.title = words.value.retry;
        return button;
      };
      const starsClass = computed(() => {
        const size = big.value.length > 7 ? ' long' : big.value.length > 5 ? ' mid' : '';
        return `stars${size}`;
      });
      const chart = div({ class: 'grid', role: 'img', 'aria-label': activityName }, () =>
        levels(pulse.value.weeks).map((level) => span({ class: `cell l${level}` })),
      );
      return card(
        () => props.topLabel,
        [
          chart,
          div(
            { class: 'row' },
            div(
              { class: starsClass, title: starsName },
              span({ 'aria-hidden': 'true' }, big),
              span({ class: 'c-vh' }, starsName),
            ),
            span({ class: 'weeks' }, weeksText),
          ),
          div({ class: 'slot' }, () =>
            unavailable.value && slug.value ? div({ class: 'again' }, retryButton()) : null,
          ),
          div({ class: 'c-vh', role: 'status' }, () =>
            unavailable.value ? words.value.unavailable : '',
          ),
          // not the caption of the shell: the band reaches the edges of the card and holds under raised text spacing; the
          // clamp is inside the padding of the band, so that a third line does not show in it.
          div({ class: 'caption' }, div({ class: 'clamp', title: footer }, footer)),
        ],
      );
    },
    {
      attributes: {
        repo: '',
        ...wordAttributes(wordDefaults),
        unavailableText: sharedWordAttributes.unavailableText,
        retryLabel: sharedWordAttributes.retryLabel,
      },
      css: widgetCss(cardCss + brutalCss + controlsCss + css),
    },
  );
