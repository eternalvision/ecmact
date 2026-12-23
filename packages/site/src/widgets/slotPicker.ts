import {
  batch,
  computed,
  defineWidget,
  effect,
  signal,
  tags,
  untracked,
  type Signal,
} from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss, segmented } from '@site/widgets/controls';
import { sharedWords } from '@site/widgets/hostData';
import { fontFamily, readNumber, shortZone, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'slot-picker',
  note: '{n} min call · {day}, {time} {zone}',
  'empty-text': 'no free times',
  'days-name': 'Day',
  'times-name': 'Time',
};

/** One day of free times: the label of the day, as the host page writes it, and its times as `HH:MM`. */
export interface Slot {
  /** The label of the day. */
  day: string;
  /** The free times of the day, in the order they are shown. */
  times: string[];
}

/** The times of every day of the sample. */
const sampleTimes = ['09:30', '11:00', '14:00', '16:30'];

/**
 * The template state of the widget (D202): what shows while the host page gives no days, as the board card draws it
 * (D232): the days, the chosen day and time, and the zone of the note. It is invented, and a reader of the page is told
 * so (PL19).
 */
const sampleData = {
  slots: ['Mon 12', 'Tue 13', 'Wed 14', 'Thu 15'].map((day) => ({ day, times: sampleTimes })),
  day: 1,
  time: 2,
  zone: 'Europe/Prague',
  zoneName: 'CET',
};

/** The most days that the card shows. */
export const mostDays = 4;

/** The most free times a day shows. */
export const mostTimes = 6;

/** The longest call that the card names, in minutes: a day. */
const mostLength = 1440;

/** A time of the day as `HH:MM`. */
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/**
 * Reads one day of the attribute `slots`: a label and a list of times.
 *
 * @param item - The item of the list.
 * @returns The day, or `undefined` when it is not whole.
 */
const readSlot = (item: unknown): Slot | undefined => {
  if (typeof item !== 'object' || item === null) return undefined;
  const { day, times } = item as { day?: unknown; times?: unknown };
  if (typeof day !== 'string' || day.trim() === '') return undefined;
  if (!Array.isArray(times) || times.length > mostTimes) return undefined;
  if (!times.every((time) => typeof time === 'string' && timePattern.test(time))) return undefined;
  return { day: day.trim(), times: times as string[] };
};

/**
 * Reads the attribute `slots` (AC-06): a JSON list of one to four days, each with up to six times written `HH:MM`. A
 * list that is not whole (a day with no label, a time that is not a time, five days) is no list: the card shows its
 * sample, not a part of the days.
 *
 * @param value - The value of the attribute.
 * @returns The days, or `undefined`.
 */
