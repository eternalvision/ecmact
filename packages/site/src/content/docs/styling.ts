import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Inline styles, classes, scoped stylesheets, shared stylesheets and Tailwind CSS. */
export const page: DocPage = {
  slug: 'styling',
  title: 'Styling',
  summary:
    'Style elements from signals with the style and class props, give a component its own stylesheet and use Tailwind CSS inside shadow roots.',
  group: 'Core',
  blocks: [
    p(
      'You will style an element from signals with the `style` and `class` props, give a component a stylesheet of its own and make Tailwind utilities work inside shadow roots. The examples are whole files of a project made as in [Getting started](/docs/getting-started): replace `src/main.ts` with the example, add the CSS where an example says so, save, and the page shows the result.',
    ),
    p(
      'An element made with `tags` is an ordinary element of the page, so the CSS of the page styles it. On top of that there are the `style` and `class` props, a scoped stylesheet for every `em` component, and [styled components](/docs/styled).',
    ),
    h2('The style prop'),
    p(
      '`style` takes an object with camelCase keys. A number is a length in pixels, so `{ width: 240 }` is `240px`. Properties that take plain numbers, such as `opacity`, `zIndex`, `flex`, `flexGrow`, `lineHeight`, `fontWeight`, `order` and `aspectRatio`, keep the number as it is. `false`, `null` and `undefined` remove a property.',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { div, input } = tags;

const size = signal(120);

mount(
  '#app',
  input({ type: 'range', min: 40, max: 240, bind: size }),
  div({
    style: {
      width: size,
      height: () => size.value / 2,
      borderRadius: 12,
      opacity: 0.9,
      background: 'teal',
    },
  }),
);
`,
      'src/main.ts',
    ),
    p(
      'Drag the slider: the teal box changes its width, and its height stays half of the width. Only those two properties are written again.',
    ),
    p(
      'Each value may be a signal or a function, and then only that property is rewritten. The whole object may be a signal or a function too.',
    ),
    callout(
      'note',
      'A custom property such as `"--gap"` works as a key too, and a number stays a plain number there.',
    ),
    h2('The class prop'),
    p(
      '`class` takes text, a list, or an object whose keys are class names and whose values switch them on. Empty items of a list are left out. Signals and functions may stand anywhere in it.',
    ),
    code(
      'ts',
      `
import './styles.css';
import { mount, signal, tags } from 'ecmact';

const { li, ul } = tags;

const done = signal(false);
const urgent = true;

mount(
  '#app',
  ul(
    li({ class: 'todo' }, 'Plain text'),
    li({ class: ['todo', urgent && 'urgent'] }, 'A list'),
    li(
      { class: ['todo', { done }], onclick: () => (done.value = !done.value) },
      'An object of switches inside a list',
    ),
    li({ class: () => (done.value ? 'todo done' : 'todo') }, 'A function'),
  ),
);
`,
      'src/main.ts',
    ),
    p(
      'Add the rules to the end of `src/styles.css`. The page is not inside a shadow root, so its CSS applies. The second row turns crimson. Click the third row: it and the fourth row are crossed out together, because both read the same signal.',
    ),
    code(
      'css',
      `
.urgent {
  color: crimson;
}

.todo.done {
  text-decoration: line-through;
}
`,
      'src/styles.css, excerpt',
    ),
    h2('The css of a component'),
    p(
      'A component made with `em` keeps its children in a shadow root. The CSS of the page does not reach inside, and the styles of the component do not leak out. The `css` prop is the stylesheet of that shadow root: its selectors match the children directly, and `:host` is the component itself. It may be a signal or a function.',
    ),
    code(
      'ts',
      `
import { em, mount, tags } from 'ecmact';

const { button } = tags;

const toolbar = em.Toolbar(
  {
    css: \`
      :host { display: flex; gap: 8px; }
      button {
        padding: 8px 16px;
        border-radius: 10px;
        background: var(--accent, #1665e0);
        color: white;
      }
      button:hover { filter: brightness(1.1); }
    \`,
  },
  button('Save'),
  button('Cancel'),
);

mount('#app', toolbar);
`,
      'src/main.ts',
    ),
    p(
      'The two buttons get the padding, the colour and the rounded corners from the `css` of the toolbar, and a `button` rule in the CSS of the page does not change them. The stylesheet is a constructable stylesheet where the browser has them and a `<style>` element otherwise.',
    ),
    h2('Shared stylesheets'),
    p(
      'Styles that every component needs, such as a reset, go into `configure({ styles })`. Strings are turned into one sheet that the shadow roots of all components and [widgets](/docs/widgets) share. Sheets can also be `CSSStyleSheet` objects. Call `configure` before the first component is created. A new `styles` list replaces the one set before. The starter does this in `src/setup.ts`, with `src/reset.css`.',
    ),
    code(
      'ts',
      `
import { configure } from 'ecmact';
import reset from './reset.css?inline';

configure({ styles: [reset] });
`,
      'src/setup.ts, excerpt',
    ),
    h2('Custom properties cross the boundary'),
    p(
      'CSS custom properties inherit into a shadow root. That makes them the theming mechanism: a component reads `var(--accent, #1665e0)` and the page sets `--accent` on any ancestor. This is how [widgets](/docs/widgets) are themed from outside.',
    ),
    code(
      'ts',
      `
import './styles.css';
import { em, mount, tags } from 'ecmact';

const badge = em.Badge(
  {
    css: 'span { padding: 4px 10px; border-radius: 999px; background: var(--accent, #1665e0); color: white; }',
  },
  tags.span('New'),
);

mount('#app', badge);
`,
      'src/main.ts',
    ),
    p(
      'The badge is blue. Add `#app { --accent: tomato; }` to `src/styles.css` and it turns tomato, although its own stylesheet never mentions that colour.',
    ),
    h2('Tailwind CSS'),
    p(
      'Elements made with `tags` in the page take Tailwind utilities as any other markup does. Inside a shadow root the utilities do nothing, because the CSS of the page does not reach there. There are two ways to use them in components. A project made with `npm create ecmact@latest my-app -- --tailwind` already has the second one: its `src/setup.ts` shares `src/tailwind.css`, which `@tailwindcss/vite` builds, with every shadow root.',
    ),
    ul(
      '**Light DOM.** Create components with `shadow: false`, or call `configure({ shadow: false })`, and load Tailwind in the page as usual.',
      '**Shared stylesheet.** Build Tailwind to a CSS file (the excerpt below calls it `src/tailwind.out.css`) and pass it as a shared stylesheet. Utilities, theme values and variants then work inside every shadow root.',
    ),
    code(
      'ts',
      `
import { configure, em, mount, tags } from 'ecmact';
import tailwind from './tailwind.out.css?inline';

const { button } = tags;

configure({ styles: [tailwind] });

const actions = em.Actions(
  button({ class: 'rounded-lg bg-red-500 px-4 py-2 text-white md:px-8' }, 'Delete'),
);

mount('#app', actions);
`,
      'src/main.ts, excerpt',
    ),
    callout(
      'note',
      'Tailwind 4 registers custom properties with `@property`, which browsers only honor in the document. ECMact copies the `@property` rules of a shared stylesheet into the document once, in a `<style data-ecmact="properties">` element in `document.head`, so `border`, `shadow-*`, `ring-*` and transforms work.',
    ),
    h2('Light DOM'),
    p(
      '`shadow: false` renders the children into the component itself. The CSS of the page applies, and labels and ids work across components. The hooks still run. The `css` prop is ignored without a shadow root, with a warning. The choice is made when the component is created and cannot be changed afterwards.',
    ),
    code(
      'ts',
      `
import { configure, em, mount, tags } from 'ecmact';

const { p } = tags;

configure({ shadow: false });

const plain = em.Notice(p('Styled by the page'));
const isolated = em.Notice({ shadow: true, css: 'p { color: teal; }' }, p('Styled by itself'));

mount('#app', plain, isolated);
`,
      'src/main.ts',
    ),
    p(
      'The first notice takes the CSS of the page, and the second one keeps a shadow root and its own teal text.',
    ),
    h2('Global configuration'),
    p(
      '`configure(options)` sets application-wide defaults. Options are merged between calls, so a call changes only the options it names. This excerpt sets three of them: put it where the app starts, before the first component is created.',
    ),
    code(
      'ts',
      `
import { configure } from 'ecmact';
import reset from './reset.css?inline';

configure({
  prefix: 'my',
  styles: [reset],
  onError: (error, info) => console.error(info.phase, error),
});
`,
      'src/setup.ts, excerpt',
    ),
    table(
      ['Option', 'Type', 'Default', 'Description'],
      [
        '`shadow`',
        '`boolean`',
        '`true`',
        'Whether components render into a shadow root. The `shadow` prop of a component wins.',
      ],
      [
        '`prefix`',
        '`string`',
        "`'em'`",
        'The prefix of the element of a component whose name is one word, see [Elements and components](/docs/components#components).',
      ],
      [
        '`styles`',
        '`(string | CSSStyleSheet)[]`',
        '`[]`',
        'Shared stylesheets adopted by every shadow root of a component or a widget, see [Shared stylesheets](/docs/styling#shared-stylesheets).',
      ],
      [
        '`warnings`',
        '`boolean`',
        '`true`',
        'Development warnings in the console, see [Lifecycle and errors](/docs/lifecycle#warnings).',
      ],
      [
        '`onError`',
        '`(error, info) => void`',
        '-',
        'The error handler used where no `error` prop applies, see [Lifecycle and errors](/docs/lifecycle#handling-errors).',
      ],
    ),
    p(
      'Configuration is read when an element is created. `shadow`, `prefix` and `styles` do not update what already exists, so call `configure` first; `onError` and `warnings` are read each time an error or a warning happens. There is no configuration file: ECMact has no build step of its own, so a file would have nothing to read it.',
    ),
    h2('Next step'),
    p(
      'Write CSS in tagged templates, with themes and animations, in [Styled components](/docs/styled), or theme a custom element from outside through custom properties in [Widgets](/docs/widgets).',
    ),
  ],
};
