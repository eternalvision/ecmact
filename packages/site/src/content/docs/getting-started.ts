import { code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Install, scaffold and write the first elements. */
export const page: DocPage = {
  slug: 'getting-started',
  title: 'Getting started',
  summary:
    'Create a project, change its welcome page, run its checks and write your first reactive elements.',
  group: 'Start',
  blocks: [
    p(
      'ECMact is a small library for reactive interfaces on the DOM. A page is built from function calls that return real DOM elements, and signals keep those elements up to date. There is no virtual DOM, no template language and no build step that the library depends on.',
    ),
    h2('Create a project'),
    p(
      'The scaffolder writes a Vite and TypeScript project with Prettier and ESLint configured, a test and a small welcome page. It needs Node.js 20.19 or newer, and the project it writes needs Node.js 22.12 or newer. Run it where the new directory should appear, then start the dev server:',
    ),
    code(
      'bash',
      `
npm create ecmact@latest my-app
cd my-app
npm install
npm run dev
`,
      'terminal',
    ),
    p(
      'The scaffolder asks for the template and, for an app, whether to add Tailwind CSS. Add `-- --yes` to skip the questions and take the defaults: the app template and no Tailwind.',
    ),
    p('Open the address that Vite prints, usually `http://localhost:5173`. The page shows:'),
    ul(
      'the ECMact mark',
      'the heading **Your app is running.**',
      'the hint **Edit src/app.ts and save to see your changes.**',
      'a panel titled `src/components/counter.ts` with a button that reads `count is 0`',
      'four links: Documentation, Examples, Widgets and GitHub',
      'a line of commands',
    ),
    p('Keep the dev server running, open `src/app.ts` and change the heading text:'),
    code(
      'ts',
      `
      Logo(),
      h1('Hello from my app.'),
      p(
        { class: 'hint' },
        'Edit ',
        code('src/app.ts'),
        ' and save to see your changes.',
      ),
`,
      'src/app.ts, excerpt',
    ),
    p(
      'Save the file, and the heading on the page reads **Hello from my app.** Next, open `src/components/counter.ts` and change the button label. The label is a function that reads a signal, so it changes with the count:',
    ),
    code(
      'ts',
      `
    tags.button(
      { type: 'button', onclick: () => count.value++ },
      () => \`clicked \${count.value} times\`,
    ),
`,
      'src/components/counter.ts, excerpt',
    ),
    p(
      'Save and click the button twice: it reads `clicked 2 times`. A click rewrites only the button text.',
    ),
    p(
      'The project has a test for this counter, so `npm test` now fails and says what it expected:',
    ),
    code(
      'text',
      `
AssertionError: expected 'clicked 0 times' to be 'count is 0'
`,
      'npm test',
    ),
    p('Change the two expected texts in the test to the new label:'),
    code(
      'ts',
      `
    expect(button?.textContent).toBe('clicked 0 times');
    button?.click();
    button?.click();
    expect(button?.textContent).toBe('clicked 2 times');
`,
      'src/components/counter.test.ts, excerpt',
    ),
    p(
      'Then run every check of the project at once: `npm run check` runs the type check, ESLint, the formatting check and the tests, and ends green.',
    ),
    p(
      'The scaffolder has two templates: **app** (the default) and **widget**, a custom element that any page can embed. The widget template shows a `<price-widget>` twice on its dev page, and its `npm run build` also writes the embed script to `dist/widget/price-widget.js`. The contract of a widget is described in [Widgets](/docs/widgets). To start from the widget template:',
    ),
    code('bash', 'npm create ecmact@latest my-widget -- --template widget', 'terminal'),
    p(
      '`pnpm create ecmact`, `yarn create ecmact` and `bun create ecmact` work the same way. [Tooling and testing](/docs/tooling) names the checked versions of every package manager and lists what the generated project contains.',
    ),
    h2('Add it to an existing project'),
    p('Install the package in a project that has a bundler:'),
    code('bash', 'npm install ecmact', 'terminal'),
    p('The page needs an element to mount into, like the one in the `index.html` of the starter:'),
    code('html', '<div id="app"></div>', 'index.html, excerpt'),
    p(
      'The package ships ES and CommonJS builds and its own type declarations. It has no runtime dependencies and is marked `sideEffects: false`, so a bundler leaves out what you do not import.',
    ),
    h2('Your first elements'),
    p(
      'Put this file in `src/main.ts`: in an existing project, or in the starter in place of its content. The page shows a heading and a button that counts its clicks:',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { button, h1 } = tags;

const count = signal(0);

mount(
  '#app',
  h1('Hello, ECMact'),
  button(
    { onclick: () => count.value++ },
    () => \`Clicked \${count.value} times\`,
  ),
);
`,
      'src/main.ts',
      { play: true },
    ),
    ul(
      '`tags.button(...)` returns a real `<button>`. A plain object as the first argument is the props. Every argument after it is a child.',
      'A child that is a function runs again when a signal it read changes. That is how the button text counts the clicks.',
      '`mount` appends the elements to the element that the selector finds.',
    ),
    h2('What you get'),
    table(
      ['Capability', 'Where to read'],
      [
        'Elements, props, children, events, lists and components',
        '[Elements and components](/docs/components)',
      ],
      ['Signals, computed values and effects', '[Signals](/docs/signals)'],
      ['Inline styles, classes, scoped stylesheets and Tailwind CSS', '[Styling](/docs/styling)'],
      ['CSS in tagged templates with themes and animations', '[Styled components](/docs/styled)'],
      ['Lifecycle hooks and error handling', '[Lifecycle](/docs/lifecycle)'],
      ['Values handed down the tree', '[Context](/docs/context)'],
      ['Two-way binding and fields inside a Shadow DOM', '[Forms](/docs/forms)'],
      ['A router with nested routes and guards', '[Routing](/docs/routing)'],
      ['A store with persistence and DevTools', '[State management](/docs/state)'],
      ['An HTTP client with interceptors and retries', '[HTTP client](/docs/http)'],
      ['Async data with loading and error states', '[Data fetching](/docs/data)'],
      ['Custom elements for embedding in other sites', '[Widgets](/docs/widgets)'],
    ),
    p('The widgets of the [gallery](/widgets) are built with ECMact and run live.'),
    h2('Requirements'),
    ul(
      'The floor of 3.x is the set of Baseline widely available features at the release of 3.0.0, and the library itself calls nothing above it. Newer features, such as scoped custom element registries and Trusted Types, are used only where the browser has them, so the minimum browser does not rise within 3.x. No polyfills are included.',
      'Components and widgets use Custom Elements v1 and Shadow DOM. Styled components use native CSS nesting: Chrome 120, Safari 17.2, Firefox 117 and newer.',
      'Attributes that you write yourself have minimums of their own, listed in [Invoker attributes and `closedby`](/docs/limitations#invoker-attributes-and-closedby). ECMact adds no check and no fallback for them.',
      'The published code is unminified ES and CommonJS. It is not transpiled below the default build target of Vite (Baseline widely available), so it uses modern syntax such as class fields and private `#fields`. `css`, shared styles and styled components use constructable stylesheets where the browser has them, with a `<style>` element as the fallback.',
      'In CI the library tests run headless in Chromium, Firefox and WebKit through Playwright. The engine versions come with the pinned Playwright version: Chromium, Firefox and WebKit on `ubuntu-latest`, and WebKit also on `macos-latest` in a job that does not block a merge. Only those versions are tested. Older versions, including the CSS nesting minimums above, other browsers and mobile devices are not.',
      'The WebKit of Playwright is built from recent WebKit sources, often ahead of the Safari that users have, and is not the Safari application.',
      'Node.js 20.19 or newer for the scaffolder (the `engines` field of `create-ecmact`), and Node.js 22.12 or newer for the generated project (Vitest 5).',
      'TypeScript is optional. Props, attributes and events are typed per tag, so the types also serve as documentation.',
    ),
    h2('Stability'),
    p(
      'Version 3.0 is the baseline. Within 3.x nothing that these docs describe is removed or changes its behavior: code written for 3.0 keeps working on every later 3.x release. New features come in minor versions, fixes in patch versions.',
    ),
    h2('Migrating from 2.x'),
    p(
      '3.0 changes how elements are written. In 2.x every tag was a custom element that rendered one inner element from its props, and updates went through `setState`. In 3.0 `tags` returns the element itself, children are arguments, and whatever changes reads a signal. With your code open, replace each form on the left with the one on the right:',
    ),
    table(
      ['2.x', '3.0'],
      ["`tags.p({ content: 'x' })`", "`tags.p('x')`"],
      ['`tags.div({ children: [a, b] })`', '`tags.div(a, b)`'],
      ["`em.X({ tag: 'ul', shadow: false, children })`", '`tags.ul(...children)`'],
      ['`content: computed(() => ...)`', 'a child `() => ...`'],
      [
        '`component.element`, `shadowRoot.firstElementChild`',
        'the element that the factory returned',
      ],
      [
        '`component.setState({ content })`, `component.props`',
        'write a signal that the child or the prop reads',
      ],
      [
        '`mounted: (el, c) => effect(() => c.setState({ children }))`',
        '`each(...)` or a function child',
      ],
      ['`key` on a component in `children`', '`each(items, render, { by })`'],
      ['`oninput: (e) => (s.value = e.target.value)`', '`bind: s`'],
      ['`beforeUpdate`, `updated`', 'removed: there are no updates of props'],
      ['`mounted: (element, component) => ...`', '`mounted: (host) => ...`'],
      [
        '`provide: [provide(Ctx, v)]`, `consume(Ctx, el)`',
        '`provide: Ctx.provide(v)`, `Ctx.use(el)` or `Ctx.use()`',
      ],
      ['`error: (error, { component })`', '`error: (error, { element })`'],
      ['`store.getState().inc()`', '`store.inc()`'],
      ['`store.select((s) => s.count)` in markup', '`() => store.count`'],
      [
        '`createStore(devtools(persist(combine(init, actions), p), d))`',
        '`createStore(init, actions, { persist: p, devtools: d })`',
      ],
      ['`user.data.value`, `user.loading.value`', '`user.data`, `user.loading`'],
      [
        '`resource(({ signal }) => api.get(u, { signal }).then((r) => r.data))`',
        '`api.resource(u)`',
      ],
      ['`(await api.get(u)).data`', '`await api.get(u).data` (the old form still works)'],
      [
        "`defineWidget(n, r, { attributes: ['price'] })`, `props.price.value`",
        '`{ attributes: { price: 0 } }`, `props.price`',
      ],
      ["`Button({ content: 'Save' })` (styled)", "`Button('Save')`"],
      ['`ThemeProvider({ theme, children: [x] })`', '`ThemeProvider({ theme }, x)`'],
      ["`router.link({ to, content: 'Home' })`", "`router.link({ to }, 'Home')`"],
      ["`style: { width: '240px' }`", '`style: { width: 240 }` (a string still works)'],
    ),
    p('Behavior to check after the rewrite:'),
    ul(
      '**`tags` has no host and no shadow root.** `tags.button(...)` is the `<button>`, not an `<em-button>` around it. Selectors, tests and `ref` code that looked for the host or its `shadowRoot` have to change, and the CSS of the page now styles these elements. Style isolation exists only inside an `em` component or a widget.',
      '**Element names of components changed.** In 2.x `em.UserCard` was `<em-usercard>`; now it is `<user-card>`, and only a name of one word gets the prefix.',
      '**The `css` of a component targets its children directly.** There is no inner `div` to select. `:host` is the component.',
      '**Props are applied once.** An element cannot be given new props. Reactive values are functions or signals.',
      '**A number in `style` is a length in pixels**, except for unitless properties and custom properties.',
      '**Effects and resources created in `mounted` stop on disconnect.** Code that kept them alive across a removal has to create them outside the hook.',
      '**A component outside the document ignores signals.** It catches up when it comes back. A plain element removed by hand keeps updating.',
      '**The top of the tree goes through `mount`.** Context lookups in reactive functions and styled components rely on it.',
      '**Styled components have no shadow root of their own.** Their rule goes into the document or into the shadow root around them, and the page can style them when they are not inside a component.',
      '**A widget renders again when it is put back into a page**, from a clean state. Its `attributes` are an object of defaults that also decides the type of each prop.',
      '**In a store, `get()` and the third argument see the values only.** Call another action through the store variable. Names that the store uses itself throw.',
      '**Errors of rendering are not passed to error handlers.** The phases are `event`, `mounted`, `cleanup` and `unmounted`.',
    ),
    h2('Next step'),
    p(
      'Build a page from elements in [Elements and components](/docs/components), then make it reactive in [Signals](/docs/signals).',
    ),
  ],
};
