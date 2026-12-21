# Types

## Components

### `em`

```ts
/**
 * Creates components by name: `em.UserCard({ css }, ...children)` registers `<user-card>` on first use and
 * returns an instance. A component is a custom element that keeps its children in a shadow root, with its own
 * stylesheet and lifecycle hooks. The first argument may be the props, everything else is children.
 *
 * @example
 * const card = em.UserCard({ css: 'h2 { margin: 0 }' }, tags.h2('Ada'), tags.p('Engineer'));
 */
declare const em: ComponentRegistry;

/** An object whose properties are component factories, created on first access. */
type ComponentRegistry = Record<string, Factory<ComponentProps, Component>>;
```

### `tags`

```ts
/**
 * Creates plain DOM elements: `tags.button({ onclick }, 'Save')` returns a `<button>`. The first argument may be
 * the props, everything else is children: nodes, text, lists, and signals or functions that are rendered again
 * when they change.
 *
 * @example
 * const { a, button } = tags;
 * const link = a({ href: '/docs' }, 'Docs');
 * const counter = button({ onclick: () => count.value++ }, () => `count is ${count.value}`);
 */
declare const tags: Tags;
```

### `each`

```ts
/**
 * Renders a list that follows an array, a signal of an array or a function that returns one. Put the result
 * among the children of any element: the nodes that `render` makes are placed right there, one for each item,
 * with no wrapper. When the list changes, an item that is still there keeps its node, an item that changed is
 * rendered again in place, and only what changed is added, moved or removed.
 *
 * @example
 * const todos = signal([{ id: 1, text: 'Write docs' }]);
 * const list = tags.ul(each(todos, (todo) => tags.li(todo.text), { by: (todo) => todo.id }));
 *
 * @template T - The type of an item.
 * @param items - The items, or a signal or a function that returns them. An array that is changed in place is
 * not noticed: make a new array.
 * @param render - Makes the node of an item. It gets the item and the position it had when it was rendered.
 * @param options - `by` to key the items and `empty` to show when there are none.
 * @returns A fragment to use as a child.
 */
export declare const each: <T>(items: readonly T[] | Getter<readonly T[]>, render: (item: T, index: number) => Node, { by, empty }?: EachOptions<T>) => DocumentFragment;
```

### `show`

```ts
/**
 * Shows content while a condition is truthy and an optional fallback while it is not. Put the result among
 * the children of any element: the nodes are placed right there, with no wrapper. `render` is called when
 * the condition becomes truthy and not again while it stays truthy, also when it changes to another truthy
 * value; its getter follows the value. When the condition becomes falsy the content is removed and its
 * bindings stop, and when it becomes truthy again `render` builds new nodes. `render` and the fallback are
 * called untracked.
 *
 * @example
 * const user = signal<{ name: string } | null>(null);
 * const view = tags.div(
 *   show(user, (current) => tags.p(() => current().name), () => tags.p('nobody')),
 * );
 *
 * @template T - The type of the condition.
 * @param when - The condition, a signal or a function.
 * @param render - Makes the content. It gets a getter of the value, which after the condition turned falsy
 * returns the last truthy one.
 * @param fallback - Makes the content to show while the condition is falsy.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export declare const show: <T>(when: Getter<T>, render: (value: () => Truthy<T>) => Child, fallback?: () => Child) => DocumentFragment;

/** A value without the ones that `show` treats as false. */
type Truthy<T> = Exclude<T, false | 0 | '' | 0n | null | undefined>;
```

### `match`

```ts
/**
 * Shows the content of the case that has the key of a value. Put the result among the children of any
 * element: the nodes are placed right there, with no wrapper. A case is called when the value changes to its
 * key and not again while the value stays the same. The fallback is called when the value changes from a key
 * with a case to one without, and is kept while the value moves between keys that have no case. With no case
 * and no fallback nothing is rendered. Cases and the fallback are called untracked.
 *
 * @example
 * const status = signal<'loading' | 'ready'>('loading');
 * const view = tags.div(
 *   match(status, { loading: () => tags.p('Loading'), ready: () => tags.p('Done') }),
 * );
 *
 * @param value - The value, a signal or a function of a string or a number.
 * @param cases - A function for each key. Every member of the type of the value needs one, unless there is a
 * fallback.
 * @param fallback - Makes the content for a value that has no case.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export declare const match: {
    <K extends string | number>(value: Getter<K>, cases: Readonly<Record<NoInfer<K>, () => Child>>): DocumentFragment;
    <K extends string | number>(value: Getter<K>, cases: Readonly<Partial<Record<NoInfer<K>, () => Child>>>, fallback: () => Child): DocumentFragment;
};
```

### `virtualList`

```ts
/**
 * Renders a long list with only the rows that the user can see: the rows in the visible area of whatever
 * scrolls the list (the element, an ancestor or the window), and `overscan` rows before and after it. Two
 * spacers hold the height of the other rows, so the list scrolls as if every row were there. Every row must be
 * `rowHeight` tall. Put the result among the children of the element that holds the rows.
 *
 * Limits: the spacers fit the parent (`tr`, `li` or `div`) once the list is in the document; before that they
 * are `div`. A list inside a slot of a component renders more rows than needed, because the element that
 * scrolls the slot is not found. A list that is removed by hand (`remove()`, `replaceChildren()`) and not
 * with its component or a `show` is not paused: it releases its listeners at the next event and is not
 * resumed by putting it back.
 *
 * @example
 * const rows = signal(Array.from({ length: 10_000 }, (_, id) => ({ id })));
 * const list = tags.div(
 *   { style: { height: '300px', overflow: 'auto' } },
 *   virtualList(rows, (row) => tags.div({ style: { height: '30px' } }, row.id), { rowHeight: 30 }),
 * );
 *
 * @template T - The type of an item.
 * @param items - The items, or a signal or a function that returns them. An array that is changed in place is
 * not noticed: make a new array.
 * @param render - Makes the element of a row. It gets the item and its position in the whole list at the time
 * the row is rendered.
 * @param options - `rowHeight` (required), `overscan`, `by` and `empty`.
 * @returns A fragment to use as a child.
 * @since 3.2.0
 */
export declare const virtualList: <T>(items: readonly T[] | Getter<readonly T[]>, render: (item: T, index: number) => HTMLElement, { rowHeight, overscan, by, empty }: VirtualListOptions<T>) => DocumentFragment;
```

### `mount`

```ts
/**
 * Appends children to a container, given as a selector or an element.
 *
 * @example
 * mount('#app', header, content);
 *
 * @param target - A CSS selector or an element.
 * @param children - What to append: nodes, text, lists, and signals or functions that are rendered again when they change.
 * @returns The container.
 * @throws {Error} If a selector matches nothing.
 */
export declare const mount: (target: string | Element, ...children: Child[]) => Element;
```

### `configure`

```ts
/**
 * Sets application-wide defaults. Options are merged with the ones set before.
 * Call it before the first component is created.
 *
 * @example
 * configure({ prefix: 'my', styles: [tailwind] });
 *
 * @param options - The options to change.
 */
export declare const configure: (options: Partial<Config>) => void;
```

### `createContext`

```ts
/**
 * Creates a context. Two contexts with the same name are still different contexts.
 *
 * @example
 * const Accent = createContext<Signal<string>>('accent');
 * tags.div({ provide: Accent.provide(color) }, tags.p({ style: { color: () => Accent.use()?.value } }, 'text'));
 *
 * @param name - A name for debugging.
 * @param fallback - The value that `use` returns without a provider.
 * @returns The context.
 */
export declare const createContext: CreateContext;

/** Creates a context, with or without a fallback value. */
interface CreateContext {
    /**
     * Creates a context without a fallback: `use` returns `undefined` when nothing provides it.
     *
     * @template T - The type of the value the context carries.
     * @param name - A name for debugging.
     * @returns The context.
     */
    <T>(name: string): Context<T>;
    /**
     * Creates a context with a fallback, which `use` returns when nothing provides it.
     *
     * @template T - The type of the value the context carries.
     * @param name - A name for debugging.
     * @param fallback - The value to use without a provider.
     * @returns The context.
     */
    <T>(name: string, fallback: T): Context<T, T>;
}
```

## Signals

### `signal`

```ts
/**
 * Creates a writable signal.
 *
 * @example
 * const count = signal(0);
 * count.value++;
 *
 * @template T - The type of the value.
 * @param value - The initial value.
 * @returns The signal.
 */
export declare const signal: <T>(value: T) => Signal<T>;
```

### `computed`

```ts
/**
 * Creates a read-only signal derived from other signals. It recomputes lazily when a dependency
 * changed and is memoized in between. When the last effect or computed value that reads it is stopped or stops
 * reading it, it is no longer subscribed to its dependencies and computes again on the next read.
 *
 * @example
 * const double = computed(() => count.value * 2);
 *
 * @template T - The type of the derived value.
 * @param fn - Computes the value from other signals.
 * @param equals - Makes the signal ignore a recomputed value that it considers the same as the previous one: readers
 * are not notified, and the previous value is kept. While an effect or a computed value reads it, such a signal recomputes as
 * soon as a dependency changes, not when it is read.
 * @returns The computed signal.
 */
export declare const computed: <T>(fn: () => T, equals?: (a: T, b: T) => boolean) => ReadonlySignal<T>;
```

### `effect`

```ts
/**
 * Runs `fn` now and again whenever a signal it read changes. Dependencies are tracked anew on every run.
 * `fn` may return a cleanup that runs before the next run and when the effect is stopped. An effect created
 * in the `mounted` hook of a component is stopped when the component leaves the document.
 *
 * @example
 * const stop = effect(() => console.log(count.value));
 *
 * @param fn - The effect body.
 * @returns A function that stops the effect.
 */
export declare const effect: (fn: () => void | (() => void)) => () => void;
```

### `batch`

```ts
/**
 * Groups signal writes: effects run once, after the outermost `batch` returns.
 *
 * @template T - The result type of `fn`.
 * @param fn - The function that performs the writes.
 * @returns The result of `fn`.
 */
export declare const batch: <T>(fn: () => T) => T;
```

### `untracked`

```ts
/**
 * Runs `fn` without subscribing the active effect or computed value to the signals it reads.
 *
 * @template T - The result type of `fn`.
 * @param fn - The function to run.
 * @returns The result of `fn`.
 */
export declare const untracked: <T>(fn: () => T) => T;
```

### `isSignal`

```ts
/**
 * Tells whether a value is a signal or a computed signal.
 *
 * @param value - The value to check.
 * @returns `true` for signals and computed signals.
 */
export declare const isSignal: (value: unknown) => value is ReadonlySignal<unknown>;
```

## Styling

### `styled`

```ts
/**
 * Styled elements: CSS written in a tagged template becomes a function that creates an element with the styles
 * attached, and the template can read the props. The styles are tied to a generated class and put into the
 * document, or into the shadow root of the component that the element is in. Nested rules and `&` use native
 * CSS nesting.
 *
 * @example
 * const Button = styled.button<{ $primary?: boolean }>`
 *   padding: 0.5rem 1rem;
 *   background: ${(props) => (props.$primary ? '#1665e0' : '#e8eefc')};
 *   &:hover { filter: brightness(1.1); }
 * `;
 * mount('#app', Button({ $primary: true }, 'Save'));
 */
export declare const styled: Styled;
```

### `css`

```ts
/**
 * Writes a piece of CSS that styled components can share.
 *
 * @example
 * const focus = css`&:focus-visible { outline: 2px solid ${(props) => props.$accent}; }`;
 * const Button = styled.button`${focus} padding: 0.5rem;`;
 *
 * @template P - The props that its functions receive.
 * @param strings - The text between the interpolations.
 * @param values - The interpolations.
 * @returns The fragment.
 */
export declare const css: <P = never>(strings: TemplateStringsArray, ...values: Interpolation<P>[]) => CssFragment;
```

### `keyframes`

```ts
/**
 * Writes the frames of an animation. Use the result in an `animation` declaration of a styled component; the
 * `@keyframes` rule is added to that component's styles, so it works inside its shadow root.
 *
 * @example
 * const spin = keyframes`from { rotate: 0deg } to { rotate: 360deg }`;
 * const Spinner = styled.div`animation: ${spin} 1s linear infinite;`;
 *
 * @param strings - The text between the values.
 * @param values - Static values to put into the frames.
 * @returns The animation.
 */
export declare const keyframes: (strings: TemplateStringsArray, ...values: (string | number)[]) => Keyframes;
```

