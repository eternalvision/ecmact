import type { Locale } from '@site/lib/i18n';

/** A card on the home page. */
export interface Feature {
  /** The path data of its 24 by 24 icon. */
  icon: string[];
  /** The title. */
  title: string;
  /** One or two sentences. */
  text: string;
  /** The documentation page it leads to. */
  page: string;
}

/** What ECMact offers, as cards. */
export const features: Feature[] = [
  {
    icon: [
      'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z',
      'M3.27 6.96 12 12.01l8.73-5.05',
      'M12 22.08V12',
    ],
    title: 'Native Web Components',
    text: 'Elements are DOM elements, and components are custom elements with an open Shadow DOM by default. There is no virtual DOM, template language or compiler.',
    page: 'components',
  },
  {
    icon: ['M13 2 3 14h9l-1 8 10-12h-9l1-8z'],
    title: 'Signals',
    text: 'Signals, computed values and effects. A prop or a child can be a signal or a function: when its value changes, only that node updates.',
    page: 'signals',
  },
  {
    icon: ['M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z'],
    title: 'Styled components',
    text: 'CSS in tagged templates with props, themes and animations, on real elements with a generated class.',
    page: 'styled',
  },
  {
    icon: ['M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z', 'M8 2v16', 'M16 6v16'],
    title: 'Router',
    text: 'History API routing with an outlet, nested routes, async guards and lazy views.',
    page: 'routing',
  },
  {
    icon: [
      'M21 5c0 1.66-4.03 3-9 3S3 6.66 3 5s4.03-3 9-3 9 1.34 9 3z',
      'M21 12c0 1.66-4.03 3-9 3s-9-1.34-9-3',
      'M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5',
    ],
    title: 'State management',
    text: 'A store of values and typed actions. A reactive function that reads a field runs again when that field changes. Persistence and Redux DevTools are options.',
    page: 'state',
  },
  {
    icon: [
      'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
      'M2 12h20',
      'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
    ],
    title: 'HTTP client',
    text: 'An axios-style client on fetch: interceptors, timeouts, cancellation, retries and typed errors.',
    page: 'http',
  },
  {
    icon: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
    title: 'Style isolation',
    text: 'A component or a widget keeps its styles in a Shadow DOM by default: page styles do not reach it, and its styles do not reach the page. Themes cross the boundary as CSS custom properties.',
    page: 'styling',
  },
  {
    icon: ['M16 18l6-6-6-6', 'M8 6l-6 6 6 6'],
    title: 'Typed per tag',
    text: 'Attributes, events, styles and refs are typed by tag. A typo such as `onclik` is a compile error.',
    page: 'typescript',
  },
  {
    icon: [
      'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
      'M14 2v6h6',
      'M16 13H8',
      'M16 17H8',
      'M10 9H8',
    ],
    title: 'Forms',
    text: 'Controls bind to signals in both directions, and fields join the surrounding form across the Shadow DOM.',
    page: 'forms',
  },
  {
    icon: [
      'M23 4v6h-6',
      'M1 20v-6h6',
      'M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
    ],
    title: 'Lifecycle and errors',
    text: 'Mount and unmount hooks with automatic cleanup, and error handlers for a part of the tree or for the whole app.',
    page: 'lifecycle',
  },
  {
    icon: ['M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z', 'M16 8 2 22', 'M17.5 15H9'],
    title: 'Embeddable widgets',
    text: 'defineWidget turns an interface into a custom element. Any page uses it with one script tag.',
    page: 'widgets',
  },
  {
    icon: ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4 12 14.01l-3-3'],
    title: 'Zero dependencies',
    text: 'No runtime dependencies. ES and CommonJS builds with tree-shaking, and tests that cover 100% of the lines.',
    page: 'tooling',
  },
];

