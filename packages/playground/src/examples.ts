import { messages, type Locale } from '@play/messages';
import type { Shell } from '@play/shell';
import type { Playable, PlayableGroup } from '@site/demos/playable';
import type { Titled } from '@site/demos/titles';

/** The data of `virtual:examples`: the examples of the gallery and the titles of their groups (PG9). */
export interface ExamplesData {
  /** The examples, `estimate` first and then the demos in the order of the registry. */
  examples: Playable[];
  /** The titles of the groups of the menu in both languages, `start` first. */
  groupTitles: Record<PlayableGroup, Titled>;
}

/** The two lines that mount a demo, under a comment (Q2): a demo exports `create` and mounts nothing. */
export const mountLines =
  "// Put the demo on the page.\nimport { mount } from 'ecmact';\nmount('#app', create());";

/** One group of the menu. */
export interface MenuGroup {
  /** The id of the group. */
  id: PlayableGroup;
  /** The title in the language asked for. */
  title: string;
  /** The examples of the group. */
  items: { id: string; title: string }[];
}

/**
 * Makes the text that opens in the editor for an example (X02): the source of a demo and the lines that mount it;
 * `estimate` mounts itself, so it opens as it is.
 *
 * @param example - The example.
 * @returns The code.
 */
export const exampleCode = (example: Playable): string =>
  example.group === 'start' ? example.source : `${example.source}\n\n${mountLines}\n`;

/**
 * Finds an example by its id, or by the id of an earlier example that it answers for (X03).
 *
 * @param data - The examples.
 * @param id - The id, as the address gave it.
 * @returns The example, or `undefined`.
 */
export const findExample = (data: ExamplesData, id: string): Playable | undefined =>
  data.examples.find((example) => example.id === id || example.answers.includes(id));

/**
 * Makes the model of the menu: the groups in the order of `groupTitles`, each with its examples (X01).
 *
 * @param data - The examples.
 * @param locale - The language of the titles.
 * @returns The groups.
 */
export const menuModel = (data: ExamplesData, locale: Locale): MenuGroup[] =>
  (Object.keys(data.groupTitles) as PlayableGroup[]).map((id) => ({
    id,
    title: data.groupTitles[id][locale],
    items: data.examples
      .filter((example) => example.group === id)
      .map((example) => ({ id: example.id, title: example.title[locale] })),
  }));

/** How many characters of an unknown id the notice shows. */
export const maxShown = 80;

/** What `setupExamples` needs. */
export interface ExamplesOptions {
  /** The document of the shell. */
  doc: Document;
  /** The shell: its slot, the strip of notices and the language. */
  shell: Pick<Shell, 'slots' | 'bars' | 'onLocale' | 'locale'>;
  /** The examples. */
  data: ExamplesData;
  /** Called when the person chooses an example in the menu; the choice is shown until `show` says otherwise. */
  onPick: (example: Playable) => void;
}

/** What `setupExamples` returns: what the session of `session.ts` tells the menu. */
export interface ExamplesMenu {
  /** Shows which example is open; `undefined` shows the empty first entry. */
  show: (id: string | undefined) => void;
  /** Shows the notice for a `?example=` that names no example (X03), or clears it. */
  missing: (id: string | undefined) => void;
}

/**
 * Fills the slot of the toolbar with the examples menu (PG11). A choice goes to `onPick`; what opens, and whether the
 * code in the editor may be replaced, is the session's (D213). Every text goes in as text (H08).
 *
 * @param options - The document, the shell, the data and what to do with a choice.
 * @returns The two things the session shows through the menu.
 */
export const setupExamples = (options: ExamplesOptions): ExamplesMenu => {
  const { doc, shell, data, onPick } = options;
  const select = doc.createElement('select');
  const notice = doc.createElement('span');
  notice.className = 'message notice';
  notice.setAttribute('role', 'status');
  let missing: string | undefined;
  let current = '';

  /** Writes the menu and the notice again, in the language in use. */
  const write = (): void => {
    const m = messages[shell.locale()];
    select.setAttribute('aria-label', m.examples);
    const placeholder = doc.createElement('option');
    placeholder.value = '';
    placeholder.disabled = true;
    placeholder.textContent = m.examples;
    select.replaceChildren(placeholder);
    for (const group of menuModel(data, shell.locale())) {
      const section = doc.createElement('optgroup');
      section.label = group.title;
      for (const item of group.items) {
        const option = doc.createElement('option');
        option.value = item.id;
        option.textContent = item.title;
        section.append(option);
      }
      select.append(section);
    }
    select.value = current;
    notice.textContent = missing === undefined ? '' : m.noExample(missing.slice(0, maxShown));
    notice.hidden = missing === undefined;
  };

  select.addEventListener('change', () => {
    const example = findExample(data, select.value);
    if (example) onPick(example);
  });
  shell.slots.examples.append(select);
  // the toolbar folds on a narrow screen, so the notice sits in the strip that is always shown
  shell.bars.append(notice);
  shell.onLocale(write);

  return {
    /** @param id - The example that is open. */
    show: (id) => {
      current = id ?? '';
      write();
    },
    /** @param id - The id the address named, or `undefined`. */
    missing: (id) => {
      missing = id;
      write();
    },
  };
};
