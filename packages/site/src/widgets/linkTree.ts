import { computed, defineWidget, each, tags } from 'ecmact';
import {
  fontFamily,
  readRecords,
  safeHref,
  svgIcon,
  useFonts,
  widgetCss,
  type SvgSpec,
} from '@site/widgets/kit';

const { a, div, h3, nav, p, span } = tags;

const rounded = `var(--w-font, '${fontFamily('fredoka')}', Nunito, system-ui, sans-serif)`;

const css = `
  :host { display: block; max-width: 20.625rem; margin-inline: auto; }
  .wg {
    --lilac: var(--w-bg, #e9e2ff);
    --ink: var(--w-fg, #40345f);
    --pist: #cdefc4; --peach: #ffd3c0; --sky: #cde4ff; --butter: #ffefb0; --stem: #8fbf8a;
    box-sizing: border-box; padding: 24px 22px 20px; border-radius: 34px; background: var(--lilac);
    color: var(--ink); font-family: ${rounded};
    box-shadow: inset 6px 6px 14px #ffffffb3, inset -8px -10px 18px #b8a8ec66, 14px 18px 34px -12px #6d58b066;
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  h3 { margin: 0; font-size: 23px; font-weight: 600; line-height: 1.15; letter-spacing: -0.01em; overflow-wrap: anywhere; }
  .sub { margin: 4px 0 0; font-size: 15px; color: color-mix(in srgb, var(--ink) 85%, var(--lilac)); }
  .sprig { position: relative; display: grid; grid-template-columns: repeat(4, 1fr); height: 130px; margin: 14px -4px 0; }
  .sprig.c1 { grid-template-columns: 1fr; }
  .sprig.c2 { grid-template-columns: repeat(2, 1fr); }
  .sprig.c3 { grid-template-columns: repeat(3, 1fr); }
  .vine { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .vine path { fill: none; stroke: var(--stem); stroke-width: 5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
  .leaf {
    position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 8px;
    color: inherit; text-decoration: none; outline: none; min-width: 0;
  }
  .leaf.low { padding-top: 60px; }
  .blade {
    width: 54px; height: 54px; display: grid; place-items: center; border-radius: 4px 70% 4px 70%;
    box-shadow: inset 4px 4px 8px #ffffffcc, inset -5px -6px 10px #0000001a, 5px 8px 14px -6px #5a494480;
  }
  .low .blade { border-radius: 70% 4px 70% 4px; }
  .blade svg { width: 24px; height: 24px; fill: none; stroke: var(--ink); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .pist .blade { background: var(--pist); }
  .peach .blade { background: var(--peach); }
  .sky .blade { background: var(--sky); }
  .butter .blade { background: var(--butter); }
  .name { font-size: 14px; font-weight: 500; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .leaf.low .name { order: -1; position: absolute; top: 34px; }
  .leaf:focus-visible .blade { outline: 3px solid var(--ink); outline-offset: 3px; }
  .empty { margin: 18px 0 8px; font-size: 16px; }
  .note { margin: 8px 0 0; font-size: 13px; color: color-mix(in srgb, var(--ink) 82%, var(--lilac)); }
  @media (prefers-reduced-motion: no-preference) {
    .leaf:hover .blade, .leaf:focus-visible .blade { animation: hop 0.6s cubic-bezier(0.3, 0.7, 0.4, 1); }
    @keyframes hop {
      0% { transform: translateY(0) scale(1, 1); }
      18% { transform: translateY(2px) scale(1.12, 0.86); }
      45% { transform: translateY(-16px) scale(0.94, 1.08) rotate(-8deg); }
      72% { transform: translateY(0) scale(1.06, 0.92); }
      100% { transform: translateY(0) scale(1, 1); }
    }
  }
`;

const vineSpec: SvgSpec = [
  'svg',
  { class: 'vine', viewBox: '0 0 280 130', preserveAspectRatio: 'none' },
  [
    [
      'path',
      {
        d: 'M-4 58 C 20 58, 24 35, 35 35 S 60 87, 105 87 S 140 35, 175 35 S 220 87, 245 87 S 270 66, 284 66',
      },
    ],
  ],
];

/** The icons of the leaves, by name: the drawing inside the `svg`. */
const icons: Record<string, SvgSpec[]> = {
  code: [['path', { d: 'M9 7 4 12l5 5M15 7l5 5-5 5' }]],
  work: [
    ['rect', { x: '4', y: '5', width: '16', height: '14', rx: '3' }],
    ['path', { d: 'm4 15 5-4 4 3 3-2 4 3' }],
  ],
  music: [
    ['path', { d: 'M9 18V6l10-2v12' }],
    ['circle', { cx: '6.5', cy: '18', r: '2.5' }],
    ['circle', { cx: '16.5', cy: '16', r: '2.5' }],
  ],
  pkg: [
    ['path', { d: 'm12 3 8 4.5v9L12 21l-8-4.5v-9z' }],
    ['path', { d: 'm4 7.5 8 4.5 8-4.5M12 12v9' }],
  ],
  link: [
    [
      'path',
      {
        d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
      },
    ],
  ],
};

