import { code, h2, ol, p, table, ul } from '@site/content/builders';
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
      'The examples titled `src/main.ts` are whole files for a project made as in [Getting started](/docs/getting-started). Replace the file with the example, add the CSS where an example says so, and save: the page shows the result.',
    ),
    p(
      'An element made with `tags` is an ordinary element of the page, so the CSS of the page styles it.',
    ),
    h2('The style prop'),
    p(
      '`style` takes an object with camelCase keys. A number is a length in pixels, so `{ width: 240 }` is `240px`. Properties that take plain numbers, such as `opacity`, `zIndex`, `flex`, `flexGrow`, `lineHeight`, `fontWeight`, `order` and `aspectRatio`, keep the number as it is. `false`, `null` and `undefined` remove a property. A custom property such as `"--gap"` works as a key too, and a number there stays a plain number.',
    ),
    p(
      'Each value may be a signal or a function, and then only that property is rewritten. The whole object may be a signal or a function too.',
    ),
    p('A slider that sets the width of a box, with the height at half of it:'),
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
      'When the slider moves, the teal box changes its width, and its height stays half of the width. Only those two properties are written again.',
    ),
    h2('The class prop'),
    p(
      '`class` takes text, a list, or an object whose keys are class names and whose values switch them on. Empty items of a list are left out. Signals and functions may stand anywhere in it.',
    ),
    p(
      'Four rows whose classes are given as text, as a list, as an object of switches and by a function:',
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
      {
        class: ['todo', { done }],
        onclick: () => (done.value = !done.value),
      },
      'An object of switches inside a list',
    ),
    li(
      { class: () => (done.value ? 'todo done' : 'todo') },
      'A function',
    ),
  ),
);
`,
      'src/main.ts',
    ),
    p('Add the rules to the end of `src/styles.css`:'),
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
    ol(
      'Save both files. The second row is crimson, because its list gives it the class `urgent`.',
      'Click the third row. It and the fourth row are crossed out together, because both read the signal `done`.',
    ),
    h2('The css of a component'),
    p(
      'A component made with `em` keeps its children in a shadow root: the CSS of the page does not reach inside, and the styles of the component do not leak out. The `css` prop is the stylesheet of that shadow root. Its selectors match the children directly, and `:host` is the component itself. The prop may be a signal or a function.',
    ),
    p(
      'The stylesheet is a constructable stylesheet where the browser has them and a `<style>` element otherwise.',
    ),
    p('A toolbar with two buttons and a stylesheet of its own:'),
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
      'The two buttons get their padding, color and rounded corners from the `css` of the toolbar. A `button` rule in the CSS of the page does not change them.',
    ),
    h2('Shared stylesheets'),
    p('Styles that every component needs, such as a reset, go into `configure({ styles })`.'),
    ul(
      'Each string becomes a stylesheet of its own, and the shadow roots of all components and [widgets](/docs/widgets) share it.',
      'A `CSSStyleSheet` object is shared as it is.',
      'A new `styles` list replaces the one set before.',
    ),
    p('The starter does this in `src/setup.ts`, with `src/reset.css`:'),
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
      'CSS custom properties inherit into a shadow root, so they theme a component from outside. The component reads `var(--accent, #1665e0)`, and the page sets `--accent` on any ancestor. [Widgets](/docs/widgets) are themed this way.',
    ),
    p('A badge whose background comes from `--accent`:'),
    code(
      'ts',
      `
import './styles.css';
import { em, mount, tags } from 'ecmact';

const badge = em.Badge(
  {
    css: \`
      span {
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--accent, #1665e0);
        color: white;
      }
    \`,
  },
  tags.span('New'),
);

mount('#app', badge);
`,
      'src/main.ts',
    ),
    ol(
      'Save the file. The badge is blue, the fallback in `var(--accent, #1665e0)`.',
      'Add `#app { --accent: tomato; }` to `src/styles.css`. The badge turns tomato, although its own stylesheet never mentions that color.',
    ),
    h2('Tailwind CSS'),
    p(
      'Elements made with `tags` in the page take Tailwind utilities as any other markup does. Inside a shadow root the utilities do nothing, because the CSS of the page does not reach there. Components get them in one of two ways:',
    ),
    ul(
      '**Light DOM.** Create components with `shadow: false`, or call `configure({ shadow: false })`, and load Tailwind in the page as usual.',
      '**Shared stylesheet.** Build Tailwind to a CSS file and pass it as a shared stylesheet. Utilities, theme values and variants then work inside every shadow root.',
    ),
    p(
      'A component whose button takes Tailwind utilities from a shared stylesheet built to `src/tailwind.out.css`:',
    ),
    code(
      'ts',
      `
import { configure, em, mount, tags } from 'ecmact';
import tailwind from './tailwind.out.css?inline';

const { button } = tags;

configure({ styles: [tailwind] });

const actions = em.Actions(
  button(
    { class: 'rounded-lg bg-red-500 px-4 py-2 text-white md:px-8' },
    'Delete',
  ),
);

mount('#app', actions);
`,
      'src/main.ts, excerpt',
    ),
    p(
      'Tailwind 4 registers custom properties with `@property`, which browsers honor only in the document. ECMact copies the `@property` rules of a shared stylesheet into the document once, in a `<style data-ecmact="properties">` element in `document.head`. That makes `border`, `shadow-*`, `ring-*` and transforms work.',
    ),
    p(
      'A project made with `npm create ecmact@latest my-app -- --tailwind` already uses the second way: its `src/setup.ts` shares `src/tailwind.css`, which `@tailwindcss/vite` builds, with every shadow root.',
    ),
    h2('Light DOM'),
    p('`shadow: false` renders the children into the component itself.'),
    ul(
      'The CSS of the page applies, and labels and ids work across components.',
      'The hooks still run.',
      'The `css` prop is ignored without a shadow root, with a warning.',
      'The choice is made when the component is created and cannot be changed afterwards.',
    ),
    p('Two notices, with `shadow: false` as the default and `shadow: true` on the second:'),
    code(
      'ts',
      `
import { configure, em, mount, tags } from 'ecmact';

const { p } = tags;

configure({ shadow: false });

const plain = em.Notice(p('Styled by the page'));
const isolated = em.Notice(
  { shadow: true, css: 'p { color: teal; }' },
  p('Styled by itself'),
);

mount('#app', plain, isolated);
`,
      'src/main.ts',
    ),
    p(
      'The first notice takes the CSS of the page, and the second keeps its shadow root and its own teal text.',
    ),
    h2('Global configuration'),
    p(
      '`configure(options)` sets application-wide defaults. Options are merged between calls, so a call changes only the options it names.',
    ),
    p('An excerpt that sets three options, placed where the app starts:'),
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
        'The prefix of the element of a component with a one-word name, see [Elements and components](/docs/components#components).',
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
      'Configuration is read when an element is created. `shadow`, `prefix` and `styles` do not update what already exists, so call `configure` before the first component is created. `onError` and `warnings` are read each time an error or a warning happens. There is no configuration file: ECMact has no build step of its own that could read one.',
    ),
    h2('Next step'),
    p(
      'Continue with [Styled components](/docs/styled) to write CSS in tagged templates, with themes and animations.',
    ),
  ],
};
