import { em, tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { startDockCast } from '@site/lib/dockCast';
import { external } from '@site/lib/links';
import { LanguageToggle } from '@site/ui/languageToggle';
import { Logo, svg } from '@site/ui/logo';
import { StarterLink } from '@site/ui/starterDialog';
import { ThemeToggle } from '@site/ui/themeToggle';

const { a, canvas, div, header, nav, span } = tags;

/** The mark of GitHub, in a 16 by 16 box. */
const githubMark =
  'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z';

/**
 * The link to the repository, as the mark of GitHub.
 *
 * @returns The anchor.
 */
const githubLink = () => {
  const mark = svg('svg', {
    viewBox: '0 0 16 16',
    width: '20',
    height: '20',
    fill: 'currentColor',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  mark.append(svg('path', { d: githubMark }));
  return a(
    { href: external.github, target: '_blank', rel: 'noreferrer', 'aria-label': 'GitHub' },
    mark,
  );
};

/**
 * The liquid under the items of the dock: the canvas of the shader, with the CSS gradient of the back under it where
 * the shader is not drawn. It draws while it is in the document and stops when it leaves.
 *
 * @returns The element.
 */
const liquid = () =>
  em.LiquidBack(
    {
      shadow: false,
      /**
       * Runs the liquid while the dock is in the document.
       *
       * @param host - The component, inside the dock.
       * @returns The function that stops it.
       */
      mounted: (host) => startDockCast(host.closest('.dock') as HTMLElement).stop,
    },
    div({ class: 'dock-back', 'aria-hidden': 'true' }, canvas({ class: 'dock-gl' })),
  );

/**
 * The dock: the one piece of chrome of the site, a drop fixed at the bottom of every page with the mark, the links,
 * the repository, the language control and the theme control. The link of the section the visitor is in is drawn
 * large and the rest small, until the pointer or the keyboard is on the dock. Every item is always in the document.
 *
 * @param router - The router.
 * @returns The `header` element.
 */
export const Dock = (router: Router) => {
  const m = text().nav;

  /**
   * Makes the text of a link an element of its own, which the style sheet scales while the link keeps its size.
   *
   * @param label - The text.
   * @returns The element.
   */
  const word = (label: string) => span({ class: 'dock-word' }, label);

  /**
   * Makes a link to a section of the site. The router marks a link only while its path is exactly the current
   * one, so the link also says by `data-current` that the visitor is somewhere inside the section.
   *
   * @param to - The path of the section.
   * @param label - The text.
   * @returns The anchor.
   */
  const section = (to: string, label: string) =>
    router.link(
      {
        to,
        /**
         * Tells whether the current path is the section or inside it.
         *
         * @returns `true` or `false`, as text.
         */
        'data-current': () => {
          const path = router.location.value.path;
          return String(path === to || path.startsWith(`${to}/`));
        },
      },
      word(label),
    );

  return header(
    { class: 'dock' },
    liquid(),
    nav(
      { class: 'dock-nav', 'aria-label': m.label },
      Logo(router),
      section('/docs', m.docs),
      section('/widgets', m.widgets),
      StarterLink(router, word(m.starter)),
      githubLink(),
      LanguageToggle(),
      ThemeToggle(),
    ),
  );
};
