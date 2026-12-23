import { code, h2, p, table, ul } from '@site/content/builders';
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
      'The scaffolder needs Node 20.19 or newer, and the project it writes needs Node 22.12 or newer. The `template` job of CI scaffolds each project (app, app with Tailwind CSS, widget) and runs install, `check` and `build` on Node 22. Every package manager runs at its latest version and at the version listed here:',
    ),
    ul('`npm` 10.0.0', '`pnpm` 10.0.0', '`yarn` 1.22.0', '`yarn` 4.11.0', '`bun` 1.1.0'),
    p('Other versions are not checked. For Yarn 4, the latest version is the newest 4.x.'),
    h2('create-ecmact'),
    p(
      '`create-ecmact` writes a project that is ready to work in. It installs nothing and does not touch git, so run the install yourself:',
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
      '`npm run dev` serves the starter page, and `npm test` runs the generated test, which passes.',
    ),
    p(
      'Without `-y` the scaffolder asks for what the options did not give: the directory name, the template (`app` or `widget`) and, for an app, whether to add Tailwind CSS. When it is done, it prints `cd` to the directory (left out for `.`), the install command and `dev` for the package manager that started it.',
    ),
    p(
      'More forms: Tailwind CSS, the widget template, and the current directory without questions:',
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
      ['`[directory]`', 'The directory to create the project in. `.` is the current directory.'],
      ['`-t, --template`', 'The template: `app` (default) or `widget`.'],
      [
        '`--tailwind`, `--no-tailwind`',
        'Whether to add Tailwind CSS as a shared stylesheet. App only: `--tailwind` with `--template widget` stops with an error.',
      ],
      [
        '`-y, --yes`',
        'The defaults without questions: the app template, no Tailwind, in `my-ecmact-app` unless a directory is given.',
      ],
      [
        '`-f, --force`',
        'Permission to write into a directory that is not empty. Without it the scaffolder stops.',
      ],
      ['`-h, --help`', 'The usage text, printed instead of creating a project.'],
    ),
    p(
      'Both starters run in the browser: [app](https://starter.ecmact.dev/) and [widget](https://widget.ecmact.dev/).',
    ),
    h2('What the generated project has'),
    p('The app template of create-ecmact 0.5.1 has these scripts in `package.json`:'),
    table(
      ['Script', 'Description'],
      ['`dev`', 'Starts the Vite dev server.'],
      ['`build`', 'Runs `tsc && vite build` and writes the app to `dist/`.'],
      ['`preview`', 'Serves the built app.'],
      ['`test`', 'Runs `vitest run`.'],
      ['`typecheck`', 'Checks the types.'],
      ['`lint`, `lint:fix`', 'Checks the code with ESLint. `lint:fix` also fixes what it can.'],
      [
        '`format`, `format:check`',
        'Formats the code with Prettier. `format:check` only checks it.',
      ],
      ['`check`', 'Runs the type check, lint, the format check and the tests in one go.'],
    ),
    p('The files in `src`:'),
    ul(
      '`src/main.ts` imports the styles, calls `setup()` and mounts `App()` into `#app`.',
      '`src/setup.ts` calls `configure({ styles })` with a reset stylesheet that every component shares.',
      '`src/components/` holds a logo and a counter with its test.',
    ),
    p('The configuration:'),
    ul(
      'Prettier is configured in `.prettierrc`: 100 columns, single quotes and trailing commas. An `.editorconfig` and VS Code settings come with it.',
      'ESLint uses the strict, type-aware `typescript-eslint` rule sets, plus rules for correctness, safety (no `innerHTML`) and style.',
      'The pinned versions are Vite 8, TypeScript 6, Vitest 5 with happy-dom 21, ESLint 10 and Prettier 3. `ecmact` has the version the library had when the scaffolder was built.',
    ),
    p('The widget template adds `build:widget` and its own files.'),
    p(
      'Both templates also have an `AGENTS.md` that tells a coding agent how ECMact works and links the reference at [llms.txt](https://ecmact.dev/llms.txt), and a `CLAUDE.md` that points to it.',
    ),
    h2('Testing'),
    p(
      'A factory returns a real DOM element, so any DOM test environment works. happy-dom is fast and enough for most tests: create the element, put it into the page with `mount`, interact and assert.',
    ),
    p(
      'A project from `create-ecmact` has this set up. In another project, run `npm install -D vitest happy-dom` and put this complete file in `vite.config.ts`:',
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
    p('A component and its test:'),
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
    p(
      'Run `npx vitest run`, or `npm test` in a project from `create-ecmact`. The test passes: after two clicks the button reads `count is 2`.',
    ),
    ul(
      'Signals update the DOM synchronously, so there is nothing to wait for after a click or a write.',
      'The children of an `em` component are in its `shadowRoot`: `card.shadowRoot.querySelector("h2")`.',
      'Use `mount`, not `append`, so that context lookups and styled components find their place. See [Mounting](/docs/components).',
      "Test a widget through the page: `document.createElement('price-widget')`, `setAttribute`, `document.body.append(element)` and `element.shadowRoot`, as `src/widget.test.ts` of the widget template does.",
    ),
    p(
      'DOM emulators do not cover every browser behavior: focus, forms across the Shadow DOM and `ElementInternals` need a real browser. Reproduce such issues in Chromium, Firefox or Safari.',
    ),
    p(
      'The tests of ECMact itself run headless in Chromium, Firefox and WebKit through Playwright. In CI, Chromium, Firefox and WebKit run on `ubuntu-latest`, and WebKit also runs on `macos-latest` in a job that does not block a merge, with the engine versions of the pinned Playwright version.',
    ),
    p(
      'The tests of ECMact cover 100% of the library and of the site, and `npm test` fails below it.',
    ),
    h2('Build'),
    p(
      "Any bundler works, because the library is plain ES modules. Vite needs nothing beyond its defaults. The library is not transpiled below Vite's default target, so it uses modern syntax such as class fields and private `#fields`.",
    ),
    p(
      'In a widget project, `npm run build` also writes the embeddable script to `dist/widget/price-widget.js`, and `npm run build:widget` writes only that script.',
    ),
    h2('Documentation for agents'),
    p(
      'A coding agent can read these guides as Markdown. [llms.txt](https://ecmact.dev/llms.txt) is the index, with one line and a link for each guide, and [llms-full.txt](https://ecmact.dev/llms-full.txt) holds the guides, the examples and the type declarations in one file.',
    ),
    h2('Next step'),
    p(
      'Build the widget script and see what the widget template adds: [Embedding as a widget](/docs/widgets#building-the-script). Fill the starter with state and data: [State management](/docs/state) and [Data fetching](/docs/data).',
    ),
  ],
};