### `ThemeProvider`

```ts
/**
 * Offers a theme to every styled component below it. A provider inside another one replaces the theme for its
 * own subtree. The provider is a `div` with `display: contents`, so it does not affect the layout.
 *
 * @example
 * mount('#app', ThemeProvider({ theme: { accent: '#1665e0' } }, Button('Save')));
 *
 * @param props - The theme and the usual props of a div.
 * @param children - The children.
 * @returns The provider element.
 */
export declare const ThemeProvider: ({ theme, style, ...props }: ThemeProviderProps, ...children: Child[]) => HTMLDivElement;
```

### `themeContext`

```ts
/** The context that carries the theme down the tree, as a signal. */
export declare const themeContext: Context<ReadonlySignal<Theme>, undefined>;
```

### `useTheme`

```ts
/**
 * Reads the theme that applies to an element, as a signal.
 *
 * @param host - An element that is inside the document, below the provider.
 * @returns The theme signal, or `undefined` when no `ThemeProvider` is above the element.
 */
export declare const useTheme: (host: Element) => ReadonlySignal<Theme> | undefined;
```

## Routing

### `createRouter`

```ts
/**
 * Creates a router that maps URLs to views. It keeps the location in the pathname of the page, in its fragment or in memory, by the `history` option.
 * The location is a signal, so components, effects and computed values can follow it.
 *
 * @example
 * const router = createRouter({ routes: [{ path: '/', view: () => tags.h1('Home') }] });
 * mount('#app', router.outlet());
 *
 * @param options - The routes, the optional base path and the view for unknown paths.
 * @returns The router.
 */
export declare const createRouter: ({ routes, history: mode, base: rawBase, notFound, beforeEach, scrollRestoration, viewTransition, }: RouterOptions) => Router;
```

### `defineRoute`

```ts
/**
 * Describes a route with typed data. It returns its argument; the types do the work.
 *
 * @example
 * defineRoute({ path: '/users/:id', load: ({ params }) => fetchUser(params.id), view: ({ data }) => tags.p(() => data.data?.name) });
 *
 * @template T - The type that `load` returns, or resolves to.
 * @param route - The route: its `load` is required, and the view receives `data` of the type `load` returns.
 * @returns The same route, as a `Route`.
 * @since 3.2.0
 */
export declare const defineRoute: <T>(route: DataRoute<T>) => Route;
```

## State

### `createStore`

```ts
/**
 * Creates a store from its initial values and the actions that change them. The values and the actions are
 * properties of the store: `cart.items` reads a value, and inside a reactive function it follows that value;
 * `cart.add(item)` calls an action.
 *
 * @example
 * const counter = createStore({ count: 0 }, (set) => ({
 *   inc: () => set((state) => ({ count: state.count + 1 })),
 * }));
 * tags.button({ onclick: counter.inc }, () => `count is ${counter.count}`);
 *
 * @template S - The values of the state.
 * @template A - The actions.
 * @param initial - The initial values.
 * @param actions - Builds the actions. It gets `set`, which merges a change into the values, `get`, which reads
 * the values, and the store without the actions.
 * @param options - `persist` to keep the state in a storage, `devtools` to show it in Redux DevTools.
 * @returns The store.
 * @throws {TypeError} If a value or an action has a name that the store uses itself.
 */
export declare const createStore: <S extends object, A extends object = Record<never, never>>(initial: S & Reserved, actions?: (set: SetState<S>, get: () => S, store: Store<S>) => A & Reserved, options?: StoreOptions<S & A>) => Store<S, A>;

/** The names a store uses itself, which a field or an action cannot have. */
type Reserved = {
    [K in keyof StoreApi<unknown>]?: never;
};

/**
 * A store: a state, the ways to change it and to follow it.
 *
 * @template T - The state.
 */
export interface StoreApi<T> {
    /** The state as a signal, so that components and effects can follow it. */
    readonly state: ReadonlySignal<T>;
    /** Added by `persist`: reads and writes the stored state. */
    readonly persist?: PersistApi<T, unknown>;
    /**
     * Reads the current state.
     *
     * @returns The state.
     */
    getState(): T;
    /**
     * Reads the state the store was created with.
     *
     * @returns The initial state.
     */
    getInitialState(): T;
    /** Changes the state. */
    setState: SetState<T>;
    /**
     * Calls a listener after every change.
     *
     * @param listener - Receives the new and the previous state.
     * @returns A function that stops the listener.
     */
    subscribe(listener: Listener<T>): () => void;
    /**
     * Calls a listener when a part of the state changes.
     *
     * @template U - The selected value.
     * @param selector - Picks the part.
     * @param listener - Receives the new and the previous value.
     * @param options - How to compare the values and whether to call the listener at once.
     * @returns A function that stops the listener.
     */
    watch<U>(selector: (state: T) => U, listener: (selected: U, previous: U) => void, options?: WatchOptions<U>): () => void;
    /**
     * Derives a signal from a part of the state. The signal changes only when the selected value does, so props
     * bound to it update only then.
     *
     * @template U - The selected value.
     * @param selector - Picks the part.
     * @param equalityFn - Tells whether two selected values are the same. Defaults to `Object.is`.
     * @returns The signal.
     */
    select<U>(selector: (state: T) => U, equalityFn?: (a: U, b: U) => boolean): ReadonlySignal<U>;
    /**
     * Runs a callback once the state exists: at once for a store that is created, otherwise right after the
     * creator returns. For middleware, which cannot touch the state while the creator is still running.
     *
     * @param callback - What to run.
     */
    onReady(callback: () => void): void;
}
```

### `createJSONStorage`

```ts
/**
 * Makes a storage of JSON from a storage of strings. The storage is looked up when it is first needed, which
 * lets the code run where the storage does not exist.
 *
 * @example
 * createStore({ items: [] }, undefined, {
 *   persist: { name: 'cart', storage: createJSONStorage(() => sessionStorage) },
 * });
 *
 * @template S - The persisted part of the state.
 * @param getStorage - Returns the string storage.
 * @param options - How to turn values into text and back.
 * @returns The storage, or `undefined` if the string storage is not available.
 */
export declare const createJSONStorage: <S>(getStorage: () => StateStorage, options?: JsonStorageOptions) => PersistStorage<S> | undefined;
```

### `shallow`

```ts
/**
 * Compares two values one level deep: objects and arrays by their own keys and values, maps and sets by their
 * entries, everything else with `Object.is`. Meant for `equalityFn`, to ignore a selector that returns a new
 * object or array with the same content.
 *
 * @example
 * store.select((state) => ({ a: state.a, b: state.b }), shallow);
 *
 * @template T - The type of the values.
 * @param a - The first value.
 * @param b - The second value.
 * @returns `true` if they have the same content at the first level.
 */
export declare const shallow: <T>(a: T, b: T) => boolean;
```

## Data

### `resource`

```ts
/**
 * Runs an async function and exposes its result as `data`, `error` and `loading`, which reactive functions follow.
 * The function runs immediately and again whenever a signal it reads (before its first `await`) changes.
 * Only the latest request counts: older ones are aborted and their results ignored.
 *
 * @example
 * const user = resource(({ signal }) => fetch(`/api/users/${id.value}`, { signal }).then((r) => r.json()));
 *
 * @template T - The type of the result.
 * @param fetcher - Starts a request. It receives an `AbortSignal` for that request.
 * @param options - Options such as the initial value.
 * @returns The resource with `data`, `error` and `loading` and methods to control it.
 */
export declare const resource: <T>(fetcher: (context: ResourceContext) => T | Promise<T>, options?: ResourceOptions<T>) => Resource<T>;
```

### `createHttp`

```ts
/**
 * Creates a client with its own defaults and interceptors. Requests merge the library defaults, the defaults of
 * the instance and the config of the request, the last one winning.
 *
 * @example
 * const api = createHttp({ baseURL: 'https://api.example.com', timeout: 5000 });
 * const { data } = await api.get<User[]>('/users', { params: { page: 1 } });
 *
 * @param config - The defaults of the instance.
 * @returns The client.
 */
export declare const createHttp: (config?: HttpRequestConfig) => HttpInstance;
```

### `http`

```ts
/** A ready-made client with the library defaults, for scripts and for tests. Use `createHttp` for an app. */
export declare const http: HttpInstance;
```

### `HttpError`

```ts
/**
 * The error that a request rejects with: a failed status, a network failure, a timeout or an invalid request.
 *
 * @template T - The type of the response data.
 * @template D - The type of the request data.
 */
export declare class HttpError<T = unknown, D = unknown> extends Error {
    /** Always `true`, to recognize the error across realms. */
    readonly isHttpError = true;
    /** What went wrong. */
    readonly code: HttpErrorCode;
    /** The config of the request that failed. */
    readonly config: HttpRequestConfig<D>;
    /** The response, when the server answered. */
    readonly response: HttpResponse<T, D> | undefined;
    /** The HTTP status, when the server answered. */
    readonly status: number | undefined;
    /**
     * Creates the error.
     *
     * @param message - What happened.
     * @param code - The error code.
     * @param config - The config of the request.
     * @param response - The response, if the server answered.
     * @param cause - The error that this one wraps, if any.
     */
    constructor(message: string, code: HttpErrorCode, config: HttpRequestConfig<D>, response?: HttpResponse<T, D>, cause?: unknown);
    /**
     * Describes the error as plain data for logging. The config keys and headers listed in `redact` are masked.
     *
     * @returns The message, the code, the status and the config.
     */
    toJSON(): {
        name: string;
        message: string;
        code: HttpErrorCode;
        status: number | undefined;
        config: {
            [k: string]: unknown;
        };
        stack: string | undefined;
    };
}
```

### `CanceledError`

```ts
/** The error of a request that was cancelled with an `AbortSignal`. */
export declare class CanceledError<D = unknown> extends HttpError<unknown, D> {
    /**
     * Creates the error.
     *
     * @param config - The config of the request.
     * @param message - What happened.
     */
    constructor(config: HttpRequestConfig<D>, message?: string);
}
```

### `isHttpError`

```ts
/**
 * Tells whether a value is an `HttpError`.
 *
 * @param value - The value to check.
 * @returns `true` for errors made by this client.
 */
export declare const isHttpError: (value: unknown) => value is HttpError;
```

### `isCancel`

```ts
/**
 * Tells whether a value is the error of a cancelled request.
 *
 * @param value - The value to check.
 * @returns `true` for `CanceledError`.
 */
export declare const isCancel: (value: unknown) => value is CanceledError;
```

### `toFormData`

```ts
/**
 * Turns a plain object into `FormData`: nested objects use `key[name]`, arrays use `key[]`.
 *
 * @param data - The object. `FormData` is returned as it is.
 * @returns The form data.
 */
export declare const toFormData: (data: Record<string, unknown> | FormData) => FormData;
```

## Delivery

### `defineWidget`

```ts
/**
 * Registers a custom element that renders a tree of elements, for embedding in pages you do not control.
 * The element is created by the browser, so `<my-widget currency="EUR"></my-widget>` in HTML is enough to use it.
 * `render` runs when the element is put into a page. Effects and resources it creates stop when the element is
 * taken out, and it runs again, from a clean state, if the element is put back.
 *
 * @example
 * defineWidget(
 *   'price-calculator',
 *   ({ props, emit }) => tags.button({ onclick: () => emit('pay') }, () => `Pay in ${props.currency}`),
 *   { attributes: { currency: 'USD' }, css: 'button { font: inherit }' },
 * );
 *
 * @template A - The attributes with their defaults.
 * @param name - The tag name; it must contain a hyphen, like any custom element.
 * @param render - Builds the widget from its context and returns what to show.
 * @param options - The attributes to follow, the stylesheet and whether to use a Shadow DOM.
 * @returns The element class that was registered.
 * @throws {Error} If the name is already registered. A widget lives in the page registry, because the HTML parser
 * creates it, so a name that another copy of the library holds cannot be defined again: the error says so.
 */
export declare const defineWidget: <A extends WidgetAttributes = Record<never, never>>(name: string, render: (context: WidgetContext<A>) => Child, { attributes, css, shadow }?: WidgetOptions<A>) => CustomElementConstructor;

/** The attributes of a widget with their default values. The type of a default decides how the attribute is read. */
export type WidgetAttributes = Record<string, string | number | boolean>;
```

