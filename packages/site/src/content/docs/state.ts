import { code, demo, h2, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The store: createStore, fields and actions, selectors, persistence and DevTools. */
export const page: DocPage = {
  slug: 'state',
  title: 'State management',
  summary:
    'Keep the state of an interface in one store whose fields and actions are plain properties, and make it survive a reload.',
  group: 'Application',
  blocks: [
    p(
      'The demo is a bird-watcher notebook. One `createStore` call holds the birds and their counts, and a `persist` option, version 2, converts a notebook saved by version 1. Its full source is in the [gallery](/examples#fieldbook).',
    ),
    demo('fieldbook'),
    ol(
      'Press `+` next to a bird, or type a name into the `another bird` field and press `write it down`. The tally marks grow, and the line at the bottom ends with `Written in pencil: reload the page and it stays.`',
      'Reload the page. The counts are still there, and the line at the bottom still says `Written in pencil`.',
      'Press `tear out the page`. The first page is back with Wren 7, Curlew 2 and Heron 1, the storage is cleared, and the line at the bottom reads `10 seen so far. Add a sighting, then reload the page.`',
    ),
    p(
      '`createStore(initial, actions, options)` makes a store from its initial values and the actions that change them. Both become properties of the store: `counter.count` reads a value and `counter.inc()` calls an action. Types are inferred from the two arguments.',
    ),
    p(
      'Put this complete file in `src/main.ts` of an app with `<div id="app"></div>` in its `index.html` (`npm create ecmact@latest` makes one, see [Tooling and testing](/docs/tooling)). It is a counter store with three actions and the markup that reads it:',
    ),
    code(
      'ts',
      `
import { createStore, mount, tags } from 'ecmact';

const { button, p } = tags;

const counter = createStore({ count: 0, step: 1 }, (set, get) => ({
  inc: () => set((state) => ({ count: state.count + state.step })),
  reset: () => set({ count: 0 }),
  double: () => set({ count: get().count * 2 }),
}));

mount(
  '#app',
  button({ onclick: () => counter.inc() }, () => \`count is \${counter.count}\`),
  button({ onclick: () => counter.reset() }, 'Reset'),
  button({ onclick: () => counter.double() }, 'Double'),
  p(() => (counter.count % 2 === 0 ? 'even' : 'odd')),
);
`,
      'src/main.ts',
    ),
    p(
      'The first button counts, `Reset` goes back to 0, `Double` doubles the count, and the paragraph says whether it is even or odd.',
    ),
    ul(
      'A reactive function, an effect or a computed value that reads a field is subscribed to that field only. A change of `step` does not run a function that read `count` again.',
      '`set` shallow-merges an object, or what a function of the state returns, into the values. `get` reads the values.',
      '`set`, `get` and the third argument, the store, are typed with the values only. To call another action from an action, go through the store variable: `counter.reset()`.',
      'The state must be an object. Declare every field in the initial values: only they become properties of the store.',
      'A field or an action cannot have a name that the store uses itself, such as `state`, `select` or `subscribe`. `createStore` throws for such a name.',
    ),
    h2('The store'),
    table(
      ['Member', 'Description'],
      ['fields and actions', 'Plain properties. Fields are read-only: change them in an action.'],
      [
        '`getState()`, `getInitialState()`',
        'Returns the current state with the actions, and the state the store was created with.',
      ],
      [
        '`setState(partial, replace?, action?)`',
        'Shallow-merges an object (or what a function of the state returns). `replace: true` replaces the state. `action` names the change in Redux DevTools.',
      ],
      [
        '`subscribe(listener)`',
        'Calls `listener(state, previous)` after every change. Returns a function that stops it.',
      ],
      [
        '`watch(selector, listener, options?)`',
        'Calls the listener only when the selected value changes. Returns a function that stops it. Options: `equalityFn`, `fireImmediately`.',
      ],
      [
        '`select(selector, equalityFn?)`',
        'Returns a **signal** of a derived part of the state, for values that are not one field.',
      ],
      ['`state`', 'The whole state as a signal.'],
      [
        '`persist`',
        'Present when the store is persisted. See [Persistence and DevTools](/docs/state#persistence-and-devtools).',
      ],
    ),
    p(
      '`select` makes a signal of a value that is not one field. `watch` reacts to a change outside the markup.',
    ),
    p(
      "A cart store with a total and a list of titles made by `select`, and a watcher of the item count. This complete file is not an entry point: import it from `src/main.ts` with `import './cart';` to run it:",
    ),
    code(
      'ts',
      `
import { createStore, shallow } from 'ecmact';

const cart = createStore({ items: [] as { title: string; price: number }[], coupon: '' }, (set) => ({
  add: (title: string, price: number) =>
    set((state) => ({ items: [...state.items, { title, price }] })),
}));

const total = cart.select((state) => state.items.reduce((sum, item) => sum + item.price, 0));
const titles = cart.select((state) => state.items.map((item) => item.title), shallow);

const stop = cart.watch(
  (state) => state.items.length,
  (length, previous) => console.log(\`\${previous} -> \${length}\`),
);

cart.add('Book', 12);
console.log(total.value, titles.value);
stop();
`,
      'src/cart.ts',
    ),
    p("The console prints `0 -> 1`, then `12 [ 'Book' ]`."),
    ul(
      '`setState` does nothing, and notifies nobody, when the new state is the same value as the old one.',
      'A selector that builds a new object or array each time would change on every update: pass `shallow` as the second argument so that only a change of content counts.',
      'Call `set` and `get` inside the actions, not while the actions are being built.',
    ),
    h2('Persistence and DevTools'),
    p(
      'To keep the cart after a reload, pass the options as the third argument. `persist` keeps the state in a storage and reads it back when the store is created. `devtools` shows the store in the Redux DevTools browser extension, with every change named after the action that made it.',
    ),
    p(
      "A cart that keeps only `items` in `sessionStorage`. This complete file exports it: import it in `src/main.ts` with `import { cart } from './cart-persisted';` and call `cart.add('book')` from a button or once from `src/main.ts`:",
    ),
    code(
      'ts',
      `
import { createJSONStorage, createStore } from 'ecmact';

export const cart = createStore(
  { items: [] as string[], open: false },
  (set) => ({
    add: (item: string) => set((state) => ({ items: [...state.items, item] })),
    toggle: () => set((state) => ({ open: !state.open })),
  }),
  {
    persist: {
      name: 'cart',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ items: state.items }),
    },
    devtools: { name: 'cart' },
  },
);

`,
      'src/cart-persisted.ts',
    ),
    p(
      'After `cart.add(\'book\')`, the key `cart` in `sessionStorage` holds `{"state":{"items":["book"]},"version":0}`. A reload of the tab brings `items` back, while `open` starts from its initial value again.',
    ),
    table(
      ['`persist` option', 'Description'],
      ['`name`', 'The key in the storage. Required.'],
      [
        '`storage`',
        '`createJSONStorage(() => sessionStorage)`, or any `{ getItem, setItem, removeItem }`, asynchronous ones included. Defaults to `localStorage`.',
      ],
      ['`partialize`', 'What to persist. Defaults to the whole state.'],
      [
        '`version`, `migrate`',
        'A stored state with another version is ignored unless `migrate` converts it.',
      ],
      [
        '`merge`',
        'How the stored state is combined with the current one. Defaults to a shallow merge.',
      ],
      [
        '`skipHydration`',
        'Set to `true` to skip reading the storage on creation. `store.persist.rehydrate()` reads it later.',
      ],
      [
        '`onRehydrateStorage`',
        'A function called before the storage is read. It may return a function to call after.',
      ],
    ),
    ul(
      'The initial state is not written: the key appears after the first change.',
      'With a synchronous storage the state is read while the store is created. With an asynchronous one it arrives later: wait for `store.persist.hasHydrated()` or `onFinishHydration`.',
      'When `getStorage` throws, as it does where `localStorage` is blocked, `createJSONStorage` returns `undefined` and the store works without saving. The notebook demo wraps each storage call. A storage that throws on write does not break it, and the notebook says it will not be kept.',
    ),
    p(
      'A persisted store has a `persist` property with `rehydrate()`, `hasHydrated()`, `clearStorage()`, `onHydrate(listener)`, `onFinishHydration(listener)`, `getOptions()` and `setOptions(options)`.',
    ),
    table(
      ['`devtools` value', 'Description'],
      ['`true`', 'Connects with the defaults.'],
      ['`name`', 'The name of the connection. Changes are then named `name/action`.'],
      ['`enabled`', '`false` turns the connection off, for production builds.'],
      [
        '`anonymousActionType`',
        'The name for changes made outside an action, with `setState`. Defaults to `anonymous`.',
      ],
    ),
    p('Without the extension in the browser the store works as usual.'),
    p('Differences from zustand:'),
    ul(
      'There is no React hook. Fields are properties, and `select` returns a signal.',
      'Actions are passed apart from the values.',
      '`persist` and `devtools` are options, not middleware, and `subscribeWithSelector` is built in as `watch`.',
      'There is no `immer`, because ECMact has no dependencies.',
    ),
    h2('Next step'),
    p(
      'Load data into a store or a resource: [Data fetching](/docs/data). Derive a value from other signals: [Signals](/docs/signals).',
    ),
  ],
};
