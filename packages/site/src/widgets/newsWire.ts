import { computed, defineWidget, each, signal, tags } from 'ecmact';
import {
  fontFamily,
  readRecords,
  safeHref,
  svgIcon,
  useFonts,
  widgetCss,
  type SvgSpec,
} from '@site/widgets/kit';

const { a, button, div, h4, li, ol, p, span, ul } = tags;

const sans = `var(--w-font, '${fontFamily('barlow')}', 'DIN Alternate', system-ui, sans-serif)`;
const condensed = `var(--w-font, '${fontFamily('barlow-semi-condensed')}', '${fontFamily('barlow')}', 'DIN Condensed', 'Arial Narrow', sans-serif)`;

const css = `
  :host { display: block; max-width: 22rem; }
  .wg {
    --blue: var(--w-bg, #1b2f9e);
    --deep: color-mix(in srgb, var(--blue) 72%, #000);
    --sun: var(--w-fg, #ffd23f);
    --sun-2: color-mix(in srgb, var(--sun) 74%, var(--blue));
    --sun-3: color-mix(in srgb, var(--sun) 25%, transparent);
    box-sizing: border-box;
    padding: 24px 26px 24px 24px;
    color: var(--sun);
    font-family: ${sans};
    background:
      radial-gradient(circle, var(--sun-3) 1px, transparent 1.4px) 0 0 / 16px 16px,
      linear-gradient(170deg, var(--blue), var(--deep));
    clip-path: polygon(0 0, calc(100% - 30px) 0, 100% 30px, 100% 100%, 0 100%);
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  header { padding-inline-end: 30px; }
  h4 { margin: 0; font: 700 24px/1.1 ${condensed}; letter-spacing: 0.005em; overflow-wrap: anywhere; }
  header p { margin: 4px 0 0; font-size: 14px; color: var(--sun-2); }
  .line { position: relative; list-style: none; margin: 34px 0 0; padding: 0; }
  .line > li { position: relative; padding-bottom: 16px; }
  .line > li:last-child { padding-bottom: 4px; }
  .line > li:not(:last-child)::before {
    content: ''; position: absolute; left: 12px; top: 14px; bottom: -14px; width: 4px;
    border-radius: 2px; background: var(--sun);
  }
  .head, .line button {
    display: grid; grid-template-columns: 28px 1fr; grid-template-rows: auto auto; column-gap: 14px;
    width: 100%; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit;
    text-align: start; border-radius: 6px;
  }
  .line button { cursor: pointer; }
  .line button:focus-visible { outline: 2px solid var(--sun); outline-offset: 4px; }
  .stop { grid-row: 1 / 3; position: relative; width: 28px; height: 28px; }
  .stop::before {
    content: ''; position: absolute; left: 6px; top: 6px; width: 16px; height: 16px; border-radius: 50%;
    background: var(--blue); border: 4px solid var(--sun);
  }
  .new .stop::before {
    left: 4px; top: 10px; width: 20px; height: 8px; border: 0; background: var(--deep);
    box-shadow: 0 0 0 2px var(--sun);
  }
  .pin {
    position: absolute; left: -3px; bottom: 14px; width: 34px; height: 44px; transform-origin: 50% 100%;
  }
  .pin path { fill: var(--sun); stroke: var(--deep); stroke-width: 2; }
  .pin circle { fill: var(--blue); }
  .v { font: 700 22px/1 ${condensed}; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; padding-top: 3px; overflow-wrap: anywhere; }
  .new .v { font-size: 28px; padding-top: 0; }
  .t { margin-top: 3px; font-size: 15px; font-weight: 500; line-height: 1.3; color: var(--sun-2); overflow-wrap: anywhere; }
  .new .t { color: var(--sun); }
  ul.notes {
    margin: 10px 0 2px 42px; padding: 10px 12px; list-style: none; font-size: 14px; line-height: 1.35;
    border-inline-start: 2px solid var(--sun); background: color-mix(in srgb, var(--sun) 8%, transparent);
    overflow-wrap: anywhere;
  }
  ul.notes li + li { margin-top: 5px; }
  .empty { margin: 22px 0 6px; font-size: 16px; color: var(--sun-2); }
  .all {
    display: inline-block; margin-top: 8px; padding: 10px 18px 10px 14px; font-weight: 700; font-size: 14.5px;
    color: var(--deep); background: var(--sun); text-decoration: none;
    clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);
  }
  .all:hover { filter: brightness(1.08); }
  .all:focus-visible { outline: none; box-shadow: inset 0 0 0 3px var(--deep); text-decoration: underline 2px; text-underline-offset: 3px; }
  @media (prefers-reduced-motion: no-preference) {
    .stop::before { transition: transform 0.2s; }
    .line button:hover .stop::before { transform: scale(1.2); }
    .new button:hover .stop::before { transform: none; }
    .pin { animation: drop 0.9s 0.3s cubic-bezier(0.3, 0, 0.3, 1) both; }
    .all { transition: filter 0.2s; }
    @keyframes drop {
      0% { transform: translateY(-46px); opacity: 0; }
      45% { transform: translateY(0) scale(1, 1); opacity: 1; }
      58% { transform: translateY(0) scale(1.12, 0.84); }
      74% { transform: translateY(-7px) scale(0.97, 1.04); }
      100% { transform: translateY(0); }
    }
  }
`;

const pinSpec: SvgSpec = [
  'svg',
  { class: 'pin', viewBox: '0 0 28 36' },
  [
    ['path', { d: 'M14 35C14 35 2 21.6 2 13.5a12 12 0 0 1 24 0C26 21.6 14 35 14 35z' }],
    ['circle', { cx: '14', cy: '13.5', r: '4.6' }],
  ],
];

