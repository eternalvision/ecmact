# {{name}}

An ECMact widget (Vite, TypeScript): a custom element that any page loads with one script tag. ECMact docs for agents: <https://ecmact.dev/llms.txt>, and the whole reference in one file: <https://ecmact.dev/llms-full.txt>.

## Scripts

- `npm run dev` starts the dev server with a page that hosts the widget.
- `npm run build` checks the types, builds the page and builds the widget.
- `npm run build:widget` builds only the embeddable script.
- `npm test` runs the tests (Vitest, happy-dom).
- `npm run check` checks the types, lints, checks the formatting and runs the tests.

Run `npm run check` before you finish a change. It must pass.

## Layout

- `src/widget.ts` defines the widget with `defineWidget`: its tag name, typed attributes and styles.
- `src/widget.test.ts` tests the widget.
- `src/main.ts` loads the widget on the demo page, `index.html`.
- `vite.widget.config.ts` builds `src/widget.ts` to one script in `dist/widget`.

The widget takes its settings from attributes and CSS custom properties, and reports through events. Its tag name needs a hyphen, and the attributes are typed by the map given to `defineWidget`.

## How ECMact works

- ECMact has no compiler and no virtual DOM. It builds real DOM elements, so JSX does not build here and there are no React-style state hooks.
- `tags.div(...)` makes a plain element. `em.Name(...)` wraps children in a component: a custom element with a shadow root and its own `css`.
- A signal (`signal(0)`) holds a value. Read it with `.value` inside a function and only the text, attribute or style that runs it updates.
- Props are applied once. To keep a prop or a child reactive, pass a signal or a function such as `() => count.value`, never `count.value` itself.
- `computed(() => ...)` derives a value, `effect(() => ...)` runs a side effect, `batch(() => ...)` groups writes.
- Render lists with `each` and conditions with a function child such as `() => (open.value ? panel : null)`. From 3.2 `show` and `match` also exist, so check the installed version before you use them. Mount an element with `mount`.
- Styles live with the component (`css`) unless it is created with `shadow: false`. `configure({ styles })` shares stylesheets with every component.
- State lives in `createStore`, requests in `createHttp` or `resource`, routes in `createRouter`, form controls bind to signals with the `bind` prop.
- Effects and resources created while the widget renders stop by themselves when it leaves the page. A timer needs an `effect` that returns a cleanup. A widget has no `mounted` option, its options are `attributes`, `css` and `shadow`.
- Attribute values arrive in `props`: read one with `() => props.label`, not with `.value`.

## Common mistakes

- A signal read with `.value` where a prop or child should stay reactive, as in `tags.p(count.value)`: pass `count` or `() => count.value`. Guides: [getting-started](https://ecmact.dev/llm/getting-started.md), [signals](https://ecmact.dev/llm/signals.md).
- A timer, an observer or a listener on `window` started without a cleanup: return one from the `effect` that starts it. Guide: [lifecycle](https://ecmact.dev/llm/lifecycle.md).
- A plain element taken out with `element.remove()` while it reads signals: use a reactive child or a component instead. Guide: [lifecycle](https://ecmact.dev/llm/lifecycle.md).
- `html` or `srcdoc` given a value that is not markup the code controls: `html` does not sanitize. Guide: [security](https://ecmact.dev/llm/security.md).
- An export that the installed version of `ecmact` does not have yet: look for "Available in" in the [api](https://ecmact.dev/llm/api.md) guide or `@since` in [types](https://ecmact.dev/llm/types.md), and compare it with the version in `node_modules/ecmact/package.json`.
- A `defineWidget` name without a hyphen, a one-word `em` name while `prefix` is `''` (`em.Card` with the default prefix is right), or a widget attribute that is not listed in `attributes` (it is ignored). Guides: [components](https://ecmact.dev/llm/components.md), [widgets](https://ecmact.dev/llm/widgets.md).

## Styles

The widget template has no Tailwind option. Style the widget with the `css` option of `defineWidget`.

## Claude Code

```bash
claude plugin marketplace add eternalvision/ecmact-claude
claude plugin install ecmact@ecmact
```
