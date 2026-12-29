import { configure, em, show, signal, tags } from 'ecmact';
import { isCorner, type Corner } from '@dev/shared/corner';
import type { AgentMessage, Overlay } from '@dev/shared/messages';
import { readPanelState, type Tab } from '@dev/shared/panelState';
import { matchesShortcut, parseShortcut } from '@dev/shared/shortcut';
import { createStorage } from '@dev/shared/storage';
import { Indicator } from '@dev/ui/indicator';
import { Menu } from '@dev/ui/menu';
import { styles } from '@dev/ui/styles';
import { watchTheme, type ThemeChoice } from '@dev/ui/theme';
import { watchUpdates, clientAddress, type UpdateState } from '@dev/ui/updates';

/** The object the agent keeps on the global, as far as the interface reads it. */
type Scope = Window & { __ECMACT_DEVTOOLS__?: { ecmactOverlay?: Overlay } };

/** The module of the panel, which is loaded when the panel first opens. */
type PanelModule = Pick<typeof import('@dev/panel/main'), 'Panel'>;

/**
 * The element that has focus, inside the shadow roots too.
 *
 * @param document - The document.
 * @returns The element, or `null`.
 */
const focused = (document: Document): HTMLElement | null => {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element as HTMLElement | null;
};

/**
 * Puts the overlay on the page: one element after `<body>` with the indicator, its menu and the panel (DO9).
 *
 * @param view - The window.
 * @param address - The address of this script, beside which the services of the dev server lie.
 * @param load - Loads a module of the dev server.
 * @param loadPanel - Loads the panel.
 * @returns What stops the listening.
 */
