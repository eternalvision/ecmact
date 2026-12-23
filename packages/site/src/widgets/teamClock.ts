import { computed, defineWidget, effect, signal, tags } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { fontFamily, readRecords, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, i, li, span, ul } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'team-clock',
  'count-text': '{n} of {total}',
  'awake-text': 'awake now',
  'away-text': 'away',
  'overlap-text': 'overlap {from}–{to} {zone}',
  'no-overlap-text': 'no shared hours',
  'zones-name': 'Local time of the team',
};

/**
 * The sample of the widget (D202): a team of three cities, shown when `zones` is missing or is not a list of known
 * zones. The scan of the words skips a record of this name.
 */
const sampleData = [
  { city: 'Prague', zone: 'Europe/Prague' },
  { city: 'New York', zone: 'America/New_York' },
  { city: 'Tokyo', zone: 'Asia/Tokyo' },
];

/**
 * The hours that `hours` stands for when it is missing or is not a range. With the sample they give the state of the
 * board card (two of three awake at 22:14 in Prague) and leave an hour or two that all three share.
 */
const usualHours = '06:00-22:00';

/** The most zones that the widget shows; a longer list is not a team of this card and shows the sample. */
export const mostZones = 8;

/** A place of the team: the name to show and the zone of the browser that tells its time. */
export interface Zone {
  /** The name to show. */
  city: string;
  /** The name of the zone in the database of the browser, such as `Europe/Prague`. */
  zone: string;
}

/** A range of hours in a day, as minutes from midnight. The end is the first minute that is no longer inside. */
export interface Hours {
  /** The first minute inside. */
  from: number;
  /** The first minute after the range; the range crosses midnight when it is below `from`. */
  to: number;
}

/** The length of a minute and of a day, in the units that the rule counts in. */
const minuteMs = 60_000;
const dayMinutes = 1440;

/** The formatters of the browser, by zone, so that the rule makes each one once. */
const formatters = new Map<string, Intl.DateTimeFormat | undefined>();

/**
 * Finds the formatter of a zone, or `undefined` for a name that the browser does not know.
 *
 * @param zone - The name of the zone.
 * @returns The formatter, which writes the parts of a time in that zone.
 */
const formatterOf = (zone: string) => {
  if (!formatters.has(zone)) {
    try {
      formatters.set(
        zone,
        new Intl.DateTimeFormat('en-US', {
          timeZone: zone,
          hourCycle: 'h23',
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          hour: 'numeric',
          minute: 'numeric',
          second: 'numeric',
        }),
      );
    } catch {
      formatters.set(zone, undefined);
    }
  }
  return formatters.get(zone);
};

/**
 * Tells whether the browser knows a zone.
 *
 * @param zone - The name of the zone.
 * @returns True when it does.
 */
export const knownZone = (zone: string) => formatterOf(zone) !== undefined;

/**
 * Reads the attribute `zones` (AC-05): a JSON list of `{ city, zone }`, one to eight places, each with a name and a
 * zone that the browser knows. Anything else, a single place that does not fit included, is not a team, so no part of
 * it is shown.
 *
 * @param value - The value of the attribute.
 * @returns The places, or `undefined` for anything else.
 */
export const readZones = (value: string) => {
  const records = readRecords(value);
  if (!records || records.length === 0 || records.length > mostZones) return undefined;
  if (records.length !== (JSON.parse(value) as unknown[]).length) return undefined;
  const places = records.map(({ city, zone }) =>
    typeof city === 'string' && city.trim() !== '' && typeof zone === 'string' && knownZone(zone)
      ? { city: city.trim(), zone }
      : undefined,
  );
  return places.every((place) => place !== undefined) ? (places as Zone[]) : undefined;
};

/**
 * Reads one end of a range: `H:MM` with an hour from 0 to 23 (24:00 is allowed for the end of a day).
 *
 * @param text - The text.
 * @param end - Whether it is the end of a range, which may be 24:00.
 * @returns The minutes from midnight, or `undefined`.
 */
const readTime = (text: string, end: boolean) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return undefined;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  const most = end ? dayMinutes : dayMinutes - 1;
  return Number(match[2]) < 60 && minutes <= most ? minutes : undefined;
};

