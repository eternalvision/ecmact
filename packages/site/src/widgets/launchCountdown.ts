import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'launch-countdown',
  label: 'TO LAUNCH',
  'days-label': 'DAYS',
  'hours-label': 'HRS',
  'minutes-label': 'MIN',
  'done-label': 'LAUNCHED',
};

/** The template state of the board card (D202): what it shows while the page gives no moment. */
const sampleData = { days: '04', hours: '12', minutes: '33', date: '[DATE]' };

/** The length of a minute. */
const minuteMs = 60_000;

/** The longest wait that one timer takes. */
const longestWait = 2 ** 31 - 1;

/** The form of a moment: a date, and after it a time with or without seconds and a zone. */
const momentPattern =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * Reads the attribute `to`: an ISO 8601 date or moment. A date alone is the start of that day where the visitor is,
 * and a time without a zone is the visitor's own. Anything else, a day that the calendar does not have included, is
 * no moment, and the card shows its template.
 *
 * @param value - The value of the attribute.
 * @returns The moment in milliseconds, or `undefined`.
 */
export const readMoment = (value: string) => {
  const match = momentPattern.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day, time, zone] = match as unknown as string[];
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day))
    return undefined;
  const offset = zone === undefined ? '' : zone.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
  const moment = Date.parse(`${year}-${month}-${day}T${time ?? '00:00'}${offset}`);
  return Number.isNaN(moment) ? undefined : moment;
};

/**
 * Finds what is left until a moment, in whole days, hours and minutes. The minutes are rounded up, so the last minute
 * shows one and nothing is left only when the moment has passed. The count is of real time, so a change of the clock
 * for summer time neither adds nor loses an hour.
 *
 * @param target - The moment, in milliseconds.
 * @param now - This moment.
 * @returns The three numbers.
 */
export const timeLeft = (target: number, now: number) => {
  const total = Math.max(0, Math.ceil((target - now) / minuteMs));
  return {
    days: Math.floor(total / 1440),
    hours: Math.floor(total / 60) % 24,
    minutes: total % 60,
  };
};

/**
 * Writes the date of a moment the way the language of the page does.
 *
 * @param moment - The moment.
 * @returns The day, the month and the year.
 */
const dateText = (moment: number) => {
  const options = { day: 'numeric', month: 'short', year: 'numeric' } as const;
  try {
    return new Intl.DateTimeFormat(document.documentElement.lang || 'en', options).format(moment);
  } catch {
    return new Intl.DateTimeFormat('en', options).format(moment);
  }
};

/** The strip of paper squares of the board, cut out: 85% of the card is taken away in each square. */
const teeth = 'repeating-linear-gradient(90deg, #000 0 10px, #00000026 10px 22px)';
const solid = 'linear-gradient(#000, #000)';
const mask = `${solid} 0 0 / 100% 14px no-repeat, ${teeth} 0 14px / 100% 14px no-repeat, ${solid} 0 28px / 100% calc(100% - 56px) no-repeat, ${teeth} 0 calc(100% - 14px) / 100% 14px no-repeat, ${solid} 0 100% / 100% 14px no-repeat`;

const face = `var(--w-font, '${fontFamily('bebas-neue')}', 'Bebas Neue', Impact, 'Arial Narrow', sans-serif)`;
const radius = 'var(--w-radius, 20px)';

const css = `
  .paper { position: relative; width: 100%; height: 100%; }
  .paper::before { content: ''; position: absolute; inset: 0; border-radius: ${radius}; box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); pointer-events: none; }
  .card { container-type: inline-size; position: relative; gap: 0; padding: 52px 26px; border-radius: ${radius}; background: var(--w-bg, #0B0B0B); color: var(--w-fg, #FFFFFF); box-shadow: none; font-family: ${face}; line-height: normal; }
  @supports (mask: linear-gradient(#000, #000)) { .card { -webkit-mask: ${mask}; mask: ${mask}; } }
  .label, .foot { padding: 0; margin: 0; font-size: 20px; font-weight: 400; letter-spacing: 0.06em; line-height: 1; text-transform: none; opacity: 1; }
  .label.clamp, .done.clamp { padding-top: 0.15em; margin-top: -0.15em; }
  .body > div:has(.done) + .foot.clamp { margin-top: 0; }
  .foot.clamp { padding-top: 2px; margin-top: -2px; }
  .body { display: contents; }
  .count { display: grid; grid-template-columns: minmax(min-content, 1fr) auto minmax(min-content, 1fr) auto minmax(min-content, 1fr); align-items: start; text-align: center; font-family: var(--w-display, ${face}); }
  .number, .colon { font-size: 56px; line-height: 0.9; }
  .number { padding: 0 2px; }
  .colon { color: var(--w-accent, #FF4D2E); }
  .count.mid .number, .count.mid .colon { font-size: 44px; }
  .count.long .number, .count.long .colon { font-size: 40px; }
  .count.longest .number, .count.longest .colon { font-size: 26px; }
  @container (max-width: 200px) { .number, .colon { font-size: 46px; } .count.mid .number, .count.mid .colon { font-size: 38px; } .count.long .number, .count.long .colon { font-size: 32px; } .count.longest .number, .count.longest .colon { font-size: 26px; } }
  .unit { contain: inline-size; margin-top: 8px; line-height: 1.2; font-family: ${face}; font-size: 16px; letter-spacing: 0.1em; color: color-mix(in srgb, var(--w-fg, #FFFFFF) 83%, var(--w-bg, #0B0B0B)); overflow-wrap: anywhere; }
  .done { font-family: var(--w-display, ${face}); font-size: 56px; line-height: 0.9; text-align: center; }
`;

