import { computed, defineWidget, signal, tags } from 'ecmact';
import {
  fontFamily,
  safeHref,
  svgIcon,
  useFonts,
  widgetCss,
  type SvgSpec,
} from '@site/widgets/kit';

const { a, div, h3, h4, input, label, li, p, section, span, ul } = tags;

const slab = `var(--w-font, '${fontFamily('zilla-slab')}', Rockwell, 'Roboto Slab', serif)`;
const display = `var(--w-font, '${fontFamily('alfa-slab-one')}', 'Rockwell Extra Bold', 'Arial Black', serif)`;

const css = `
  :host { display: block; max-width: 18.75rem; margin-inline: auto; }
  .wg {
    --gum: var(--w-bg, #ff7ab6);
    --mint: var(--w-back, #5ee6c0);
    --grape: var(--w-fg, #2b1055);
    --lemon: var(--w-accent, #ffe15a);
    --paper: #fffdf8;
    box-sizing: border-box; width: 100%; padding: 10px 0 18px; perspective: 1100px;
    font-family: ${slab}; color: var(--grape);
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  .sw { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; }
  .card { position: relative; display: grid; transform-style: preserve-3d; }
  .card.turned { transform: rotateY(180deg); }
  .face {
    grid-area: 1 / 1; height: 420px; border-radius: 999px; border: 7px solid var(--paper);
    box-shadow: 0 0 0 1px #2b105522, 0 18px 30px -14px #5b1d6f99, 0 4px 0 -1px #e9dff0;
    backface-visibility: hidden; display: flex; flex-direction: column; align-items: center;
    padding: 30px 26px 48px; position: relative; isolation: isolate; overflow: hidden;
  }
  .face::after {
    content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: -1;
    background: linear-gradient(118deg, #fff0 30%, #ffffff3d 42%, #fff0 54%);
  }
  .front { background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--gum) 70%, #fff) 0 34%, transparent 35%), var(--gum); }
  .back { background: var(--mint); transform: rotateY(180deg); }
  .slot { width: 58px; height: 12px; flex: none; border-radius: 99px; background: var(--paper); box-shadow: inset 0 2px 3px #2b105544; }
  .av {
    margin-top: 26px; width: 92px; height: 92px; flex: none; border-radius: 50%; display: grid; place-items: center;
    background: var(--lemon); border: 4px solid var(--grape); box-shadow: 4px 5px 0 var(--grape);
    font: 30px/1 ${display}; transform: rotate(-6deg); overflow: hidden;
  }
  h3 { margin: 22px 0 0; font: 40px/0.94 ${display}; text-align: center; letter-spacing: -0.01em; max-width: 100%; overflow-wrap: anywhere; }
  h3 span { display: block; }
  .role { margin: 10px 0 0; font-size: 17px; font-weight: 500; font-style: italic; text-align: center; overflow-wrap: anywhere; }
  .acts { margin-top: auto; display: flex; align-items: center; gap: 8px; }
  .go {
    display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 18px; border-radius: 99px;
    background: var(--grape); color: var(--lemon); font-weight: 700; font-size: 16px; text-decoration: none;
  }
  .turn {
    width: 44px; height: 44px; flex: none; border-radius: 50%; display: grid; place-items: center;
    background: var(--paper); color: var(--grape); border: 3px solid var(--grape); cursor: pointer;
  }
  .go:focus-visible, .wg:has(.sw:focus-visible) .turn { outline: 3px solid var(--grape); outline-offset: 3px; }
  .back h4 { margin: 44px 0 0; font: 30px/1 ${display}; text-align: center; }
  .tags { list-style: none; margin: 20px 0 0; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; max-width: 100%; }
  .tags li { padding: 7px 16px; border-radius: 99px; border: 3px solid var(--paper); box-shadow: 0 3px 0 #2b105533; font-weight: 700; font-size: 16px; overflow-wrap: anywhere; text-align: center; }
  .t1 { background: var(--gum); transform: rotate(-3deg); }
  .t2 { background: var(--lemon); transform: rotate(2deg) translateX(10px); }
  .t3 { background: var(--paper); transform: rotate(-1.5deg) translateX(-8px); }
  .bio, .empty { margin: 18px 0 0; max-width: 200px; text-align: center; font-size: 15px; line-height: 1.35; font-weight: 500; overflow-wrap: anywhere; }
  .back .turn { margin-top: auto; }
  @media (prefers-reduced-motion: no-preference) {
    .card { transition: transform 0.75s cubic-bezier(0.3, 1.35, 0.5, 1); }
    .turn { transition: transform 0.2s; }
    .turn:hover { transform: rotate(-30deg); }
  }
`;

