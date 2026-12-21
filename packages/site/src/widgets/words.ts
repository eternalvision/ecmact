import { plain } from '@site/widgets/kit';

/** The plural categories in the order in which a word attribute lists its forms. */
const categoryOrder: Intl.LDMLPluralRule[] = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** The values that fill the placeholders of a text: a number or a text that is already written. */
export type WordValues = Record<string, string | number>;

/** The name of the prop of an attribute: `from-text` is read as `fromText`. */
type PropName<S extends string> = S extends `${infer Head}-${infer Tail}`
  ? `${Head}${Capitalize<PropName<Tail>>}`
  : S;

/** The default words that the widgets declared. They are written in English. */
const englishTexts = new Set<string>();

/**
 * Reads the language of the page around the widget.
 *
 * @returns The `lang` of the document, or `en`.
 */
const pageLanguage = () => document.documentElement.lang || 'en';

/**
 * Finds the rules of the plural forms of a language. A tag the browser rejects is read as English.
 *
 * @param language - The language tag.
 * @returns The rules.
 */
const rulesOf = (language: string) => {
  try {
    return new Intl.PluralRules(language);
  } catch {
    return new Intl.PluralRules('en');
  }
};

/**
 * Chooses the form of a word attribute for a number. The forms are separated by `|`, in the order one, few, many,
 * other, as many as the language has. A text with one form serves every number, and a text with fewer forms than the
 * language has gives its last form where it has none.
 *
 * @param text - The forms.
 * @param count - The number.
 * @param language - The language of the words.
 * @returns The form.
 */
export const pluralForm = (text: string, count: number, language: string) => {
  const forms = text.split('|');
  const rules = rulesOf(language);
  const used = rules.resolvedOptions().pluralCategories;
  const index = categoryOrder.filter((name) => used.includes(name)).indexOf(rules.select(count));
  return forms[Math.min(index, forms.length - 1)] as string;
};

/**
 * Fills the placeholders of a text. A placeholder without a value stays as it is written.
 *
 * @param text - The text, with placeholders such as `{n}` and `{total}`.
 * @param values - The values.
 * @returns The filled text.
 */
export const fillText = (text: string, values: WordValues) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : whole,
  );

/**
 * Says a word attribute: chooses the plural form for `{n}`, when `n` is a number, and fills the placeholders, with
 * each number written the way the language of the page writes it. The plural rule is the one of the language of the
 * words (D193): a default of a widget is English wherever it stands, and a text that the host page set is in the
 * language of that page.
 *
 * @param text - The value of the attribute.
 * @param values - The values of the placeholders.
 * @returns The text to show.
 */
export const say = (text: string, values: WordValues = {}) => {
  const count = values.n;
  const language = englishTexts.has(text) ? 'en' : pageLanguage();
  const form = typeof count === 'number' ? pluralForm(text, count, language) : text;
  const written = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === 'number'
        ? plain(value, Math.min(3, String(value).split('.')[1]?.length ?? 0))
        : value,
    ]),
  );
  return fillText(form, written);
};

/**
 * Makes the `attributes` of `defineWidget` from the record of the default words of a widget, so that a word attribute
 * on the element replaces its default and a change of it is followed. The key `from-text` of the record is the
 * attribute `from-text`, read as `props.fromText`. The defaults are kept as English words for `say`.
 *
 * @param defaults - The defaults, by the name of the attribute.
 * @returns The defaults by the name of the prop.
 */
export const wordAttributes = <R extends Record<string, string>>(defaults: R) => {
  Object.values(defaults).forEach((text) => englishTexts.add(text));
  return Object.fromEntries(
    Object.entries(defaults).map(([name, text]) => [
      name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()),
      text,
    ]),
  ) as { [K in keyof R & string as PropName<K>]: string };
};
