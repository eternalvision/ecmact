import { computed, defineWidget, tags } from 'ecmact';
import { icon } from '@site/widgets/icon';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { a, b, div, i, span } = tags;

/** The families of the look: Marcellus for the title, Belleza for the rest. */
const title = fontFamily('marcellus');
const body = fontFamily('belleza');

const css = `
  :host {
    display: block;
    max-width: 340px;
    perspective: 900px;
    font-family: var(--w-font, '${body}', system-ui, sans-serif);
  }
  .card {
    --ink: var(--w-fg, #1b1640);
    --soft: color-mix(in srgb, var(--ink) 82%, var(--w-bg, #fbfaff));
    --violet: var(--w-accent, #5b3cff);
    --rx: 0deg;
    --ry: 0deg;
    --sx: -60%;
    position: relative; display: block; box-sizing: border-box; padding: 28px 28px 30px; isolation: isolate;
    border-radius: 10px 76px 10px 76px; background: var(--w-bg, #fbfaff); color: var(--ink); text-decoration: none;
    font: 400 15px/1.45 var(--w-font, '${body}', system-ui, sans-serif);
    transform: rotateX(var(--rx)) rotateY(var(--ry)); transform-style: preserve-3d;
    box-shadow: 0 1px 0 #ffffff inset, 0 28px 50px -28px #3b2a9a66, 0 0 0 1px #1b164014;
  }
  .card *, .card *::before, .card *::after { box-sizing: border-box; }
  .bg { position: absolute; inset: 0; z-index: -1; border-radius: inherit; clip-path: inset(0 round 10px 76px 10px 76px); overflow: hidden; }
  .mesh { position: absolute; inset: 0; z-index: -2; filter: blur(26px) saturate(120%); }
  .mesh i { position: absolute; width: 220px; height: 220px; border-radius: 50%; }
  .mesh i:nth-child(1) { background: #ffc9df; top: -80px; right: -60px; }
  .mesh i:nth-child(2) { background: #c7e2ff; top: 60px; left: -110px; }
  .mesh i:nth-child(3) { background: #ffefb8; bottom: -110px; right: -40px; }
  .mesh i:nth-child(4) { background: #cdefdd; bottom: -60px; left: 60px; width: 160px; height: 160px; }
  .sheen { position: absolute; inset: -20%; z-index: -1; background: linear-gradient(115deg, transparent 40%, #ffffffb0 50%, transparent 60%); transform: translateX(var(--sx)); }
  .vein { display: block; position: absolute; top: 14px; right: 14px; width: 92px; height: 92px; color: #5b3cff40; }
  .text-box { position: relative; display: grid; gap: 0; }
  .kind { justify-self: start; padding: 4px 10px; border-radius: 999px; background: #ffffffa8; font-size: 13px; color: var(--soft); }
  .name { margin: 22px 0 10px; max-width: 230px; font: 400 40px/1.02 var(--w-display, '${title}', Georgia, serif); letter-spacing: -0.015em; }
  .lead { max-width: 270px; color: var(--soft); }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 16px; }
  .tags span { padding: 3px 10px; border-radius: 999px; border: 1px solid #1b164038; font-size: 13px; }
  .go { justify-self: end; display: inline-flex; align-items: center; gap: 10px; margin-top: 26px; font-size: 16px; color: var(--violet); }
  .disc { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--violet); color: #fff; }
  .zones { position: absolute; inset: 0; display: grid; grid-template: 1fr 1fr / 1fr 1fr; }
  a.card:focus-visible { outline: 3px solid #ffffff; outline-offset: 4px; box-shadow: 0 1px 0 #ffffff inset, 0 28px 50px -28px #3b2a9a66, 0 0 0 4px var(--violet); }
  @media (prefers-reduced-motion: no-preference) {
    .card { transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
    .sheen { transition: transform 0.7s ease; }
    .disc { transition: transform 0.35s ease; }
    .card:has(.z1:hover) { --rx: 5deg; --ry: -6deg; }
    .card:has(.z2:hover) { --rx: 5deg; --ry: 6deg; }
    .card:has(.z3:hover) { --rx: -5deg; --ry: -6deg; }
    .card:has(.z4:hover) { --rx: -5deg; --ry: 6deg; }
    a.card:hover { --sx: 60%; }
    a.card:hover .disc { transform: rotate(45deg); }
  }
`;