## Types

### `AttributeMap`

```ts
/** The attributes of the elements that have their own, by tag. Other standard tags only accept the global attributes. */
export interface AttributeMap {
    /** The attributes of `<a>`, a link. */
    a: {
        href?: string;
        target?: Target;
        rel?: string;
        download?: string | boolean;
        hreflang?: string;
        type?: string;
        ping?: string;
        referrerpolicy?: Referrer;
    };
    /** The attributes of `<area>`, a clickable area of an image map. */
    area: {
        alt?: string;
        coords?: string;
        shape?: 'rect' | 'circle' | 'poly' | 'default';
        href?: string;
        target?: Target;
        rel?: string;
        download?: string | boolean;
        hreflang?: string;
        ping?: string;
        referrerpolicy?: Referrer;
    };
    /** The attributes of `<map>`, an image map. */
    map: {
        name?: string;
    };
    /** The attributes of `<base>`, the document base URL. */
    base: {
        href?: string;
        target?: Target;
    };
    /** The attributes of `<embed>`, embedded external content. */
    embed: {
        src?: string;
        type?: string;
        width?: Size;
        height?: Size;
    };
    /** The attributes of `<object>`, an embedded object. */
    object: {
        data?: string;
        type?: string;
        name?: string;
        form?: string;
        usemap?: string;
        width?: Size;
        height?: Size;
    };
    /** The attributes of `<style>`, an embedded stylesheet. */
    style: {
        media?: string;
        blocking?: string;
    };
    /** The attributes of `<template>`, an inert template. */
    template: {
        shadowrootmode?: 'open' | 'closed';
        shadowrootdelegatesfocus?: boolean;
        shadowrootclonable?: boolean;
        shadowrootserializable?: boolean;
    };
    /** The attributes of `<img>`, an image. */
    img: {
        src?: string;
        srcset?: string;
        sizes?: string;
        alt?: string;
        width?: Size;
        height?: Size;
        loading?: 'eager' | 'lazy';
        decoding?: 'sync' | 'async' | 'auto';
        fetchpriority?: 'high' | 'low' | 'auto';
        crossorigin?: CrossOrigin;
        referrerpolicy?: Referrer;
        usemap?: string;
        ismap?: boolean;
    };
    /** The attributes of `<input>`, a form input. */
    input: {
        type?: 'button' | 'checkbox' | 'color' | 'date' | 'datetime-local' | 'email' | 'file' | 'hidden' | 'image' | 'month' | 'number' | 'password' | 'radio' | 'range' | 'reset' | 'search' | 'submit' | 'tel' | 'text' | 'time' | 'url' | 'week';
        name?: string;
        value?: string | number;
        placeholder?: string;
        disabled?: boolean;
        readonly?: boolean;
        required?: boolean;
        checked?: boolean;
        multiple?: boolean;
        autofocus?: boolean;
        autocomplete?: string;
        accept?: string;
        min?: string | number;
        max?: string | number;
        step?: string | number;
        minlength?: number;
        maxlength?: number;
        size?: number;
        pattern?: string;
        list?: string;
        form?: string;
        src?: string;
        alt?: string;
        width?: Size;
        height?: Size;
        capture?: 'user' | 'environment' | boolean;
        dirname?: string;
        formaction?: string;
        formenctype?: string;
        formmethod?: 'get' | 'post' | 'dialog';
        formnovalidate?: boolean;
        formtarget?: Target;
        popovertarget?: string;
        popovertargetaction?: 'show' | 'hide' | 'toggle';
    };
    /** The attributes of `<button>`, a button. */
    button: {
        type?: 'button' | 'submit' | 'reset';
        name?: string;
        value?: string;
        disabled?: boolean;
        autofocus?: boolean;
        form?: string;
        formaction?: string;
        formmethod?: 'get' | 'post' | 'dialog';
        formtarget?: Target;
        formnovalidate?: boolean;
        formenctype?: string;
        popovertarget?: string;
        popovertargetaction?: 'show' | 'hide' | 'toggle';
        /** The action the button runs on the element named by `commandfor`; a custom command starts with `--` and arrives as the `command` event. */
        command?: Command;
        /** The id of the element the button's `command` is sent to, looked up in the tree of the button. */
        commandfor?: string;
    };
    /** The attributes of `<form>`, a form. */
    form: {
        rel?: string;
        action?: string;
        method?: 'get' | 'post' | 'dialog';
        enctype?: string;
        target?: Target;
        name?: string;
        novalidate?: boolean;
        autocomplete?: string;
        'accept-charset'?: string;
    };
    /** The attributes of `<label>`, a form label. */
    label: {
        for?: string;
        form?: string;
    };
    /** The attributes of `<select>`, a drop-down list. */
    select: {
        name?: string;
        disabled?: boolean;
        multiple?: boolean;
        required?: boolean;
        autofocus?: boolean;
        autocomplete?: string;
        size?: number;
        form?: string;
    };
    /** The attributes of `<option>`, an option of a list. */
    option: {
        value?: string | number;
        label?: string;
        selected?: boolean;
        disabled?: boolean;
    };
    /** The attributes of `<optgroup>`, a group of options. */
    optgroup: {
        label?: string;
        disabled?: boolean;
    };
    /** The attributes of `<textarea>`, a multi-line text field. */
    textarea: {
        name?: string;
        placeholder?: string;
        rows?: number;
        cols?: number;
        wrap?: 'soft' | 'hard' | 'off';
        disabled?: boolean;
        readonly?: boolean;
        required?: boolean;
        autofocus?: boolean;
        autocomplete?: string;
        minlength?: number;
        maxlength?: number;
        form?: string;
    };
    /** The attributes of `<fieldset>`, a group of form controls. */
    fieldset: {
        name?: string;
        disabled?: boolean;
        form?: string;
    };
    /** The attributes of `<output>`, the result of a calculation. */
    output: {
        for?: string;
        form?: string;
        name?: string;
    };
    /** The attributes of `<progress>`, a progress bar. */
    progress: {
        value?: number;
        max?: number;
    };
    /** The attributes of `<meter>`, a gauge. */
    meter: {
        value?: number;
        min?: number;
        max?: number;
        low?: number;
        high?: number;
        optimum?: number;
    };
    /** The attributes of `<link>`, an external resource link. */
    link: {
        href?: string;
        rel?: string;
        type?: string;
        media?: string;
        as?: string;
        sizes?: string;
        hreflang?: string;
        integrity?: string;
        crossorigin?: CrossOrigin;
        referrerpolicy?: Referrer;
    };
    /** The attributes of `<script>`, a script. */
    script: {
        src?: string;
        type?: string;
        async?: boolean;
        defer?: boolean;
        nomodule?: boolean;
        integrity?: string;
        crossorigin?: CrossOrigin;
        referrerpolicy?: Referrer;
    };
    /** The attributes of `<iframe>`, an inline frame. */
    iframe: {
        src?: string;
        /** The markup of the frame: a string, or a `TrustedHTML` value when the project has typings for it. */
        srcdoc?: string | TrustedMarkup;
        name?: string;
        width?: Size;
        height?: Size;
        allow?: string;
        allowfullscreen?: boolean;
        csp?: string;
        sandbox?: string;
        loading?: 'eager' | 'lazy';
        referrerpolicy?: Referrer;
    };
    /** The attributes of `<video>`, a video player. */
    video: {
        src?: string;
        poster?: string;
        width?: Size;
        height?: Size;
        controls?: boolean;
        autoplay?: boolean;
        loop?: boolean;
        muted?: boolean;
        playsinline?: boolean;
        preload?: Preload;
        crossorigin?: CrossOrigin;
        controlslist?: string;
        disablepictureinpicture?: boolean;
        disableremoteplayback?: boolean;
    };
    /** The attributes of `<audio>`, an audio player. */
    audio: {
        src?: string;
        controls?: boolean;
        autoplay?: boolean;
        loop?: boolean;
        muted?: boolean;
        preload?: Preload;
        crossorigin?: CrossOrigin;
        controlslist?: string;
        disableremoteplayback?: boolean;
    };
    /** The attributes of `<source>`, a media source. */
    source: {
        src?: string;
        srcset?: string;
        sizes?: string;
        type?: string;
        media?: string;
        width?: Size;
        height?: Size;
    };
    /** The attributes of `<canvas>`, a drawing surface. */
    canvas: {
        width?: Size;
        height?: Size;
    };
    /** The attributes of `<td>`, a table data cell. */
    td: {
        colspan?: number;
        rowspan?: number;
        headers?: string;
    };
    /** The attributes of `<th>`, a table header cell. */
    th: {
        colspan?: number;
        rowspan?: number;
        headers?: string;
        scope?: 'row' | 'col' | 'rowgroup' | 'colgroup';
        abbr?: string;
    };
    /** The attributes of `<col>`, a table column. */
    col: {
        span?: number;
    };
    /** The attributes of `<colgroup>`, a group of table columns. */
    colgroup: {
        span?: number;
    };
    /** The attributes of `<ol>`, an ordered list. */
    ol: {
        start?: number;
        reversed?: boolean;
        type?: '1' | 'a' | 'A' | 'i' | 'I';
    };
    /** The attributes of `<li>`, a list item. */
    li: {
        value?: number;
    };
    /** The attributes of `<details>`, a disclosure widget. */
    details: {
        open?: boolean;
        name?: string;
    };
    /** The attributes of `<dialog>`, a dialog box. */
    dialog: {
        open?: boolean;
        /** What closes the dialog besides its own buttons: `any` (a click outside or the close key), `closerequest` (the close key) or `none`. */
        closedby?: 'any' | 'closerequest' | 'none';
    };
    /** The attributes of `<blockquote>`, a block quotation. */
    blockquote: {
        cite?: string;
    };
    /** The attributes of `<q>`, an inline quotation. */
    q: {
        cite?: string;
    };
    /** The attributes of `<time>`, a date or time. */
    time: {
        datetime?: string;
    };
    /** The attributes of `<track>`, a text track of a media element. */
    track: {
        src?: string;
        kind?: 'subtitles' | 'captions' | 'descriptions' | 'chapters' | 'metadata';
        srclang?: string;
        label?: string;
        default?: boolean;
    };
    /** The attributes of `<slot>`, a slot of a shadow tree. */
    slot: {
        name?: string;
    };
    /** The attributes of `<data>`, a machine-readable value. */
    data: {
        value?: string;
    };
    /** The attributes of `<del>`, deleted text. */
    del: {
        cite?: string;
        datetime?: string;
    };
    /** The attributes of `<ins>`, inserted text. */
    ins: {
        cite?: string;
        datetime?: string;
    };
}

/** The browsing context to open a link in: one of the keywords, or the name of a frame. */
type Target = '_self' | '_blank' | '_parent' | '_top' | (string & {});

/** The referrer policies of the `referrerpolicy` attribute. */
type Referrer = 'no-referrer' | 'no-referrer-when-downgrade' | 'origin' | 'origin-when-cross-origin' | 'same-origin' | 'strict-origin' | 'strict-origin-when-cross-origin' | 'unsafe-url';

/** A length for `width` and `height`: a number of pixels or a string such as `50%`. */
type Size = number | string;

/** The values of the `crossorigin` attribute. */
type CrossOrigin = 'anonymous' | 'use-credentials' | '';

/** The action of a `command` on a button: one of the keywords of the HTML Standard, or a custom command that starts with two hyphens. */
type Command = 'show-modal' | 'close' | 'request-close' | 'show-popover' | 'hide-popover' | 'toggle-popover' | `--${string}`;

/** The markup type `html` and the `srcdoc` of an `iframe` accept besides a string: the project's `TrustedHTML` when it has members, otherwise nothing. */
export type TrustedMarkup = {} extends TrustedHTML ? never : TrustedHTML;

/** The values of the `preload` attribute of media elements. */
type Preload = 'none' | 'metadata' | 'auto' | '';
```

