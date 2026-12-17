/** One export of the package. */
export interface ApiEntry {
  /** The exported name. */
  name: string;
  /** What it is for: a verb phrase for a function, a noun phrase otherwise, at most four sentences (T02-T05). */
  summary: string;
  /** The documentation page where it is explained. */
  page: string;
}

/** The exports of the package, by area. */
export const api: Record<string, ApiEntry[]> = {
  Components: [
    {
      name: 'em',
      summary:
        'Creates a component, a custom element with a shadow root, a stylesheet and a lifecycle: `em.Name(props, ...children)`.',
      page: 'components',
    },
    {
      name: 'tags',
      summary:
        'Creates plain DOM elements with reactive props and children: `tags.div(props, ...children)`.',
      page: 'components',
    },
    {
      name: 'each',
      summary:
        'Renders a keyed list from an array, a signal or a function, and updates it when the list changes: `each(items, render, options?)`.',
      page: 'components',
    },
    {
      name: 'show',
      summary:
        'Shows content while a signal or a function is truthy and an optional fallback while it is not, building the content once per truthy stretch: `show(when, render, fallback?)`. Available in 3.2, which is not released yet.',
      page: 'components',
    },
    {
      name: 'match',
      summary:
        'Shows the content of the case that has the key of a signal or a function of a string or a number, with an optional fallback for a key without a case: `match(value, cases, fallback?)`. Available in 3.2, which is not released yet.',
      page: 'components',
    },
    {
      name: 'virtualList',
      summary:
        'Renders only the rows of a long list that are in view and a few around them, from an array, a signal or a function: `virtualList(items, render, options)`. Two empty elements hold the height of the other rows, so the list scrolls as a whole. `options.rowHeight` is required, and every row must be that tall. Available in 3.2, which is not released yet.',
      page: 'components',
    },
    {
      name: 'mount',
      summary:
        'Appends children to a container given as a selector or an element. Returns the container. Throws an error if a selector matches nothing.',
      page: 'components',
    },
    {
      name: 'configure',
      summary:
        'Sets the global defaults: Shadow DOM, the prefix of component names, shared stylesheets, the error handler and warnings.',
      page: 'styling',
    },
    {
      name: 'createContext',
      summary:
        'Creates a context: `provide` provides a value to the elements below, `use` reads the nearest one.',
      page: 'context',
    },
  ],
  Signals: [
    { name: 'signal', summary: 'Creates a writable signal.', page: 'signals' },
    {
      name: 'computed',
      summary:
        'Creates a computed value: it is worked out when read and kept until a dependency changes. With `equals`, a result equal to the previous one keeps the old value.',
      page: 'signals',
    },
    {
      name: 'effect',
      summary:
        'Runs a function now and again when a signal it read changes. Returns a function that stops it.',
      page: 'signals',
    },
    { name: 'batch', summary: 'Groups writes, so that effects run once.', page: 'signals' },
    {
      name: 'untracked',
      summary: 'Runs a function without subscribing to the signals it reads.',
      page: 'signals',
    },
    {
      name: 'isSignal',
      summary: 'Checks whether a value is a signal or a computed value. A type guard.',
      page: 'signals',
    },
  ],
  Styling: [
    { name: 'styled', summary: 'Creates elements from CSS in tagged templates.', page: 'styled' },
    {
      name: 'css',
      summary: 'Creates a shareable piece of CSS for styled elements.',
      page: 'styled',
    },
    {
      name: 'keyframes',
      summary: 'Creates the frames of an animation for styled elements.',
      page: 'styled',
    },
    {
      name: 'ThemeProvider',
      summary: 'Provides a theme to the styled elements below it.',
      page: 'styled',
    },
    { name: 'themeContext', summary: 'The context that carries the theme.', page: 'styled' },
    {
      name: 'useTheme',
      summary: 'Reads the theme signal that applies to an element.',
      page: 'styled',
    },
  ],
  Routing: [
    {
      name: 'createRouter',
      summary:
        'Creates a router on the History API, with an outlet, links, nested routes and guards.',
      page: 'routing',
    },
    {
      name: 'defineRoute',
      summary:
        'Describes a route whose `load` starts loading its data with the navigation, typed in the view. Returns its argument. Available in 3.2, which is not released yet.',
      page: 'routing',
    },
  ],
  State: [
    {
      name: 'createStore',
      summary:
        'Creates a store of values and actions, with persistence and Redux DevTools as options: `createStore(initial, actions?, options?)`.',
      page: 'state',
    },
    {
      name: 'createJSONStorage',
      summary:
        'Creates a JSON storage for the `persist` option, over `localStorage`, `sessionStorage` or any string storage.',
      page: 'state',
    },
    {
      name: 'shallow',
      summary:
        'Checks whether two values are equal one level deep, for comparing selector results.',
      page: 'state',
    },
  ],
  Data: [
    {
      name: 'resource',
      summary:
        'Wraps an async function as `data`, `error` and `loading`, which reactive functions read.',
      page: 'data',
    },
    {
      name: 'createHttp',
      summary: 'Creates an HTTP client on `fetch`, with interceptors, retries and resources.',
      page: 'http',
    },
    { name: 'http', summary: 'A ready-made client with the library defaults.', page: 'http' },
    { name: 'HttpError', summary: 'The error of a failed request.', page: 'http' },
    { name: 'CanceledError', summary: 'The error of a cancelled request.', page: 'http' },
    {
      name: 'isHttpError',
      summary: 'Checks whether a value is an `HttpError`. A type guard.',
      page: 'http',
    },
    {
      name: 'isCancel',
      summary: 'Checks whether a value is a `CanceledError`. A type guard.',
      page: 'http',
    },
    { name: 'toFormData', summary: 'Turns an object into `FormData`.', page: 'http' },
  ],
  Delivery: [
    {
      name: 'defineWidget',
      summary: 'Registers a custom element for embedding in any page.',
      page: 'widgets',
    },
  ],
};

