/** A language of the shell (Q5). */
export type Locale = 'en' | 'ru';

/** Every label of the shell, in each language (N04): a label one language lacks does not compile. */
export interface PlayMessages {
  /** The name of the page. */
  title: string;
  /** The label of the toolbar. */
  toolbar: string;
  /** The link to the documentation. */
  docs: string;
  /** The label of the language switch. */
  language: string;
  /** The tab of the editor on a narrow screen. */
  codeTab: string;
  /** The tab of the preview on a narrow screen. */
  resultTab: string;
  /** The button that folds the toolbar on a narrow screen. */
  menu: string;
  /** The label of the editor. */
  editor: string;
  /** The title of the preview frame (N03). */
  previewTitle: string;
  /** The visible label above the preview frame. */
  previewLabel: string;
  /** The label of the console. */
  console: string;
  /** The empty preview. */
  emptyPreview: string;
  /** The status before the worker has answered. */
  errorsPending: string;
  /** The status while the worker is down: the count would be false. */
  errorsOff: string;
  /** The label of the separator between the editor and the preview. */
  split: string;
  /** Writes the number of errors of the editor (E03). */
  errors: (count: number) => string;
  /** Writes the version and commit of the build (Q4). */
  build: (version: string, commit: string) => string;
  /** The bar for a missing `types.json` (AC-10). */
  typesMissing: string;
  /** The bar for a TypeScript worker that did not start or died (E06). */
  workerFailed: string;
  /** The button of that bar. */
  reload: string;
  /** The button that closes a bar. */
  dismiss: string;
  /** The label of the examples menu and its first, empty entry. */
  examples: string;
  /** Writes the notice for a `?example=` that names no example (X03). */
  noExample: (id: string) => string;
  /** The button that runs the code (P02). */
  run: string;
  /** The switch that runs the code after a pause in typing (Q3). */
  runAsIType: string;
  /** The button that removes the preview frame (P09). */
  reset: string;
  /** The button that empties the console (P05). */
  clear: string;
  /** The bar for a runtime that the frame could not load (P11). */
  runtimeMissing: string;
  /** Writes the count of the messages of a run (P05). */
  messageCount: (count: number) => string;
  /** Writes the line that says how many messages the console left out (P05). */
  more: (count: number) => string;
  /** The word a screen reader says before a warning of the console. */
  warning: string;
  /** The word a screen reader says before an error of the console. */
  error: string;
  /** Writes the place of a message in `main.ts` (P08). */
  atLine: (line: number) => string;
  /** The button that makes a share link (S01). */
  share: string;
  /** The message after the link was copied (S01). */
  shareCopied: string;
  /** The label of the field that shows a link the clipboard refused (S01). */
  shareField: string;
  /** The refusal of a link that would be too long (S03); the export button sits in the same bar (US2.3). */
  shareTooLong: string;
  /** The button that opens the code as a project on StackBlitz (X05). */
  exportProject: string;
  /** The button that copies the code (X06). */
  copyCode: string;
  /** The message after the code was copied (X06). */
  codeCopied: string;
  /** The message when the clipboard refused the code (X06). */
  codeCopyFailed: string;
  /** The message when the export could not start (X05). */
  exportFailed: string;
  /** The bar for an address that cannot be read (S05). */
  linkUnreadable: string;
  /** The bar of a link that cannot be read, when the page was already open and its code stays. */
  linkUnreadableOpen: string;
  /** The text of the preview before the code of a link has run (Q10). */
  linkPending: string;
  /** The button that runs the code of a link (Q10). */
  linkRun: string;
  /** The text of the preview before a draft has run (PG13). */
  draftPending: string;
  /** Asks whether Reset may put an example back (S04). */
  resetAsk: (title: string) => string;
  /** Asks whether opening an example may replace the code (D213). */
  replaceAsk: (title: string) => string;
  /** Asks whether a link opened in the open page may replace the code. */
  replaceLinkAsk: string;
  /** The button that confirms Reset. */
  resetYes: string;
  /** The button that confirms the replacement. */
  replaceYes: string;
  /** The button that keeps the code. */
  keep: string;
}

/**
 * Writes the number of errors in Russian with its plural.
 *
 * @param count - The number.
 * @returns The text.
 */