### `Attrs`

```ts
/**
 * Props that `attrs` supplies: static, or computed from the props when the component is created.
 *
 * @template K - The tag.
 * @template X - The transient props.
 */
export type Attrs<K extends string, X extends object> = Partial<StyledProps<K, X>> | ((props: StyleProps<K, X>) => Partial<StyledProps<K, X>>);
```

### `Child`

```ts
/**
 * Something that can be a child: a node, text, a number, a list of children, or a signal or a function that
 * returns any of these and is rendered again when it changes. `false`, `true`, `null` and `undefined` render nothing.
 */
export type Child = Node | string | number | boolean | null | undefined | ReadonlySignal<Child> | (() => Child) | readonly Child[];
```

### `ClassValue`

```ts
/**
 * The `class` prop: class names as text, a list of them (empty items are left out), or an object whose keys are
 * the names and whose values switch them on. Signals and functions may stand anywhere in it.
 */
export type ClassValue = string | false | null | undefined | readonly ClassValue[] | ReadonlySignal<ClassValue> | (() => ClassValue) | Readonly<Record<string, Reactive<boolean>>>;
```

### `Component`

```ts
/**
 * The custom element behind every component made with `em`: it holds its children in a shadow root (or in
 * itself), scopes a stylesheet to them, runs the lifecycle hooks and releases the signals its content follows
 * while it is out of the document.
 */
export declare class Component extends Base {
    #private;
    /** Lets a component take part in the submission and validation of the form around it, see the `field` prop. */
    static readonly formAssociated = true;
    /**
     * Fills the component: applies the props to the custom element and puts the children into its root.
     * Called once by the factory, right after the element is created.
     *
     * @param props - The props.
     * @param children - The children.
     */
    [init](props: AnyProps, children: Child[]): void;
    /**
     * Called by the browser when the element is added to a document. Starts following signals again if the
     * component had left the document, and runs `mounted`. Effects and resources created in `mounted` are
     * collected, to stop them when the component leaves.
     */
    connectedCallback(): void;
    /**
     * Called by the browser when the element is removed from a document. Runs the cleanup returned by `mounted`,
     * stops the effects and resources that `mounted` created, and then runs `unmounted`. Their errors go to the
     * `error` handler that was in place while the component was connected, as it has left the tree by now. If
     * the component is not put back at once, as it is when it is only moved, it stops following signals.
     */
    disconnectedCallback(): void;
    /**
     * Called by the browser when the form around a field is reset. Puts the control back to its default.
     */
    formResetCallback(): void;
    /**
     * Called by the browser when the field, or a form or fieldset around it, is disabled or enabled.
     *
     * @param disabled - Whether the field is disabled now.
     */
    formDisabledCallback(disabled: boolean): void;
}

declare const Base: {
    new (): HTMLElement;
    prototype: HTMLElement;
};

/** The props of an element, before they are told apart. */
export type AnyProps = Record<string, unknown>;
```

### `ComponentProps`

```ts
/** The props of a component made with `em`: the props of its custom element, plus styles, hooks and the shadow root. */
export type ComponentProps = HostProps & ElementProps<Component> & ReactiveMap<GlobalAttributes> & EventHandlers;

/** The props that only a component made with `em` takes. */
interface HostProps {
    /** Stylesheet text scoped to the shadow root of the component. Ignored without a shadow root. */
    css?: Reactive<string>;
    /** Renders the children into the component itself, without a shadow root, when `false`. Defaults to the configured value. */
    shadow?: boolean;
    /**
     * Makes the component a field of the form around it: its `name`, `disabled` and the value and validity of the
     * first `input`, `select` or `textarea` inside it reach the form, which a control inside a Shadow DOM does not do by itself.
     */
    field?: boolean;
    /** The name of the field in the form, see `field`. */
    name?: Reactive<string>;
    /** Disables the field, see `field`. */
    disabled?: Reactive<boolean>;
    /**
     * Called when the component is connected to a document. May return a cleanup function.
     *
     * @param host - The component.
     * @returns A cleanup that runs when the component is disconnected.
     */
    mounted?: (host: Component) => void | (() => void);
    /**
     * Called when the component is disconnected from a document, after the cleanup.
     *
     * @param host - The component.
     */
    unmounted?: (host: Component) => void;
}

/**
 * The props that are not attributes.
 *
 * @template E - The element they are applied to.
 */
interface ElementProps<E> {
    /**
     * Raw HTML for the element. Use it only for trusted markup; children are ignored when it is set. It also accepts a
     * `TrustedHTML` when the project loads the global of `@types/trusted-types` (`"types": ["trusted-types"]` or
     * `/// <reference types="trusted-types" />`); installing the package alone is not enough.
     */
    html?: Reactive<string | TrustedMarkup>;
    /** Inline styles, camelCase keys: an object whose values may be reactive, or a signal or a function that returns such an object. */
    style?: {
        [P in keyof Styles]: Reactive<Styles[P]>;
    } | Getter<Optional<Styles>>;
    /**
     * Called once with the element, right after it is created and filled.
     *
     * @param element - The element.
     */
    ref?: (element: E) => void;
    /** What this element offers to the elements below it: the result of `Context.provide`, or a list of them. */
    provide?: Provision | Provision[];
    /** Receives errors from the event listeners and the lifecycle hooks of this element and of the ones below it. */
    error?: ErrorHandler;
}

/**
 * Lets each property of an object be reactive.
 *
 * @template T - The object type.
 */
type ReactiveMap<T> = {
    [P in keyof T]: Reactive<T[P]>;
};

/** An `on<event>` handler prop for every DOM event, typed with the right event, and `oncommand` typed the same on every TypeScript version. */
type EventHandlers = {
    [E in Exclude<keyof HTMLElementEventMap, 'command'> as `on${E}`]?: EventHandler<HTMLElementEventMap[E]>;
} & {
    oncommand?: EventHandler<CommandEvent>;
};

/** The markup type `html` and the `srcdoc` of an `iframe` accept besides a string: the project's `TrustedHTML` when it has members, otherwise nothing. */
export type TrustedMarkup = {} extends TrustedHTML ? never : TrustedHTML;

/**
 * A value, or nothing: `false`, `null` and `undefined` switch an attribute, a style or a text off.
 *
 * @template T - The type of the value.
 */
export type Optional<T> = T | false | null | undefined;

/**
 * A handler prop of one event: a function, a function with listener options, or nothing.
 *
 * @template E - The event type.
 */
type EventHandler<E extends Event> = ((event: E) => void) | EventHandlerOptions<E> | false | null | undefined;

/** The `command` event, which a button sends to the element named by its `commandfor`. Typed here because the DOM typings of TypeScript before 6.0 do not know it. */
interface CommandEvent extends Event {
    /** The command of the button: a keyword of the HTML Standard or a custom one that starts with `--`. */
    readonly command: string;
    /** The button that sent the command. Across a shadow boundary the browser retargets it to the shadow host; it is `null` only for an event that a script created, such as `new CommandEvent(...)`. */
    readonly source: Element | null;
}
```

### `Config`

```ts
/** Application-wide defaults, set with `configure`. */
export interface Config {
    /** Whether components made with `em` render into a shadow root by default. A component's own `shadow` prop wins. */
    shadow: boolean;
    /**
     * The prefix of the custom element of a component whose name is one word: `em.Card` is `<em-card>` by default.
     * A name of two words needs none, `em.UserCard` is `<user-card>`. With an empty prefix every name must have two words.
     */
    prefix: string;
    /** Stylesheets adopted by every shadow component, before its own `css`. */
    styles: StyleSource[];
    /** Whether development warnings are logged to the console. */
    warnings: boolean;
    /** The error handler used where no `error` prop applies. Without any handler, errors are rethrown. */
    onError?: ErrorHandler;
}
```

### `Context`

```ts
/**
 * A context: a value that an element offers to everything below it, without handing it down through props.
 *
 * @template T - The type of the value the context carries.
 * @template F - The type of the value that `use` returns when nothing provides the context.
 */
export interface Context<T, F = undefined> {
    /** A unique identity; contexts are compared by it, not by name. */
    readonly id: symbol;
    /** A name for debugging. */
    readonly name: string;
    /**
     * Pairs the context with a value. Pass the result, or a list of them, to the `provide` prop of an element.
     *
     * @param value - The value that the elements below receive.
     * @returns A provision.
     */
    provide(value: T): Provision;
    /**
     * Reads the value from the nearest provider above a node. Inside a reactive function the node may be left
     * out: it is the element that the function belongs to, and the function runs again once that element is in
     * the document.
     *
     * @param node - The node to start the lookup from.
     * @returns The provided value, or the fallback of the context if there is no provider.
     */
    use(node?: Node): T | F;
}
```

### `CssFragment`

```ts
/** A piece of CSS made with `css`, to share between styled components. */
export interface CssFragment {
    /** The text between the interpolations. */
    readonly strings: readonly string[];
    /** The interpolations. */
    readonly values: readonly unknown[];
}
```

### `DataContext`

```ts
/**
 * What the view of a route made with `defineRoute` receives: the context and the resource of the route's `load`.
 *
 * @template T - The type the `load` returns.
 * @since 3.2.0
 */
export interface DataContext<T> extends RouteContext {
    /** The resource of the route's `load`. */
    data: Resource<T>;
}
```

### `DataRoute`

```ts
/**
 * A route whose `load` is required and whose view receives the typed data.
 *
 * @template T - The type the `load` returns.
 * @since 3.2.0
 */
export interface DataRoute<T> extends Omit<Route, 'view' | 'load'> {
    /** Starts the data of the route; its result is `data.data` in the view. */
    load: (context: LoadContext) => T | Promise<T>;
    /** Renders the route; `context.data` is the resource of `load`. */
    view: (context: DataContext<T>) => Node | Promise<Node>;
}
```

### `DevtoolsOptions`

```ts
/** Options of `devtools`. */
export interface DevtoolsOptions {
    /** The name of the connection in Redux DevTools. */
    name?: string;
    /** Turns the connection off when `false`. Defaults to `true`. */
    enabled?: boolean;
    /** The action name for changes that were not given one. Defaults to `anonymous`. */
    anonymousActionType?: string;
}
```

### `EachOptions`

```ts
/**
 * Options of `each`: how to tell the items apart and what to show when there are none.
 *
 * @template T - The type of an item.
 */
export interface EachOptions<T> {
    /**
     * Gives an item its key, which keeps its node, with its state and focus, when the list changes. Without it,
     * strings and numbers are their own key and anything else is keyed by its position.
     *
     * @param item - The item.
     * @param index - Its position.
     * @returns The key.
     */
    by?: (item: T, index: number) => string | number;
    /** What to show while the list has no items. */
    empty?: Child;
}
```

### `ErrorHandler`

```ts
/**
 * Receives errors from event listeners and lifecycle hooks. Set on an element (`error` prop), for it and everything below it, or globally (`onError`).
 *
 * @param error - The error that was thrown.
 * @param info - Where it came from.
 */
export type ErrorHandler = (error: unknown, info: ErrorInfo) => void;
```

### `ErrorInfo`

```ts
/** Describes where an error came from, for error handlers. */
export interface ErrorInfo {
    /** The element the error came from: the one with the listener, or the component with the hook. */
    element: Element;
    /** Where it happened. */
    phase: ErrorPhase;
    /** The lowercase event name, for the `event` phase. */
    event?: string;
}
```

### `ErrorPhase`

```ts
/** Where an error happened: an event listener, or one of the lifecycle hooks (`cleanup` is the function returned by `mounted`). */
export type ErrorPhase = 'event' | 'mounted' | 'cleanup' | 'unmounted';
```

### `EventHandlerOptions`

```ts
/**
 * A handler with listener options.
 *
 * @template E - The event type.
 */
export interface EventHandlerOptions<E extends Event = Event> {
    /**
     * Called when the event fires.
     *
     * @param event - The event.
     */
    handler: (event: E) => void;
    /** Listens in the capture phase. */
    capture?: boolean;
    /** Promises not to call `preventDefault`, which lets the browser scroll without waiting. */
    passive?: boolean;
    /** Removes the listener after the first event. */
    once?: boolean;
}
```

### `Factory`

```ts
/**
 * Creates an element from optional props followed by children.
 *
 * @template P - The props.
 * @template E - The element that is created.
 */
