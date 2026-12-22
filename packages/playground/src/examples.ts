import type { EditorHandle } from '@play/editor';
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
  /** The shell: its slot, the language and the tabs. */
  shell: Pick<Shell, 'slots' | 'bars' | 'onLocale' | 'locale' | 'showResult'>;
  /** The editor. */
  editor: Pick<EditorHandle, 'setCode'>;
  /** Runs the code of the editor. */
  run: () => Promise<void>;
  /** The examples. */
  data: ExamplesData;
}

/**
 * Fills the slot of the toolbar with the examples menu (PG11) and opens the example that `?example=` names. Opening an
 * example puts its code in the editor and runs it at once (X02); the editor's `setCode` is a flush, so the run is this
 * function's own. An unknown id shows a notice and leaves the editor alone (X03). Every text goes in as text (H08).
 *
 * @param options - The document, the shell, the editor, the run and the data.
 */
export const setupExamples = (options: ExamplesOptions): void => {
  const { doc, shell, editor, run, data } = options;
  const win = doc.defaultView as Window;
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

  /**
   * Puts an example in the editor and runs it.
   *
   * @param example - The example.
   */
  const open = (example: Playable): void => {
    current = example.id;
    missing = undefined;
    select.value = current;
    write();
    editor.setCode(exampleCode(example));
    void run();
  };

  select.addEventListener('change', () => {
    const example = findExample(data, select.value);
    if (!example) return;
    shell.showResult();
    open(example);
  });
  shell.slots.examples.append(select);
  // the toolbar folds on a narrow screen, so the notice sits in the strip that is always shown
  shell.bars.append(notice);
  shell.onLocale(write);

  const asked = new URLSearchParams(win.location.search).get('example');
  if (!asked) return;
  const example = findExample(data, asked);
  if (example) open(example);
  else {
    missing = asked;
    write();
  }
};