/**
 * Reads the attribute `hours` (AC-05): two times of a day with a hyphen or a dash between them, such as
 * `08:00-22:00` or, across midnight, `22:00-06:00`. A range of no length is not a range.
 *
 * @param value - The value of the attribute.
 * @returns The range, or `undefined` for anything else.
 */
export const readHours = (value: string): Hours | undefined => {
  const parts = value.split(/\s*[-–—]\s*/);
  if (parts.length !== 2) return undefined;
  const from = readTime(parts[0] as string, false);
  const to = readTime(parts[1] as string, true);
  return from === undefined || to === undefined || from === to ? undefined : { from, to };
};

/**
 * Finds how far a zone is from UTC at a moment, in minutes, as the database of the browser says (summer time included).
 *
 * @param zone - The name of a zone that the browser knows.
 * @param moment - The moment, in milliseconds.
 * @returns The offset in minutes; east of Greenwich is positive.
 */
export const offsetAt = (zone: string, moment: number) => {
  const parts = (formatterOf(zone) as Intl.DateTimeFormat).formatToParts(moment);
  /**
   * Reads one part of the time.
   *
   * @param type - The kind of part.
   * @returns The number.
   */
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const written = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round((written - Math.floor(moment / 1000) * 1000) / minuteMs);
};

/**
 * Tells whether a minute of the day is inside a range, which may cross midnight.
 *
 * @param minute - The minute of the day, 0 to 1439.
 * @param hours - The range.
 * @returns True when the minute is inside; the end is not.
 */
export const insideHours = (minute: number, hours: Hours) =>
  hours.from < hours.to
    ? minute >= hours.from && minute < hours.to
    : minute >= hours.from || minute < hours.to;

/**
 * Finds the minute of the local day of a place at a moment.
 *
 * @param offset - The offset of the zone, in minutes.
 * @param moment - The moment, in minutes since 1970.
 * @returns The minute, 0 to 1439.
 */
const localMinute = (offset: number, moment: number) =>
  (((moment + offset) % dayMinutes) + dayMinutes) % dayMinutes;

/**
 * Writes a minute of the day as `HH:MM`.
 *
 * @param minute - The minute, 0 to 1439.
 * @returns The text.
 */
export const clockText = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** The window of the search for the shared hours: a day and three hours, since the day of the autumn clock change has 25. */
const reach = dayMinutes + 180;

/** What the search finds: the first and the last minute that all zones share, as minutes since 1970. */
export interface Shared {
  /** The first minute inside for every place. */
  from: number;
  /** The first minute after it where some place is outside. */
  to: number;
  /** True when every place is awake for the whole search window: the hours never end. */
  whole: boolean;
}

/**
 * The one rule of the card (AC-01): a place is awake when its local time is inside `hours`; the hours that all share
 * are the run of minutes when every place is awake, the one that holds this minute or else the next one in the coming
 * day. Only that one run is shown: when the places share two runs in a day (London and Auckland), the first one
 * counts. Everything the card shows comes from this and from the clock, so the count, the dots and the overlap agree.
 *
 * @param places - The places.
 * @param hours - The range of hours.
 * @param moment - The moment, in milliseconds.
 * @returns Which places are awake, and the shared hours, or `undefined` when there are none in the coming day.
 */
export const standing = (places: Zone[], hours: Hours, moment: number) => {
  const minute = Math.floor(moment / minuteMs);
  const cache = places.map(() => new Map<number, number>());
  /**
   * Finds the offset of a place near a minute, once for each quarter of an hour.
   *
   * @param index - The place.
   * @param at - The minute.
   * @returns The offset.
   */
  const offset = (index: number, at: number) => {
    const quarter = Math.floor(at / 15);
    const map = cache[index] as Map<number, number>;
    if (!map.has(quarter))
      map.set(quarter, offsetAt((places[index] as Zone).zone, quarter * 15 * minuteMs));
    return map.get(quarter) as number;
  };
  /**
   * Tells whether a place is awake at a minute.
   *
   * @param index - The place.
   * @param at - The minute.
   * @returns True when it is.
   */
  const awakeAt = (index: number, at: number) =>
    insideHours(localMinute(offset(index, at), at), hours);
  /**
   * Tells whether every place is awake at a minute.
   *
   * @param at - The minute.
   * @returns True when it is.
   */
  const everyone = (at: number) => places.every((_, index) => awakeAt(index, at));
  const awake = places.map((_, index) => awakeAt(index, minute));
  let start = everyone(minute) ? minute : undefined;
  if (start === undefined)
    for (let at = minute + 1; at <= minute + reach && start === undefined; at += 1)
      if (everyone(at)) start = at;
  if (start === undefined) return { awake, shared: undefined };
  let from = start;
  while (from > minute - reach && everyone(from - 1)) from -= 1;
  let to = start + 1;
  while (to < start + reach && everyone(to)) to += 1;
  const whole = from <= minute - reach && to >= start + reach;
  return { awake, shared: { from, to, whole } satisfies Shared };
};