export interface Factory<P, E> {
    /**
     * Creates the element with props and children.
     *
     * @param props - The props.
     * @param children - The children.
     * @returns The element.
     */
    (props: P, ...children: Child[]): E;
    /**
     * Creates the element with children only.
     *
     * @param children - The children.
     * @returns The element.
     */
    (...children: Child[]): E;
}
```

### `Getter`

```ts
/**
 * Something that is read again when it changes: a signal, or a function that reads signals.
 *
 * @template T - The type of the value.
 */
export type Getter<T> = ReadonlySignal<T> | (() => T);
```

### `GlobalAttributes`

```ts
/** The attributes every HTML element accepts, plus `data-*` and `aria-*`. */
export interface GlobalAttributes {
    /** A unique identifier of the element. */
    id?: string;
    /** The CSS classes: text, a list, or an object whose keys are the names and whose values switch them on. */
    class?: ClassValue;
    /** Advisory text, usually shown as a tooltip. */
    title?: string;
    /** The language of the content, for example `en`. */
    lang?: string;
    /** The text direction. */
    dir?: 'ltr' | 'rtl' | 'auto';
    /** Hides the element; `until-found` lets find-in-page reveal it. */
    hidden?: boolean | 'until-found';
    /** Makes the element and its content unreachable for interaction. */
    inert?: boolean;
    /** The position of the element in the tab order. */
    tabindex?: number;
    /** The ARIA role. */
    role?: string;
    /** The name of the slot of the parent shadow tree to assign the element to. */
    slot?: string;
    /** Names that let outside CSS style the element with `::part()`. */
    part?: string;
    /** A keyboard shortcut key. */
    accesskey?: string;
    /** Whether the content is translated when the page is localized. */
    translate?: 'yes' | 'no';
    /** Whether the content is spell checked. */
    spellcheck?: 'true' | 'false';
    /** Whether the element can be dragged. */
    draggable?: 'true' | 'false';
    /** Whether the user can edit the content. */
    contenteditable?: 'true' | 'false' | 'plaintext-only' | '';
    /** The kind of virtual keyboard to show. */
    inputmode?: 'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';
    /** The label of the enter key on virtual keyboards. */
    enterkeyhint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
    /** How text typed by the user is capitalized. */
    autocapitalize?: 'none' | 'off' | 'on' | 'sentences' | 'words' | 'characters';
    /** Focuses the element when the page loads. */
    autofocus?: boolean;
    /** A cryptographic nonce for the content security policy. */
    nonce?: string;
    /** Makes the element a popover. */
    popover?: 'auto' | 'manual' | 'hint' | '';
    /** The name of a customized built-in element to use. */
    is?: string;
    /** Forwards the `part` names of a nested shadow tree. */
    exportparts?: string;
    /** A global identifier for microdata. */
    itemid?: string;
    /** A microdata property name. */
    itemprop?: string;
    /** Ids of elements that hold more microdata properties. */
    itemref?: string;
    /** Creates a microdata item. */
    itemscope?: boolean;
    /** The microdata vocabulary. */
    itemtype?: string;
    /** Custom data attributes, such as `data-id`. */
    [attribute: `data-${string}`]: Primitive;
    /** ARIA attributes, such as `aria-label`. */
    [attribute: `aria-${string}`]: Primitive;
}

/** A value that can be an attribute or be left out: text, a number, a boolean (`true` sets an empty attribute), or `null` and `undefined` for none. */
export type Primitive = string | number | boolean | null | undefined;
```

### `Guard`

```ts
/**
 * Runs before a navigation commits. It may be asynchronous.
 *
 * @param to - Where the navigation is going: the location, the matched parameters and the router.
 * @param from - The location the navigation starts from.
 * @returns The decision, or a promise of it.
 */
export type Guard = (to: RouteContext, from: RouterLocation) => GuardResult | Promise<GuardResult>;
```

### `GuardResult`

```ts
/**
 * What a guard decides: `true` or nothing to proceed, `false` to cancel, a path to redirect there instead.
 */
export type GuardResult = boolean | string | void;
```

### `HeaderMap`

```ts
/** Headers by name. Names are case-insensitive. */
export type HeaderMap = Record<string, HeaderValue>;
```

### `HeaderValue`

```ts
/** A header value. `null`, `undefined` and `false` remove the header. */
export type HeaderValue = string | number | boolean | null | undefined;
```

### `HttpErrorCode`

```ts
/** What went wrong, as a stable code to switch on. */
export type HttpErrorCode = 'ERR_BAD_REQUEST' | 'ERR_BAD_RESPONSE' | 'ERR_NETWORK' | 'ECONNABORTED' | 'ETIMEDOUT' | 'ERR_CANCELED' | 'ERR_INVALID_URL' | 'ERR_BAD_OPTION';
```

### `HttpErrorLike`

```ts
/** What retry functions know about the failure. */
export interface HttpErrorLike {
    /** The error code. */
    code: string;
    /** The HTTP status, when the server answered. */
    status: number | undefined;
    /** The config of the request. */
    config: HttpRequestConfig;
}
```

### `HttpHeaders`

```ts
/**
 * Headers for a request, or the defaults of an instance. In the defaults, the keys `common`, `get`, `post`,
 * `put`, `patch`, `delete`, `head` and `options` hold the headers for all methods or for one; any other key is a header.
 */
export type HttpHeaders = Record<string, HeaderValue | HeaderMap>;
```

### `HttpInstance`

```ts
/** A client: a function that sends requests, with shortcuts for the methods, defaults and interceptors. */
export interface HttpInstance {
    /**
     * Sends a request.
     *
     * @template T - The type of the response data.
     * @template D - The type of the request data.
     * @param config - The request config, with `url`.
     * @returns The response.
     */
    <T = unknown, D = unknown>(config: HttpRequestConfig<D>): HttpPromise<T, D>;
    /**
     * Sends a GET request, or the request that the config describes.
     *
     * @template T - The type of the response data.
     * @template D - The type of the request data.
     * @param url - The URL.
     * @param config - The request config.
     * @returns The response.
     */
    <T = unknown, D = unknown>(url: string, config?: HttpRequestConfig<D>): HttpPromise<T, D>;
    /** The defaults for every request of this instance. Change them in place. */
    defaults: HttpRequestConfig;
    /** Runs before a request is sent. They run in reverse order of adding, the last one added first. */
    interceptors: {
        request: InterceptorManager<HttpRequestConfig>;
        /** Runs after a response arrived, in the order of adding. */
        response: InterceptorManager<HttpResponse>;
    };
    /** Sends a request. */
    request: <T = unknown, D = unknown>(config: HttpRequestConfig<D>) => HttpPromise<T, D>;
    /** Sends a GET request. */
    get: BodylessShortcut;
    /** Sends a DELETE request. */
    delete: BodylessShortcut;
    /** Sends a HEAD request. */
    head: BodylessShortcut;
    /** Sends an OPTIONS request. */
    options: BodylessShortcut;
    /** Sends a POST request. */
    post: BodyShortcut;
    /** Sends a PUT request. */
    put: BodyShortcut;
    /** Sends a PATCH request. */
    patch: BodyShortcut;
    /** Sends a POST request with `multipart/form-data`; an object is turned into form data. */
    postForm: BodyShortcut;
    /** Sends a PUT request with `multipart/form-data`; an object is turned into form data. */
    putForm: BodyShortcut;
    /** Sends a PATCH request with `multipart/form-data`; an object is turned into form data. */
    patchForm: BodyShortcut;
    /**
     * Builds the URL that a config would request, without sending anything.
     *
     * @param config - The request config.
     * @returns The URL with the base and the query string.
     */
    getUri(config?: HttpRequestConfig): string;
    /**
     * Requests a URL and exposes the answer as a resource: `data`, `error` and `loading`. The URL may be a
     * function that reads signals; when one of them changes, the request in flight is cancelled and a new one starts.
     *
     * @template T - The type of the response data.
     * @param url - The URL, or a function that returns it.
     * @param config - The config of the request, and the initial data.
     * @returns The resource.
     */
    resource<T = unknown>(url: string | (() => string), config?: HttpResourceConfig<T>): Resource<T>;
}

/**
 * A list of interceptors that can be added, ejected and cleared.
 *
 * @template V - The type of the value: a request config or a response.
 */
export declare class InterceptorManager<V> {
    #private;
    /**
     * Adds an interceptor.
     *
     * @param fulfilled - Receives the value and returns it, changed or not.
     * @param rejected - Receives an error and returns a value to recover, or throws.
     * @param options - `runWhen` to skip the interceptor for some requests.
     * @returns The id, to pass to `eject`.
     */
    use(fulfilled?: InterceptorHandler<V>['fulfilled'], rejected?: InterceptorHandler<V>['rejected'], options?: InterceptorOptions<V>): number;
    /**
     * Removes an interceptor. An id that is unknown or was already ejected does nothing.
     *
     * @param id - The id that `use` returned.
     */
    eject(id: number): void;
    /** Removes every interceptor. */
    clear(): void;
    /**
     * Lists the interceptors in the order they were added.
     *
     * @returns The handlers.
     */
    list(): InterceptorHandler<V>[];
}

/** The method shortcuts that take no body. */
type BodylessShortcut = <T = unknown, D = unknown>(url: string, config?: HttpRequestConfig<D>) => HttpPromise<T, D>;

/** The method shortcuts that take a body. */
type BodyShortcut = <T = unknown, D = unknown>(url: string, data?: D, config?: HttpRequestConfig<D>) => HttpPromise<T, D>;

/**
 * An interceptor: what to do with a value that passes, and with an error.
 *
 * @template V - The type of the value: a request config or a response.
 */
export interface InterceptorHandler<V> {
    /** Receives the value and returns it, changed or not, or a promise of it. */
    fulfilled?: ((value: V) => V | Promise<V>) | undefined;
    /** Receives an error and returns a value to recover, or throws. */
    rejected?: ((error: unknown) => unknown) | undefined;
    /** Skips the interceptor when it returns `false`. For request interceptors. */
    runWhen?: ((value: V) => boolean) | undefined;
}

/** Options of `use`. */
export interface InterceptorOptions<V> {
    /** Skips the interceptor when it returns `false`. Applies to request interceptors. */
    runWhen?: (value: V) => boolean;
}
```

### `HttpMethod`

```ts
/** The HTTP methods, in lower case. */
export type HttpMethod = 'get' | 'delete' | 'head' | 'options' | 'post' | 'put' | 'patch';
```

### `HttpPromise`

```ts
/**
 * The promise of a response, which also gives the body alone: `await api.get(url).data`.
 *
 * @template T - The type of the response data.
 * @template D - The type of the request data.
 */
export type HttpPromise<T = unknown, D = unknown> = Promise<HttpResponse<T, D>> & {
    /** A promise of the body of the response, after `transformResponse`. */
    readonly data: Promise<T>;
};
```

### `HttpRequestConfig`

```ts
/**
 * The config of a request. Every option except `url`, `method` and `data` can be set as a default of an instance.
 *
 * @template D - The type of the request data.
 */