const errorsRu = (count: number): string => {
  const last = count % 10;
  const tens = count % 100;
  const word =
    last === 1 && tens !== 11
      ? 'ошибка'
      : last >= 2 && last <= 4 && (tens < 12 || tens > 14)
        ? 'ошибки'
        : 'ошибок';
  return `${count} ${word}`;
};

/**
 * Writes the number of errors in English.
 *
 * @param count - The number.
 * @returns The text.
 */
const errorsEn = (count: number): string => `${count} ${count === 1 ? 'error' : 'errors'}`;

/**
 * Writes the count of the messages of a run in English.
 *
 * @param count - The number.
 * @returns The text.
 */
const messageCountEn = (count: number): string =>
  `${count} ${count === 1 ? 'message' : 'messages'}`;

/**
 * Writes the count of the messages of a run in Russian with its plural.
 *
 * @param count - The number.
 * @returns The text.
 */
const messageCountRu = (count: number): string => {
  const last = count % 10;
  const tens = count % 100;
  const word =
    last === 1 && tens !== 11
      ? 'сообщение'
      : last >= 2 && last <= 4 && (tens < 12 || tens > 14)
        ? 'сообщения'
        : 'сообщений';
  return `${count} ${word}`;
};

/**
 * Writes the version and commit of the build (Q4); the same in both languages.
 *
 * @param version - The version of `ecmact`.
 * @param commit - The short commit.
 * @returns The text.
 */
const buildText = (version: string, commit: string): string => `ecmact ${version} · ${commit}`;