/**
 * Lists the names of every documented export.
 *
 * @returns The names, in the order of the groups.
 */
export const apiNames = () =>
  Object.values(api)
    .flat()
    .map((entry) => entry.name);

/**
 * Lists the guide that documents each export, for the links inside code blocks.
 *
 * @param except - The path of a guide to leave out: the page that shows the code has no use for a link to itself.
 * @returns The path of the guide by exported name.
 */
export const apiTargets = (except?: string): ReadonlyMap<string, string> =>
  new Map(
    Object.values(api)
      .flat()
      .map((entry): [string, string] => [entry.name, `/docs/${entry.page}`])
      .filter(([, path]) => path !== except),
  );

/** The names of the areas, in Russian. */
export const areasRu: Record<string, string> = {
  Components: 'Компоненты',
  Signals: 'Сигналы',
  Styling: 'Стилизация',
  Routing: 'Роутинг',
  State: 'Состояние',
  Data: 'Данные',
  Delivery: 'Поставка',
};

/** What each export is for, in Russian. */
export const apiRu: Record<string, string> = {
  em: 'Создаёт компонент - кастомный элемент с shadow root, таблицей стилей и жизненным циклом: `em.Name(props, ...children)`.',
  tags: 'Создаёт обычные DOM-элементы с реактивными пропсами и дочерними элементами: `tags.div(props, ...children)`.',
  each: 'Рендерит список с ключами из массива, сигнала или функции и обновляет его при изменении списка: `each(items, render, options?)`.',
  show: 'Показывает содержимое, пока сигнал или функция истинны, а пока нет - запасной вариант, если он задан. Содержимое строится один раз на период истинности: `show(when, render, fallback?)`. Доступна в 3.2, который ещё не вышел.',
  match:
    'Показывает содержимое случая с ключом из сигнала или функции, чьё значение - строка или число. Для ключа без случая показывает необязательный запасной вариант: `match(value, cases, fallback?)`. Доступна в 3.2, который ещё не вышел.',
  virtualList:
    'Рендерит только строки длинного списка, попавшие в видимую область, и несколько строк вокруг неё, из массива, сигнала или функции: `virtualList(items, render, options)`. Высоту остальных строк занимают два пустых элемента, поэтому список прокручивается целиком. Опция `options.rowHeight` обязательна: все строки должны быть такой высоты. Доступна в 3.2, который ещё не вышел.',
  mount:
    'Добавляет дочерние элементы в контейнер, заданный селектором или элементом. Возвращает контейнер. Выбрасывает ошибку, если селектор ничего не находит.',
  configure:
    'Задаёт глобальные значения по умолчанию: Shadow DOM, префикс имён компонентов, общие таблицы стилей, обработчик ошибок и предупреждения.',
  createContext:
    'Создаёт контекст: `provide` предоставляет значение элементам ниже, `use` читает ближайшее.',
  signal: 'Создаёт записываемый сигнал.',
  computed:
    'Создаёт вычисляемое значение: оно вычисляется при чтении и хранится, пока не изменится зависимость. С `equals` результат, равный предыдущему, оставляет прежнее значение.',
  effect:
    'Запускает функцию сразу и снова, когда меняется прочитанный в ней сигнал. Возвращает функцию остановки.',
  batch: 'Объединяет записи, чтобы эффекты запускались один раз.',
  untracked: 'Запускает функцию без подписки на прочитанные в ней сигналы.',
  isSignal: 'Проверяет, что значение - сигнал или вычисляемое значение. Работает как type guard.',
  styled: 'Создаёт элементы из CSS в теговых шаблонах.',
  css: 'Создаёт переиспользуемый фрагмент CSS для styled-элементов.',
  keyframes: 'Создаёт кадры анимации для styled-элементов.',
  ThemeProvider: 'Предоставляет тему styled-элементам ниже.',
  themeContext: 'Контекст с темой.',
  useTheme: 'Читает сигнал темы, действующей для элемента.',
  createRouter:
    'Создаёт роутер на History API с outlet, ссылками, вложенными маршрутами и гардами.',
  defineRoute:
    'Описывает маршрут, чей `load` начинает загрузку данных при навигации, с типами в представлении. Возвращает свой аргумент. Доступна в 3.2, который ещё не вышел.',
  createStore:
    'Создаёт стор из значений и действий, с сохранением и Redux DevTools в опциях: `createStore(initial, actions?, options?)`.',
  createJSONStorage:
    'Создаёт JSON-хранилище для опции `persist` поверх `localStorage`, `sessionStorage` или любого строкового хранилища.',
  shallow:
    'Проверяет, равны ли два значения на один уровень вглубь, для сравнения результатов селекторов.',
  resource:
    'Оборачивает асинхронную функцию в `data`, `error` и `loading`; реактивные функции читают их.',
  createHttp: 'Создаёт HTTP-клиент на `fetch` с интерцепторами, повторами и ресурсами.',
  http: 'Готовый клиент с настройками библиотеки по умолчанию.',
  HttpError: 'Ошибка неудавшегося запроса.',
  CanceledError: 'Ошибка отменённого запроса.',
  isHttpError: 'Проверяет, что значение - `HttpError`. Работает как type guard.',
  isCancel: 'Проверяет, что значение - `CanceledError`. Работает как type guard.',
  toFormData: 'Превращает объект в `FormData`.',
  defineWidget: 'Регистрирует кастомный элемент для встраивания в любую страницу.',
};