export interface HttpRequestConfig<D = unknown> {
    /** The URL, absolute or relative to `baseURL`. */
    url?: string;
    /** The method. Defaults to `get`. */
    method?: HttpMethod | Uppercase<HttpMethod>;
    /** Prepended to a relative `url`. */
    baseURL?: string;
    /** When `false`, an absolute `url` is also prefixed by `baseURL`. Defaults to `true`. */
    allowAbsoluteUrls?: boolean;
    /** The request headers. */
    headers?: HttpHeaders;
    /** Query parameters: an object or `URLSearchParams`. */
    params?: Record<string, unknown> | URLSearchParams;
    /** A function, or options, that turn `params` into a query string. */
    paramsSerializer?: ((params: Record<string, unknown>) => string) | ParamsSerializerOptions;
    /** The body: an object (sent as JSON), a string, `FormData`, `URLSearchParams`, a `Blob`, a buffer or a stream. */
    data?: D;
    /** Turn `data` into a body, in order. Defaults to JSON for objects. */
    transformRequest?: RequestTransform | RequestTransform[];
    /** Turn the response data into what the caller gets, in order. Defaults to parsing JSON. */
    transformResponse?: ResponseTransform | ResponseTransform[];
    /** Milliseconds before the request is aborted. `0`, the default, means no timeout. */
    timeout?: number;
    /** The message of the error for a timeout. */
    timeoutErrorMessage?: string;
    /** Reports a timeout as `ETIMEDOUT` instead of `ECONNABORTED`. */
    clarifyTimeoutError?: boolean;
    /** Sends cookies and credentials to other origins. Defaults to `false`. */
    withCredentials?: boolean;
    /** Sets a Basic `Authorization` header. */
    auth?: {
        username: string;
        password?: string;
    };
    /** What to read the body as. Defaults to `json`. */
    responseType?: ResponseType;
    /** Tells whether a status is a success. Defaults to 200 to 299. `null` accepts every status. */
    validateStatus?: ((status: number) => boolean) | null;
    /** Aborts the request when it aborts. */
    signal?: AbortSignal;
    /** `0` does not follow redirects. Any other value follows them. */
    maxRedirects?: number;
    /** Called while the body is downloaded. */
    onDownloadProgress?: (event: ProgressEvent) => void;
    /** The cookie to read the XSRF token from. Defaults to `XSRF-TOKEN`. */
    xsrfCookieName?: string;
    /** The header to send the XSRF token in. Defaults to `X-XSRF-TOKEN`. */
    xsrfHeaderName?: string;
    /** Sends the XSRF token to other origins too, when `true`. Defaults to same-origin requests only. */
    withXSRFToken?: boolean | ((config: HttpRequestConfig) => boolean | undefined);
    /** Retries failed requests: a number of retries, or options. Off by default. */
    retry?: number | RetryOptions;
    /** The names of config keys and headers to mask in `error.toJSON()`. */
    redact?: string[];
    /** The `fetch` to use. Defaults to the global one. */
    fetch?: typeof fetch;
}
```

### `HttpResourceConfig`

```ts
/**
 * Options of `api.resource`: the config of the request, plus the data to show before the first answer.
 *
 * @template T - The type of the response data.
 */
export type HttpResourceConfig<T> = Omit<HttpRequestConfig, 'url' | 'signal'> & {
    /** The data before the first answer. */
    initial?: T;
};
```

### `HttpResponse`

```ts
/**
 * What a request resolves with.
 *
 * @template T - The type of the data.
 * @template D - The type of the request data.
 */
export interface HttpResponse<T = unknown, D = unknown> {
    /** The body, after `transformResponse`. */
    data: T;
    /** The HTTP status. */
    status: number;
    /** The status text. */
    statusText: string;
    /** The response headers, with lower-case names. */
    headers: Record<string, string>;
    /** The config of the request. */
    config: HttpRequestConfig<D>;
    /** How long the request took, in milliseconds. */
    duration: number;
}
```

### `Interpolation`

```ts
/**
 * Something a template can contain: a value, a signal, a function of the props, a `css` fragment or keyframes.
 * `false`, `null` and `undefined` leave nothing behind.
 *
 * @template P - The props that functions receive.
 */
export type Interpolation<P> = string | number | false | null | undefined | ReadonlySignal<string | number | false | null | undefined> | CssFragment | Keyframes | ((props: P) => Interpolation<P>);
```

### `JsonStorageOptions`

```ts
/** How `createJSONStorage` turns values into text and back. */
export interface JsonStorageOptions {
    /** Passed to `JSON.parse`. */
    reviver?: (key: string, value: unknown) => unknown;
    /** Passed to `JSON.stringify`. */
    replacer?: (key: string, value: unknown) => unknown;
}
```

### `Keyframes`

```ts
/** An animation made with `keyframes`, to use in `animation` declarations. */
export interface Keyframes {
    /** The generated animation name, derived from the frames so that equal frames share a name. */
    readonly name: string;
    /** The `@keyframes` rule. */
    readonly rule: string;
}
```

### `LinkProps`

```ts
/** Props of `router.link`: the props of an anchor, with the target in `to` instead of `href`. */
export type LinkProps = Omit<Props<'a'>, 'href'> & {
    /** The target: an app path starting with `/` (the base is added) or a URL. */
    to: string;
    /** Replaces the current history entry instead of adding one. */
    replace?: boolean;
    /** Runs the navigation of this link in a view transition, or not, whatever the router option says. */
    viewTransition?: boolean;
};
```

### `Listener`

```ts
/**
 * Receives the new state and the one before it.
 *
 * @template T - The state.
 * @param state - The state after the change.
 * @param previous - The state before the change.
 */
export type Listener<T> = (state: T, previous: T) => void;
```

### `LoadContext`

```ts
/**
 * What the `load` of a route receives: the context of the navigation and a signal of this run.
 *
 * @since 3.2.0
 */
export interface LoadContext extends RouteContext {
    /** Aborted when the rendered route is left or the load runs again. */
    signal: AbortSignal;
}
```

### `NavigateOptions`

```ts
/** Options for `navigate`. */
export interface NavigateOptions {
    /** Replaces the current history entry instead of adding one. */
    replace?: boolean;
    /** Scrolls to the top after navigating. Defaults to `true`. */
    scroll?: boolean;
    /** Runs this navigation in a view transition, or not, whatever the router option says. */
    viewTransition?: boolean;
}
```

### `OutletProps`

```ts
/** Props for the outlet: any component props except the ones the router controls. */
export type OutletProps = Omit<ComponentProps, 'mounted' | 'provide'>;
```

### `ParamsSerializerOptions`

```ts
/** How to serialize `params`. */
export interface ParamsSerializerOptions {
    /** Turns the parameters into a query string. */
    serialize?: (params: Record<string, unknown>) => string;
    /** Encodes a key or a value. Defaults to `encodeURIComponent` with the characters `: $ , [ ]` kept. */
    encode?: (value: string) => string;
    /** `true` writes arrays as `a[0]=1`, `null` as `a=1&a=2`, `false` (the default) as `a[]=1`. */
    indexes?: boolean | null;
}
```

### `PersistApi`

```ts
/** The functions that `persist` adds to the store, as `store.persist`. */
export interface PersistApi<T, S = T> {
    /**
     * Reads the options.
     *
     * @returns The options.
     */
    getOptions(): PersistOptions<T, S>;
    /**
     * Changes some of the options.
     *
     * @param options - The options to change.
     */
    setOptions(options: Partial<PersistOptions<T, S>>): void;
    /**
     * Removes the stored state.
     *
     * @returns Nothing, or a promise of it.
     */
    clearStorage(): unknown;
    /**
     * Reads the storage and applies what it holds to the state.
     *
     * @returns A promise that settles when the state is applied.
     */
    rehydrate(): Promise<void>;
    /**
     * Tells whether the state has been read from the storage.
     *
     * @returns `true` after hydration.
     */
    hasHydrated(): boolean;
    /**
     * Calls a listener when hydration starts.
     *
     * @param listener - Receives the state.
     * @returns A function that stops the listener.
     */
    onHydrate(listener: (state: T) => void): () => void;
    /**
     * Calls a listener when hydration ends.
     *
     * @param listener - Receives the state.
     * @returns A function that stops the listener.
     */
    onFinishHydration(listener: (state: T) => void): () => void;
}
```

### `PersistOptions`

```ts
/**
 * Options of `persist`.
 *
 * @template T - The state.
 * @template S - The persisted part of the state.
 */
export interface PersistOptions<T, S = T> {
    /** The key in the storage. It must be unique to the store. */
    name: string;
    /** Where to keep the state. Defaults to `localStorage` as JSON. */
    storage?: PersistStorage<S> | undefined;
    /** Picks what to persist. Defaults to the whole state. */
    partialize?: (state: T) => S;
    /** The version of the persisted shape. A stored state with another version is not used unless `migrate` converts it. */
    version?: number;
    /** Converts a state that was stored with another version. */
    migrate?: (persisted: unknown, version: number) => S | Promise<S>;
    /** Combines the stored state with the current one. Defaults to a shallow merge. */
    merge?: (persisted: unknown, current: T) => T;
    /** Does not read the storage when the store is created; call `store.persist.rehydrate()` yourself. */
    skipHydration?: boolean;
    /** Called before the state is read, and returns a function to call after it. */
    onRehydrateStorage?: (state: T) => ((state: T | undefined, error?: unknown) => void) | void;
}
```

### `PersistStorage`

```ts
/**
 * A storage that `persist` can use. Methods may return promises, for asynchronous storages.
 *
 * @template S - The persisted part of the state.
 */
export interface PersistStorage<S> {
    /**
     * Reads the stored value.
     *
     * @param name - The key.
     * @returns The value, or `null` if there is none, or a promise of either.
     */
    getItem(name: string): StorageValue<S> | null | Promise<StorageValue<S> | null>;
    /**
     * Writes a value.
     *
     * @param name - The key.
     * @param value - The value.
     * @returns Nothing, or a promise of it.
     */
    setItem(name: string, value: StorageValue<S>): unknown;
    /**
     * Removes a value.
     *
     * @param name - The key.
     * @returns Nothing, or a promise of it.
     */
    removeItem(name: string): unknown;
}
```

### `ProgressEvent`

```ts
/** How much of a download has arrived. */
export interface ProgressEvent {
    /** Bytes received so far. */
    loaded: number;
    /** The size announced by the server, when it announced one. */
    total: number | undefined;
    /** `loaded / total` between 0 and 1, when the total is known. */
    progress: number | undefined;
}
```

### `Props`

```ts
/**
 * The props of an element made with `tags`: attributes, events, styles and values that may be reactive.
 *
 * @template K - The tag. Attributes are typed for it.
 */
export type Props<K extends string = string> = ElementProps<ElementOf<K>> & ReactiveMap<GlobalAttributes> & EventHandlers & ReactiveMap<TagAttributes<K>> & BindProps<K>;

/**
 * The props that are not attributes.
 *
 * @template E - The element they are applied to.
 */
interface ElementProps<E> {
    /**
     * Raw HTML for the element. Use it only for trusted markup; children are ignored when it is set. It also accepts a
     * `TrustedHTML` when the project loads the global of `@types/trusted-types` (`"types": ["trusted-types"]` or
     * `/// <reference types="trusted-types" />`); installing the package alone is not enough.
     */
    html?: Reactive<string | TrustedMarkup>;
    /** Inline styles, camelCase keys: an object whose values may be reactive, or a signal or a function that returns such an object. */
    style?: {
        [P in keyof Styles]: Reactive<Styles[P]>;
    } | Getter<Optional<Styles>>;
    /**
     * Called once with the element, right after it is created and filled.
     *
     * @param element - The element.
     */
    ref?: (element: E) => void;
    /** What this element offers to the elements below it: the result of `Context.provide`, or a list of them. */
    provide?: Provision | Provision[];
    /** Receives errors from the event listeners and the lifecycle hooks of this element and of the ones below it. */
    error?: ErrorHandler;
}

/**
 * The DOM element type for a tag: `HTMLInputElement` for `input`, `HTMLElement` for custom tags.
 *
 * @template K - The tag.
 */
export type ElementOf<K extends string> = K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement;

/**
 * Lets each property of an object be reactive.
 *
 * @template T - The object type.
 */
type ReactiveMap<T> = {
    [P in keyof T]: Reactive<T[P]>;
};

/** An `on<event>` handler prop for every DOM event, typed with the right event, and `oncommand` typed the same on every TypeScript version. */
type EventHandlers = {
    [E in Exclude<keyof HTMLElementEventMap, 'command'> as `on${E}`]?: EventHandler<HTMLElementEventMap[E]>;
} & {
    oncommand?: EventHandler<CommandEvent>;
};

/**
 * The attributes of a tag: the table entry for known tags, any for custom tags, none beyond the global ones for other standard tags.
 *
 * @template K - The tag.
 */
type TagAttributes<K extends string> = K extends keyof AttributeMap ? AttributeMap[K] : K extends keyof HTMLElementTagNameMap ? unknown : Record<string, unknown>;

/**
 * The `bind` prop, which only form controls take.
 *
 * @template K - The tag.
 */
