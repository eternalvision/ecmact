import { tags } from 'ecmact';
import type { Corner } from '@dev/shared/corner';

/** The words of the corners (6.3). */
const words: Record<Corner, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right',
};

/** The corners as the board lists them. */
const listed = Object.keys(words) as Corner[];

/**
 * The menu of the indicator (I06): the four corners, so a drag has an alternative, and hiding. It takes focus on the
 * corner of now and keeps its keys from the page.
 *
 * @param model - The corner of now and what a choice does; `close` is told whether focus goes back to the button.
 * @returns The menu.
 */
export const Menu = ({
  corner,
  choose,
  hide,
  close,
}: {
  corner: Corner;
  choose: (corner: Corner) => void;
  hide: () => void;
  close: (focus: boolean) => void;
}): HTMLElement => {
  const items = [
    ...listed.map((name) =>
      tags.button(
        {
          type: 'button',
          role: 'menuitemradio',
          tabindex: -1,
          'aria-checked': String(name === corner),
          /**
           * @returns Nothing that is read.
           */
          onclick: () => choose(name),
        },
        words[name],
      ),
    ),
    tags.button(
      { type: 'button', role: 'menuitem', tabindex: -1, class: 'hide', onclick: hide },
      'Hide until restart',
    ),
  ] as HTMLButtonElement[];
  queueMicrotask(() => items[listed.indexOf(corner)]?.focus());

  /**
   * Moves focus to an item, around the ends.
   *
   * @param index - Its place.
   */
  const focus = (index: number): void => {
    items.at(index % items.length)?.focus();
  };

  return tags.div(
    {
      class: 'menu',
      role: 'menu',
      'aria-label': 'ECMact dev tools',
      'data-corner': corner,
      /**
       * Keeps the menu of the browser off ours, also where the menu key raises it on release.
       *
       * @param event - The press.
       */
      oncontextmenu: (event: Event) => {
        event.preventDefault();
      },
      /**
       * Moves and closes by the keyboard and keeps the keys from the page.
       *
       * @param event - The key.
       */
      onkeydown: (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === 'Escape' || event.key === 'Tab') {
          close(event.key === 'Escape');
          return;
        }
        const at = items.indexOf(event.target as HTMLButtonElement);
        const next: Record<string, number> = {
          ArrowDown: at + 1,
          ArrowUp: at - 1,
          Home: 0,
          End: -1,
        };
        const to = next[event.key];
        if (to === undefined) return;
        event.preventDefault();
        focus(to);
      },
    },
    items,
  ) as HTMLElement;
};