/** One release, ready to draw. */
interface Release {
  /** The version, as the host wrote it. */
  version: string;
  /** What the release is about. */
  title: string;
  /** The notes that open under the stop. */
  notes: string[];
}

/** The most releases and the most notes of a release that are drawn. */
const mostReleases = 8;
const mostNotes = 6;

/** The sample releases: invented, with no real version of any product, and said to be a sample. */
const sample = [
  {
    version: '1.4',
    title: 'A sample dashboard',
    notes: ['A sample note about the dashboard', 'A sample note about themes'],
  },
  { version: '1.3.1', title: 'Small sample fixes', notes: ['A sample note about a fix'] },
  { version: '1.3', title: 'A sample search' },
];

/**
 * Reads a text field of a record.
 *
 * @param value - The field.
 * @returns The trimmed text, or an empty text for anything that is not a text.
 */
const textOf = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Turns a record of the attribute into a release, or drops it when it has neither version nor title.
 *
 * @param record - The record.
 * @returns The release, or `undefined`.
 */
const toRelease = (record: Record<string, unknown>): Release | undefined => {
  const version = textOf(record.version);
  const title = textOf(record.title);
  if (version === '' && title === '') return undefined;
  const notes = Array.isArray(record.notes)
    ? record.notes
        .map(textOf)
        .filter((note) => note !== '')
        .slice(0, mostNotes)
    : [];
  return { version, title, notes };
};

/**
 * Names a release by its place, so that a changed list keeps what did not change.
 *
 * @param _ - The release.
 * @param index - Its place.
 * @returns The key.
 */
const byPlace = (_: Release, index: number) => index;

/**
 * Registers `<news-wire>`: release notes as a transit line. Releases are stops on a yellow line, the newest is a pin
 * that drops onto its stop, and pressing a stop opens its notes. The releases come from the attribute and nothing is
 * asked of any server; without the attribute a sample is shown, and says so.
 * Attributes: `heading` (the title; `Release notes`), `intro` (the line under it; `Newest first`, or a sample note
 * for the sample), `releases` (a JSON list of `{ version, title, notes }`, at most eight, with at most six text notes
 * each; a release needs a version or a title; an empty or malformed value shows the sample, `[]` shows the empty
 * state), `all` (the address of the link to every release, used only when it is `https:` or a path of the host; no
 * link without it), `all-label` (the text of that link; `All releases`).
 * Event: `toggle` with `{ version, open }`, when a stop is opened or closed.
 * Custom properties: `--w-bg` (the map), `--w-fg` (the line and the text), `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineNewsWire = () =>
  defineWidget(
    'news-wire',
    ({ props, emit }) => {
      useFonts(['barlow', 'barlow-semi-condensed']);
      const open = signal(0);
      const records = computed(() => readRecords(props.releases));
      const shown = computed(() =>
        (records.value ?? sample)
          .flatMap((record) => toRelease(record) ?? [])
          .slice(0, mostReleases),
      );
      const heading = computed(() => props.heading.trim() || 'Release notes');
      const intro = computed(
        () =>
          props.intro.trim() ||
          (records.value === undefined ? 'Sample release notes, newest first' : 'Newest first'),
      );
      const all = computed(() => safeHref(props.all));
      /**
       * Opens a stop, or closes it when it is the open one, and says so.
       *
       * @param index - The stop.
       * @param version - Its version.
       */
      const toggle = (index: number, version: string) => {
        const next = open.value === index ? -1 : index;
        open.value = next;
        emit('toggle', { version, open: next === index });
      };
      /**
       * Makes the handler of the press on a stop.
       *
       * @param index - The stop.
       * @param version - Its version.
       * @returns The handler.
       */
      const opener = (index: number, version: string) => () => {
        toggle(index, version);
      };
      /**
       * Draws one stop: a button that opens its notes, or a plain heading when it has none.
       *
       * @param release - The release.
       * @param index - Its place; the newest, at 0, wears the pin.
       * @returns The stop.
       */
      const stop = (release: Release, index: number) => {
        const id = `notes-${index}`;
        const head = [
          span({ class: 'stop' }, index === 0 ? svgIcon(pinSpec) : null),
          span({ class: 'v' }, release.version),
          span({ class: 't' }, release.title),
        ];
        return li(
          { class: index === 0 ? 'new' : '' },
          release.notes.length === 0
            ? div({ class: 'head' }, ...head)
            : button(
                {
                  type: 'button',
                  'aria-expanded': computed(() => String(open.value === index)),
                  'aria-controls': id,
                  onclick: opener(index, release.version),
                },
                ...head,
              ),
          release.notes.length === 0
            ? null
            : ul(
                { class: 'notes', id, hidden: computed(() => open.value !== index) },
                ...release.notes.map((note) => li(note)),
              ),
        );
      };
      return div(
        { class: 'wg' },
        tags.header(h4(heading), p(intro)),
        () =>
          shown.value.length === 0
            ? p({ class: 'empty' }, 'No releases yet.')
            : ol({ class: 'line' }, each(shown, stop, { by: byPlace })),
        () =>
          all.value === undefined
            ? null
            : a(
                { class: 'all', href: all.value, rel: 'noopener noreferrer' },
                props.allLabel.trim() || 'All releases',
              ),
      );
    },
    {
      attributes: {
        heading: 'Release notes',
        intro: '',
        releases: '',
        all: '',
        allLabel: 'All releases',
      },
      css: widgetCss(css),
    },
  );
