import { em, tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { create, entryName, source } from '@site/demos/estimate';
import { external, followInternalLinks } from '@site/lib/links';
import { startMotion } from '@site/lib/motion';
import { CodeBlock } from '@site/ui/codeBlock';
import { copyButton } from '@site/ui/copyButton';
import { draw, fanElement, fanSize, fanWidgets, loadWhenNear } from '@site/ui/showcase';
import { StarterLink } from '@site/ui/starterDialog';
import { Toc } from '@site/ui/toc';

/** The ids of the headings of the home page, which its card of the sections links to. */
const homeSections = { hero: 'home-top', fan: 'home-widgets', closing: 'home-start' };

const { a, code, div, h1, h2, img, main, p, section, span } = tags;

const install = 'npm create ecmact@latest';

/** The colours of the badges, those of the site (D279): the flat style, grey on both halves. */
const flat = 'style=flat&color=585858&labelColor=2e2e2e&logoColor=dedede';

/** The badges: the picture, its width (shields.io draws them 20 px high), the text, and where it leads. */
const badges = [
  [
    `https://img.shields.io/npm/v/ecmact?${flat}&logo=npm&label=npm`,
    97,
    'npm version',
    external.npm,
  ],
  [`https://img.shields.io/npm/dm/ecmact?${flat}&logo=npm`, 161, 'npm downloads', external.npm],
  [
    `https://img.shields.io/github/actions/workflow/status/eternalvision/ecmact/ci.yml?${flat}&branch=main&logo=github&label=CI`,
    91,
    'CI status',
    `${external.github}/actions`,
  ],
  [
    `https://img.shields.io/npm/l/ecmact?${flat}`,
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
 * The code card: the source of the example, named `main.ts` on its copy button, and under it the example running,
 * labeled as sample data.
 * The displayed source is checked against the running example by its test.
 *
 * @returns The element.
 */
const codeCard = () =>
  div(
    { class: 'code-card', role: 'group', 'aria-label': m().exampleLabel },
    CodeBlock({ code: source, language: 'ts', title: entryName, hideTitle: true }),
    div({ class: 'run', role: 'group', 'aria-label': m().exampleResult }, create()),
    p({ class: 'try-sample' }, m().exampleSample),
  );

/**
 * The dark panel at the top of the page: the promise, the main action, the install command and the code card. It has a
 * flat ground of its own (D274).
 *
 * @param router - The router.
 * @returns The section.
 */
const hero = (router: Router) =>
  section(
    { class: 'cast' },
    div(
      { class: 'cast-copy' },
      h1({ id: homeSections.hero, tabindex: -1 }, m().heroTitle),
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
 * The fan of five widgets, laid open: drawn at random for this visit, each the element itself, running.
 *
 * @returns The section.
 */
const widgetFan = () => {
  const fan = section(
    { class: 'fan' },
    h2({ id: homeSections.fan, tabindex: -1 }, m().fanTitle),
    p(m().fanLine),
    div(
      { class: 'cards', role: 'group', 'aria-label': m().fanLabel },
      draw(fanWidgets, fanSize).map((row, index) =>
        div({ class: 'cd', style: { '--i': String(index - 2) } }, fanElement(row)),
      ),
    ),
  );
  loadWhenNear(fan);
  return fan;
};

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
    h2({ id: homeSections.closing, tabindex: -1 }, m().closingTitle),
    installLine(),
    div(
      { class: 'acts' },
      router.link({ to: '/docs/getting-started', class: 'pill ghost' }, m().guide),
      StarterLink(router, m().tryStarter, 'pill solid'),
    ),
    badgeRow(),
  );

/**
 * The card of the sections of the home page, on the right from 1100 px and not shown below it, folded until the
 * visitor unfolds it, so that it covers nothing of the page.
 *
 * @returns The navigation element.
 */
const homeContents = () =>
  Toc(
    [
      { id: homeSections.hero, text: m().heroTitle, level: 2 },
      { id: homeSections.fan, text: m().fanTitle, level: 2 },
      { id: homeSections.closing, text: m().closingTitle, level: 2 },
    ],
    {
      name: 'home',
      openOn: 'not all',
      className: 'home-contents',
      /**
       * Finds the last thing of the page.
       *
       * @returns The element.
       */
      endOf: () => document.querySelector('.closing')?.lastElementChild,
    },
  );

/**
 * The home page of the site: the dark panel, the word reveal, the fan and the closing call. The words light and the
 * fan opens by the scroll position, and the closing call rises once. The scroll motion runs in a component of its own,
 * while the page is in the document.
 *
 * @param router - The router.
 * @returns The page.
 */
export const home = (router: Router) => {
  const page: HTMLElement = main(
    { class: 'home' },
    hero(router),
    reveal(),
    widgetFan(),
    closing(router),
    homeContents(),
    em.ScrollMotion({
      shadow: false,
      /**
       * Runs the scroll motion while the page is in the document.
       *
       * @returns The function that stops it.
       */
      mounted: () => startMotion(page),
    }),
  );
  followInternalLinks(page, router);
  return page;
};