/** The tones of the leaves, in turn. */
const tones = ['pist', 'peach', 'sky', 'butter'];

/** The most leaves that the vine carries. */
const mostLeaves = 4;

/** One leaf, ready to draw. */
interface Leaf {
  /** The text under the leaf. */
  label: string;
  /** The address, when the host gave a safe one. */
  href: string | undefined;
  /** The key of the icon. */
  icon: string;
}

/** The sample leaves: they link nowhere, and the widget says that they are a sample. */
const sample: Leaf[] = [
  { label: 'Code', href: undefined, icon: 'code' },
  { label: 'Portfolio', href: undefined, icon: 'work' },
  { label: 'Playlists', href: undefined, icon: 'music' },
  { label: 'Packages', href: undefined, icon: 'pkg' },
];

/**
 * Turns a record of the attribute into a leaf. A link needs a label and an address that is safe to use.
 *
 * @param record - The record.
 * @returns The leaf, or `undefined`.
 */
const toLeaf = (record: Record<string, unknown>): Leaf | undefined => {
  const label = typeof record.label === 'string' ? record.label.trim() : '';
  const href = typeof record.href === 'string' ? safeHref(record.href) : undefined;
  if (label === '' || href === undefined) return undefined;
  const icon =
    typeof record.icon === 'string' && Object.hasOwn(icons, record.icon) ? record.icon : 'link';
  return { label, href, icon };
};

/**
 * Names a leaf by its place, so that a changed list keeps what did not change.
 *
 * @param _ - The leaf.
 * @param index - Its place.
 * @returns The key.
 */
const byPlace = (_: Leaf, index: number) => index;

/**
 * Draws one leaf: a link that opens in a new tab, or a plain leaf for the sample.
 *
 * @param leaf - The leaf.
 * @param index - Its place; the tone and the height follow it.
 * @returns The leaf.
 */
const draw = (leaf: Leaf, index: number) => {
  const inner = [
    span({ class: 'blade' }, svgIcon(['svg', { viewBox: '0 0 24 24' }, icons[leaf.icon]])),
    span({ class: 'name' }, leaf.label),
  ];
  const props = { class: `leaf ${tones[index % tones.length]}${index % 2 ? ' low' : ''}` };
  return leaf.href === undefined
    ? div(props, ...inner)
    : a({ ...props, href: leaf.href, target: '_blank', rel: 'noopener noreferrer' }, ...inner);
};

/**
 * Registers `<link-tree>`: a sprig of clay leaves, each leaf one profile link, and a leaf hops when it is pointed at
 * or focused. The links come from the attribute and nothing is asked of any server; without the attribute a sample
 * is shown, and says so.
 * Attributes: `heading` (the title; a sample title for the sample, none otherwise), `intro` (the line under it),
 * `links` (a JSON list of `{ label, href, icon }`, at most four; `label` and an `href` that is `https:` or a path of
 * the host are required, anything else is dropped; `icon` is `code`, `work`, `music`, `pkg`, or a plain link when
 * unknown; an empty or malformed value shows the sample, `[]` shows the empty state). Every link opens in a new tab
 * with `rel="noopener noreferrer"`.
 * Events: none.
 * Custom properties: `--w-bg` (the clay), `--w-fg` (the ink), `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineLinkTree = () =>
  defineWidget(
    'link-tree',
    ({ props }) => {
      useFonts(['fredoka']);
      const records = computed(() => readRecords(props.links));
      const isSample = computed(() => records.value === undefined);
      const shown = computed(() =>
        records.value === undefined
          ? sample
          : records.value.flatMap((record) => toLeaf(record) ?? []).slice(0, mostLeaves),
      );
      const heading = computed(
        () => props.heading.trim() || (isSample.value ? 'Sample Name, elsewhere' : ''),
      );
      const intro = computed(
        () => props.intro.trim() || (isSample.value ? 'Four places to follow along.' : ''),
      );
      return div(
        { class: 'wg' },
        () => (heading.value === '' ? null : h3(heading.value)),
        () => (intro.value === '' ? null : p({ class: 'sub' }, intro.value)),
        () =>
          shown.value.length === 0
            ? p({ class: 'empty' }, 'No links yet.')
            : nav(
                {
                  class: computed(() => `sprig c${shown.value.length}`),
                  'aria-label': 'Profiles',
                },
                svgIcon(vineSpec),
                each(shown, draw, { by: byPlace }),
              ),
        () =>
          shown.value.length === 0
            ? null
            : p(
                { class: 'note' },
                isSample.value
                  ? 'Each link opens in a new tab. Sample profiles.'
                  : 'Each link opens in a new tab.',
              ),
      );
    },
    { attributes: { heading: '', intro: '', links: '' }, css: widgetCss(css) },
  );
