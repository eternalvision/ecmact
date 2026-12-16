import { signal, tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { icon, siteIcons } from '@site/lib/dom';
import { withBase } from '@site/lib/paths';
import { LanguageToggle } from '@site/ui/languageToggle';
import { Logo } from '@site/ui/logo';

const { a, button, dialog, div, form, header, iframe, nav, strong } = tags;

/** The links that leave the site. */
export const external = {
  github: 'https://github.com/eternalvision/ecmact',
  npm: 'https://www.npmjs.com/package/ecmact',
  widget: 'https://eternalvision.github.io/ecmact/widget/',
  starter: '/starter/',
};

/**
 * Makes a link to another site.
 *
 * @param href - The address.
 * @param label - The text.
 * @param className - The class.
 * @param glyph - The optional icon paths.
 * @returns The anchor.
 */
export const outside = (href: string, label: string, className = '', glyph?: readonly string[]) =>
  a({ class: className, href, target: '_blank', rel: 'noreferrer' }, glyph && icon(glyph), label);

/**
 * The header: logo, navigation, links to the code and the language toggle. On a narrow screen the navigation opens
 * from a button.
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

  const frame = iframe({ class: 'starter-frame', title: m.starter });
  const preview = dialog(
    { id: 'starter-dialog', class: 'starter-dialog', 'aria-labelledby': 'starter-dialog-title' },
    div(
      { class: 'starter-dialog-bar' },
      strong({ id: 'starter-dialog-title' }, icon(siteIcons.bolt), m.starter),
      form({ method: 'dialog' }, button({ class: 'chip', autofocus: true }, m.close)),
    ),
    frame,
  );

  /**
   * Loads the starter on its first opening and keeps the current page behind it.
   *
   * @param event - The click on the preview link.
   */
  const showStarter = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (!frame.hasAttribute('src')) frame.setAttribute('src', withBase(external.starter));
    preview.showModal();
  };

  return header(
    { class: 'site-header' },
    div(
      { class: 'wrap bar' },
      Logo(router),
      button(
        {
          type: 'button',
          class: 'menu',
          'aria-expanded': state,
          'aria-controls': 'site-nav',
          /**
           * Opens or closes the menu.
           */
          onclick: () => {
            open.value = !open.value;
          },
        },
        () => (open.value ? m.close : m.menu),
      ),
      nav(
        {
          id: 'site-nav',
          'aria-label': m.label,
          class: 'nav',
          'data-open': state,
          /**
           * Closes the menu.
           */
          onclick: () => {
            open.value = false;
          },
        },
        router.link({ to: '/docs' }, icon(siteIcons.book), m.docs),
        router.link({ to: '/widgets' }, icon(siteIcons.layers), m.widgets),
        a(
          {
            href: withBase('/starter-preview'),
            'aria-haspopup': 'dialog',
            'aria-controls': 'starter-dialog',
            onclick: showStarter,
          },
          icon(siteIcons.bolt),
          m.starter,
        ),
        outside(external.github, 'GitHub', '', siteIcons.branch),
        outside(external.npm, 'npm', '', siteIcons.box),
        div({ class: 'nav-settings' }, LanguageToggle()),
      ),
    ),
    preview,
  );
};
