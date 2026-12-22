/** A title in both languages of the site. */
export interface Titled {
  /** The English title. */
  en: string;
  /** The Russian title. */
  ru: string;
}

/** The titles of the demos and of `estimate`, by id, in both languages. */
export const demoTitles = {
  estimate: { en: 'Estimate', ru: 'Оценка' },
  exposure: { en: 'Exposure triangle', ru: 'Треугольник экспозиции' },
  setlist: { en: 'Setlist for tonight', ru: 'Сет-лист на вечер' },
  fieldbook: { en: 'Field notebook', ru: 'Полевой блокнот' },
  typecase: { en: 'Wood-type poster', ru: 'Афиша деревянным шрифтом' },
  customs: { en: 'Customs declaration', ru: 'Таможенная декларация' },
  gels: { en: 'Lighting plot', ru: 'Световая схема' },
  switchboard: { en: 'Telephone exchange', ru: 'Телефонная станция' },
  catalog: { en: 'Library card catalog', ru: 'Библиотечный каталог' },
  departures: { en: 'Ferry departures', ru: 'Отправления паромов' },
  darkroom: { en: 'Darkroom trays', ru: 'Кюветы фотолаборатории' },
  seedpacket: { en: 'Seed packet', ru: 'Пакетик семян' },
  atlas: { en: 'Pocket atlas', ru: 'Карманный атлас' },
} as const satisfies Record<string, Titled>;

/** The titles of the four tasks of the gallery and of `start`, the group of `estimate`, in both languages. */
export const groupTitles = {
  start: { en: 'Start', ru: 'Начало' },
  state: { en: 'State and signals', ru: 'Состояние и сигналы' },
  interface: { en: 'Interface', ru: 'Интерфейс' },
  requests: { en: 'Requests and data', ru: 'Запросы и данные' },
  lifecycle: { en: 'Lifecycle, widgets and routes', ru: 'Жизненный цикл, виджеты и маршруты' },
} as const satisfies Record<string, Titled>;
