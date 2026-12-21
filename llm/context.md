# Context

> Offer a value to everything below an element without passing it through every level.

A context hands a value to the elements below a provider: any element provides it through the `provide` prop, and any element below reads it with `use`. The lookup is a bubbling DOM event, so it needs no registration and crosses the Shadow DOM boundary.

An accent color for a subtree, where the paragraph reads the color and the button changes it:

```ts title="src/main.ts"
import { createContext, mount, signal, tags, type Signal } from 'ecmact';

const { button, div, p } = tags;

const Accent = createContext<Signal<string>>('accent');

const color = signal('#1665e0');

mount(
  '#app',
  div(
    { provide: Accent.provide(color) },
    p({ style: { color: () => Accent.use()?.value } }, 'I have the accent color'),
    button({ onclick: () => (color.value = '#d6336c') }, 'Change it'),
  ),
);
```

The paragraph text is blue. When the button is pressed, it turns pink.

<a id="creating-and-providing"></a>
## Creating and providing

- `createContext<T>(name)` makes a context. The name is for debugging: two contexts with the same name are different contexts.
- `createContext(name, fallback)` makes a context with a fallback value. `use` then never returns `undefined`.
- `Context.provide(value)` pairs the context with a value. Pass the result, or a list of them, to the `provide` prop of any element.
- The nearest provider wins, so a nested one overrides an outer one for its subtree.
- An element does not receive what it provides itself.

<a id="reading"></a>
## Reading

- Inside a reactive child or prop, call `use()` without arguments. The lookup starts from the element that the function belongs to.
- Anywhere else, pass the node to start from.
- Outside a reactive function, `use()` without a node throws a `TypeError`.

A panel that reads the locale in a hook and in its text, and a paragraph with no provider above it:

```ts title="src/main.ts"
import { createContext, em, mount, tags } from 'ecmact';

const { p, section } = tags;

const Locale = createContext('locale', 'en');

const panel = em.Panel(
  { mounted: (host) => console.log('mounted with', Locale.use(host)) },
  p(() => `Locale: ${Locale.use()}`),
);

mount('#app', section({ provide: Locale.provide('cs') }, panel), p(() => Locale.use()));
```

The first paragraph reads `Locale: cs`, and the console shows `mounted with cs`. The last paragraph has no provider above it and shows the fallback, `en`.

> **Note.** A reactive function usually runs for the first time before its element is in the tree. Then `use()` finds no provider and returns the fallback or `undefined`. The function runs again once the library puts the element into the document, as `mount` does. A plain `append` may not, see [Mounting](components.md#mounting).

<a id="reactive-values"></a>
## Reactive values

The provided value itself is fixed. To make a context reactive, provide a **signal**, as the first example does. The functions that read the signal run again when it changes.

<a id="next-step"></a>
## Next step

Open the [lighting plot](https://ecmact.dev/examples#gels), where nested zones of a stage each put a gel in front of their lamps, or read [Themes](styled.md#themes), which are built on context.
