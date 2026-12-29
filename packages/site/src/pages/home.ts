import { effect, em, signal, tags, type Router, type Signal } from 'ecmact';
import { text } from '@site/content/messages';
import { create, entryName, source } from '@site/demos/estimate';
import { external, followInternalLinks } from '@site/lib/links';
import { followPause, readPaused, startCast, startMotion, writePaused } from '@site/lib/motion';
import { CodeBlock } from '@site/ui/codeBlock';
import { copyButton } from '@site/ui/copyButton';
import { svg } from '@site/ui/logo';
import { draw, fanElement, fanSize, fanWidgets, loadWhenNear } from '@site/ui/showcase';
import { StarterLink } from '@site/ui/starterDialog';
import { Toc } from '@site/ui/toc';

/** The ids of the headings of the home page, which its card of the sections links to. */
const homeSections = { hero: 'home-top', fan: 'home-widgets', closing: 'home-start' };

const { a, button, canvas, code, div, h1, h2, img, main, p, section, span } = tags;

const install = 'npm create ecmact@latest';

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
 * Draws the icon of the pause control: two bars, hidden from assistive technology.
 *
 * @returns The svg element.
 */
const pauseIcon = () => {
  const root = svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' });
  root.append(
    svg('rect', { x: '3.5', y: '3', width: '3', height: '10', rx: '1' }),
    svg('rect', { x: '9.5', y: '3', width: '3', height: '10', rx: '1' }),
  );
  return root;
};

/**
 * The pause control of the cast panel: a button that stops what moves by itself, with its state in `aria-pressed`.
 * It sits in a component that runs the scroll motion and the light of the cast panel while the page is in the document
 * and stops them when the page leaves.
 *
 * @param paused - Whether the motion is paused.
 * @param run - Starts the motion and the light of the page and returns the function that stops them.
 * @returns The element.
 */
const pauseControl = (paused: Signal<boolean>, run: () => () => void) =>
  em.MotionControl(
    {
      shadow: false,
      /**
       * Runs the scroll motion and the light of the cast panel while the page is in the document.
       *
       * @returns The function that stops them.
       */
      mounted: run,
    },
    button(
      {
        type: 'button',
        class: 'pause',
        /**
         * Tells assistive technology whether the motion is paused.
         *
         * @returns `true` or `false`.
         */
        'aria-pressed': () => String(paused.value),
        /**
         * Pauses what moves by itself, or lets it go on, and keeps the choice.
         */
        onclick: () => {
          paused.value = !paused.value;
          writePaused(paused.value);
        },
      },
      pauseIcon(),
      m().pause,
    ),
  );

/**
 * The cast panel: the canvas of the shader, the CSS lights that show where the shader does not, the promise, the main
 * action, the install command, the code card and the pause control. The header bar sits over its top edge (C01).
 *
 * @param router - The router.
 * @param paused - Whether the motion is paused.
 * @param run - Starts the scroll motion and the light of the page and returns the function that stops them.
 * @returns The section.
 */
const cast = (router: Router, paused: Signal<boolean>, run: () => () => void) =>
  section(
    { class: 'cast' },
    div(
      { class: 'cast-back', 'aria-hidden': 'true' },
      canvas({ class: 'cast-gl', 'aria-hidden': 'true' }),
      div({ class: 'melt', 'aria-hidden': 'true' }, span(), span(), span()),
    ),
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
    pauseControl(paused, run),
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
 * The home page of the site: the cast panel, the word reveal, the fan and the closing call. The words light and the
 * fan opens by the scroll position, and the closing call rises once; the pause control stops what moves by itself.
 *
 * @param router - The router.
 * @returns The page.
 */
export const home = (router: Router) => {
  const paused = signal(readPaused());
  const page: HTMLElement = main(
    {
      class: 'home',
      /**
       * Tells the stylesheet whether the lights may drift.
       *
       * @returns `true` or `false`.
       */
      'data-paused': () => String(paused.value),
    },
    cast(router, paused, () => {
      const stopScroll = startMotion(page);
      const light = startCast(page, () => paused.value);
      const follow = effect(() => {
        // The pause control changes what the band does: one still frame at rest, or the band moving again.
        void paused.value;
        light.refresh();
      });
      return () => {
        follow();
        light.stop();
        stopScroll();
      };
    }),
    reveal(),
    widgetFan(),
    closing(router),
    homeContents(),
  );
  followInternalLinks(page, router);
  followPause(page, paused);
  return page;
};
