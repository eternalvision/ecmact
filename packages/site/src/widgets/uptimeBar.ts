import { computed, defineWidget, tags } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss } from '@site/widgets/controls';
import { hiTechCss, hiTechFace, useHiTech } from '@site/widgets/hiTech';
import { hostData, sharedWordAttributes, sharedWords } from '@site/widgets/hostData';
import { plain, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'UPTIME-BAR',
  label: 'API',
  'ok-text': 'ALL SYSTEMS GO',
  'degraded-text': 'DEGRADED',
  'down-text': 'DOWN',
  'from-text': '{n} DAY AGO|{n} DAYS AGO',
  'to-text': 'TODAY',
  'incidents-text': '{n} INCIDENT|{n} INCIDENTS',
  'chart-name':
    'Uptime {uptime} in the last {n} day, {incidents}|Uptime {uptime} in the last {n} days, {incidents}',
};

/**
 * The sample of the widget (D202): where its two incidents fall, as shares of the days. The scan of the words skips
 * a record of this name, so sample and template data stand here and nowhere else.
 */
const sampleData = { degradedAt: 0.31, downAt: 0.71 };

/** The state of a day: the three the host data may say, and `unknown` for a day it does not mention. */
export type DayState = 'ok' | 'degraded' | 'down' | 'unknown';

/** A day of the chart. */
export interface Day {
  /** The date, `YYYY-MM-DD`, in UTC. */
  date: string;
  /** What the host data says of it. */
  state: DayState;
}

/** A bar of the chart: one day, or a group of days under the worst state of them. */
export interface Bar {
  /** The first date of the group. */
  from: string;
  /** The last date of the group; the same as `from` for one day. */
  to: string;
  /** The worst state of the group. */
  state: DayState;
}

/** How bad each state is; a group shows its worst. An unknown day is worse than a good one: no good is claimed. */
const badness: Record<DayState, number> = { ok: 0, unknown: 1, degraded: 2, down: 3 };

/** The days a `days` that is no number from 1 to 365 stands for. */
const usualDays = 90;

/** The most bars that the chart draws (B10). */
const mostBars = 30;

/** The length of a day, in milliseconds. */
const dayMs = 86_400_000;

/**
 * Reads the `days` attribute (B10): a whole number from 1 to 365; anything else counts as 90.
 *
 * @param value - The value of the attribute, a number or `NaN`.
 * @returns The number of days.
 */
export const dayCount = (value: number) =>
  Number.isFinite(value) && value >= 1 && value <= 365 ? Math.floor(value) : usualDays;

/**
 * Checks the shape of the host data (section 7.5): `{ "days": [{ "date": "YYYY-MM-DD", "state": "ok" or "degraded" or
 * "down" }] }`. A day of another shape is left out; data with no day left is another shape.
 *
 * @param raw - The parsed JSON.
 * @returns The state of each date that the data names, or `undefined` for another shape.
 */
export const parseDays = (raw: unknown) => {
  const list = (raw as { days?: unknown } | null)?.days;
  if (!Array.isArray(list)) return undefined;
  const known = new Map<string, Exclude<DayState, 'unknown'>>();
  list.forEach((item: unknown) => {
    const { date, state } = (item ?? {}) as { date?: unknown; state?: unknown };
    if (
      typeof date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      (state === 'ok' || state === 'degraded' || state === 'down')
    )
      known.set(date, state);
  });
  return known.size > 0 ? known : undefined;
};

/**
 * Lists the days that end today, oldest first.
 *
 * @param count - How many days.
 * @param now - The time of today, in milliseconds.
 * @param pick - Gives the state of a date, and its place in the list.
 * @returns The days.
 */
export const windowDays = (
  count: number,
  now: number,
  pick: (date: string, index: number) => DayState,
): Day[] =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(now - (count - 1 - index) * dayMs).toISOString().slice(0, 10);
    return { date, state: pick(date, index) };
  });