/**
 * Names a zone the short way, as the browser writes it for the language of the page: `CET`, `GMT+1`.
 *
 * @param zone - The name of the zone.
 * @param moment - The moment, in milliseconds.
 * @returns The short name.
 */
const zoneName = (zone: string, moment: number) => {
  const tag = document.documentElement.lang || 'en';
  /**
   * Asks one language for the name.
   *
   * @param language - The tag of the language.
   * @returns The name.
   */
  const named = (language: string) =>
    (
      new Intl.DateTimeFormat(language, { timeZone: zone, timeZoneName: 'short' })
        .formatToParts(moment)
        .find((part) => part.type === 'timeZoneName') as Intl.DateTimeFormatPart
    ).value;
  let name: string;
  try {
    name = named(tag);
  } catch {
    name = named('en');
  }
  // American English names its own zones only, British English the European ones: an offset in an English page is
  // asked for again there, so that Prague reads `CET` as on the board and New York stays `EST`.
  if (!/^GMT[+-]/.test(name) || !/^en\b/i.test(tag)) return name;
  const british = named('en-GB');
  return /^GMT[+-]/.test(british) ? name : british;
};

/**
 * Cuts the moment to the minute, which is as fine as the card draws.
 *
 * @param moment - The moment, in milliseconds.
 * @returns The first moment of that minute.
 */
const wholeMinute = (moment: number) => Math.floor(moment / minuteMs) * minuteMs;

const face = `var(--w-font, '${fontFamily('instrument-serif')}', 'Instrument Serif', ui-serif, Georgia, serif)`;
const mono = `'${fontFamily('jetbrains-mono')}', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace`;

