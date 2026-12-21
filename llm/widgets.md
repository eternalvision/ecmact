# Embedding as a widget

> Ship an interface as a custom element that any page loads with one script tag, configures with attributes and hears through events.

`defineWidget` registers a custom element that renders ECMact elements. The page that embeds it needs no framework and no build step: a script tag and the element are enough.

The [widget demo](https://eternalvision.github.io/ecmact/widget/) runs `<price-widget>`. A [page with its own fonts and colors](https://eternalvision.github.io/ecmact/widget/embed.html) loads the built script with one tag and keeps them. In the [Seed packet](https://ecmact.dev/examples#seedpacket) example, the controls beside one widget change its attributes, and the page listens to its event.

Put this complete file in `src/widget.ts`. It defines `<price-widget>` with three attributes, a stylesheet for its shadow root and an `add` event:

```ts title="src/widget.ts"
import { defineWidget, signal, tags } from 'ecmact';

const { button, input } = tags;

defineWidget(
  'price-widget',
  ({ props, emit }) => {
    const quantity = signal(1);
    const total = () => props.price * quantity.value;
    return [
      input({ type: 'number', min: 1, bind: quantity }),
      button(
        { disabled: () => props.soldOut, onclick: () => emit('add', { total: total() }) },
        () => `Add ${props.label} for ${total()}`,
      ),
    ];
  },
  {
    attributes: { price: 0, label: 'Product', soldOut: false },
    css: `
      :host { display: inline-flex; gap: 8px; }
      button { font: inherit; background: var(--widget-accent, #1665e0); color: white; }
    `,
  },
);
```

A page that embeds the widget loads the script, writes the element with its attributes and listens to `add`:

```html title="the page that embeds it"
<script src="https://example.com/price-widget.js"></script>
<price-widget price="49" label="Pro plan"></price-widget>

<script>
  document.addEventListener('add', (event) => console.log(event.detail.total));
</script>
```

The page shows a number input and the button `Add Pro plan for 49`. A click on the button logs `49` in the console.

<a id="the-contract"></a>
## The contract

`defineWidget(name, render, options)`: `render` receives the context `{ host, props, emit }`, and `options` takes `attributes`, `css` and `shadow`.

| Part | Description |
| --- | --- |
| `host` | The custom element itself, the host of the widget. |
| `props` | The attributes as plain properties, read without `.value`. A reactive function that reads one runs again when the attribute changes. |
| `emit(type, detail?)` | Dispatches a `CustomEvent` that bubbles, crosses the shadow boundary and can be cancelled. Returns `false` if a listener called `preventDefault`. |
| `attributes` | The attributes the widget reads, as an object of defaults. |
| `css` | The stylesheet of the shadow root of the widget. |
| `shadow` | Whether to render into a Shadow DOM. Defaults to `true`. With `false` the widget renders into the light DOM and `css` is ignored. |

<a id="attributes"></a>
### Attributes

A widget reads each listed attribute in the type of its default:

| Default | How the attribute is read |
| --- | --- |
| A number | Read with `Number`, so `price="49"` is `49`. Text that is not a number gives `NaN`. |
| A boolean | `true` while the attribute is present. The value `"false"` gives `false`. |
| A string | The text as it is. |

- While the attribute is absent, the prop is the default.
- A camelCase key stands for the attribute in kebab-case: `soldOut` is `sold-out`.
- `setAttribute` on the page updates the prop, and the reactive functions that read it run again.
- Attributes that are not listed are ignored.

<a id="how-a-widget-behaves"></a>
### How a widget behaves

- `render` returns anything a child can be: an element, a list or text. The elements inside are plain `tags` elements, styled by `css`.
- `render` runs when the element is put into a page.
- An `effect` or a [resource](data.md) created in `render` stops when the element is taken out. If the element is put back, `render` runs again from a clean state.
- A widget that is only moved keeps its content.
- **Results come out as events.** A listener on the host, on `document` or on any element between them hears an event.
- **The look is set from outside with CSS custom properties.** They inherit into a Shadow DOM, so `price-widget { --widget-accent: red }` recolors the button of the example.
- In a Shadow DOM, the rules of the page do not match elements of the widget, and the rules of the widget do not match elements of the page, except `:host`, which matches the widget element. Inherited properties such as `color` and `font-family` still cross the boundary.
- [Shared stylesheets](styling.md) from `configure({ styles })` apply inside a widget too, and [styled components](styled.md) put their rules into its shadow root.
- Each instance has its own state.
- A name can be defined once: defining it twice throws an error. A script that can be loaded twice should check `customElements.get(name)` first, as the gallery script does.

<a id="building-the-script"></a>
## Building the script

The embedding page needs one script file. Put this complete file in `vite.widget.config.ts`, next to `package.json`:

```ts title="vite.widget.config.ts"
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist/widget',
    lib: {
      entry: 'src/widget.ts',
      formats: ['iife'],
      name: 'PriceWidget',
      fileName: () => 'price-widget.js',
    },
  },
});
```

Run `npx vite build --config vite.widget.config.ts`. Vite builds `src/widget.ts` and writes `dist/widget/price-widget.js`, a single script to upload anywhere and load with a script tag.

The widget template creates a project with all of this in place:

```bash
npm create ecmact@latest my-widget -- --template widget
```

The project has:

- A working `<price-widget>` with the attributes `price`, `currency` and `label`. It fires `add` with `{ quantity, total }`.
- A demo page and tests.
- The IIFE build, `npm run build:widget`.
- The same Prettier and ESLint configuration as the app template.

> **Warning.** Treat third-party widget scripts as code that runs with the host page's privileges. Shadow DOM isolates markup and styling; it is not a security sandbox.

<a id="next-step"></a>
## Next step

[Tooling and testing](tooling.md#create-ecmact) covers the widget template and the tests of a widget. [Security](security.md) explains what the embedding page has to trust. The [gallery](https://ecmact.dev/widgets) embeds twenty-two widgets into seven unrelated sites with hostile stylesheets and lists their attributes, events and custom properties, for example [row-counter](https://ecmact.dev/widgets#row-counter).
