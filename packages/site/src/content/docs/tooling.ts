import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The scaffolder, the starters, testing and the build. */
export const page: DocPage = {
  slug: 'tooling',
  title: 'Tooling and testing',
  summary:
    'Create a working project with the scaffolder, then test its components with Vitest, and build it with Vite.',
  group: 'Delivery',
  blocks: [
    p(
      'You create an ECMact project from the command line, run it, and write a test for a component. After the commands below, `npm run dev` serves the starter page and `npm test` runs the generated test, which passes.',
    ),
    h2('create-ecmact'),
    p(
      '`create-ecmact` writes a project that is ready to work in: Vite, TypeScript, Prettier and ESLint configured in detail, a Vitest test, and a small starter. It installs nothing and does not touch git: run the install yourself. It needs Node 20.19 or newer.',
    ),
    code(
      'bash',
      `
npm create ecmact@latest my-app
cd my-app
npm install
npm run dev
`,
    ),
    p(
      'Without `-y` it asks for the name of the directory, if you did not give one, then for the template (`app` or `widget`) and, for an app, whether to add Tailwind CSS. When it is done it prints the commands above for the package manager that started it. More forms:',
    ),
    code(
      'bash',
      `
npm create ecmact@latest my-app -- --tailwind
npm create ecmact@latest my-widget -- --template widget
npm create ecmact@latest . -- --yes
`,
    ),
    table(
      ['Option', 'Description'],
      ['`[directory]`', 'Where to create the project. `.` uses the current directory.'],
      ['`-t, --template`', '`app` (default) or `widget`.'],
      [
        '`--tailwind`, `--no-tailwind`',
        'Add Tailwind CSS as a shared stylesheet (app only: with `--template widget` it stops with an error).',
      ],
      [
        '`-y, --yes`',
        'Use the defaults and ask nothing: the app template, no Tailwind, in `my-ecmact-app` unless you name a directory.',
      ],
      [
        '`-f, --force`',
        'Write into a directory that is not empty. Without it the scaffolder stops.',
      ],
      ['`-h, --help`', 'Print the options.'],
    ),
    p(
      'Try the [app starter](https://eternalvision.github.io/ecmact/starter/) and the [widget starter](https://eternalvision.github.io/ecmact/widget/) in the browser.',
    ),
    h2('What the generated project has'),
    p(
      'In `package.json` of the app template (create-ecmact 0.5.0) you get these scripts, and the project is laid out as below. The widget template adds `build:widget` and its own files, see [Embedding as a widget](/docs/widgets#building-the-script).',
    ),
    ul(
      '**Scripts:** `dev`, `build` (`tsc && vite build`, to `dist/`), `preview`, `test` (`vitest run`), `typecheck`, `lint` and `lint:fix`, `format` and `format:check`, and `check`, which runs the type check, lint, format check and tests in one go.',
      '**Files:** `src/main.ts` imports the styles, calls `setup()` and mounts `App()` into `#app`; `src/setup.ts` calls `configure({ styles })` with a reset stylesheet that every component shares; `src/components/` holds a logo and a counter with its test.',
      '**Prettier** (`.prettierrc`: 100 columns, single quotes, trailing commas) with an `.editorconfig` and VS Code settings; **ESLint** with the strict, type-aware `typescript-eslint` rule sets plus rules for correctness, safety (no `innerHTML`) and style.',
      'The versions it pins are Vite 8, TypeScript 6, Vitest 5 with happy-dom 21, ESLint 10 and Prettier 3, and `ecmact` at the version of the scaffolder.',
      'It works with npm, pnpm, yarn and bun.',
    ),
    h2('Testing'),
    p(
      'A factory returns a real DOM element, so any DOM test environment works. happy-dom is fast and enough for most tests: create the element, put it into the page with `mount`, interact and assert. A project from `create-ecmact` already has this. In a project of your own, run `npm install -D vitest happy-dom`, put this complete file in `vite.config.ts`, and run `npx vitest run`.',
    ),
    code(
      'ts',
      `
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'happy-dom' },
});
`,
      'vite.config.ts',
    ),
    p(
      'Then write the component and its test. Run `npm test`: the test passes, because the button reads `count is 2` after two clicks.',
    ),
    code(
      'ts',
      `
import { signal, tags } from 'ecmact';

const { button } = tags;

export const Counter = () => {
  const count = signal(0);
  return button({ onclick: () => count.value++ }, () => \`count is \${count.value}\`);
};
`,
      'src/counter.ts',
    ),
    code(
      'ts',
      `
import { mount } from 'ecmact';
import { afterEach, expect, it } from 'vitest';
import { Counter } from './counter';

afterEach(() => document.body.replaceChildren());

it('counts clicks', () => {
  const counter = Counter();
  mount(document.body, counter);

  counter.click();
  counter.click();

  expect(counter.textContent).toBe('count is 2');
});
`,
      'src/counter.test.ts',
    ),
    ul(
      'Signals update the DOM synchronously, so there is nothing to wait for after a click or a write.',
      'The children of an `em` component are in its `shadowRoot`: `card.shadowRoot.querySelector("h2")`.',
      'Use `mount`, not `append`, so that context lookups and styled components find their place, see [Mounting](/docs/components).',
      "Test a widget through the page: `document.createElement('price-widget')`, `setAttribute`, `document.body.append(element)` and `element.shadowRoot`, as `src/widget.test.ts` of the widget template does.",
    ),
    callout(
      'note',
      'DOM emulators do not cover every browser behavior: focus, forms across the Shadow DOM and `ElementInternals` need a real browser. Reproduce such issues in Chromium, Firefox or Safari. The tests of ECMact itself run in Chromium, Firefox and WebKit through Playwright, headless, on `ubuntu-latest` (Chromium, Firefox) and `macos-latest` (WebKit) in CI. The engine versions are those of the pinned Playwright version.',
    ),
    h2('Build'),
    p(
      "Any bundler works because the library is plain ES modules. With Vite, nothing is needed beyond the defaults. The library is not transpiled below Vite's default target, so it uses modern syntax such as class fields and private `#fields`.",
    ),
    p(
      'In a project from `create-ecmact`, `npm run build` runs the type check and writes the app to `dist/`, and `npm run preview` serves it. A widget project also writes the embeddable script with `npm run build:widget`.',
    ),
    h2('Next step'),
    p(
      'Build a widget: [Embedding as a widget](/docs/widgets). Fill the starter with state and data: [State management](/docs/state) and [Data fetching](/docs/data). Learn how elements and components are put together: [Elements and components](/docs/components).',
    ),
  ],
};
