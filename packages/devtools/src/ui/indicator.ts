import { tags } from 'ecmact';
import type { Corner } from '@dev/shared/corner';
import { draggable } from '@dev/ui/drag';
import { arrow, mark, triangle } from '@dev/ui/icons';
import type { UpdateState } from '@dev/ui/updates';

/** The most errors the indicator counts (I03). */
const most = 99;

/** What the indicator shows and does. */
export interface IndicatorModel {
  /** The window. */
  view: Window;
  /** The number of errors. */
  errors: () => number;
  /** The hot updates. */
  updates: () => UpdateState;
  /** Where it is. */
  corner: () => Corner;
  /** The shortcut that opens the panel, in the form of the option, unless there is none. */
  shortcut?: string;
  /** Whether the panel is open. */
  expanded: () => boolean;
  /** A click: opens or closes the panel. */
  click: () => void;
  /** Asks for the menu. */
  menu: () => void;
  /** Takes the corner a drag ended in. */
  drop: (corner: Corner) => void;
}

/**
 * The count as text.
 *
 * @param errors - How many.
 * @returns The number, or `99+`.
 */
export const counted = (errors: number): string => (errors > most ? `${most}+` : String(errors));

/**
 * The name a screen reader says: the state in words, so it never shows by colour alone (I02, I03).
 *
 * @param errors - The number of errors.
 * @param updates - The hot updates.
 * @returns The name.
 */
export const accessibleName = (errors: number, { updating, updated }: UpdateState): string => {
  const parts = ['ECMact dev tools'];
  if (errors > 0) parts.push(`${counted(errors)} ${errors === 1 ? 'error' : 'errors'}`);
  if (updating) parts.push('updating');
  if (updated) {
    const { count } = updated;
    parts.push(
      count === undefined ? 'updated' : `updated ${count} ${count === 1 ? 'module' : 'modules'}`,
    );
  }
  return parts.join(', ');
};

/**
 * The one button of the overlay (I01), with its states of the board.
 *
 * @param model - What it shows and does.
 * @returns The button.
 */
export const Indicator = (model: IndicatorModel): HTMLButtonElement =>
  tags.button(
    {
      type: 'button',
      class: 'fab',
      /**
       * @returns The name.
       */
      'aria-label': () => accessibleName(model.errors(), model.updates()),
      /**
       * @returns Whether the panel is open.
       */
      'aria-expanded': () => String(model.expanded()),
      ...(model.shortcut ? { 'aria-keyshortcuts': model.shortcut.replace('Ctrl', 'Control') } : {}),
      /**
       * @returns The corner.
       */
      'data-corner': () => model.corner(),
      /**
       * @returns The state the styles read.
       */
      'data-state': () => {
        const { updating, updated } = model.updates();
        if (updating) return 'updating';
        if (updated) return 'updated';
        return model.errors() > 0 ? 'errors' : 'rest';
      },
      /**
       * @returns Whether there are errors, for the ring.
       */
      'data-errors': () => model.errors() > 0,
      /**
       * A right click opens the menu, and so does a long press where the browser makes one of it.
       *
       * @param event - The press.
       */
      oncontextmenu: (event: Event) => {
        event.preventDefault();
        model.menu();
      },
      /**
       * Shift+F10 and the menu key open the menu.
       *
       * @param event - The key.
       */
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
        event.preventDefault();
        model.menu();
      },
      /**
       * @param button - The button, to make it draggable.
       * @returns Nothing.
       */
      ref: (button: HTMLElement) =>
        draggable(button, { view: model.view, click: model.click, drop: model.drop }),
    },
    mark(),
    () =>
      model.errors() > 0
        ? tags.span({ class: 'badge' }, triangle(), () => counted(model.errors()))
        : null,
    () => (model.updates().updating ? tags.span({ class: 'hmr' }, arrow()) : null),
  ) as HTMLButtonElement;
