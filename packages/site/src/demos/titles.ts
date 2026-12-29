/** A title in both languages of the site. */
export interface Titled {
  /** The English title. */
  en: string;
  /** The Russian title. */
  ru: string;
}

/** The title of `estimate`, by id, in both languages. */
export const demoTitles = {
  estimate: { en: 'Estimate', ru: 'Оценка' },
} as const satisfies Record<string, Titled>;

/** The title of the group of `estimate`, in both languages. */
export const groupTitles = {
  start: { en: 'Start', ru: 'Начало' },
} as const satisfies Record<string, Titled>;
