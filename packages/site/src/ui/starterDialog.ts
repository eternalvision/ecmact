import { tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { currentLocale, type Locale } from '@site/lib/i18n';
import { withBase } from '@site/lib/paths';
import { external } from '@site/ui/header';
import { svg } from '@site/ui/logo';

const { a, button, div, h2, h3, iframe, p, span } = tags;

const icons = {
  out: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  close: 'M6 6l12 12M18 6L6 18',
};

/** The route that shows the starter in a page of the site, and the address of the link that opens the dialog. */
export const starterRoute = '/starter-preview';

/**
 * Gives the address of the live starter on this site: the build deploys it under the base path, and the dev server
 * answers it with the template of the repository.
 *
 * @returns The address.
 */
export const starterAddress = () => withBase('/starter/');

/**
 * Draws one icon of the dialog.
 *
 * @param name - The icon.
 * @returns The svg element, hidden from assistive technology.
 */
const icon = (name: keyof typeof icons) => {
  const root = svg('svg', {
    viewBox: '0 0 24 24',
    width: '14',
    height: '14',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(svg('path', { d: icons[name] }));
  return root;
};

/**
 * Makes the link that opens the live starter in a new tab. The dialog and the page of the route both carry it.
 *
 * @returns The anchor.
 */
export const starterOut = () =>
  a(
    {
      class: 'pill ghost starter-out',
      href: external.starter,
      target: '_blank',
      rel: 'noreferrer',
    },
    icon('out'),
    text().starter.newTab,
  );

/**
 * Makes the part that shows the starter: the frame, a word while it loads and a message when it could not. The
 * frame has no address until `load` is called, so a page that never opens the starter requests nothing of it. The
 * colour scheme of the frame comes from the stylesheet, which follows the theme in use.
 *
 * @param host - The element that carries `data-state`: `idle`, `loading`, `loaded` or `failed`.
 * @param className - The class of the part.
 * @returns The part and a function that gives the frame its address, the first time only.
 */
export const starterFrame = (host: HTMLElement, className = 'starter-body') => {
  const m = text().starter;
  host.dataset.state = 'idle';
  const frame = iframe({ title: m.frameTitle, loading: 'eager' });
  frame.addEventListener('load', () => {
    host.dataset.state = 'loaded';
  });
  frame.addEventListener('error', () => {
    host.dataset.state = 'failed';
  });

  let asked = false;

  /**
   * Gives the frame its address, unless it has one.
   *
   * @param again - Load it anew, as "try again" asks.
   */
  const load = (again = false) => {
    if (asked && !again) return;
    asked = true;
    host.dataset.state = 'loading';
    frame.src = starterAddress();
  };

  const body = div(
    { class: className },
    frame,
    div({ class: 'starter-status', role: 'status' }, span({ class: 'starter-ring' }), m.loading),
    div(
      { class: 'starter-failed', role: 'alert' },
      h3(m.failedTitle),
      p(m.failedText),
      button(
        {
          type: 'button',
          class: 'pill solid',
          /**
           * Loads the frame anew.
           */
          onclick: () => {
            load(true);
          },
        },
        m.retry,
      ),
    ),
  );
  return { body, load };
};

/** The dialog that is in the document, and what it was built for. */
interface Open {
  /** The dialog element. */
  root: HTMLDialogElement;
  /** The language its texts are in. */
  locale: Locale;
  /** Gives its frame the address, the first time only. */
  load: () => void;
  /** The close button, which takes the focus on opening. */
  close: HTMLElement;
  /** The control that opened it last, which gets the focus back. */
  opener?: HTMLElement;
}

let current: Open | undefined;

/**
 * Tells whether a control can still take the focus: it is in the document and has a box.
 *
 * @param element - The control.
 * @returns `true` when it can.
 */
const shown = (element: HTMLElement) => element.isConnected && element.getClientRects().length > 0;

/**
 * Gives the focus back after the dialog closed: to the control that opened it, or to the menu button of the header
 * when that control is not visible any more (the menu of a narrow screen closed behind it).
 *
 * @param opener - The control that opened the dialog.
 */
const giveBack = (opener: HTMLElement | undefined) => {
  const target =
    opener && shown(opener) ? opener : document.querySelector<HTMLElement>('.site-header .menu');
  target?.focus();
};

/**
 * Builds the dialog in the language in use.
 *
 * @returns The dialog and what it needs.
 */
const build = (): Open => {
  const m = text().starter;
  const root = document.createElement('dialog');
  root.className = 'starter-dialog';
  const { body, load } = starterFrame(root);
  const title = h2({ id: 'starter-title' }, text().nav.starter);
  const close = button(
    {
      type: 'button',
      class: 'pill ghost starter-close',
      /**
       * Closes the dialog.
       */
      onclick: () => {
        root.close();
      },
    },
    icon('close'),
    m.close,
  );
  root.setAttribute('aria-labelledby', 'starter-title');
  root.append(div({ class: 'starter-head' }, title, starterOut(), close), body);
  const built: Open = { root, locale: currentLocale(), load, close };
  root.addEventListener('close', () => giveBack(built.opener));
  document.body.append(root);
  return built;
};

/**
 * Opens the starter dialog. The dialog is built on the first opening, and again when the language changed since;
 * the frame loads on the first opening only.
 *
 * @param opener - The control that opened it, which gets the focus back on closing.
 */
export const openStarter = (opener: HTMLElement) => {
  if (!current || !current.root.isConnected || current.locale !== currentLocale()) {
    current?.root.remove();
    current = build();
  }
  current.opener = opener;
  current.load();
  if (!current.root.open) current.root.showModal();
  current.close.focus();
};

/**
 * Makes a link to the page of the starter that opens the dialog instead, on a plain click (L01). A click with a
 * modifier key or the middle button, and a browser without `showModal`, follow the link. On the page of the route
 * itself the link only marks the page.
 *
 * @param router - The router.
 * @param label - The text.
 * @param className - The class.
 * @returns The anchor.
 */
export const StarterLink = (router: Router, label: string, className = '') =>
  router.link(
    {
      to: starterRoute,
      class: className,
      'aria-haspopup': 'dialog',
      /**
       * Opens the dialog where the browser can show one and the click is a plain one; the router does the rest.
       *
       * @param event - The click.
       */
      onclick: (event: MouseEvent) => {
        const plain =
          event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
        const onRoute = router.location.value.path === starterRoute;
        if (!plain || onRoute || typeof document.createElement('dialog').showModal !== 'function')
          return;
        event.preventDefault();
        openStarter(event.currentTarget as HTMLElement);
      },
    },
    label,
  );
