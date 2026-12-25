import { configure, em, show, signal, tags } from 'ecmact';
import { isCorner, type Corner } from '@dev/shared/corner';
import type { AgentMessage, Overlay } from '@dev/shared/messages';
import { createStorage } from '@dev/shared/storage';
import { Indicator } from '@dev/ui/indicator';
import { Menu } from '@dev/ui/menu';
import { styles } from '@dev/ui/styles';
import { watchTheme } from '@dev/ui/theme';
import { watchUpdates, clientAddress, type UpdateState } from '@dev/ui/updates';

/** The object the agent keeps on the global, as far as the interface reads it. */
type Scope = Window & { __ECMACT_DEVTOOLS__?: { ecmactOverlay?: Overlay } };

/**
 * Puts the overlay on the page: one element after `<body>` with the indicator and its menu (DO9).
 *
 * @param view - The window.
 * @param address - The address of this script, beside which the services of the dev server lie.
 * @param load - Loads a module of the dev server.
 * @returns What stops the listening.
 */
export const startOverlay = (
  view: Window,
  address: string,
  load: (address: string) => Promise<unknown>,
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

  /**
   * Moves the button and keeps the corner.
   *
   * @param next - The corner.
   */
  const move = (next: Corner): void => {
    corner.value = next;
    storage.set('local', 'corner', next);
  };

  /** Draws nothing until the dev server starts again (PO13). */
  const hide = (): void => {
    menu.value = false;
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
     * The panel comes with US2.3.
     *
     * @returns Nothing.
     */
    click: () => undefined,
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

  const stopTheme = watchTheme(view, storage, (next) => (theme.value = next));

  const channel = (view as Scope).__ECMACT_DEVTOOLS__?.ecmactOverlay?.connect(
    (message: AgentMessage) => {
      // the versions of the copies are for the footer of the panel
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

  return () => {
    view.document.removeEventListener('pointerdown', outside, true);
    stopTheme();
    channel?.close();
  };
};