/**
 * Makes the sample days: two incidents, a degraded day and a down day, at the places of `sampleData`.
 *
 * @param count - How many days.
 * @param now - The time of today, in milliseconds.
 * @returns The days.
 */
export const sampleDays = (count: number, now: number) =>
  windowDays(count, now, (_, index) => {
    if (index === Math.floor(count * sampleData.downAt)) return 'down';
    return index === Math.floor(count * sampleData.degradedAt) ? 'degraded' : 'ok';
  });

/**
 * Groups the days into bars (B10): one bar a day up to thirty days; for more, thirty groups of whole days whose
 * sizes differ by at most one, the oldest groups taking the extra day. A bar shows the worst state of its group.
 *
 * @param days - The days, oldest first.
 * @returns The bars, oldest first.
 */
export const groupDays = (days: Day[]): Bar[] => {
  const groups = Math.min(days.length, mostBars);
  const base = Math.floor(days.length / groups);
  const extra = days.length % groups;
  let at = 0;
  return Array.from({ length: groups }, (_, group) => {
    const part = days.slice(at, (at += base + (group < extra ? 1 : 0)));
    return {
      from: (part[0] as Day).date,
      to: (part[part.length - 1] as Day).date,
      state: part.reduce<DayState>(
        (worst, day) => (badness[day.state] > badness[worst] ? day.state : worst),
        'ok',
      ),
    };
  });
};

