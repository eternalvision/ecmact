# API reference

> Every export of the package, each with a link to the page that explains it.

Everything is imported from `ecmact`. Each table lists the exports of one area with the page that has their signatures, options and defaults.

The package is ES and CommonJS, has no runtime dependencies and is tree-shakeable (`sideEffects: false`), so the bundle holds only what is imported.

A counter built from three exports and two types:

```ts
import { mount, signal, tags } from 'ecmact';
import type { Props, Signal } from 'ecmact';

const { button } = tags;

const count: Signal<number> = signal(0);
const props: Props<'button'> = { onclick: () => count.value++ };

mount('#app', button(props, () => `count is ${count.value}`));
```

<a id="components"></a>
## Components

| Export | What it is | Read |
| --- | --- | --- |
| `em` | Creates a component, a custom element with a shadow root, a stylesheet and a lifecycle: `em.Name(props, ...children)`. | [docs](components.md) |
| `tags` | Creates plain DOM elements with reactive props and children: `tags.div(props, ...children)`. | [docs](components.md) |
| `each` | Renders a keyed list from an array, a signal or a function, and updates it when the list changes: `each(items, render, options?)`. | [docs](components.md) |
| `show` | Shows content while a signal or a function is truthy and an optional fallback while it is not, building the content once per truthy stretch: `show(when, render, fallback?)`. Available in 3.2, which is not released yet. | [docs](components.md) |
| `match` | Shows the content of the case that has the key of a signal or a function of a string or a number, with an optional fallback for a key without a case: `match(value, cases, fallback?)`. Available in 3.2, which is not released yet. | [docs](components.md) |
| `virtualList` | Renders only the rows of a long list that are in view and a few around them, from an array, a signal or a function: `virtualList(items, render, options)`. Two empty elements hold the height of the other rows, so the list scrolls as a whole. `options.rowHeight` is required, and every row must be that tall. Available in 3.2, which is not released yet. | [docs](components.md) |
| `mount` | Appends children to a container given as a selector or an element. Returns the container. Throws an error if a selector matches nothing. | [docs](components.md) |
| `configure` | Sets the global defaults: Shadow DOM, the prefix of component names, shared stylesheets, the error handler and warnings. | [docs](styling.md) |
| `createContext` | Creates a context: `provide` provides a value to the elements below, `use` reads the nearest one. | [docs](context.md) |

<a id="signals"></a>
## Signals

| Export | What it is | Read |
| --- | --- | --- |
| `signal` | Creates a writable signal. | [docs](signals.md) |
| `computed` | Creates a computed value: it is worked out when read and kept until a dependency changes. With `equals`, a result equal to the previous one keeps the old value. | [docs](signals.md) |
| `effect` | Runs a function now and again when a signal it read changes. Returns a function that stops it. | [docs](signals.md) |
| `batch` | Groups writes, so that effects run once. | [docs](signals.md) |
| `untracked` | Runs a function without subscribing to the signals it reads. | [docs](signals.md) |
| `isSignal` | Checks whether a value is a signal or a computed value. A type guard. | [docs](signals.md) |

<a id="styling"></a>
## Styling

| Export | What it is | Read |
| --- | --- | --- |
| `styled` | Creates elements from CSS in tagged templates. | [docs](styled.md) |
| `css` | Creates a shareable piece of CSS for styled elements. | [docs](styled.md) |
| `keyframes` | Creates the frames of an animation for styled elements. | [docs](styled.md) |
| `ThemeProvider` | Provides a theme to the styled elements below it. | [docs](styled.md) |
| `themeContext` | The context that carries the theme. | [docs](styled.md) |
| `useTheme` | Reads the theme signal that applies to an element. | [docs](styled.md) |

<a id="routing"></a>
## Routing

| Export | What it is | Read |
| --- | --- | --- |
| `createRouter` | Creates a router on the History API, with an outlet, links, nested routes and guards. | [docs](routing.md) |
| `defineRoute` | Describes a route whose `load` starts loading its data with the navigation, typed in the view. Returns its argument. Available in 3.2, which is not released yet. | [docs](routing.md) |