/** The sentence that an empty `text` stands for. */
const defaultText = 'A reactive UI library for plain TypeScript and native Web Components.';

/** The most tags that the card shows. */
const mostTags = 4;

/**
 * Checks a link: only an `https:` address or a path of the host page is used. Anything else (a script address, an address with no scheme that starts with two slashes, a path with a backslash that a
 * browser reads the same way) is dropped.
 *
 * @param value - The attribute value.
 * @returns The address to link to, or an empty text for none.
 */
export const safeHref = (value: string) => {
  const href = value.trim();
  return /^https:\/\/[^\s]+$/i.test(href) || /^\/(?![/\\])[^\s]*$/.test(href) ? href : '';
};

/**
 * Splits the list of tags: comma separated, trimmed, empty ones dropped, at most four.
 *
 * @param value - The attribute value.
 * @returns The tags.
 */
export const readTags = (value: string) =>
  value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, mostTags);

/**
 * Registers `<project-card>`: a leaf-shaped card for one featured project. The whole card is the link, and it tilts
 * toward the pointer. Without a usable `href` it is a card with no link.
 * Attributes: `heading` (the title; `Build with ECMact` when empty), `text` (one or two sentences), `kind` (the small
 * label on top), `tags` (a comma separated list, at most four), `href` (an `https:` address or a path of the host
 * page; anything else is ignored), `cta` (the words by the arrow).
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`.
 *
 * @returns The registered element class.
 */
export const defineProjectCard = () =>
  defineWidget(
    'project-card',
    ({ props }) => {
      useFonts(['marcellus', 'belleza']);
      const href = computed(() => safeHref(props.href));
      const name = computed(() => props.heading.trim() || 'Build with ECMact');
      const items = computed(() => readTags(props.tags));
      /**
       * Makes the pill of a tag.
       *
       * @param tag - The text.
       * @returns The pill.
       */
      const pill = (tag: string) => span(tag);
      /**
       * Draws the card, as a link when the address is usable and as a plain block when it is not.
       *
       * @returns The card.
       */
      const card = () => {
        const children = [
          span(
            { class: 'bg', 'aria-hidden': 'true' },
            span({ class: 'mesh' }, i(), i(), i(), i()),
            span({ class: 'sheen' }),
          ),
          span(
            { class: 'vein' },
            icon(
              92,
              'M8 112C30 60 62 26 112 8M40 64c10 4 22 4 32 0M60 42c6 6 18 8 28 6M26 86c10 6 20 6 28 2',
              1.4,
              120,
            ),
          ),
          span(
            { class: 'text-box' },
            span(
              { class: 'kind' },
              computed(() => props.kind.trim() || 'Featured project'),
            ),
            b({ class: 'name' }, name),
            span(
              { class: 'lead' },
              computed(() => props.text.trim() || defaultText),
            ),
            span({ class: 'tags' }, items.value.map(pill)),
            span(
              { class: 'go' },
              computed(() => props.cta.trim() || 'Explore the project'),
              span({ class: 'disc' }, icon(14, 'M5 11 11 5M6 5h5v5', 1.8)),
            ),
          ),
          span(
            { class: 'zones', 'aria-hidden': 'true' },
            b({ class: 'z1' }),
            b({ class: 'z2' }),
            b({ class: 'z3' }),
            b({ class: 'z4' }),
          ),
        ];
        return href.value === ''
          ? div({ class: 'card' }, children)
          : a({ class: 'card', href: href.value }, children);
      };
      return card;
    },
    {
      attributes: {
        heading: 'Build with ECMact',
        text: defaultText,
        kind: 'Featured project',
        tags: 'TypeScript, Signals, MIT licence',
        href: '',
        cta: 'Explore the project',
      },
      css: widgetCss(css),
    },
  );