export const readSlots = (value: string) => {
  if (value.trim() === '') return undefined;
  let data: unknown;
  try {
    data = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (!Array.isArray(data) || data.length === 0 || data.length > mostDays) return undefined;
  const days = data.map(readSlot);
  return days.every((day) => day !== undefined) ? (days as Slot[]) : undefined;
};

/**
 * Reads the attribute `length`: a whole number of minutes from 1 to a day. Anything else is 30.
 *
 * @param value - The value of the attribute.
 * @returns The minutes.
 */
export const readLength = (value: string) => {
  const minutes = readNumber(value, 30, 1);
  return Number.isInteger(minutes) && minutes <= mostLength ? minutes : 30;
};

/**
 * Reads the attribute `zone`: a name of a time zone that the browser knows. An empty value or any other is the zone
 * of the browser.
 *
 * @param value - The value of the attribute.
 * @returns The name of the zone.
 */
export const readZone = (value: string) => {
  try {
    // the engine checks the name; the page's own spelling is what is shown and sent (Chromium says `Asia/Calcutta`).
    const name = value.trim();
    new Intl.DateTimeFormat('en', { timeZone: name });
    return name;
  } catch {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
};

/**
 * Makes a radio group of days or of times, with each label whole in a title for when it is shortened with an
 * ellipsis (L06).
 *
 * @param name - The accessible name of the group.
 * @param labels - The words of the segments.
 * @param index - The signal that holds the choice.
 * @param press - What to do before and after a press, to see whether it changed the choice.
 * @param press.before - Called as a press starts.
 * @param press.after - Called as a press ends.
 * @returns The group.
 */
const choice = (
  name: string,
  labels: string[],
  index: Signal<number>,
  press: { before: () => void; after: () => void },
) => {
  const group = segmented({ name, options: labels, index });
  group.querySelectorAll('button').forEach((segment, at) => {
    segment.title = labels[at] as string;
  });
  // a press on the segment that is already chosen changes nothing, and is still the visitor's word.
  group.addEventListener('click', press.before, true);
  group.addEventListener('click', press.after);
  return group;
};

const face = `var(--w-font, '${fontFamily('space-mono')}', 'Space Mono', ui-monospace, Menlo, monospace)`;

const css = `
  .card { gap: 0; padding: 26px; border-radius: var(--w-radius, 40px); background: var(--w-bg, #1C1C1C); color: var(--w-fg, #F2C230); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .label { font-size: 15px; font-weight: 700; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .days, .times { flex: none; }
  .c-seg { display: grid; gap: 6px; }
  .days .c-seg { grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: clamp(4px, calc((100% - 176px) / 3), 6px); }
  .times .c-seg { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .c-seg button { display: block; min-width: 0; padding: 0 4px; border: 1.5px dashed #8A6E1C; border-radius: var(--w-control-radius, 12px); background: none; color: var(--w-fg, #F2C230); font-size: 14px; font-weight: 700; line-height: 41px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .days .c-seg button { padding: 0; border-style: solid; font-size: 11px; word-spacing: -0.4em; }
  .c-seg [aria-checked='true'] { border-style: solid; border-color: #8A6E1C; background: var(--w-accent, #F2C230); color: var(--w-on-accent, #1C1C1C); }
  @media (forced-colors: active) { .c-seg [aria-checked='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; } }
  .caption { font-size: 14px; line-height: normal; color: #E6DDC2; }
`;

/**
 * Registers `<slot-picker>`: a card with an own look that offers up to four days and the free times of the chosen day,
 * as two radio groups (one Tab stop each, the arrows, Home and End move and choose), and says in its caption what is
 * chosen. A day label is drawn with a tight word space and is shortened with an ellipsis, whole in its `title`. A day
 * with no times says so. The short name of the zone in the note is the one of today: a day label carries no date, so a
 * slot past a change of the clocks may be named by the other name (the event holds the full name of the zone).
 * Nothing is stored or sent: the choice leaves in the event only.
 * Attributes: `slots` (a JSON list of one to four `{ day, times }`, with up to six times written `HH:MM`; anything
 * else shows the sample of the board, and a reader of the page is told that it is one), `length` (the minutes of the call, default 30), `zone`
 * (a name of a time zone; the zone of the browser when it is empty or unknown), `sample-text` (the word of the
 * sample, which follows the language of the page) and the words of the table of defaults (`top-label`, `note`,
 * `empty-text`, `days-name`, `times-name`).
 * Events: `pick`, with `{ day, time, zone }`, when the visitor chooses a day or a time; the day is the label as the
 * page wrote it.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-font`, `--w-radius`, `--w-shadow`,
 * `--w-control-radius`.
 *
 * @returns The registered element class.
 */
export const defineSlotPicker = () =>
  defineWidget(
    'slot-picker',
    ({ props, emit }) => {
      useFonts(['space-mono']);
      const day = signal(0);
      const time = signal(0);
      const given = computed(() => readSlots(props.slots));
      const slots = computed(() => given.value ?? sampleData.slots);
      // with the sample and no zone of the page, the note is the board's: the zone of the sample, by its short name.
      const boardZone = computed(() => given.value === undefined && props.zone.trim() === '');
      const zone = computed(() => (boardZone.value ? sampleData.zone : readZone(props.zone)));
      const zoneText = computed(() =>
        boardZone.value ? sampleData.zoneName : shortZone(zone.value, Date.now()),
      );
      // the day is held inside the list for the moment between a new list and the reset of the choice.
      const current = computed(
        () => slots.value[Math.min(day.value, slots.value.length - 1)] as Slot,
      );
      const times = computed(() => current.value.times);
      const chosen = computed(() => times.value[time.value]);
      let settled = '0:0';
      let shown = 0;
      let before = '';
      /** Tells the page the choice that stands now, when there is a time in it. */
      const send = () => {
        if (chosen.peek() !== undefined)
          emit('pick', { day: current.peek().day, time: chosen.peek(), zone: zone.peek() });
      };
      /** The press that chose nothing new is sent here, so that the first choice can be sent too. */
      const press = {
        /** Notes the choice as a press starts. */
        before: () => {
          before = `${day.peek()}:${time.peek()}`;
        },
        /** Sends the choice again when the press changed nothing. */
        after: () => {
          if (`${day.peek()}:${time.peek()}` === before) send();
        },
      };
      // new days start at the first day and time, the sample at the board's; only the visitor's press sends.
      effect(() => {
        void slots.value;
        untracked(() =>
          batch(() => {
            const sample = given.peek() === undefined;
            const at = sample ? sampleData.day : 0;
            const pick = sample ? sampleData.time : 0;
            settled = `${at}:${pick}`;
            shown = at;
            day.value = at;
            time.value = pick;
          }),
        );
      });
      // a change of the pair sends `pick`.
      effect(() => {
        const at = day.value;
        const pick = time.value;
        untracked(() => {
          if (at !== shown) {
            // another day keeps the clock time, as the board does; a day without it starts at its first time.
            const list = slots.peek();
            const before = (list[shown] as Slot).times[pick] as string;
            const kept = (list[at] as Slot).times.indexOf(before);
            const next = Math.max(kept, 0);
            shown = at;
            if (pick !== next) {
              time.value = next;
              return;
            }
          }
          const key = `${at}:${pick}`;
          if (key === settled) return;
          settled = key;
          send();
        });
      });
      const sampleMark = computed(() =>
        given.value === undefined
          ? sharedWords({ sampleText: props.sampleText, unavailableText: '', retryLabel: '' })
              .sample
          : '',
      );
      const note = computed(() =>
        chosen.value === undefined
          ? props.emptyText
          : say(props.note, {
              n: readLength(props.length),
              day: current.value.day,
              time: chosen.value,
              zone: zoneText.value,
            }),
      );
      const shell = card(
        () => props.topLabel,
        [
          div({ class: 'days' }, () =>
            choice(
              props.daysName,
              slots.value.map((slot) => slot.day),
              day,
              press,
            ),
          ),
          div({ class: 'times' }, () =>
            times.value.length === 0 ? null : choice(props.timesName, times.value, time, press),
          ),
          p({ class: 'caption clamp', 'aria-live': 'polite', title: note }, note),
        ],
      );
      shell.append(span({ class: 'c-vh' }, sampleMark));
      return shell;
    },
    {
      attributes: {
        slots: '',
        length: '30',
        zone: '',
        sampleText: '',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