/** The labels of the shell by language. */
export const messages: Record<Locale, PlayMessages> = {
  en: {
    title: 'ECMact playground',
    toolbar: 'Toolbar',
    docs: 'Docs',
    language: 'Language',
    codeTab: 'Code',
    resultTab: 'Result',
    menu: 'Menu',
    editor: 'Code editor. Ctrl+M (Ctrl+Shift+M on macOS) makes Tab move the focus out of it.',
    previewTitle: 'Preview of the code',
    previewLabel: 'Preview',
    console: 'Console',
    emptyPreview: 'Nothing has run yet.',
    errorsPending: 'Checking the code…',
    errorsOff: 'Errors are not checked',
    split: 'Resize the editor and the preview',
    errors: errorsEn,
    build: buildText,
    typesMissing: 'The types of ECMact did not load, so completion is off. The code still runs.',
    workerFailed: 'The TypeScript worker did not start or stopped, so run and completion are off.',
    reload: 'Reload',
    dismiss: 'Close',
    examples: 'Examples',
    /**
     * @param id - The id the address gave.
     * @returns The notice.
     */
    noExample: (id) => `There is no example ${id}`,
    run: 'Run',
    runAsIType: 'Run as I type',
    reset: 'Reset',
    clear: 'Clear',
    runtimeMissing: 'The playground was updated or is offline. Reload to run.',
    messageCount: messageCountEn,
    warning: 'Warning',
    error: 'Error',
    /**
     * @param count - How many messages were left out.
     * @returns The line of the console.
     */
    more: (count) => `and ${count} more`,
    /**
     * @param line - The line of `main.ts`.
     * @returns Its place in a message.
     */
    atLine: (line) => `line ${line}`,
    share: 'Share',
    shareCopied: 'The link is in the address bar and on the clipboard.',
    shareField: 'The clipboard refused. Copy the link from here:',
    shareTooLong: 'The code is too long for a link. Export it as a project instead.',
    exportProject: 'Open in StackBlitz',
    copyCode: 'Copy code',
    codeCopied: 'The code is on the clipboard.',
    codeCopyFailed: 'The clipboard refused. Select the code and copy it by hand.',
    exportFailed: 'The export could not start. Copy the code instead.',
    linkUnreadable: 'This link could not be read. The default example is open instead.',
    linkUnreadableOpen: 'This link could not be read. The code in the editor is unchanged.',
    linkPending: 'This code came from a link and has not run. Read it, then run it.',
    linkRun: 'Run the code of this link',
    draftPending: 'Your draft is open and has not run yet.',
    /**
     * @param title - The title of the example Reset goes back to.
     * @returns The question.
     */
    resetAsk: (title) => `Reset the code to the example "${title}" and clear the draft?`,
    /**
     * @param title - The title of the example.
     * @returns The question.
     */
    replaceAsk: (title) => `Replace your code with the example "${title}"?`,
    replaceLinkAsk: 'Replace your code with the code of this link?',
    resetYes: 'Reset',
    replaceYes: 'Replace',
    keep: 'Keep my code',
  },
  ru: {
    title: 'Песочница ECMact',
    toolbar: 'Панель',
    docs: 'Документация',
    language: 'Язык',
    codeTab: 'Код',
    resultTab: 'Результат',
    menu: 'Меню',
    editor: 'Редактор кода. Ctrl+M (Ctrl+Shift+M на macOS) переключает Tab на выход из редактора.',
    previewTitle: 'Предпросмотр кода',
    previewLabel: 'Предпросмотр',
    console: 'Консоль',
    emptyPreview: 'Пока ничего не запускалось.',
    errorsPending: 'Проверяю код…',
    errorsOff: 'Ошибки не проверяются',
    split: 'Изменить ширину редактора и предпросмотра',
    errors: errorsRu,
    build: buildText,
    typesMissing: 'Типы ECMact не загрузились, подсказок нет. Код при этом запускается.',
    workerFailed: 'Воркер TypeScript не запустился или остановился, запуск и подсказки выключены.',
    reload: 'Перезагрузить',
    dismiss: 'Закрыть',
    examples: 'Примеры',
    /**
     * @param id - The id the address gave.
     * @returns The notice.
     */
    noExample: (id) => `Нет примера ${id}`,
    run: 'Запустить',
    runAsIType: 'Запускать при вводе',
    reset: 'Сбросить',
    clear: 'Очистить',
    runtimeMissing: 'Песочница обновилась или нет сети. Перезагрузите страницу, чтобы запустить.',
    messageCount: messageCountRu,
    warning: 'Предупреждение',
    error: 'Ошибка',
    /**
     * @param count - How many messages were left out.
     * @returns The line of the console.
     */
    more: (count) => `и ещё ${count}`,
    /**
     * @param line - The line of `main.ts`.
     * @returns Its place in a message.
     */
    atLine: (line) => `строка ${line}`,
    share: 'Поделиться',
    shareCopied: 'Ссылка в адресной строке и в буфере обмена.',
    shareField: 'Буфер обмена отказал. Скопируйте ссылку отсюда:',
    shareTooLong: 'Код слишком длинный для ссылки. Экспортируйте его как проект.',
    exportProject: 'Открыть в StackBlitz',
    copyCode: 'Копировать код',
    codeCopied: 'Код в буфере обмена.',
    codeCopyFailed: 'Буфер обмена отказал. Выделите код и скопируйте вручную.',
    exportFailed: 'Не удалось начать экспорт. Скопируйте код.',
    linkUnreadable: 'Эту ссылку не удалось прочитать. Вместо неё открыт пример по умолчанию.',
    linkUnreadableOpen: 'Эту ссылку не удалось прочитать. Код в редакторе не изменился.',
    linkPending: 'Этот код пришёл по ссылке и ещё не запускался. Прочитайте его, затем запустите.',
    linkRun: 'Запустить код этой ссылки',
    draftPending: 'Открыт ваш черновик, он ещё не запускался.',
    /**
     * @param title - The title of the example Reset goes back to.
     * @returns The question.
     */
    resetAsk: (title) => `Вернуть код к примеру «${title}» и стереть черновик?`,
    /**
     * @param title - The title of the example.
     * @returns The question.
     */
    replaceAsk: (title) => `Заменить ваш код примером «${title}»?`,
    replaceLinkAsk: 'Заменить ваш код кодом этой ссылки?',
    resetYes: 'Сбросить',
    replaceYes: 'Заменить',
    keep: 'Оставить мой код',
  },
};

/**
 * Chooses the language of the shell: `?lang`, then the languages of the browser, then English (PG12).
 *
 * @param search - The query string of the address.
 * @param languages - The languages of the browser, most wanted first.
 * @returns The language.
 */
export const pickLocale = (search: string, languages: readonly string[]): Locale => {
  const asked = new URLSearchParams(search).get('lang');
  if (asked === 'en' || asked === 'ru') return asked;
  for (const language of languages) {
    const base = language.slice(0, 2).toLowerCase();
    if (base === 'en' || base === 'ru') return base;
  }
  return 'en';
};
