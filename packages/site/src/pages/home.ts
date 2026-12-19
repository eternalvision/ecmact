import { tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { create, entryName, source } from '@site/demos/estimate';
import { followInternalLinks } from '@site/lib/links';
import { CodeBlock } from '@site/ui/codeBlock';
import { copyButton } from '@site/ui/copyButton';
import { external } from '@site/ui/header';
import { StarterLink } from '@site/ui/starterDialog';

const { a, code, div, h1, h2, img, main, p, section, span } = tags;

const install = 'npm create ecmact@latest';

/** The widgets of the fan, in the order they are laid out from the left. */
const fan = ['moon-dial', 'print-quote', 'feed-lamp', 'row-counter', 'clue-box'];

/** The badges: the picture, its width (shields.io draws them 20 px high), the text, and where it leads. */
const badges = [
  [
    'https://img.shields.io/npm/v/ecmact?logo=npm&color=CB3837&label=npm',
    97,
    'npm version',
    external.npm,
  ],
  [
    'https://img.shields.io/npm/dm/ecmact?logo=npm&color=CB3837',
    161,
    'npm downloads',
    external.npm,
  ],
  [
    'https://img.shields.io/github/actions/workflow/status/eternalvision/ecmact/ci.yml?branch=main&logo=github&label=CI',
    91,
    'CI status',
    `${external.github}/actions`,
  ],
  [
    'https://img.shields.io/npm/l/ecmact',
    78,
    'MIT license',
    `${external.github}/blob/main/LICENSE`,
  ],
] as const;

/**
 * Reads the texts of the home page in the language in use.
 *
 * @returns The texts.
 */
const m = () => text().home;

/**
 * Shows the command that creates a project, with a button that copies it.
 *
 * @returns The element.
 */
const installLine = () =>
  div(
    { class: 'install' },
    code(span({ class: 'prompt' }, '$'), ` ${install}`),
    copyButton(install, 'code-copy', m().installName),
  );

/**
 * The code card: the source of the example as `main.ts`, and under it the example running, labeled as sample data.
 * The displayed source is checked against the running example by its test.
 *
 * @returns The element.
 */
const codeCard = () =>
  div(
    { class: 'code-card', role: 'group', 'aria-label': m().exampleLabel },
    CodeBlock({ code: source, language: 'ts', title: entryName, note: m().cardNote }),
    div({ class: 'run', role: 'group', 'aria-label': m().exampleResult }, create()),
    p({ class: 'try-sample' }, m().exampleSample),
  );

/**
 * The cast panel: the lights, the promise, the main action, the install command and the code card. The header bar
 * sits over its top edge (C01).
 *
 * @param router - The router.
 * @returns The section.
 */
const cast = (router: Router) =>
  section(
    { class: 'cast' },
    div({ class: 'melt', 'aria-hidden': 'true' }, span(), span(), span()),
    div(
      { class: 'cast-copy' },
      h1(m().heroTitle),
      p({ class: 'lead' }, m().lead),
      div(
        { class: 'acts' },
        router.link({ to: '/docs/getting-started', class: 'pill solid' }, m().start),
        installLine(),
      ),
    ),
    div({ class: 'float' }, codeCard()),
  );

/**
 * The sentence of the word reveal, one paragraph with a span for each word. Every word is lit; the marked words of
 * the language take the hot color.
 *
 * @returns The element.
 */
const reveal = () => {
  const { reveal: sentence, revealHot } = m();
  return div(
    { class: 'reveal' },
    p(
      sentence
        .split(' ')
        .flatMap((word, index) => [
          index > 0 ? ' ' : undefined,
          span({ class: revealHot.some((hot) => word.startsWith(hot)) ? 'on hot' : 'on' }, word),
        ]),
    ),
  );
};

/**
 * The fan of five widgets, laid open. Each card names its widget and leads to its entry in the gallery.
 *
 * @param router - The router.
 * @returns The section.
 */
const widgetFan = (router: Router) =>
  section(
    { class: 'fan' },
    h2(m().fanTitle),
    p(m().fanLine),
    div(
      { class: 'cards', role: 'group', 'aria-label': m().fanLabel },
      fan.map((tag, index) =>
        router.link(
          { to: `/widgets#${tag}`, class: 'cd', style: { '--i': String(index - 2) } },
          code(`<${tag}>`),
        ),
      ),
    ),
  );

/**
 * One badge: the picture over its own text, with a fixed size and lazy loading. When the service does not
 * answer, the picture is hidden and the text takes its place, so the badge is never an empty box.
 *
 * @param badge - The picture, its width, the text and where it leads.
 * @returns The link.
 */
const badge = ([src, width, alt, href]: (typeof badges)[number]) => {
  const fallback = span({ class: 'badge-text', hidden: true }, alt);
  const picture = img({ src, alt, width, height: 20, loading: 'lazy', decoding: 'async' });
  picture.addEventListener('error', () => {
    picture.hidden = true;
    fallback.hidden = false;
  });
  return a(
    { href, target: '_blank', rel: 'noreferrer', style: { width: `${width}px`, height: '20px' } },
    picture,
    fallback,
  );
};

/**
 * The badges of the project, each with its text, a fixed size and lazy loading, so that a service that does not
 * answer leaves the text and moves nothing.
 *
 * @returns The element.
 */
const badgeRow = () =>
  div({ class: 'badges', role: 'group', 'aria-label': m().badgesLabel }, badges.map(badge));

/**
 * The closing call: start a project, with the install command, the guide, the starter and the badges.
 *
 * @param router - The router.
 * @returns The section.
 */
const closing = (router: Router) =>
  section(
    { class: 'closing' },
    h2(m().closingTitle),
    installLine(),
    div(
      { class: 'acts' },
      router.link({ to: '/docs/getting-started', class: 'pill ghost' }, m().guide),
      StarterLink(router, m().tryStarter, 'pill solid'),
    ),
    badgeRow(),
  );

/**
 * The home page of the site: the cast panel, the word reveal, the fan and the closing call.
 *
 * @param router - The router.
 * @returns The page.
 */
export const home = (router: Router) => {
  const page = main({ class: 'home' }, cast(router), reveal(), widgetFan(router), closing(router));
  followInternalLinks(page, router);
  return page;
};
