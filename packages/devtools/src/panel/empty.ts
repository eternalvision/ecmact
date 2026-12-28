import { tags } from 'ecmact';

/** The sentence of a tab that cannot work without an attached copy (G09). */
export const needsCopy = 'This tab needs the development build of ECMact 3.3 or newer.';

/**
 * The empty state of a tab, as the board draws it (P08).
 *
 * @param title - What there is none of.
 * @param text - How it gets there.
 * @param code - The line that does it.
 * @returns The block.
 */
export const Empty = (title: string, text: string, code: string): HTMLElement =>
  tags.div(
    { class: 'empty' },
    tags.p({ class: 'empty-title' }, title),
    tags.p({ class: 'empty-text' }, text),
    tags.code(code),
  ) as HTMLElement;

/**
 * What a tab of the library shows while no copy is attached.
 *
 * @returns The block.
 */
export const NeedsCopy = (): HTMLElement =>
  tags.div({ class: 'empty' }, tags.p({ class: 'empty-text' }, needsCopy)) as HTMLElement;
