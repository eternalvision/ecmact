import type { PlayMessages } from '@play/messages';

/** How many messages of a run the console shows; the rest are counted (P05, PG13). */
export const maxMessages = 500;

/** How many characters of one message the console shows (P05, PG13). */
export const maxText = 2000;

/** The methods of the frame's console that the panel shows. */
export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error';

/** The console panel that `createConsole` fills. */
export interface ConsoleView {
  /**
   * Adds a message of the current run.
   *
   * @param level - The method of the console that wrote it.
   * @param text - Its text, written by the frame.
   * @param line - The line of `main.ts` it names, where the browser gave one.
   */
  add: (level: ConsoleLevel, text: string, line?: number) => void;
  /** Removes the messages and the count. */
  clear: () => void;
  /** Writes the labels again after a switch of the language. */
  relabel: () => void;
  /** @returns How many messages the run sent, shown or not. */
  count: () => number;
}

/** A shown message: the place that names its line, written again when the language changes. */
interface Entry {
  /** The element of the message. */
  item: HTMLElement;
  /** The level it was written at. */
  level: ConsoleLevel;
  /** The element of the place. */
  place: HTMLElement;
  /** The line it names. */
  line: number | undefined;
}

/**
 * Builds the console panel: a count, Clear and the log (P05). Every text goes in as text, never as markup (H08).
 *
 * @param doc - The document.
 * @param host - The element of the shell that holds the console.
 * @param text - Reads the labels of the language in use.
 * @returns The panel.
 */
export const createConsole = (
  doc: Document,
  host: HTMLElement,
  text: () => PlayMessages,
): ConsoleView => {
  const count = doc.createElement('span');
  count.className = 'count';
  const clearButton = doc.createElement('button');
  clearButton.type = 'button';
  const bar = doc.createElement('div');
  bar.className = 'console-bar';
  bar.append(count, clearButton);
  const list = doc.createElement('ol');
  list.className = 'lines';
  // the log is the wrapper, so that the `<ol>` keeps its list role
  const log = doc.createElement('div');
  log.setAttribute('role', 'log');
  log.append(list);
  host.append(bar, log);

  let total = 0;
  let entries: Entry[] = [];
  let more: HTMLElement | undefined;

  /**
   * Writes the place of a message.
   *
   * @param entry - The entry.
   */
  const writePlace = (entry: Entry): void => {
    // the level is also a word, so colour is not the only sign of it (a `::before` of the stylesheet says it)
    const word = { warn: text().warning, error: text().error }[entry.level as 'warn' | 'error'];
    if (word) entry.item.dataset.label = word;
    entry.place.textContent = entry.line === undefined ? '' : ` (${text().atLine(entry.line)})`;
  };

  /** Writes the count and the line that says what was left out. */
  const refresh = (): void => {
    count.textContent = text().messageCount(total);
    if (more) more.textContent = text().more(total - maxMessages);
  };

  /** Writes every label again, for a new language. */
  const relabel = (): void => {
    clearButton.textContent = text().clear;
    refresh();
    for (const entry of entries) writePlace(entry);
  };

  /** Removes the messages. */
  const clear = (): void => {
    total = 0;
    entries = [];
    more = undefined;
    list.replaceChildren();
    refresh();
  };
  clearButton.addEventListener('click', clear);

  /**
   * Adds a message, or counts it when the run has sent too many.
   *
   * @param level - The method that wrote it.
   * @param value - Its text.
   * @param line - The line it names.
   */
  const add = (level: ConsoleLevel, value: string, line?: number): void => {
    total += 1;
    if (total <= maxMessages) {
      const item = doc.createElement('li');
      item.className = 'line';
      item.dataset.level = level;
      const place = doc.createElement('span');
      place.className = 'at';
      const entry = { item, level, place, line };
      writePlace(entry);
      entries.push(entry);
      item.append(value.length > maxText ? `${value.slice(0, maxText)}…` : value, place);
      list.append(item);
    } else {
      if (!more) {
        more = doc.createElement('li');
        more.className = 'more';
        list.append(more);
      }
    }
    refresh();
  };

  relabel();
  return {
    add,
    clear,
    relabel,
    /** @returns How many messages the run sent. */
    count: () => total,
  };
};