<a id="state"></a>
## State

| Export | What it is | Read |
| --- | --- | --- |
| `createStore` | Creates a store of values and actions, with persistence and Redux DevTools as options: `createStore(initial, actions?, options?)`. | [docs](state.md) |
| `createJSONStorage` | Creates a JSON storage for the `persist` option, over `localStorage`, `sessionStorage` or any string storage. | [docs](state.md) |
| `shallow` | Checks whether two values are equal one level deep, for comparing selector results. | [docs](state.md) |

<a id="data"></a>
## Data

| Export | What it is | Read |
| --- | --- | --- |
| `resource` | Wraps an async function as `data`, `error` and `loading`, which reactive functions read. | [docs](data.md) |
| `createHttp` | Creates an HTTP client on `fetch`, with interceptors, retries and resources. | [docs](http.md) |
| `http` | A ready-made client with the library defaults. | [docs](http.md) |
| `HttpError` | The error of a failed request. | [docs](http.md) |
| `CanceledError` | The error of a cancelled request. | [docs](http.md) |
| `isHttpError` | Checks whether a value is an `HttpError`. A type guard. | [docs](http.md) |
| `isCancel` | Checks whether a value is a `CanceledError`. A type guard. | [docs](http.md) |
| `toFormData` | Turns an object into `FormData`. | [docs](http.md) |

<a id="delivery"></a>
## Delivery

| Export | What it is | Read |
| --- | --- | --- |
| `defineWidget` | Registers a custom element for embedding in any page. | [docs](widgets.md) |

<a id="exported-types"></a>
## Exported types

Import the types with `import type { ... } from "ecmact"`.

| Area | Types | Read |
| --- | --- | --- |
| Elements | `Props`, `Child`, `ClassValue`, `Styles`, `Reactive`, `Getter`, `Factory`, `Tags`, `TagName`, `AttributeMap`, `GlobalAttributes`, `EventHandlerOptions`, `EachOptions` | [docs](components.md) |
| Components | `Component`, `ComponentProps` | [docs](components.md) |
| Configuration and errors | `Config`, `StyleSource`, `ErrorHandler`, `ErrorInfo`, `ErrorPhase` | [docs](lifecycle.md) |
| Context | `Context`, `Provision` | [docs](context.md) |
| Signals | `Signal`, `ReadonlySignal` | [docs](signals.md) |
| Styled components | `Styled`, `StyledTag`, `StyledComponent`, `StyledProps`, `StyleProps`, `Attrs`, `CssFragment`, `Keyframes`, `Interpolation`, `Theme`, `ThemeProviderProps` | [docs](styled.md) |
| Routing | `Router`, `RouterOptions`, `Route`, `RouteContext`, `RouteMatch`, `RouterLocation`, `Guard`, `GuardResult`, `NavigateOptions`, `LinkProps`, `OutletProps` | [docs](routing.md) |
| State | `Store`, `StoreOptions`, `SetState`, `Listener`, `WatchOptions`, `PersistOptions`, `PersistApi`, `PersistStorage`, `StateStorage`, `StorageValue`, `JsonStorageOptions`, `DevtoolsOptions` | [docs](state.md) |
| Data | `Resource`, `ResourceContext`, `ResourceOptions` | [docs](data.md) |
| HTTP | `HttpInstance`, `HttpPromise`, `HttpResourceConfig`, `HttpRequestConfig`, `HttpResponse`, `HttpMethod`, `HttpHeaders`, `HeaderMap`, `HeaderValue`, `HttpErrorCode`, `HttpErrorLike`, `ResponseType`, `RetryOptions`, `ProgressEvent`, `ParamsSerializerOptions`, `RequestTransform`, `ResponseTransform` | [docs](http.md) |
| Widgets | `WidgetContext`, `WidgetOptions` | [docs](widgets.md) |

<a id="next-step"></a>
## Next step

[Getting started](getting-started.md) leads from an empty folder to the first reactive elements. [TypeScript](typescript.md) explains the exported types.
