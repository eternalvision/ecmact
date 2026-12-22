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
  /** The label of the console. */
  console: string;
  /** The empty preview. */
  emptyPreview: string;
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
    editor: 'Code editor',
    previewTitle: 'Preview of the code',
    console: 'Console',
    emptyPreview: 'Nothing has run yet.',
    errors: errorsEn,
    build: buildText,
    typesMissing: 'The types of ECMact did not load, so completion is off. The code still runs.',
    workerFailed: 'The TypeScript worker did not start, so run and completion are off.',
    reload: 'Reload',
    dismiss: 'Close',
  },
  ru: {
    title: 'Песочница ECMact',
    toolbar: 'Панель',
    docs: 'Документация',
    language: 'Язык',
    codeTab: 'Код',
    resultTab: 'Результат',
    menu: 'Меню',
    editor: 'Редактор кода',
    previewTitle: 'Предпросмотр кода',
    console: 'Консоль',
    emptyPreview: 'Пока ничего не запускалось.',
    errors: errorsRu,
    build: buildText,
    typesMissing: 'Типы ECMact не загрузились, подсказок нет. Код при этом запускается.',
    workerFailed: 'Воркер TypeScript не запустился, запуск и подсказки выключены.',
    reload: 'Перезагрузить',
    dismiss: 'Закрыть',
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