const css = `
  .card { padding: 26px; border-radius: var(--w-radius, 34px); background: var(--w-bg, radial-gradient(circle at 20% 70%, #F6E3A8 0 1px, transparent 2px), radial-gradient(circle at 70% 88%, #F6E3A8 0 1px, transparent 2px), radial-gradient(circle at 86% 40%, #F6E3A880 0 1px, transparent 2px), linear-gradient(160deg, #16205A, #070B24)); color: var(--w-fg, #F6E3A8); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; font-size: 19px; line-height: 1; }
  .label { font-size: 18px; font-weight: 400; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .big { flex: none; display: flex; flex-direction: column; font-family: var(--w-display, ${face}); font-size: 46px; line-height: 0.92; }
  .big .clamp { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 6px 4px; margin: -6px -4px; }
  .big.many { flex-direction: row; align-items: baseline; gap: 8px; font-size: 26px; line-height: 1.1; }
  .big.many .clamp { flex: 0 1 auto; min-width: 0; }
  .zones { flex: none; display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .zones.many { gap: 2px; font-size: 13px; line-height: 1.1; }
  .zone { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .zone:nth-child(even) { --dot: var(--w-accent, #FFB347); }
  .dot { flex: none; box-sizing: content-box; width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--dot, currentColor); color: var(--dot, inherit); }
  .zone.awake .dot { box-sizing: border-box; background: currentColor; border-width: 6px; box-shadow: 0 0 10px var(--dot, currentColor); }
  .city { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 0; margin: -4px 0; }
  .time { flex: none; font-family: ${mono}; font-size: 14px; font-variant-numeric: tabular-nums; }
  .caption { display: block; font-size: 16px; font-style: italic; line-height: normal; opacity: 0.85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<team-clock>`: a card with an own look that shows the time in each place of a team, who is inside the
 * working hours now, and the hours that all of them share, or that there are none. It changes once a minute and says
 * nothing by itself: it has no live region. The clock runs only while the card is near the window and the tab is
 * visible; when it comes back it shows the time of that moment at once. A place is shown awake by a filled dot, and
 * asleep by an empty one, and each row says which in words for assistive technology.
 * Attributes: `zones` (a JSON list of `{ city, zone }`, one to eight places with zone names that the browser knows;
 * anything else shows the sample of three cities), `hours` (such as `08:00-22:00`, also across midnight; anything else
 * is `06:00-22:00`) and the words of the table of defaults (`top-label`, `count-text`, `awake-text`, `away-text`,
 * `overlap-text`, `no-overlap-text`, `zones-name`).
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the second dot of each pair), `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineTeamClock = () =>
  defineWidget(
    'team-clock',
    ({ host, props }) => {
      useFonts(['instrument-serif', 'jetbrains-mono']);
      const now = signal(wholeMinute(Date.now()));
      effect(() => {
        let near = typeof IntersectionObserver === 'undefined';
        let timer: ReturnType<typeof setTimeout> | undefined;
        /** Draws the time of this minute and waits for the next one, only while the card is seen. */
        const run = () => {
          clearTimeout(timer);
          timer = undefined;
          if (!near || document.hidden) return;
          now.value = wholeMinute(Date.now());
          timer = setTimeout(run, minuteMs - (Date.now() % minuteMs));
        };
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
                run();
              });
        observer?.observe(host);
        document.addEventListener('visibilitychange', run);
        run();
        return () => {
          clearTimeout(timer);
          observer?.disconnect();
          document.removeEventListener('visibilitychange', run);
        };
      });
      const places = computed(() => readZones(props.zones) ?? sampleData);
      const hours = computed(() => readHours(props.hours) ?? (readHours(usualHours) as Hours));
      const state = computed(() => standing(places.value, hours.value, now.value));
      const awakeCount = computed(() => state.value.awake.filter(Boolean).length);
      const many = computed(() => places.value.length > 4);
      const awakeWord = computed(() => props.awakeText);
      const count = computed(() =>
        say(props.countText, { n: awakeCount.value, total: places.value.length }),
      );
      const caption = computed(() => {
        const { shared } = state.value;
        if (!shared) return props.noOverlapText;
        const first = (places.value[0] as Zone).zone;
        /**
         * Writes a minute in the zone of the first place.
         *
         * @param at - The minute since 1970.
         * @returns The minute of the local day.
         */
        const minute = (at: number) => localMinute(offsetAt(first, at * minuteMs), at);
        const { whole } = shared;
        return say(props.overlapText, {
          from: clockText(whole ? 0 : minute(shared.from)),
          to: whole ? '24:00' : clockText(minute(shared.to)),
          zone: zoneName(first, shared.from * minuteMs),
        });
      });
      /**
       * Makes the row of a place.
       *
       * @param place - The place.
       * @param index - Its place in the list.
       * @returns The row.
       */
      const row = (place: Zone, index: number) => {
        const awake = computed(() => state.value.awake[index] === true);
        const time = computed(() =>
          clockText(localMinute(offsetAt(place.zone, now.value), Math.floor(now.value / minuteMs))),
        );
        return li(
          { class: computed(() => (awake.value ? 'zone awake' : 'zone')) },
          span({ class: 'dot', 'aria-hidden': 'true' }),
          span({ class: 'city', title: place.city }, place.city),
          span({ class: 'time' }, time),
          span(
            { class: 'c-vh' },
            computed(() => (awake.value ? props.awakeText : props.awayText)),
          ),
        );
      };
      return card(
        () => props.topLabel,
        [
          div(
            { class: computed(() => (many.value ? 'big many' : 'big')) },
            i({ class: 'count clamp', title: count }, count),
            span({ class: 'word clamp', title: awakeWord }, awakeWord),
          ),
          ul(
            {
              class: computed(() => (many.value ? 'zones many' : 'zones')),
              role: 'list',
              'aria-label': computed(() => props.zonesName),
            },
            () => places.value.map(row),
          ),
        ],
        () => caption.value,
      );
    },
    {
      attributes: { zones: '', hours: usualHours, ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + css),
    },
  );