export const startOverlay = (
  view: Window,
  address: string,
  load: (address: string) => Promise<unknown>,
  loadPanel: () => Promise<PanelModule> = () => import('@dev/panel/main'),
): (() => void) => {
  const settings = view.document.querySelector<HTMLScriptElement>(
    'script[data-ecmact-devtools]',
  )?.dataset;
  const storage = createStorage(view);
  const kept = storage.get('local', 'corner');
  const corner = signal<Corner>([kept, settings?.corner].find(isCorner) ?? 'bottom-left');
  const errors = signal(0);
  const updates = signal<UpdateState>({ updating: false });
  const menu = signal(false);
  const theme = signal('dark');
  const start = settings?.start ?? '';
  const hidden = signal(start !== '' && storage.get('local', 'hidden') === start);
  const shortcut = parseShortcut(settings?.shortcut ?? '');
  const last = readPanelState(storage.get('session', 'panel'));
  const open = signal(false);
  const tab = signal<Tab>(last.tab);
  const versions = signal<string[]>([]);
  const kind = storage.get('local', 'theme');
  const choice = signal<ThemeChoice>(kind === 'dark' || kind === 'light' ? kind : 'auto');
  const panel = signal<PanelModule | undefined>(undefined);
  /** Where focus was when the panel opened, and whether its tab is still to take it. */
  let from: HTMLElement | null = null;
  let take = false;

  /**
   * Keeps what the panel is like, for after a reload.
   *
   * @returns Nothing.
   */
  const keep = (): void =>
    storage.set('session', 'panel', JSON.stringify({ open: open.value, tab: tab.value }));

  /**
   * Opens the panel.
   *
   * @param focus - Whether the selected tab takes focus: not when a reload brings the panel back (P06).
   */
  const openPanel = (focus: boolean): void => {
    // the shortcut over an open menu: the menu goes, and the button stands for where focus was
    if (focus && menu.value) close(true);
    from = focus ? focused(view.document) : null;
    take = focus;
    open.value = true;
    keep();
    if (panel.value) return;
    loadPanel().then(
      (module) => (panel.value = module),
      // the dev server stopped: the panel stays closed, and a restart of the server reloads the page
      () => (open.value = false),
    );
  };

  /** Closes the panel and gives focus back, unless the person has moved it to the page meanwhile (P03). */
  const closePanel = (): void => {
    const active = view.document.activeElement;
    const ours = active === host || active === view.document.body || active === null;
    const back = from;
    from = null;
    take = false;
    open.value = false;
    keep();
    if (!ours) return;
    if (back?.isConnected && back !== view.document.body) back.focus();
    else button.focus();
  };

  /**
   * Opens a closed panel and closes an open one.
   *
   * @returns Nothing.
   */
  const toggle = (): void => (open.value ? closePanel() : openPanel(true));

  /**
   * Moves the button and keeps the corner.
   *
   * @param next - The corner.
   */
  const move = (next: Corner): void => {
    corner.value = next;
    storage.set('local', 'corner', next);
  };

  /** Draws nothing until the dev server starts again (PO13), an open panel neither (I07). */
  const hide = (): void => {
    menu.value = false;
    if (open.value) closePanel();
    hidden.value = true;
    storage.set('local', 'hidden', start);
  };

  const button = Indicator({
    view,
    /**
     * @returns The number of errors.
     */
    errors: () => errors.value,
    /**
     * @returns The hot updates.
     */
    updates: () => updates.value,
    /**
     * @returns The corner.
     */
    corner: () => corner.value,
    shortcut: settings?.shortcut,
    /**
     * @returns Whether the panel is open.
     */
    expanded: () => open.value,
    click: toggle,
    /** Opens the menu; asked while it is open, takes focus back into it. */
    menu: () => {
      host.shadowRoot?.querySelector<HTMLElement>('.menu [aria-checked="true"]')?.focus();
      menu.value = true;
    },
    drop: move,
  });

  /**
   * Closes the menu.
   *
   * @param focus - Whether focus goes back to the button.
   */
  const close = (focus: boolean): void => {
    menu.value = false;
    if (focus) button.focus();
  };

  configure({ prefix: 'ecmact-devtools' });
  const host = em.Overlay(
    {
      css: styles,
      /** @returns The palette. */
      'data-theme': () => theme.value,
    },
    // before the button, which stays on top of it; not inside the hidden part, so the shortcut still opens it (I07)
    show(
      () => open.value && panel.value !== undefined,
      () =>
        (panel.value as PanelModule).Panel({
          /**
           * @returns The selected tab.
           */
          tab: () => tab.value,
          /**
           * @param next - The tab.
           */
          select: (next) => {
            tab.value = next;
            keep();
          },
          /**
           * @returns The corner of the button.
           */
          corner: () => corner.value,
          /**
           * @returns The number of errors.
           */
          errors: () => errors.value,
          /**
           * @returns The versions of the attached copies.
           */
          versions: () => versions.value,
          /**
           * @returns The chosen theme.
           */
          theme: () => choice.value,
          /**
           * Keeps the choice and shows its palette.
           *
           * @param next - The choice.
           */
          choose: (next) => {
            choice.value = next;
            storage.set('local', 'theme', next);
            watching.update();
          },
          close: closePanel,
          /**
           * @returns Whether the selected tab takes focus, once.
           */
          takesFocus: () => {
            const asked = take;
            take = false;
            return asked;
          },
        }),
    ),
    show(
      () => !hidden.value,
      () => [
        button,
        () =>
          menu.value
            ? Menu({
                corner: corner.value,
                /**
                 * Moves the button and returns focus to it.
                 *
                 * @param next - The corner.
                 */
                choose: (next) => {
                  move(next);
                  close(true);
                },
                hide,
                close,
              })
            : null,
        tags.span({ class: 'live', role: 'status' }, () =>
          updates.value.updated ? 'Updated' : '',
        ),
      ],
    ),
  );
  view.document.documentElement.append(host);

  /**
   * Esc on the indicator closes the panel; the menu and the panel keep their own keys.
   *
   * @param event - The key.
   */
  host.addEventListener('keydown', (event) => {
    const key = event as KeyboardEvent;
    if (key.key !== 'Escape' || !open.value) return;
    key.preventDefault();
    key.stopPropagation();
    closePanel();
  });

  /**
   * The shortcut opens and closes the panel from anywhere in the page, and types nothing (P01).
   *
   * @param event - The key.
   */
  const press = (event: KeyboardEvent): void => {
    if (!shortcut || !matchesShortcut(event, shortcut)) return;
    event.preventDefault();
    // a held shortcut toggles once
    if (!event.repeat) toggle();
  };
  view.addEventListener('keydown', press, true);

  /**
   * A press anywhere but in the menu closes it, one on the button too: a right click then opens it anew.
   *
   * @param event - The press.
   */
  const outside = (event: Event): void => {
    const inside = event
      .composedPath()
      .some((node) => node instanceof Element && node.classList.contains('menu'));
    if (menu.value && !inside) close(false);
  };
  view.document.addEventListener('pointerdown', outside, true);

  const watching = watchTheme(view, storage, (next) => (theme.value = next));

  const channel = (view as Scope).__ECMACT_DEVTOOLS__?.ecmactOverlay?.connect(
    (message: AgentMessage) => {
      if (message.type === 'copies') versions.value = message.versions;
      if (message.type === 'errors') errors.value = message.entries.length;
    },
  );

  void watchUpdates({
    address: clientAddress(address),
    load,
    storage,
    /**
     * @returns The path of the page.
     */
    path: () => view.location.pathname,
    /**
     * @param state - The hot updates.
     * @returns Nothing that is read.
     */
    set: (state) => (updates.value = state),
  });

  // a panel that was open before the reload comes back without taking focus
  if (last.open) openPanel(false);

  return () => {
    view.removeEventListener('keydown', press, true);
    view.document.removeEventListener('pointerdown', outside, true);
    watching.stop();
    channel?.close();
  };
};