/**
 * Registers `<launch-countdown>`: a card with an own look that counts the days, hours and minutes to the moment of
 * `to` and names its date. When the moment has passed, at load or while the page is open, it shows the word of
 * `done-label` in place of the numbers. The numbers are not announced. They are drawn only while the card is near the
 * window and the tab is visible.
 * Attributes: `to` (an ISO 8601 date or moment; anything else shows the template of the board) and the words of the
 * table of defaults (`top-label`, `label`, `days-label`, `hours-label`, `minutes-label`, `done-label`).
 * Events: `done`, once, when the moment passes while the page is open; a moment that had passed at load sends none.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the colons), `--w-font`, `--w-display` (the numbers),
 * `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineLaunchCountdown = () =>
  defineWidget(
    'launch-countdown',
    ({ host, props, emit }) => {
      useFonts(['bebas-neue']);
      const target = computed(() => readMoment(props.to));
      const now = signal(Date.now());
      const passed = computed(() => target.value !== undefined && now.value >= target.value);
      /** Takes the time of this moment. */
      const tick = () => {
        now.value = Date.now();
      };
      let near = typeof IntersectionObserver === 'undefined';
      /**
       * Tells whether the numbers can be seen.
       *
       * @returns True while the card is near the window and the tab is visible.
       */
      const seen = () => near && !document.hidden;
      // the event waits with a timer of its own, which draws nothing while the card is not seen.
      effect(() => {
        const moment = target.value;
        if (moment === undefined || moment <= Date.now()) {
          untracked(tick);
          return undefined;
        }
        let timer: ReturnType<typeof setTimeout>;
        /** Waits for the moment, in as many timers as its distance needs, and then says that it came. */
        const wait = () => {
          const left = moment - Date.now();
          if (left <= 0) {
            tick();
            emit('done');
            return;
          }
          timer = setTimeout(wait, Math.min(left, longestWait));
        };
        untracked(() => {
          tick();
          wait();
        });
        return () => {
          clearTimeout(timer);
        };
      });
      effect(() => {
        const moment = target.value;
        let timer: ReturnType<typeof setTimeout> | undefined;
        /** Draws what is left and waits for the next change of a minute, only while the card is seen. */
        const run = () => {
          clearTimeout(timer);
          timer = undefined;
          if (moment === undefined || !seen()) return;
          tick();
          const left = moment - Date.now();
          if (left > 0) timer = setTimeout(run, left % minuteMs || minuteMs);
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
        untracked(run);
        return () => {
          clearTimeout(timer);
          observer?.disconnect();
          document.removeEventListener('visibilitychange', run);
        };
      });
      const shown = computed(() => {
        const moment = target.value;
        if (moment === undefined) return sampleData;
        const left = timeLeft(moment, now.value);
        /**
         * Writes a number with two digits at least.
         *
         * @param value - The number.
         * @returns The text.
         */
        const two = (value: number) => String(value).padStart(2, '0');
        return {
          days: two(left.days),
          hours: two(left.hours),
          minutes: two(left.minutes),
          date: dateText(moment),
        };
      });
      const size = computed(() => {
        const digits = shown.value.days.length;
        if (digits > 4) return 'count longest';
        if (digits > 3) return 'count long';
        return digits > 2 ? 'count mid' : 'count';
      });
      const foot = computed(() =>
        passed.value ? shown.value.date : `${props.label} · ${shown.value.date}`,
      );
      /**
       * Makes one column of the count.
       *
       * @param value - Reads the number it shows.
       * @param unit - The word under it.
       * @returns The column.
       */
      const column = (value: () => string, unit: () => string) =>
        div(
          div({ class: 'number' }, computed(value)),
          div({ class: 'unit clamp', title: unit }, unit),
        );
      /**
       * Makes a colon between two columns.
       *
       * @returns The colon.
       */
      const colon = () => span({ class: 'colon', 'aria-hidden': 'true' }, ':');
      return div(
        { class: 'paper' },
        card(
          () => props.topLabel,
          [
            div(() =>
              passed.value
                ? div(
                    { class: 'done clamp', title: computed(() => props.doneLabel) },
                    computed(() => props.doneLabel),
                  )
                : div(
                    { class: size },
                    column(
                      () => shown.value.days,
                      () => props.daysLabel,
                    ),
                    colon(),
                    column(
                      () => shown.value.hours,
                      () => props.hoursLabel,
                    ),
                    colon(),
                    column(
                      () => shown.value.minutes,
                      () => props.minutesLabel,
                    ),
                  ),
            ),
            p({ class: 'foot clamp', title: foot }, foot),
          ],
        ),
      );
    },
    {
      attributes: { to: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + css),
    },
  );