/** The title and the text of a card in Russian, in the order of `features`. */
export const featuresRu: { title: string; text: string }[] = [
  {
    title: 'Нативные Web Components',
    text: 'Элемент - это DOM-элемент. Компонент - кастомный элемент с открытым Shadow DOM по умолчанию. Виртуального DOM, языка шаблонов и компилятора нет.',
  },
  {
    title: 'Сигналы',
    text: 'Сигналы, вычисляемые значения и эффекты. Проп или дочерний элемент может быть сигналом или функцией: когда значение меняется, обновляется только этот узел.',
  },
  {
    title: 'Styled-компоненты',
    text: 'CSS в теговых шаблонах с пропсами, темами и анимациями. Стили применяются к обычным элементам через сгенерированный класс.',
  },
  {
    title: 'Роутер',
    text: 'Роутинг на History API с outlet, вложенными маршрутами, асинхронными гардами и ленивыми представлениями.',
  },
  {
    title: 'Управление состоянием',
    text: 'Стор из значений и типизированных действий. Реактивная функция, читающая поле стора, запускается заново, когда это поле меняется. Сохранение и Redux DevTools - опции.',
  },
  {
    title: 'HTTP-клиент',
    text: 'Клиент в стиле axios на fetch: интерцепторы, таймауты, отмена, повторы и типизированные ошибки.',
  },
  {
    title: 'Изоляция стилей',
    text: 'Компонент или виджет по умолчанию держит стили в Shadow DOM: стили страницы до них не доходят, а их стили не попадают на страницу. Темы проходят через границу как пользовательские свойства CSS.',
  },
  {
    title: 'Типы по тегу',
    text: 'Атрибуты, события, стили и refs типизируются по тегу. Опечатка вроде `onclik` - ошибка компиляции.',
  },
  {
    title: 'Формы',
    text: 'Элементы управления привязываются к сигналам в обе стороны, а поля входят в окружающую форму через Shadow DOM.',
  },
  {
    title: 'Жизненный цикл и ошибки',
    text: 'Хуки монтирования и размонтирования с автоматической очисткой, обработчики ошибок для части дерева или всего приложения.',
  },
  {
    title: 'Встраиваемые виджеты',
    text: 'defineWidget превращает интерфейс в кастомный элемент. Любая страница подключает его одним тегом script.',
  },
  {
    title: 'Ноль зависимостей',
    text: 'Runtime-зависимостей нет. Есть сборки ES и CommonJS с tree-shaking: в бандл попадает только импортированное. Тесты покрывают 100% строк.',
  },
];

/** A use case on the home page. */
export interface UseCase {
  /** The title. */
  title: string;
  /** One sentence. */
  text: string;
}

/** What ECMact is for. */
export const useCases: UseCase[] = [
  {
    title: 'Widgets for other sites',
    text: 'Calculators, request forms, pickers and configurators that run inside a page owned by someone else.',
  },
  {
    title: 'Blocks for a CMS',
    text: 'Added features for Webflow, WordPress or any existing site: one script tag and no build step on the site.',
  },
  {
    title: 'Browser utilities',
    text: 'File converters, JSON editors, document generators and data viewers that run entirely in the browser.',
  },
  {
    title: 'Internal tools',
    text: 'Small admin panels, service monitors and API front ends that do not need a whole framework.',
  },
  {
    title: 'Browser extensions',
    text: 'Popups, options pages and side panels, where size and isolation from the page matter.',
  },
  {
    title: 'Gradual modernization',
    text: 'Screens are added to an older application one component at a time, without a rewrite.',
  },
];

/** The title and the text of a use case in Russian, in the order of `useCases`. */
export const useCasesRu: UseCase[] = [
  {
    title: 'Виджеты для чужих сайтов',
    text: 'Калькуляторы, формы заявок, подборщики и конфигураторы внутри страницы, которой владеет кто-то другой.',
  },
  {
    title: 'Блоки для CMS',
    text: 'Дополнительные возможности для Webflow, WordPress или любого готового сайта: один тег script, сборка на стороне сайта не нужна.',
  },
  {
    title: 'Браузерные утилиты',
    text: 'Конвертеры файлов, редакторы JSON, генераторы документов и просмотрщики данных, которые целиком работают в браузере.',
  },
  {
    title: 'Внутренние инструменты',
    text: 'Небольшие админки, мониторы сервисов и интерфейсы к API, которым не нужен целый фреймворк.',
  },
  {
    title: 'Расширения браузера',
    text: 'Popup, страницы настроек и боковые панели, где важны размер и изоляция от страницы.',
  },
  {
    title: 'Постепенная модернизация',
    text: 'Экраны добавляются в старое приложение по одному компоненту, без переписывания.',
  },
];

/**
 * Lists the cards of the home page in a language.
 *
 * @param locale - The language.
 * @returns The features with their titles and texts in that language.
 */
export const featuresFor = (locale: Locale): Feature[] =>
  locale === 'ru'
    ? features.map((feature, index) => ({ ...feature, ...featuresRu[index] }))
    : features;

/**
 * Lists the use cases of the home page in a language.
 *
 * @param locale - The language.
 * @returns The use cases in that language.
 */
export const useCasesFor = (locale: Locale): UseCase[] => (locale === 'ru' ? useCasesRu : useCases);