const css = `
  .head { font-family: var(--w-display, ${hiTechFace}); font-size: 30px; font-weight: 700; line-height: 1; letter-spacing: 0.02em; color: var(--w-fg, #e8fcff); overflow-wrap: anywhere; }
  .bars { display: flex; align-items: flex-end; gap: 2px; height: 46px; margin-top: 16px; }
  .bars:focus-visible { outline: 3px solid var(--w-focus, var(--w-accent, #3cf0ff)); outline-offset: 4px; }
  .bar { box-sizing: border-box; flex: 1 1 0; min-width: 0; height: 100%; border-radius: 1px; background: var(--w-ok, var(--w-accent, #3cf0ff)); }
  .bar.degraded { height: 66%; background: var(--w-warn, #ffc24b); }
  .bar.down { height: 33%; background: var(--w-down, #ff6b6b); }
  .bar.unknown { background: none; border: 1px dashed #8fd9e2; }
  .ends { display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; font-size: 12px; color: #8fd9e2; }
  .ends span { min-width: 0; flex: 0 1 auto; }
  .ends span:last-child { flex: none; max-width: 50%; }
  .again { margin-top: 10px; align-self: flex-start; max-width: 100%; }
  .again .c-btn { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; max-width: 100%; text-align: center; padding-block: 10px; line-height: 1.2; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<uptime-bar>`: a status card of the hi-tech family. It draws one bar a day up to thirty days and thirty
 * bars for more, each under the worst state of its days with its dates in a title, a headline for today and the
 * count of incidents. An incident has a shape (a lower bar) as well as a colour, and the chart has a text that says
 * the uptime and the incidents. Without data it shows a sample and says so; with `data`, or the JSON at the address
 * of `src`, it shows the days of that data, and a day the data does not name as unknown. When the data cannot be read
 * it keeps the sample, says so in one line and offers a retry.
 * Attributes: `days` (1 to 365, default 90), `src` (a JSON address), `data` (the JSON itself, which wins over `src`),
 * the words of the table of defaults (`top-label`, `label`, `ok-text`, `degraded-text`, `down-text`, `from-text`,
 * `to-text`, `incidents-text`, `chart-name`) and the three shared words `sample-text`, `unavailable-text` and
 * `retry-label`, which follow the language of the page.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`,
 * `--w-focus`, `--w-ok`, `--w-warn`, `--w-down`.
 *
 * @returns The registered element class.
 */
export const defineUptimeBar = () =>
  defineWidget(
    'uptime-bar',
    ({ host, props }) => {
      useHiTech();
      const feed = hostData(
        host,
        () => props.data,
        () => props.src,
        parseDays,
      );
      /**
       * Lists the days that the chart shows.
       *
       * @returns The days, oldest first.
       */
      const days = computed(() => {
        const count = dayCount(Number(props.days));
        const known = feed.data.value;
        const now = Date.now();
        return known
          ? windowDays(count, now, (date) => known.get(date) ?? 'unknown')
          : sampleDays(count, now);
      });
      const bars = computed(() => groupDays(days.value));
      const incidents = computed(
        () => days.value.filter((day) => day.state === 'degraded' || day.state === 'down').length,
      );
      const words = computed(() => sharedWords(props));
      const incidentsText = computed(() => say(props.incidentsText, { n: incidents.value }));
      const headline = computed(() => {
        const today = (days.value[days.value.length - 1] as Day).state;
        if (today === 'ok') return props.okText;
        if (today === 'degraded') return props.degradedText;
        return today === 'down' ? props.downText : '–';
      });
      const chartName = computed(() => {
        const known = days.value.filter((day) => day.state !== 'unknown');
        const good = known.filter((day) => day.state === 'ok').length;
        return say(props.chartName, {
          n: days.value.length,
          uptime: known.length > 0 ? `${plain((good / known.length) * 100, 1)}%` : '–',
          incidents: incidentsText.value,
        });
      });
      const caption = computed(() => {
        if (feed.state.value === 'unavailable')
          return `${words.value.sample} · ${words.value.unavailable}`;
        return feed.state.value === 'live'
          ? incidentsText.value
          : `${words.value.sample} · ${incidentsText.value}`;
      });
      /**
       * Names a bar for the mouse: its dates, and the word of an incident.
       *
       * @param bar - The bar.
       * @returns The title.
       */
      const titleOf = (bar: Bar) => {
        const dates = bar.from === bar.to ? bar.from : `${bar.from} – ${bar.to}`;
        if (bar.state === 'degraded') return `${dates} · ${props.degradedText}`;
        return bar.state === 'down' ? `${dates} · ${props.downText}` : dates;
      };
      const fromLine = computed(() => say(props.fromText, { n: days.value.length }));
      const toLine = computed(() => props.toText);
      let chart: HTMLElement | undefined;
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
      /** Asks the data again, and keeps the focus where the button was. */
      const again = () => {
        feed.retry();
        if (!chart) return;
        // the chart takes the focus only now, so that a press on it elsewhere still holds the card.
        chart.tabIndex = -1;
        chart.addEventListener('blur', () => chart?.removeAttribute('tabindex'), { once: true });
        chart.focus();
      };
      return card(
        () => `${props.topLabel} // ${props.label}`,
        [
          div({ class: 'head clamp', title: headline }, headline),
          div(
            {
              class: 'bars',
              role: 'img',
              'aria-label': chartName,
              /**
               * Keeps the element, to give it the focus after a retry.
               *
               * @param element - The chart.
               */
              ref: (element: HTMLElement) => {
                chart = element;
              },
            },
            () => bars.value.map((bar) => span({ class: `bar ${bar.state}`, title: titleOf(bar) })),
          ),
          div(
            { class: 'ends', 'aria-hidden': 'true' },
            span({ class: 'clamp', title: fromLine }, fromLine),
            span({ class: 'clamp', title: toLine }, toLine),
          ),
          div({ class: 'slot' }, () =>
            feed.state.value === 'unavailable' && props.data.trim() === ''
              ? div({ class: 'again' }, retryButton())
              : null,
          ),
          div({ class: 'c-vh', role: 'status' }, () =>
            feed.state.value === 'unavailable' ? words.value.unavailable : '',
          ),
        ],
        () => caption.value,
      );
    },
    {
      attributes: {
        days: 90,
        src: '',
        data: '',
        ...wordAttributes(wordDefaults),
        ...sharedWordAttributes,
      },
      css: widgetCss(cardCss + hiTechCss + controlsCss + css),
    },
  );
