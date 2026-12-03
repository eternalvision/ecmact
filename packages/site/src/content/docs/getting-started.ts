import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Install, scaffold and write the first elements. */
export const page: DocPage = {
  slug: 'getting-started',
  title: 'Getting started',
  summary:
    'Scaffold a project, change its welcome page, run its checks and put your first reactive elements on a page.',
  group: 'Start',
  blocks: [
    p(
      'In a few minutes you will create a project, open its welcome page in the browser, change two lines and see the page follow, and run the checks that come with the project.',
    ),
    p(
      'ECMact is a small library for reactive interfaces on the DOM. You build the page from function calls that return real DOM elements, and signals keep those elements up to date. There is no virtual DOM, no template language and no build step that the library depends on.',
    ),
    h2('Create a project'),
    p(
      'The fastest way is the scaffolder. It writes a Vite and TypeScript project with Prettier and ESLint configured, a test, and a small welcome page. It needs Node.js 20.19 or newer. Run it where the new directory should appear, then start the dev server.',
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
      'The scaffolder asks for the template and, for an app, whether to add Tailwind CSS. To skip the questions add `-- --yes`, which takes the defaults: the app template and no Tailwind. Open the address that Vite prints, usually `http://localhost:5173`. The page shows the ECMact mark, the heading **Your app is running.**, the hint **Edit src/app.ts and save to see your changes.**, a panel titled `src/components/counter.ts` with a button that reads `count is 0`, four links (Documentation, Examples, Widgets and GitHub) and a line of commands.',
    ),
    p(
      'Now change the page. Keep the dev server running, open `src/app.ts` and change the text of the heading:',
    ),
    code(
      'ts',
      `
      Logo(),
      h1('Hello from my app.'),
      p({ class: 'hint' }, 'Edit ', code('src/app.ts'), ' and save to see your changes.'),
`,
      'src/app.ts, excerpt',
    ),
    p(
      'Save the file: the heading on the page reads **Hello from my app.** Then open `src/components/counter.ts` and change the label of the button. The label is a function that reads a signal, so the button follows the count:',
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
      'Save it, click the button twice and the page shows `clicked 2 times`. Only the text of the button is rewritten on a click.',
    ),
    p('The project has a test of that counter, so `npm test` now fails and says what it expected:'),
    code(
      'text',
      `
AssertionError: expected 'clicked 0 times' to be 'count is 0'
`,
      'npm test',
    ),
    p(
      'Change the two expected texts in the test to match the new label, then run all the checks of the project at once: `npm run check` runs the type check, ESLint, the formatting check and the tests, and ends green.',
    ),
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
      'The scaffolder has two templates: an **app** (the default) and a **widget**, a custom element that you can embed into any page. The widget template shows a `<price-widget>` twice on its dev page, and `npm run build` also writes the script that embeds it to `dist/widget/price-widget.js`. See [Widgets](/docs/widgets) for the contract of a widget.',
    ),
    code('bash', 'npm create ecmact@latest my-widget -- --template widget', 'terminal'),
    p(
      'The same works with `pnpm create ecmact`, `yarn create ecmact` and `bun create ecmact`. What the generated project contains is described in [Tooling and testing](/docs/tooling#what-the-generated-project-has).',
    ),
    h2('Add it to an existing project'),
    p(
      'Install the package in a project that has a bundler, and make sure the page has an element to mount into, as the starter has in `index.html`:',
    ),
    code('bash', 'npm install ecmact', 'terminal'),
    code('html', '<div id="app"></div>', 'index.html, excerpt'),
    p(
      'The package ships ES and CommonJS builds and its own type declarations. It has no runtime dependencies and is marked `sideEffects: false`, so what you do not import is not bundled.',
    ),
    h2('Your first elements'),
    p(
      'Put this in `src/main.ts`, in the existing project or in the starter in place of its content. The page shows a heading and a button, and each click rewrites the text of the button.',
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
  button({ onclick: () => count.value++ }, () => \`Clicked \${count.value} times\`),
);
`,
      'src/main.ts',
    ),
    ul(
      '`tags.button(...)` returns a real `<button>`. The first argument is the props when it is a plain object. Everything after it is children.',
      'A child that is a function is rendered again when a signal it read changes. Here only the text of the button is rewritten on a click.',
      '`mount` puts the elements into the page, into the element that the selector finds.',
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
    callout(
      'tip',
      'Every example in these docs that has a **Run** panel is live ECMact code. Open the [examples](/examples) to try them all.',
    ),
    h2('Requirements'),
    ul(
      'Any evergreen browser. Components and widgets use Custom Elements v1 and Shadow DOM, and styled components use native CSS nesting. No polyfills are included.',
      'In CI the library tests run in Chromium, Firefox and WebKit through Playwright, headless. The engine versions are those that come with the pinned Playwright version. Only those versions are tested: older versions, including the CSS nesting minimums of the Styled components section, are not checked by these tests.',
      'Node.js 20.19 or newer for the scaffolder (the `engines` field of `create-ecmact`).',
      'TypeScript is optional, but the types are the best documentation: props, attributes and events are typed per tag.',
    ),
    h2('Stability'),
    p(
      'Version 3.0 is the baseline. Within 3.x nothing that these docs describe is removed or changes its behaviour: code written for 3.0 keeps working on every later 3.x release. New features come in minor versions and fixes in patch versions.',
    ),
    h2('Next step'),
    p(
      'Build the page out of elements in [Elements and components](/docs/components), then make it react in [Signals](/docs/signals). To see more finished code, open the [examples](/examples).',
    ),
  ],
};