type BindProps<K extends string> = K extends 'input' | 'select' | 'textarea' ? {
    /**
     * Ties the control to a signal both ways. A checkbox takes a signal of a boolean, a multiple select a
     * signal of the selected values, a number input a signal of a number or of text, and the rest a signal of text.
     */
    bind?: Signal<string> | Signal<number> | Signal<boolean> | Signal<string[]>;
} : unknown;

/** The markup type `html` and the `srcdoc` of an `iframe` accept besides a string: the project's `TrustedHTML` when it has members, otherwise nothing. */
export type TrustedMarkup = {} extends TrustedHTML ? never : TrustedHTML;

/**
 * A value, or nothing: `false`, `null` and `undefined` switch an attribute, a style or a text off.
 *
 * @template T - The type of the value.
 */
export type Optional<T> = T | false | null | undefined;

/**
 * A handler prop of one event: a function, a function with listener options, or nothing.
 *
 * @template E - The event type.
 */
type EventHandler<E extends Event> = ((event: E) => void) | EventHandlerOptions<E> | false | null | undefined;

/** The `command` event, which a button sends to the element named by its `commandfor`. Typed here because the DOM typings of TypeScript before 6.0 do not know it. */
interface CommandEvent extends Event {
    /** The command of the button: a keyword of the HTML Standard or a custom one that starts with `--`. */
    readonly command: string;
    /** The button that sent the command. Across a shadow boundary the browser retargets it to the shadow host; it is `null` only for an event that a script created, such as `new CommandEvent(...)`. */
    readonly source: Element | null;
}
```

### `Provision`

```ts
/** A value offered for a context, created with `Context.provide`. */
export interface Provision {
    /** The context the value is offered for. */
    readonly context: Context<never, unknown>;
    /** The value consumers receive. */
    readonly value: unknown;
}
```

### `Reactive`

```ts
/**
 * A value that may be given as it is, as a signal, or as a function that reads signals.
 *
 * @template T - The type of the value.
 */
export type Reactive<T> = Optional<T> | Getter<Optional<T>>;

/**
 * A value, or nothing: `false`, `null` and `undefined` switch an attribute, a style or a text off.
 *
 * @template T - The type of the value.
 */
export type Optional<T> = T | false | null | undefined;
```

### `ReadonlySignal`

```ts
/**
 * A value that notifies its readers when it changes, and cannot be written by them.
 *
 * @template T - The type of the value.
 */
export interface ReadonlySignal<T> {
    /** The current value. Reading it inside an effect or a computed value subscribes to changes. */
    readonly value: T;
    /**
     * Reads the value without subscribing to it.
     *
     * @returns The current value.
     */
    peek(): T;
    /**
     * Calls `listener` with the current value now and after every change.
     *
     * @param listener - Receives the value.
     * @returns A function that stops the subscription.
     */
    subscribe(listener: (value: T) => void): () => void;
}
```

### `RequestTransform`

```ts
/**
 * Turns the request data into a body. Receives the headers, which it may change.
 *
 * @param data - The request data.
 * @param headers - The request headers.
 * @returns The body to send.
 */
export type RequestTransform = (data: unknown, headers: Headers) => BodyInit | null | undefined;
```

### `Resource`

```ts
/**
 * An async value: its data, error and loading state, which reactive functions follow.
 *
 * @template T - The type of the data.
 */
export interface Resource<T> {
    /** The latest result, or `undefined` (or `options.initial`) before the first one. Reading it in a reactive function follows it. */
    readonly data: T | undefined;
    /** The reason of the latest failure, or `undefined`. Reading it in a reactive function follows it. */
    readonly error: unknown;
    /** Whether a request is in flight. Reading it in a reactive function follows it. */
    readonly loading: boolean;
    /** Runs the fetcher again. */
    refetch(): void;
    /**
     * Sets the data by hand and clears the error.
     *
     * @param value - The new data.
     */
    mutate(value: T): void;
    /** Stops reacting to signals, aborts the request in flight and ignores late results. */
    dispose(): void;
}
```

### `ResourceContext`

```ts
/** What the fetcher of a resource receives. */
export interface ResourceContext {
    /** Aborted when the request is replaced by a newer one or the resource is disposed. */
    signal: AbortSignal;
}
```

### `ResourceOptions`

```ts
/**
 * Options of a resource.
 *
 * @template T - The type of the data.
 */
export interface ResourceOptions<T> {
    /** The data to expose until the first request finishes. */
    initial?: T;
}
```

### `ResponseTransform`

```ts
/**
 * Turns the response data into what the caller gets.
 *
 * @param data - The data read from the response.
 * @param headers - The response headers, with lower-case names.
 * @param status - The HTTP status.
 * @param config - The request config.
 * @returns The data for `response.data`.
 */
export type ResponseTransform = (data: unknown, headers: Record<string, string>, status: number, config: HttpRequestConfig) => unknown;
```

### `ResponseType`

```ts
/** What to read the body of a response as. */
export type ResponseType = 'json' | 'text' | 'blob' | 'arraybuffer' | 'formdata' | 'stream';
```

### `RetryOptions`

```ts
/** When to retry a failed request. */
export interface RetryOptions {
    /** How many more attempts after the first. */
    retries?: number;
    /** Milliseconds to wait before attempt `n` (from 0). Defaults to `300 * 2 ** n`. */
    delay?: number | ((attempt: number, error: HttpErrorLike) => number);
    /**
     * Tells whether to retry. Defaults to network failures, timeouts and 5xx statuses of idempotent methods.
     *
     * @param error - The error.
     * @param attempt - The number of the attempt that failed, from 0.
     * @returns `true` to retry.
     */
    retryOn?: (error: HttpErrorLike, attempt: number) => boolean;
}
```

### `Route`

```ts
/** Maps a path pattern to a view. */
export interface Route {
    /** The pattern: `/`, `/about`, `/users/:id`, `/files/*` or `*`. The first matching route wins. */
    path: string;
    /** Renders the route. For a route with `children` it renders the layout, which places the child with `router.outlet()`. */
    view: View;
    /** Routes shown inside this one. Their paths are relative to this route's path; a layout never matches alone. */
    children?: Route[];
    /** Runs before the router enters this route, after `beforeEach`. */
    beforeEnter?: Guard;
    /**
     * Starts the data of the route when the route is rendered. Its result becomes `context.data`, a resource, in the
     * view. Use `defineRoute` to have `data` typed.
     */
    load?: (context: LoadContext) => unknown;
}

/**
 * Renders a route. It may return a promise, which is how views are loaded lazily.
 *
 * @param context - The location and the matched parameters.
 * @returns The node to show, or a promise of it.
 */
type View = (context: RouteContext) => Node | Promise<Node>;
```

### `RouteContext`

```ts
/** What a view receives: the location, the matched parameters and the router. */
export interface RouteContext extends RouterLocation {
    /** The decoded parameters of the matched pattern; `*` holds the rest of a wildcard. */
    params: Record<string, string>;
    /** The router, for navigating from inside a view. */
    router: Router;
}
```

### `RouteMatch`

```ts
/** The route that matches the current path. */
export interface RouteMatch {
    /** The matched route: the innermost one for nested routes. */
    route: Route;
    /** The matched route and the layouts around it, outermost first. */
    routes: Route[];
    /** The decoded parameters, of the whole path. */
    params: Record<string, string>;
}
```

### `Router`

```ts
/** A router: the current location as a signal, plus navigation and the components that show it. */
export interface Router {
    /** The current location. Updates on `navigate` and on back and forward. */
    readonly location: ReadonlySignal<RouterLocation>;
    /** The route that matches the current path, or `undefined`. */
    readonly match: ReadonlySignal<RouteMatch | undefined>;
    /**
     * Navigates to a path or URL. A URL whose origin is not the page origin is handed to the browser at once and no
     * guard runs for it, so check such a URL before calling.
     *
     * @param to - An app path starting with `/` (the base is added), or a URL.
     * @param options - Whether to replace the entry, whether to scroll to the top and whether to use a view transition.
     * @returns Whether the navigation happened: `false` if a guard cancelled it; `true` at once for a URL on another
     * origin, which goes to the browser. Without async guards the location is
     * already updated when `navigate` returns.
     */
    navigate(to: string, options?: NavigateOptions): Promise<boolean>;
    /** Goes one entry back in the history. */
    back(): void;
    /** Goes one entry forward in the history. */
    forward(): void;
    /**
     * Creates an anchor that navigates without a page load on plain left clicks.
     *
     * @param props - The anchor props plus `to`, `replace` and `viewTransition`.
     * @param children - The content of the link.
     * @returns The anchor.
     */
    link(props: LinkProps, ...children: Child[]): HTMLAnchorElement;
    /**
     * Creates a component that renders the view of the current route.
     *
     * @param props - Props for the outlet.
     * @returns The outlet component.
     */
    outlet(props?: OutletProps): Component;
    /** Stops following back and forward (the `popstate` event, or the memory entries), and with `scrollRestoration` the `scroll` and `pagehide` events, and puts the mode of scroll restoration back. */
    dispose(): void;
}
```

### `RouterLocation`

```ts
/** The part of the URL a router works with. */
export interface RouterLocation {
    /** The pathname without the base, for example `/users/1`. */
    path: string;
    /** The query string. */
    query: URLSearchParams;
    /** The hash including `#`, or an empty string. */
    hash: string;
}
```

### `RouterOptions`

```ts
/** Options for `createRouter`. */
export interface RouterOptions {
    /** The routes, checked in order. */
    routes: Route[];
    /**
     * Where the router keeps its location: `browser` in the pathname of the page, with the History API; `hash` in the
     * fragment of the address (`#/users/1`), for a page that no server routes; `memory` in a list inside the router,
     * which touches neither the address nor the History API. Defaults to `browser`.
     */
    history?: 'browser' | 'hash' | 'memory';
    /** A path prefix the app is served from, for example `/app`. Not used with `history` `hash` or `memory`. */
    base?: string;
    /** The view for paths that no route matches. Without it the outlet stays empty. */
    notFound?: View;
    /** Runs before every navigation to a URL on the page origin, including the first one and back and forward. */
    beforeEach?: Guard;
    /**
     * Restores the scroll position of the window on back, forward and reload, and scrolls to the element of a hash.
     * It keeps a key in `history.state` and sets `history.scrollRestoration` to `'manual'`. Defaults to `false`.
     */
    scrollRestoration?: boolean;
    /**
     * Runs a navigation in a view transition where the browser has them: the views swap inside the callback of
     * `document.startViewTransition`, after `navigate` has resolved, and you style the animation with CSS. The default
     * for every navigation, back and forward included; `navigate` and `router.link` override it. Defaults to `false`.
     */
    viewTransition?: boolean;
}

/**
 * Renders a route. It may return a promise, which is how views are loaded lazily.
 *
 * @param context - The location and the matched parameters.
 * @returns The node to show, or a promise of it.
 */
type View = (context: RouteContext) => Node | Promise<Node>;
```

### `SetState`

```ts
/**
 * Changes the state. A function receives the current state and returns the change. An object is shallow-merged
 * into the state, unless `replace` is `true` (the state is then replaced as a whole) or the state is not an
 * object (it is replaced). Nothing is notified when the new state is the same value as the old one.
 *
 * @template T - The state.
 */
export interface SetState<T> {
    /**
     * Merges a change into the state.
     *
     * @param partial - The change, or a function that returns it.
     * @param replace - `false` or omitted to merge.
     * @param action - A name for the change, which `devtools` shows.
     */
    (partial: T | Partial<T> | ((state: T) => T | Partial<T>), replace?: false, action?: string): void;
    /**
     * Replaces the state.
     *
     * @param state - The new state, or a function that returns it.
     * @param replace - `true` to replace.
     * @param action - A name for the change, which `devtools` shows.
     */
    (state: T | ((state: T) => T), replace: true, action?: string): void;
}
```

### `Signal`

```ts
/**
 * A writable signal.
 *
 * @template T - The type of the value.
 */
