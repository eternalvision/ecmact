import { api, apiRu, areasRu } from '@site/content/api';

/** Области экспортируемых типов и страница, где они описаны, в порядке английской таблицы. */
const types: [string, string][] = [
  ['Элементы', 'components'],
  ['Компоненты', 'components'],
  ['Конфигурация и ошибки', 'lifecycle'],
  ['Контекст', 'context'],
  ['Сигналы', 'signals'],
  ['Styled-компоненты', 'styled'],
  ['Роутинг', 'routing'],
  ['Состояние', 'state'],
  ['Данные', 'data'],
  ['HTTP-клиент', 'http'],
  ['Виджеты', 'widgets'],
];

/** Русский перевод страницы "API reference", в порядке `texts`: собирается из таблицы `api`. */
export const translation: string[] = [
  'Справочник API',
  'Все экспорты пакета, у каждого - ссылка на страницу, где он объясняется.',
  'Всё импортируется из `ecmact`. В каждой таблице - экспорты одной области и страница с их сигнатурами, опциями и значениями по умолчанию.',
  'Пакет выпускается в ES и CommonJS, не имеет runtime-зависимостей и поддерживает tree-shaking (`sideEffects: false`): в бандл попадает только импортированное.',
  'Счётчик из трёх экспортов и двух типов:',
  ...Object.entries(api).flatMap(([area, entries]) => [
    areasRu[area] as string,
    'Экспорт',
    'Что это',
    'Читать',
    ...entries.flatMap((entry) => [
      '',
      apiRu[entry.name] as string,
      `[документация](/docs/${entry.page})`,
    ]),
  ]),
  'Экспортируемые типы',
  'Типы импортируются через `import type { ... } from "ecmact"`.',
  'Область',
  'Типы',
  'Читать',
  ...types.flatMap(([area, slug]) => [area, '', `[документация](/docs/${slug})`]),
  'Следующий шаг',
  'Впервые с библиотекой? Раздел [Быстрый старт](/docs/getting-started) создаёт проект и пишет первые реактивные элементы. Объяснения по типам - на странице [TypeScript](/docs/typescript).',
];
