import { signal, tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { LanguageToggle } from '@site/ui/languageToggle';
import { Logo, svg } from '@site/ui/logo';
import { StarterLink } from '@site/ui/starterDialog';
import { ThemeToggle } from '@site/ui/themeToggle';

const { a, button, div, header, nav } = tags;

const menuIcons = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
};

/**
 * Draws one icon of the menu button. The stylesheet shows the one that matches `aria-expanded`.
 *
 * @param name - The icon.
 * @returns The svg element, hidden from assistive technology.
 */
const menuIcon = (name: keyof typeof menuIcons) => {
  const root = svg('svg', {
    class: `icon-${name}`,
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(svg('path', { d: menuIcons[name] }));
  return root;
};

/** The links that leave the site. */
export const external = {
  github: 'https://github.com/eternalvision/ecmact',
  npm: 'https://www.npmjs.com/package/ecmact',
  widget: 'https://eternalvision.github.io/ecmact/widget/',
  starter: 'https://eternalvision.github.io/ecmact/starter/',
};

/**
 * Makes a link to another site.
 *
 * @param href - The address.
 * @param label - The text.
 * @param className - The class.
 * @returns The anchor.
 */
export const outside = (href: string, label: string, className = '') =>
  a({ class: className, href, target: '_blank', rel: 'noreferrer' }, label);

/**
 * The header: the rounded bar with the mark, the links, the language control and the theme control. Below 860 px
 * the links and both controls open from a button. It stays first in the document on every page; on the home page the
 * stylesheet lays it over the top of the cast panel, so the order of the document is the same everywhere.
 *
 * @param router - The router.
 * @returns The `header` element.
 */
export const Header = (router: Router) => {
  const m = text().nav;
  const open = signal(false);

  /**
   * Tells whether the menu is open, for the attributes that say so.
   *
   * @returns `true` or `false`, as text.
   */
  const state = () => String(open.value);

  /**
   * Makes a link to a section of the site. The router marks a link only while its path is exactly the current
   * one, so the link also says by `data-current` that the visitor is somewhere inside the section, and the bar
   * draws the mark for both.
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
      label,
    );

  const menu = button(
    {
      type: 'button',
      class: 'ib menu',
      'aria-expanded': state,
      'aria-controls': 'site-nav',
      /**
       * Names the action the button does now.
       *
       * @returns The word.
       */
      'aria-label': () => (open.value ? m.close : m.menu),
      /**
       * Opens or closes the menu.
       */
      onclick: () => {
        open.value = !open.value;
      },
    },
    menuIcon('menu'),
    menuIcon('close'),
  );

  return header(
    {
      class: 'site-header',
      /**
       * Tells whether the page is the home page, where the bar sits over the cast panel and takes its dark set (C01).
       *
       * @returns `true` or `false`, as text.
       */
      'data-home': () => String(router.location.value.path === '/'),
      /**
       * Closes the open menu when the focus leaves the header, so that it never covers the page the focus moved to.
       *
       * @param event - The focus change.
       */
      onfocusout: (event: FocusEvent) => {
        const next = event.relatedTarget;
        if (next instanceof Node && !(event.currentTarget as Node).contains(next))
          open.value = false;
      },
      /**
       * Closes the open menu on Escape and gives the focus back to its button.
       *
       * @param event - The key.
       */
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || !open.value) return;
        open.value = false;
        menu.focus();
      },
    },
    div(
      { class: 'wrap' },
      div(
        { class: 'bar' },
        Logo(router),
        menu,
        nav(
          {
            id: 'site-nav',
            'aria-label': m.label,
            class: 'nav',
            'data-open': state,
            /**
             * Closes the menu after a link, and leaves it open for the controls.
             *
             * @param event - The click.
             */
            onclick: (event: MouseEvent) => {
              if ((event.target as Element).closest('a')) open.value = false;
            },
          },
          section('/docs', m.docs),
          section('/widgets', m.widgets),
          section('/examples', m.examples),
          StarterLink(router, m.starter),
          outside(external.github, 'GitHub'),
          div({ class: 'ctl' }, LanguageToggle(), ThemeToggle()),
        ),
      ),
    ),
  );
};