export interface Signal<T> extends ReadonlySignal<T> {
    /** The current value. Writing it notifies the readers, unless it is the same value. */
    value: T;
}
```

### `StateStorage`

```ts
/** A storage of strings, such as `localStorage`. */
export interface StateStorage {
    /**
     * Reads a string.
     *
     * @param name - The key.
     * @returns The string, or `null`, or a promise of either.
     */
    getItem(name: string): string | null | Promise<string | null>;
    /**
     * Writes a string.
     *
     * @param name - The key.
     * @param value - The string.
     * @returns Nothing, or a promise of it.
     */
    setItem(name: string, value: string): unknown;
    /**
     * Removes a string.
     *
     * @param name - The key.
     * @returns Nothing, or a promise of it.
     */
    removeItem(name: string): unknown;
}
```

### `StorageValue`

```ts
/**
 * What is written to the storage: the state and its version.
 *
 * @template S - The persisted part of the state.
 */
export interface StorageValue<S> {
    /** The persisted state. */
    state: S;
    /** The version it was written with. */
    version?: number;
}
```

### `Store`

```ts
/**
 * A store: its state and actions as plain properties, plus the ways to read, change and follow the state.
 * Reading a field inside a reactive function follows that field only.
 *
 * @template S - The values of the state.
 * @template A - The actions.
 */
export type Store<S extends object, A extends object = Record<never, never>> = Omit<StoreApi<S & A>, 'onReady'> & Readonly<S> & A;

/**
 * A store: a state, the ways to change it and to follow it.
 *
 * @template T - The state.
 */
export interface StoreApi<T> {
    /** The state as a signal, so that components and effects can follow it. */
    readonly state: ReadonlySignal<T>;
    /** Added by `persist`: reads and writes the stored state. */
    readonly persist?: PersistApi<T, unknown>;
    /**
     * Reads the current state.
     *
     * @returns The state.
     */
    getState(): T;
    /**
     * Reads the state the store was created with.
     *
     * @returns The initial state.
     */
    getInitialState(): T;
    /** Changes the state. */
    setState: SetState<T>;
    /**
     * Calls a listener after every change.
     *
     * @param listener - Receives the new and the previous state.
     * @returns A function that stops the listener.
     */
    subscribe(listener: Listener<T>): () => void;
    /**
     * Calls a listener when a part of the state changes.
     *
     * @template U - The selected value.
     * @param selector - Picks the part.
     * @param listener - Receives the new and the previous value.
     * @param options - How to compare the values and whether to call the listener at once.
     * @returns A function that stops the listener.
     */
    watch<U>(selector: (state: T) => U, listener: (selected: U, previous: U) => void, options?: WatchOptions<U>): () => void;
    /**
     * Derives a signal from a part of the state. The signal changes only when the selected value does, so props
     * bound to it update only then.
     *
     * @template U - The selected value.
     * @param selector - Picks the part.
     * @param equalityFn - Tells whether two selected values are the same. Defaults to `Object.is`.
     * @returns The signal.
     */
    select<U>(selector: (state: T) => U, equalityFn?: (a: U, b: U) => boolean): ReadonlySignal<U>;
    /**
     * Runs a callback once the state exists: at once for a store that is created, otherwise right after the
     * creator returns. For middleware, which cannot touch the state while the creator is still running.
     *
     * @param callback - What to run.
     */
    onReady(callback: () => void): void;
}
```

### `StoreOptions`

```ts
/**
 * Options of `createStore`.
 *
 * @template T - The state.
 */
export interface StoreOptions<T> {
    /** Keeps the state in a storage and reads it back when the store is created. The store gets a `persist` property. */
    persist?: PersistOptions<T, unknown>;
    /** Shows the store in the Redux DevTools browser extension. Changes are named after the action that made them. */
    devtools?: boolean | DevtoolsOptions;
}
```

### `StyleProps`

```ts
/**
 * The props that functions in a template or in `attrs` receive: the resolved props, the transient ones and the theme.
 *
 * @template K - The tag.
 * @template X - The transient props.
 */
export type StyleProps<K extends string, X extends object> = Plain<Props<K>> & X & {
    /** The theme from the context, or the `theme` prop. An empty object without either. */
    theme: Theme;
};

/**
 * The props of a tag as style functions see them: signals are replaced by their values.
 *
 * @template T - The props.
 */
type Plain<T> = {
    [P in keyof T]: Exclude<T[P], ReadonlySignal<unknown>>;
};
```

### `StyleSource`

```ts
/** Where shared styles come from: CSS text or a stylesheet object. */
export type StyleSource = string | CSSStyleSheet;
```

### `Styled`

```ts
/**
 * `styled('button')`, `styled.button` or `styled(Button)` to extend a styled component.
 */
export type Styled = {
    <K extends string>(tag: K): StyledTag<K>;
    <K extends string, X extends object>(component: StyledComponent<K, X>): StyledTag<K, X>;
} & {
    [K in keyof HTMLElementTagNameMap]: StyledTag<K>;
};
```

### `StyledComponent`

```ts
/**
 * Creates a styled element from optional props followed by children. The result is the element itself, with a
 * generated class that carries the styles.
 *
 * @template K - The tag.
 * @template X - The transient props.
 */
export type StyledComponent<K extends string, X extends object = Record<never, never>> = Factory<StyledProps<K, X>, ElementOf<K>>;

/**
 * The DOM element type for a tag: `HTMLInputElement` for `input`, `HTMLElement` for custom tags.
 *
 * @template K - The tag.
 */
export type ElementOf<K extends string> = K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement;
```

### `StyledProps`

```ts
/**
 * The props of a styled element: the props of its tag plus the transient ones, whose names start with `$`.
 * Transient props reach the style functions but never the element. A few more props are consumed too: `theme`
 * overrides the theme from the context, `as` renders another tag with the same styles, and `css` adds
 * declarations and nested rules after the ones of the template.
 *
 * @template K - The tag.
 * @template X - The transient props.
 */
export type StyledProps<K extends string, X extends object = Record<never, never>> = Props<K> & {
    [P in keyof X]: X[P] | ReadonlySignal<Exclude<X[P], undefined>>;
} & {
    /** Renders this tag instead, keeping the styles. */
    as?: string;
    /** The theme for this element, instead of the one from the `ThemeProvider` above it. */
    theme?: Theme | ReadonlySignal<Theme>;
    /** More CSS for this element: declarations and nested rules, put after the ones of the template. */
    css?: string | ReadonlySignal<string>;
};
```

### `StyledTag`

```ts
/**
 * The tagged template that turns CSS into a styled component for a tag.
 *
 * @template K - The tag.
 * @template B - The transient props of the component that is extended, if any.
 */
export interface StyledTag<K extends string, B extends object = Record<never, never>> {
    /**
     * Turns CSS into a component.
     *
     * @template X - The transient props, whose names start with `$`.
     * @param strings - The text between the interpolations.
     * @param values - The interpolations.
     * @returns A function that creates the component.
     */
    <X extends object = Record<never, never>>(strings: TemplateStringsArray, ...values: Interpolation<StyleProps<K, B & X>>[]): StyledComponent<K, B & X>;
    /**
     * Sets default props. Props passed to the component win over them. A function is called once, when the
     * component is created, with the props it was given.
     *
     * @template X - The transient props that `attrs` adds.
     * @param attrs - The default props, or a function that returns them.
     * @returns A template function that creates components with those defaults.
     */
    attrs<X extends object = Record<never, never>>(attrs: Attrs<K, B & NoInfer<X>>): StyledTag<K, B & X>;
}
```

### `Styles`

```ts
/** The CSS properties that take a string, with camelCase names, accepting strings and numbers as values, and custom properties such as `--gap`. */
export type Styles = {
    [P in keyof CSSStyleDeclaration as P extends string ? CSSStyleDeclaration[P] extends string ? P : never : never]?: Optional<string | number>;
} & Partial<Record<`--${string}`, Optional<string | number>>>;

/**
 * A value, or nothing: `false`, `null` and `undefined` switch an attribute, a style or a text off.
 *
 * @template T - The type of the value.
 */
export type Optional<T> = T | false | null | undefined;
```

### `TagName`

```ts
/** A tag name: any HTML tag (with autocompletion) or a custom element name. */
export type TagName = keyof HTMLElementTagNameMap | (string & {});
```

### `Tags`

```ts
/** One factory per HTML tag, with the props typed for that tag, and one for any custom element name. */
export type Tags = {
    [K in keyof HTMLElementTagNameMap]: Factory<Props<K>, ElementOf<K>>;
} & Record<`${string}-${string}`, Factory<Props, HTMLElement>>;

/**
 * The DOM element type for a tag: `HTMLInputElement` for `input`, `HTMLElement` for custom tags.
 *
 * @template K - The tag.
 */
export type ElementOf<K extends string> = K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement;
```

### `Theme`

```ts
/**
 * The theme that styled components read as `props.theme`: any object, usually design tokens such as colors and spacing.
 */
export type Theme = Record<string, unknown>;
```

### `ThemeProviderProps`

```ts
/** Props of `ThemeProvider`: the props of a div, plus the theme. */
export type ThemeProviderProps = Omit<Props<'div'>, 'provide'> & {
    /** The theme, or a signal of it to change the theme at runtime. */
    theme: Theme | ReadonlySignal<Theme>;
};
```

### `VirtualListOptions`

```ts
/**
 * Options of `virtualList`: the height of a row, how many extra rows to keep, how to tell the items apart and
 * what to show when there are none.
 *
 * @template T - The type of an item.
 * @since 3.2.0
 */
export interface VirtualListOptions<T> {
    /** The height of every row in CSS pixels. The library does not measure rows and does not set their height. */
    rowHeight: number;
    /** How many rows to keep before and after the visible area. 5 by default. */
    overscan?: number;
    /**
     * Gives an item its key, which keeps its node while the row stays in the rendered range. Without it, strings
     * and numbers are their own key and anything else is keyed by its position in the whole list.
     *
     * @param item - The item.
     * @param index - Its position in the whole list.
     * @returns The key.
     */
    by?: (item: T, index: number) => string | number;
    /** What to show while the list has no items. */
    empty?: Child;
}
```

### `WatchOptions`

```ts
/**
 * Options of `watch`.
 *
 * @template U - The selected value.
 */
export interface WatchOptions<U> {
    /** Tells whether two selected values are the same. Defaults to `Object.is`. */
    equalityFn?: (a: U, b: U) => boolean;
    /** Calls the listener right away with the current value. */
    fireImmediately?: boolean;
}
```

### `WidgetContext`

```ts
/**
 * What a widget's `render` function receives.
 *
 * @template A - The attributes with their defaults.
 */
export interface WidgetContext<A extends WidgetAttributes = WidgetAttributes> {
    /** The custom element itself, the host of the widget. */
    host: HTMLElement;
    /** The attributes as values. Reading one in a reactive function follows the attribute on the page. */
    props: WidgetProps<A>;
    /**
     * Dispatches a `CustomEvent` on the host that crosses the shadow boundary, so the page around the widget can listen to it.
     *
     * @param type - The event name, for example `submit`.
     * @param detail - The data the event carries.
     * @returns `false` if a listener cancelled the event.
     */
    emit: (type: string, detail?: unknown) => boolean;
}

/** The attributes of a widget with their default values. The type of a default decides how the attribute is read. */
export type WidgetAttributes = Record<string, string | number | boolean>;

/**
 * The props of a widget: one per attribute, with the type of its default.
 *
 * @template A - The attributes with their defaults.
 */
export type WidgetProps<A extends WidgetAttributes> = {
    readonly [P in keyof A]: A[P] extends number ? number : A[P] extends boolean ? boolean : string;
};
```

### `WidgetOptions`

```ts
/**
 * Options of `defineWidget`.
 *
 * @template A - The attributes with their defaults.
 */
export interface WidgetOptions<A extends WidgetAttributes = WidgetAttributes> {
    /**
     * The attributes to follow, with their default values. A number default reads the attribute as a number, a
     * boolean one as "the attribute is there" (`"false"` switches it off), and text is taken as it is. A camelCase
     * name stands for the attribute in kebab-case: `maxItems` is `max-items`.
     */
    attributes?: A;
    /** Stylesheet text for the shadow root of the widget. */
    css?: string;
    /** Renders into a Shadow DOM, which keeps the widget's styles apart from the page's. Defaults to `true`. */
    shadow?: boolean;
}

/** The attributes of a widget with their default values. The type of a default decides how the attribute is read. */
export type WidgetAttributes = Record<string, string | number | boolean>;
```