const turnSpec: SvgSpec = [
  'svg',
  { viewBox: '0 0 24 24', width: '20', height: '20' },
  [
    [
      'path',
      {
        d: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2.2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    ],
  ],
];
const outSpec: SvgSpec = [
  'svg',
  { viewBox: '0 0 24 24', width: '16', height: '16' },
  [
    [
      'path',
      {
        d: 'M8 16 16 8M9 8h7v7',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2.4',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    ],
  ],
];

/** The most tags that are drawn: the back has room for three. */
const mostTags = 3;

/** What the sample badge says; the sample says that it is one. */
const sample = {
  name: 'Sample Name',
  role: 'Front-end engineer',
  tags: 'Design systems, Web components, Accessibility',
  bio: 'Builds calm, fast interfaces for small teams. Sample badge.',
};

/**
 * Makes the initials of a name: its first letter and the first letter of the next word, in capitals.
 *
 * @param name - The name.
 * @returns At most two letters.
 */
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] as string)
    .join('')
    .toUpperCase();

/**
 * Registers `<name-badge>`: a lanyard badge in the shape of a tall pill that turns over to its back. The text comes
 * from the attributes and nothing is asked of any server; without a `name` a sample badge is shown, and says so.
 * Attributes: `name` (the name, drawn on two lines; the sample badge when empty), `role` (the line under it),
 * `initials` (up to three letters for the round mark; made from the name when empty), `href` (the address of the
 * link on the front, used only when it is `https:` or a path of the host; no link without it), `link-label` (the text
 * of that link; `Open portfolio`), `tags` (up to three, separated by commas, on the back), `bio` (a short text on the
 * back).
 * Event: `flip` with `{ back }`, when the badge is turned over.
 * Custom properties: `--w-bg` (the front), `--w-back`, `--w-fg` (the ink), `--w-accent`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineNameBadge = () =>
  defineWidget(
    'name-badge',
    ({ props, emit }) => {
      useFonts(['alfa-slab-one', 'zilla-slab']);
      const turned = signal(false);
      const isSample = computed(() => props.name.trim() === '');
      /**
       * Reads a text of the badge: the host's, or the sample's when the badge is the sample.
       *
       * @param value - The attribute.
       * @param fallback - The sample text.
       * @returns The text.
       */
      const pick = (value: string, fallback: string) => (isSample.value ? fallback : value.trim());
      const name = computed(() => pick(props.name, sample.name));
      const words = computed(() => {
        const [first = '', ...rest] = name.value.split(/\s+/);
        return rest.length === 0 ? [first] : [first, rest.join(' ')];
      });
      const role = computed(() => pick(props.role, sample.role));
      const initials = computed(
        () =>
          Array.from(props.initials.trim()).slice(0, 3).join('').toUpperCase() ||
          initialsOf(name.value),
      );
      const list = computed(() =>
        pick(props.tags, sample.tags)
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item !== '')
          .slice(0, mostTags),
      );
      const bio = computed(() => pick(props.bio, sample.bio));
      const href = computed(() => safeHref(props.href));
      /**
       * Turns the badge over and says so.
       *
       * @param event - The change of the switch.
       */
      const turn = (event: Event) => {
        turned.value = (event.target as HTMLInputElement).checked;
        emit('flip', { back: turned.value });
      };
      /**
       * Makes the label that turns the badge, drawn as a round button.
       *
       * @param title - What it does.
       * @returns The label.
       */
      const turner = (title: string) =>
        label({ class: 'turn', for: 'turn', title }, svgIcon(turnSpec));
      /* The switch comes after the faces, so that Tab reaches the link on the front first. */
      const flip = input({
        class: 'sw',
        id: 'turn',
        type: 'checkbox',
        'aria-label': 'Show the back of the badge',
        onchange: turn,
      });
      return div(
        { class: 'wg' },
        div(
          { class: computed(() => (turned.value ? 'card turned' : 'card')) },
          section(
            {
              class: 'face front',
              'aria-hidden': computed(() => String(turned.value)),
              inert: turned,
            },
            span({ class: 'slot' }),
            span({ class: 'av', 'aria-hidden': 'true' }, initials),
            h3(() => words.value.flatMap((word, index) => [index > 0 ? ' ' : null, span(word)])),
            () => (role.value === '' ? null : p({ class: 'role' }, role.value)),
            div(
              { class: 'acts' },
              () =>
                href.value === undefined
                  ? null
                  : a(
                      { class: 'go', href: href.value, rel: 'noopener noreferrer' },
                      props.linkLabel.trim() || 'Open portfolio',
                      svgIcon(outSpec),
                    ),
              turner('Turn over'),
            ),
          ),
          section(
            {
              class: 'face back',
              'aria-hidden': computed(() => String(!turned.value)),
              inert: computed(() => !turned.value),
            },
            span({ class: 'slot' }),
            h4('Ask me about'),
            () =>
              list.value.length === 0
                ? null
                : ul(
                    { class: 'tags' },
                    ...list.value.map((tag, index) => li({ class: `t${index + 1}` }, tag)),
                  ),
            () => (bio.value === '' ? null : p({ class: 'bio' }, bio.value)),
            () =>
              list.value.length === 0 && bio.value === ''
                ? p({ class: 'empty' }, 'Nothing on this side yet.')
                : null,
            turner('Turn back'),
          ),
        ),
        flip,
      );
    },
    {
      attributes: {
        name: '',
        role: '',
        initials: '',
        href: '',
        linkLabel: 'Open portfolio',
        tags: '',
        bio: '',
      },
      css: widgetCss(css),
    },
  );
