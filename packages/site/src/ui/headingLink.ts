import { signal, tags } from 'ecmact';
import { text } from '@site/content/messages';
import { announce } from '@site/lib/announce';
import { copyText } from '@site/lib/clipboard';

/**
 * The `#` to the left of a heading: a link to its section. Following it puts the anchor in the address, as any anchor
 * does, and copies the whole address; the result is shown beside it for a moment and announced. The sign and the note
 * are drawn by the stylesheet, so the text of the heading stays the heading alone.
 *
 * @param id - The id of the section.
 * @param title - The text of the section.
 * @returns The link.
 */
export const headingLink = (id: string, title: string) => {
  const m = text().docs;
  const note = signal('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  return tags.a({
    class: 'heading-link',
    href: `#${id}`,
    'aria-label': `${m.headingLink}: ${title}`,
    /**
     * Gives the note that the stylesheet shows beside the sign.
     *
     * @returns The note, empty when there is nothing to say.
     */
    'data-note': () => note.value,
    /**
     * Copies the address of the section. The browser follows the link itself.
     */
    onclick: async () => {
      const address = new URL(`#${id}`, window.location.href).href;
      note.value = (await copyText(address)) ? m.headingCopied : m.headingFailed;
      announce(note.value);
      clearTimeout(timer);
      timer = setTimeout(() => (note.value = ''), 1500);
    },
  });
};
