import { tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';
import { currentLocale, type Locale } from '@site/lib/i18n';
import { isOtherOrigin, partAddress, starterRoute } from '@site/lib/paths';
import { svg } from '@site/ui/logo';

const { a, button, div, h2, h3, iframe, p, span } = tags;

const icons = {
  out: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  close: 'M6 6l12 12M18 6L6 18',
};

/**
 * Gives the address of the live starter: the build of the site is given the address of the Worker that serves it,
 * and the dev server answers the path under its base with the template of the repository.
 *
 * @returns The address.
 */
export const starterAddress = () => partAddress(import.meta.env.VITE_STARTER_URL, '/starter/');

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
 * @param label - The element that holds the text, which the dialog keeps to write it again in another language.
 * @returns The anchor.
 */
export const starterOut = (label = span({ class: 'starter-label' }, text().starter.newTab)) =>
  a(
    {
      class: 'pill ghost starter-out',
      href: starterAddress(),
      target: '_blank',
      rel: 'noreferrer',
    },
    icon('out'),
    label,
  );

/** How long a frame may take to answer before the starter counts as not loaded, in milliseconds. */
const patience = 15000;

/**
 * Makes the part that shows the starter: the frame, a word while it loads and a message when it could not. The
 * frame has no address until `load` is called, so a page that never opens the starter requests nothing of it. The
 * colour scheme of the frame comes from the stylesheet, which follows the theme in use. A browser does not fire
 * `error` on a frame for a network or HTTP failure, so the part counts the starter as not loaded when the frame
 * does not answer in time, or answers with a page it cannot read (the error page of Chromium).
 *
 * @param host - The element that carries `data-state`: `idle`, `loading`, `loaded` or `failed`.
 * @param className - The class of the part.
 * @param onEscape - Called when Escape is pressed inside the frame, where the key never reaches the page.
 * @returns The part, a function that gives the frame its address (the first time only) and a function that writes
 * its texts again in the language in use.
 */
export const starterFrame = (
  host: HTMLElement,
  className = 'starter-body',
  onEscape?: () => void,
) => {
  const m = text().starter;
  host.dataset.state = 'idle';
  const frame = iframe({ title: m.frameTitle, loading: 'eager' });
  let timer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Counts the starter as not loaded.
   */
  const fail = () => {
    clearTimeout(timer);
    host.dataset.state = 'failed';
  };

  /**
   * Tells whether the page in the frame can be read: a page of this site can, an error page cannot. The starter of
   * a production build has its own origin, which the page cannot read, so the answer of the frame is taken as it is.
   *
   * @returns `true` when it can.
   */
  const readable = () => {
    if (isOtherOrigin(starterAddress())) return true;
    try {
      return frame.contentDocument !== null;
    } catch {
      return false;
    }
  };

  frame.addEventListener('load', () => {
    clearTimeout(timer);
    if (!readable()) return fail();
    host.dataset.state = 'loaded';
    if (!onEscape || isOtherOrigin(starterAddress())) return;
    frame.contentWindow?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') onEscape();
    });
  });
  frame.addEventListener('error', fail);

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
    clearTimeout(timer);
    timer = setTimeout(fail, patience);
    frame.src = starterAddress();
  };

  const status = span({ class: 'starter-label' }, m.loading);
  const failedTitle = h3(m.failedTitle);
  const failedText = p(m.failedText);
  const retry = button(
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
  );
  const body = div(
    { class: className },
    frame,
    div({ class: 'starter-status', role: 'status' }, span({ class: 'starter-ring' }), status),
    div({ class: 'starter-failed', role: 'alert' }, failedTitle, failedText, retry),
  );

  /**
   * Writes the texts again in the language in use, without touching the frame.
   */
  const relabel = () => {
    const now = text().starter;
    frame.title = now.frameTitle;
    status.textContent = now.loading;
    failedTitle.textContent = now.failedTitle;
    failedText.textContent = now.failedText;
    retry.textContent = now.retry;
  };
  return { body, load, relabel };
};

/** The dialog that is in the document, and what it was built for. */
interface Open {
  /** The dialog element. */
  root: HTMLDialogElement;
  /** The language its texts are in. */
  locale: Locale;
  /** Gives its frame the address, the first time only. */
  load: () => void;
  /** Writes its texts again in the language in use. */
  relabel: () => void;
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
 * Gives the focus back after the dialog closed: to the control that opened it, or to the Starter link of the dock
 * when that control is not visible any more.
 *
 * @param opener - The control that opened the dialog.
 */
const giveBack = (opener: HTMLElement | undefined) => {
  const target =
    opener && shown(opener)
      ? opener
      : document.querySelector<HTMLElement>('.dock a[aria-haspopup="dialog"]');
  target?.focus();
};

/**
 * Builds the dialog in the language in use.
 *
 * @returns The dialog and what it needs.
 */
const build = (): Open => {
  const root = document.createElement('dialog');
  root.className = 'starter-dialog';
  const {
    body,
    load,
    relabel: relabelFrame,
  } = starterFrame(root, 'starter-body', () => root.close());
  const title = h2({ id: 'starter-title' });
  const label = span({ class: 'starter-label' });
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
    label,
  );
  const outLabel = span({ class: 'starter-label' });
  const out = starterOut(outLabel);
  root.setAttribute('aria-labelledby', 'starter-title');
  root.append(div({ class: 'starter-head' }, title, out, close), body);

  /**
   * Writes the texts of the dialog in the language in use. The frame stays as it is, so the starter is not
   * requested again.
   */
  const relabel = () => {
    title.textContent = text().nav.starter;
    label.textContent = text().starter.close;
    outLabel.textContent = text().starter.newTab;
    relabelFrame();
    built.locale = currentLocale();
  };
  const built: Open = { root, locale: currentLocale(), load, relabel, close };
  relabel();
  root.addEventListener('close', () => giveBack(built.opener));
  document.body.append(root);
  return built;
};

/**
 * Opens the starter dialog. The dialog is built on the first opening; when the language changed since, its texts
 * are written again and its frame is kept, so the frame loads on the first opening only.
 *
 * @param opener - The control that opened it, which gets the focus back on closing.
 */
export const openStarter = (opener: HTMLElement) => {
  if (!current?.root.isConnected) current = build();
  else if (current.locale !== currentLocale()) current.relabel();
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
 * @param label - The text, or the element that draws it.
 * @param className - The class.
 * @returns The anchor.
 */
export const StarterLink = (router: Router, label: string | Node, className = '') =>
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
