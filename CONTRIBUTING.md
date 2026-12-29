# Contributing to ECMact

ECMact focuses on reactive interfaces and embeddable widgets built with native Web Components. Bug reports, documentation improvements and small, focused pull requests are welcome.

## Before you start

- Read the [documentation](https://ecmact.dev/docs) and the [limitations](https://ecmact.dev/docs/limitations).
- Search [existing issues](https://github.com/eternalvision/ecmact/issues) before opening a new one.
- For a new API or a breaking change, open a feature request describing the use case and alternatives before implementing it.
- Report potential vulnerabilities privately using the [security policy](SECURITY.md).

## Development

Use a POSIX shell (macOS, Linux or WSL; the scripts do not run in cmd.exe) and Node.js 22 from 22.22.2 or Node.js 24 from 24.15 (the range that `eslint-plugin-jsdoc` accepts); CI checks Node.js 22 and 24. Node.js 26 is not supported for the local test run: six tests of `create-ecmact` fail on it for a reason outside the code. Install from the repository root with `npm ci`, then install the browser engines once with `npm run browsers:install`. On Linux, if an engine cannot start because of missing system libraries, run `npx playwright install-deps`. This is an npm workspace: the root package is `ecmact`, and `packages/create-ecmact` contains the scaffolder and templates.

Before submitting a change, run the applicable checks (the scripts are listed below):

- `npm run format:check` for Markdown, configuration and source formatting.
- `npm run lint` and `npm run typecheck` for source changes.
- `npm test` for tests and coverage across the workspace. It runs the structure check, the happy-dom run, then the library tests in Chromium, Firefox and WebKit, then the other packages. It needs the engines from `npm run browsers:install`.
- `npm run build:all` for the library and scaffolder builds.
- `npm run test:template` after building when changing the scaffolder or templates.
- `npm run build && npm run test:consumer` when a file under `src/types` changes: it compiles the packed declarations as a consumer does, on the oldest and the newest supported TypeScript, and it is outside `npm test` because it needs the network.

### The `lib` pin

`tsconfig.json` pins `lib` to `ES2022` and `DOM`, so the type check refuses a built-in newer than ES2022 and the floor of 3.x cannot move by accident; a newer built-in may be used in `src` only behind a feature check with a fallback and a local type at the place of use, never by lifting the pin. The pin covers the language built-ins only, not the DOM: `DOM` types follow the installed TypeScript, and `tsconfig.node.json` (scripts and configuration files, with the Node types) lifts the pin on purpose.

### Scripts

| Script                     | Description                                                                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`            | Vite library build: ES, CJS and `.d.ts` into `dist/`                                                                                                |
| `npm run build:dev`        | The development build with the hook of the dev tools into `.dev-dist/` (not published yet)                                                          |
| `npm run test:hook`        | `build:dev`, then checks that no production file holds the hook (needs `npm run build:all`)                                                         |
| `npm run bench:hook`       | Both builds, then the time of creating and writing a signal in the development copy against the production one                                      |
| `npm run build:all`        | The library and every package in `packages/`                                                                                                        |
| `npm test`                 | Structure check, happy-dom, the three engines, then every package (needs the engines)                                                               |
| `npm run test:ci`          | `npm test` without the engines                                                                                                                      |
| `npm run test:dom`         | The library tests in happy-dom over both copies of the library, with V8 coverage                                                                    |
| `npm run test:chromium`    | The library tests in headless Chromium, coverage in `coverage/chromium`, then the browser tests of the playground and the dev tools                 |
| `npm run test:firefox`     | The library tests in headless Firefox, then the browser tests of the playground and the dev tools                                                   |
| `npm run test:webkit`      | The library tests in headless WebKit, then the browser tests of the playground and the dev tools                                                    |
| `npm run test:browsers`    | The three engines one after another, fails if any fails                                                                                             |
| `npm run browsers:install` | Downloads Chromium, Firefox and WebKit for Playwright                                                                                               |
| `npm run test:structure`   | Checks that `tests/` mirrors `src/`, the browser-only list and the known failures                                                                   |
| `npm run test:template`    | Generates every variant of the starter and checks it with every package manager of the matrix (see below)                                           |
| `npm run test:consumer`    | Packs the library and compiles fixtures against the declarations with TypeScript 5.4.5, 6.0.3 and 7.1.2 (needs the network, not part of `npm test`) |
| `npm run llm`              | Writes the reference for AI tools into `llm/` (needs `npm run build`)                                                                               |
| `npm run test:llm`         | Compares `llm/` with a fresh output, the declarations included (needs `npm run build`; CI runs it)                                                  |
| `npm run size`             | Measures the size of widget scripts with the library inside                                                                                         |
| `npm run bench`            | Measures keyed lists in Chromium (needs the Chromium engine from `npm run browsers:install`, or `BENCH_HTML=<file>` writes a page for any browser)  |
| `npm run brand:images`     | Renders the brand images from the geometry in `packages/site/src/lib/brand.ts`                                                                      |
| `npm run typecheck`        | `tsc` for the library, `tsc -p tsconfig.node.json` for the scripts and the configuration files, and every package                                   |
| `npm run lint`             | ESLint (flat config, typescript-eslint, prettier)                                                                                                   |
| `npm run lint:fix`         | ESLint with autofix                                                                                                                                 |
| `npm run format`           | Prettier write                                                                                                                                      |
| `npm run format:check`     | Prettier check                                                                                                                                      |

## Repository layout

The repository is an npm workspace. The library is the root package; tools live under `packages/`:

| Path                      | Package             | What it is                                                                                                                                                                                                                                                                            |
| ------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.` (`src/`, `tests/`)    | `ecmact`            | The library                                                                                                                                                                                                                                                                           |
| `packages/create-ecmact/` | `create-ecmact`     | The `npm create ecmact` scaffolder and its template                                                                                                                                                                                                                                   |
| `packages/site/`          | `ecmact-site`       | The public website: documentation and live widgets in English and Russian, written with ECMact itself. Private, deployed to Cloudflare Workers (`ecmact.dev`)                                                                                                                         |
| `workers/`                | (not packages)      | One folder per Cloudflare Worker (`docs`, `starter`, `widget`, `embed`, `hosts`, `play`): `wrangler.jsonc`, `_headers` (`play` has none: its build writes it), and the ignored `dist` that `node scripts/build-worker.mjs <name>` writes. The deploy runs in Workers Builds, not here |
| `packages/playground/`    | `ecmact-playground` | The playground at `play.ecmact.dev`: an editor with the types of the library and a sandboxed preview. Private                                                                                                                                                                         |
| `packages/devtools/`      | `ecmact-devtools`   | The dev tools: a Vite plugin that adds an overlay to the dev server. Private until its first release                                                                                                                                                                                  |

Every package follows the same rules: aliases, tests that mirror `src/`, 100% coverage.

```
src/
  index.ts                public exports
  core/
    tags.ts               factories of plain elements
    em.ts                 factories of components, custom element names and registration
    element.ts            tells props from children and builds an element
    component.ts          custom element class: shadow root, css, hooks, form field
    each.ts               keyed lists
    config.ts             configure() and its defaults
    context.ts            createContext, provide and use
    errors.ts             the error prop and onError
  signals/signals.ts      signal, computed, effect, batch, untracked
  render/
    props.ts              attributes, class, live properties and event listeners
    children.ts           children: text, nodes, lists and reactive regions
    bindings.ts           what a node follows, pausing and resuming
    applyStyle.ts         the style prop, through the CSSOM
    applyStyleSheets.ts   css of a component and shared stylesheets
  forms/
    bindControl.ts        the bind prop
    formControl.ts        value, validity and reset of a control, for form fields
  router/
    index.ts              exports of the router
    match.ts              path patterns
    flatten.ts            nested routes turned into a flat list
    guards.ts             runs beforeEach and beforeEnter guards
    router.ts             createRouter: location, outlet, link, navigate
  devtools/
    devOff.ts, devOn.ts   the `dev` of the two flags, modules that import nothing
    flag.ts               the switch of the development build, `dev = false`
    flagOn.ts             what the development build puts in its place
    hook.ts               looks for a dev tool on the global object
  data/resource.ts        async data with loading and error states
  store/
    store.ts              createStore
    shallow.ts            shallow comparison
    persist.ts            the persist option, createJSONStorage
    devtools.ts           Redux DevTools connection
  http/
    http.ts               createHttp: shortcuts, defaults, interceptors, resource
    dispatch.ts           the request itself, on fetch
    config.ts             library defaults and merging
    headers.ts            headers: merging, case-insensitive building
    url.ts                base URL and query string
    body.ts               request and response bodies, form data, progress
    interceptors.ts       the list of interceptors
    retry.ts              retrying failed requests
    error.ts              HttpError, CanceledError
    types.ts              config and response types
  styled/
    styled.ts             styled: elements from tagged templates
    template.ts           css and keyframes, joining templates
    inject.ts             puts the rules into the document or a shadow root
    theme.ts              ThemeProvider, useTheme
  widget/widget.ts        defineWidget: custom elements for embedding
  types/                  props, attribute tables
  utils/
    mount.ts              mount helper
    trimTrailingSlashes.ts  trims the slashes at the end of a URL
    warn.ts               development warnings
    env.ts                document, location and HTMLElement, read through here so tests can replace them
tests/                    mirrors src/, plus helpers.ts, knownFailures.ts and the closed list in browser/
llm/                      the generated reference for AI tools (see below)
scripts/                  check-tests.ts, check-browsers.ts, check-dist.ts, check-template.mjs, template-matrix.mjs, size.mjs, benchmark.mjs, brand-images.mjs, github-package.mjs
packages/create-ecmact/
  src/
    index.ts              run: the questions and the flow
    cli/                  args, prompts
    project/              scaffold, files, json, name
    system/               package manager detection
  template/base/          the generated project
  template/tailwind/      files and dependencies added by --tailwind
  template/widget/        the widget template: files added to the base, and the ones it removes (_remove)
  tests/                  mirrors src/
```

## The reference for AI tools

`llm/` holds the documentation as Markdown for AI tools: one file per guide, `types.md` (the public declarations of the build), `llms.txt`, `llms-full.txt` and `manifest.json`. It is generated and committed: never edit it by hand. The logic is in `packages/site/src/llm/`.

After a change under `src`, `packages/site/src/content` or `packages/site/src/demos`, or of the `version` or `description` of the root `package.json`, run `npm run build && npm run llm` and commit the result. `npm test` fails when a file that needs no build is stale, `npm run test:llm` when any file is; both name the files. `test:llm` also compares the copy in `packages/site/dist` when there is one, so run `npm run build:all` before it. Each file has a size budget in `packages/site/src/llm/manifest.ts`; raise one only with the reason written in `docs/decisions.md`.

## Imports

Inside `src/` and `tests/` (of every package), import through aliases instead of relative paths:

| Alias            | Resolves to                         | Example                                                                       |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------- |
| `@em`            | `src/index.ts`                      | `import { em } from '@em';`                                                   |
| `@em/<path>`     | `src/<path>`                        | `import { applyStyle } from '@em/render/applyStyle';`                         |
| `@tests/<path>`  | `tests/<path>`                      | `import { tick } from '@tests/helpers';`                                      |
| `@create/<path>` | `packages/create-ecmact/src/<path>` | `import { run } from '@create/index';` (only inside `packages/create-ecmact`) |
| `@site/<path>`   | `packages/site/src/<path>`          | `import { brand } from '@site/lib/brand';` (only inside `packages/site`)      |
| `@dev/<path>`    | `packages/devtools/src/<path>`      | `import { atTop } from '@dev/shared/top';` (only inside `packages/devtools`)  |

- The aliases are defined once per package, in `compilerOptions.paths` of its `tsconfig.json`. Vite and Vitest read them from there (`resolve.tsconfigPaths`), so there is nothing to keep in sync. In `packages/site`, `@em` and `ecmact` both resolve to the library source.
- ESLint (`no-restricted-imports`) rejects `./` and `../` imports in `src/` and `tests/` of the library and of every package, so new files follow the rule automatically.
- The build does not leak aliases: the JavaScript is bundled, and the declaration plugin rewrites `@em/...` to relative paths in the published `.d.ts` files.

## Documentation comments

Every function, interface, type alias and interface member in `src/` of every package and in `scripts/` has a JSDoc comment. For functions it is: a description, then `@param` and `@returns` where they apply (and `@template`, `@throws` and `@example` where useful). That covers declarations, arrow functions assigned to constants, class methods, getters and setters, and functions that are properties of an object. Inline callbacks (the function in `.map(...)`) are not documented. Interfaces and type aliases get a description, and so do their members (`Config.shadow`, `Router.navigate`, `ResourceOptions.initial`). Inside `AttributeMap` the tag entries and the global attributes are documented; the HTML attributes nested inside a tag entry are not, because their names are the standard HTML ones. Under `packages/site/src/demos/` only declarations, exported arrow functions, interfaces and type aliases need one. Apart from JSDoc, the code has no comments.

```ts
/**
 * Merges two JSON objects deeply. Values of the overlay win; arrays and primitives are replaced.
 *
 * @param base - The object to start from.
 * @param overlay - The object whose values win.
 * @returns A new merged object.
 */
export const mergeJson = (base: Json, overlay: Json): Json => {
```

- An export added after 3.0 carries `@since` with the full version of the release that first has it, such as `@since 3.2.0` (the lint rejects `3.2`); `packages/site/tests/content/api.test.ts` checks it.
- It is enforced: `eslint-plugin-jsdoc` (`jsdoc/require-jsdoc`, `require-param`, `require-returns` and the rest of its recommended TypeScript rules) fails `npm run lint` for a function, interface, type alias or interface member without a proper comment. Types are never repeated in the comment, TypeScript has them.
- The comments end up in the published `.d.ts` files, so editors show them when you hover over `signal`, `createRouter` and the rest of the API. They are stripped from the JavaScript bundles (annotations such as `/* @__PURE__ */` stay), so they do not add to the code size.
- Tests and the generated template are not linted for this, but the template's `Counter` has one as an example.

## Test rules

- **`tests/` mirrors `src/`, one test file per source file.** The one exception is `tests/browser/`: browser-only tests with no source file, a closed list checked by `test:structure` (see [Browser tests](#browser-tests)). `src/render/props.ts` is tested by `tests/render/props.test.ts`, `src/signals/signals.ts` by `tests/signals/signals.test.ts`, and so on, including `index.ts` files and files that contain only types (their tests are type-level, checked by `npm run typecheck`).
- **100% coverage** of statements, branches, functions and lines. The run fails if coverage drops.
- Both are enforced: `npm test` first runs `npm run test:structure`, which fails on a source file without a test and on a test without a source file, except the closed list of `tests/browser/`. Adding a file to `src/` means adding its test in the same change.
- `packages/playground/tests/browser/` is the one other browser-only folder, with its own closed list: its tests build the playground, serve it with its `_headers` and drive each engine with Playwright.
- `packages/devtools/tests/browser/` has a closed list too: its tests install the library of the commit into a copy of `packages/devtools/fixtures`, serve it with Vite and drive each engine. `npm run test:build --workspace packages/devtools` checks that a build of that app holds no trace of the tools, and `npm run size --workspace packages/devtools` prints their sizes.
- `src/devtools/flag.ts` says whether a copy is a development one; the development build and the `dom-dev` test project swap it for `flagOn.ts`. A source of the library itself is made with `ownSignal` or `ownComputed` of the flag, never with the public `signal` or `computed`, and `test:structure` checks it. A test of development code switches the flag with a factory that imports nothing of the import circle of the flag, the signals module and the hook, `vi.mock('@em/devtools/flag', () => ({ dev: true }))`: in a browser a factory that imports `flagOn` waits for itself (D238). The hook takes `warn` from the flag (`ownWarn`), so that the production bundle keeps its order of modules. The dom tests of the development copy run with the tool of `tests/devTap.ts`; in the browser run, a module imported with `?ecmact-copy=<name>` and all it imports is a further development copy.
- Shared test helpers live in `tests/helpers.ts`; it is not a test file and is not mirrored.

### The starter and the package managers

`npm run test:template` (after `npm run build:all`) packs the library, scaffolds the plain app, the Tailwind app and the widget, and for every package manager of the matrix runs `install`, `run check` and `run build` in each. The matrix is in `scripts/template-matrix.mjs`: npm, pnpm, Yarn 1 and Yarn 4 (PnP, its default) and Bun, each at an exact oldest version and at `latest`. `latest` is read from the registry when the script runs and printed first in the log; for Yarn 1 and Yarn 4 it is the newest version of that major line.

- Yarn 4.11.0 is the lowest version that passes all three variants on Node 22: below it, the Tailwind plugin fails under PnP ("Some options passed to require() aren't supported by PnP yet (conditions)"), and below 4.5.2 the built-in TypeScript patch cannot apply to TypeScript 6. For npm, pnpm, Yarn 1 and Bun the minimum is a chosen lower bound, not the lowest that passes (older versions pass too, down to npm 7, pnpm 9, Yarn 1.21 and Bun 1.0.36 where measured); versions below it are not checked. Change a minimum only after the script passes with the new number, and change the guides and READMEs that name it in the same pull request.
- Each manager is installed from its npm package into a folder of the run, so nothing is installed globally and corepack is not needed. The stores and caches of pnpm, Yarn 1, Yarn 4 and Bun are redirected into that folder; only the cache of npm itself stays in the user's directory. Without `ECMACT_TEMPLATE_STRICT=1` a manager that cannot be fetched is skipped with a message, and a run in which no cell ran fails. CI sets the flag, so a missing manager fails there. A manager that reports another version than the one asked for always fails.
- `ECMACT_TEMPLATE_MANAGERS` (`npm,pnpm,yarn1,yarn4,bun`), `ECMACT_TEMPLATE_RANGES` (`minimum,latest`) and `ECMACT_TEMPLATE_VARIANTS` (`plain,tailwind,widget`) narrow a local run.
- Everything needs the network: the managers, the dependencies of the starter and `latest`. The npm cache makes a repeated run faster.
- CI runs the matrix in the `template` job of `ci.yml`, one job per manager and range on Node 22, and npm `latest` also on Node 24. The `template-result` job needs the whole `template` matrix and fails unless it succeeded: require this one check, because the names of the matrix jobs change with the matrix.

### Browser tests

The library tests run in four places: happy-dom (`npm run test:dom`) and the real engines Chromium, Firefox and WebKit through Playwright, headless. Run one of them alone while you work:

- `npm run test:dom`, `npm run test:chromium`, `npm run test:firefox`, `npm run test:webkit`; `npm run test:browsers` runs the three engines one after another and fails if any of them fails.
- `npm run test:ci` is `npm test` without the engines (structure check, happy-dom, the other packages). CI uses it in the `check` job, and the engines run in the separate `browsers` workflow: one job per engine on `ubuntu-latest`, which the merge requires, and a second WebKit job on `macos-latest`, which does not block it.
- A missing engine stops its script with a message that names `npm run browsers:install`. Run that command again after a Playwright update, because the engines follow the Playwright version.
- The Chromium run writes coverage to `coverage/chromium` and the happy-dom run to `coverage/`. Both keep the 100% thresholds.

Tests must pass in every engine. A test must not depend on an API that only happy-dom has, or on replacing a browser API that a real browser does not let you replace:

- Replace a global that the browser allows to replace (`CSSStyleSheet`, `FormData`, `Blob`, `ReadableStream`, `fetch`) with `vi.stubGlobal` inside the test that needs it, and restore it with `vi.unstubAllGlobals`. Do not do it in a `beforeEach` of the whole file.
- Hide a missing method of an element (`attachInternals`) for one test with `vi.spyOn(..., 'attachInternals', 'get')`, or shadow it on the test's own subclass, and restore it. Never delete the real method.
- `document`, `location` and `HTMLElement` are read through `src/utils/env.ts`; replace them with `vi.mock('@em/utils/env', ...)`.
- Tests that need a real browser live in `tests/browser/`. The list of its files is closed and checked by `npm run test:structure`; a new browser-only area needs the maintainer's decision.

### A test that fails in one engine

When a test fails in one engine because of a defect of the library, do not fix the library in the same change and do not skip the test:

1. Open a GitHub issue with the engine, the test and the observed behaviour.
2. Add an entry `{ issue, engine, file, test }` to `knownFailures` in `tests/knownFailures.ts`, the only list of known failures.
3. Write the test as `it('name', knownFailure(12), () => ...)`, where `12` is the number of the issue. It is expected to fail in that engine only; in happy-dom and the other engines it runs as a normal test.
4. When the defect is fixed and the test passes in that engine, the run fails on purpose. Remove `knownFailure(...)` from the test and its entry from the registry, in the same change.

`npm run test:structure` fails when an entry is used by no test or by more than one, or when a test uses an issue that has no entry.

For documentation-only changes, check formatting, links and the accuracy of the text. Explain any checks you could not run in the pull request.

## Project conventions

- Keep the library free of runtime dependencies; discuss additions first.
- Use the import aliases ([Imports](#imports)).
- Follow the existing TypeScript conventions and the [documentation comments](#documentation-comments).
- Follow the [test rules](#test-rules): tests mirror source files and coverage stays at 100%.
- Document public API changes and explain any compatibility implications.
- Include browser reproduction steps for DOM, focus, form and Shadow DOM issues; DOM emulators do not cover every browser behavior.
- Do not include generated build output, credentials or unrelated formatting changes.

## Fonts

The site is set in Inter (text), Cormorant Garamond italic (the display headings, D279) and Geist Mono (code), all under the SIL Open Font License 1.1. The files are the `latin` and `cyrillic` woff2 subsets that Google Fonts serves (Inter 4.001 from `gstatic` `inter/v21`, Cormorant Garamond 4.001 from `cormorantgaramond/v21`, Geist Mono 1.701 from `geistmono/v6`, one variable file each), committed once in `packages/site/public/fonts/` with their licence files (`OFL.txt` for Geist, `OFL-inter.txt`, `OFL-cormorant-garamond.txt`); `site.css` declares them with the same `unicode-range`. Nothing is fetched at build time. `geist-latin.woff2` (Geist 1.800, from `geist/v5`) stays for `npm run brand:images`, which sets the pictures of the brand in it, and for the panel of `packages/devtools`, whose build copies it with `geist-mono-latin.woff2` and `OFL.txt`; the site does not ask for it. The one other origin a page asks for a font or a stylesheet is `https://embed.ecmact.dev/fonts/`: `site.css` declares there the two families of the deck pages (Inter Tight and JetBrains Mono), at the files the widgets script serves them from, so that a browser fetches each once (D225). Only `/widgets` asks for them. A unit test scans `index.html` and `site.css`. The arrows `←` and `→` are outside the `latin` range and are drawn by the system stack. Do not rename or edit a font file; for each family you add, put its licence file (`OFL-<family>.txt`) beside its files.

The widget looks use eighteen more families (SIL Open Font License 1.1; a family with a Reserved Font Name is used as served). They are committed once in `packages/site/widget-public/fonts/` with the licence of each (`OFL-<key>.txt`), copied beside the widgets bundle at build time, and registered with the document by `widgets/kit.ts` under the family name `ecmact-w-<key>`. `docs/sessions/19122026-WidgetSet/measure/fonts.json` is the record of every file (family, subset, style, weight, range, bytes, source). `node scripts/widget-fonts.mjs` fetches the families of its list that the record does not hold yet (after the owner's yes to the list of files), and `node scripts/widget-fonts.mjs --manifest` writes `widgets/fonts.ts` from the record with no request (PL5, D117).

## The site design

The site is the redesign of December 2026 (specification and plan in `docs/plans/2026-12-17-site-redesign-*.md`, sheets and records in `docs/sessions/17122026-SiteRedesign/`).

### Tokens and themes

Every colour that a page or a component of the site uses is a custom property declared once in `packages/site/src/styles/site.css` (`--ink`, `--panel`, `--line`, `--text`, `--muted`, `--bronze`, `--bronze-hot`, `--hot-text`, `--focus`, `--patina`, the `--tok-*` colours of code, the `--cast-*` lights). A component never writes a colour of its own; the exceptions are the widgets, which carry their own looks. Radii and sizes are written where they are used. The dark set is the base; the light set follows `prefers-color-scheme` and is forced by `data-theme` on the root (the choice is kept in `localStorage` under `ecmact-site-theme`). The code blocks, the fold cards of the docs, the tables, the cast panel, the dock and the stage of a widget in a guide stay dark in both themes. Text keeps 4.5:1 against what is behind it in both themes (a word of the reveal that is not lit: 3:1) and a focus mark keeps 3:1; `closing.mjs` (below) measures both.

### Motion

The pages are calm: no animation besides the short transitions of the controls (M06), the widgets themselves, the stage of the gallery, the liquid of the dock and of the code (below) and the scroll motion of the home page. No page has a shader or drifting lights behind it (D274): the panel of the home page is a flat `--ink` of its dark scope, so in the dark theme it has no edge against the page. The dock, the code blocks, the two cards of the docs and the tables have the grain gradient behind them (D272, D273), drawn by `src/lib/grainCast.ts` with one WebGL context from the shader of `src/lib/grainShader.ts`, each with its own light and speed. The motion of the home page lives in `src/lib/motion.ts`: the reveal, the fan, the card and the fades; it also keeps the choice of the pause. `src/lib/gl.ts` is only the seam that opens the WebGL context. Both modules read `prefers-reduced-motion`; without WebGL, without observers or with reduced motion every page is complete and nothing moves. Nothing may flash more than three times a second. The stage of `/widgets` has a closed list of motion (`styles/deck.css`): the entrance of the cards, the bob and the floor shadow of the cards in view, and the answer to a pointer; "Hold still" and `prefers-reduced-motion` stop all of it. The site has one pause (D188): the control of the dock (`ecmact-site-motion`), which "Hold still" shares; it stills the grain and the stage. The dock (`src/ui/dock.ts`) is the one piece of chrome: a drop fixed at the bottom of every page, with a CSS gradient under the grain gradient. The grain also stops while the tab is hidden. Every page leaves `--dock` of room at its bottom; put nothing of a page there. Do not add a motion library, and do not start motion in a guide (the grain of its surfaces and of the dock is the only one), the widget frames of the guides, the starter preview, the not-found page or the starter dialog; the tests of the calm views and of the stage fail if you do.

### Widgets

The gallery at `/widgets` shows twenty-eight widgets on one stage (D185). A widget is one file in `packages/site/src/widgets/`, named by its tag, built with `kit.ts`, defined in `widgets/index.ts` and listed in `content/widgets.ts` (tag, section, family, attributes, words, events, custom properties, origins, the old tags it succeeds, the attributes of its instance in the gallery). Its custom properties start with `--w-`. Its source holds no address and no `url(`: the three origins of the service widgets live in `net.ts` only, links go through `safeHref` of `kit.ts`, SVG through `svgIcon`, a default word lives in `wordDefaults`, sample data in `sampleData`, and a service widget shows a sample, marked as one, while the service is out of reach. The one bundle of all the widgets stays under 80 kB gzip (D115); `npm run size` says where it is. Fonts of a look are woff2 files in `widget-public/fonts/`, made by `scripts/widget-fonts.mjs`, never fetched at run time. The seven addresses under `public/hosts/` of the first gallery stay: each answers with the same page that says it moved.

### The closing check

Before a change to a page or to the styles lands, run `npm run build --workspace packages/site` and `node docs/sessions/17122026-SiteRedesign/build/closing.mjs`. It reports text contrast, focus marks, requests to other origins, sideways scroll at 640, 360 and 320 px, running animations on the calm pages and the pages with the motion broken, for every route in both languages and both themes.

A change to the stage or to a widget also runs the scripts of `docs/sessions/19122026-WidgetSet/build/` against the built site: `deck.mjs` (the stage and the column, the script refused, failed and held, scripts off, the trace), `requests.mjs`, `contrast.mjs`, `clip.mjs` and `hostile.mjs`, in the three engines.

## Writing the documentation

The guides of the site (`packages/site/src/content/docs/`, English and `ru/`) follow these rules. The research behind them, with the approved samples and the inventory, is in `docs/sessions/06122026-DocsVoice/index.html`; the decision is D84. A page that follows the rules is listed in `rewritten` in `packages/site/tests/content/translation.ts`, and its test then also checks the banned patterns, the length of the summary and the callouts.

### Both languages

Every slot of a page has one job. A fact is written in the slot whose job it is and nowhere else on the page.

| Id  | Slot                                   | Its one job                                                                                                                                                                                                                                                                                                               |
| --- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P01 | Title                                  | Names the subject, as a noun phrase, as in the sidebar.                                                                                                                                                                                                                                                                   |
| P02 | `summary`                              | The only lead of the page: one sentence, at most 25 words, saying what the page gives: a definition (explanation), the task (how-to and tutorial) or what is listed (reference). Never "you will", never "this page".                                                                                                     |
| P03 | Opening (blocks before the first `h2`) | What the reader needs before the first section, or what the widget shows. It never restates the summary. With a widget: one or two sentences, the widget, then the steps as a numbered list (an action and what is seen).                                                                                                 |
| P04 | Section opening                        | What the thing does, or the task of the section. One or two sentences, subject first.                                                                                                                                                                                                                                     |
| P05 | Sentence before a code block           | What the code is, or what to do with it, ending with a colon. Nothing about the result.                                                                                                                                                                                                                                   |
| P06 | Title of a code block                  | The file, and "excerpt" when the block is a part of it.                                                                                                                                                                                                                                                                   |
| P07 | Sentence after a code block            | What the reader observes, or the one line that is not obvious, in the present tense. It does not retell the code. Left out when there is nothing to observe.                                                                                                                                                              |
| P08 | Table                                  | Reference facts that are looked up (see T01 to T05).                                                                                                                                                                                                                                                                      |
| P09 | List of rules (`ul`)                   | Behavior that holds always, one fact per item, full sentences, the condition before the consequence.                                                                                                                                                                                                                      |
| P10 | Callout                                | Only what breaks code, loses data or opens a hole when missed. At most two on a page, never two in a row; a tip or a note becomes a sentence or an item of the rules.                                                                                                                                                     |
| P11 | Next step (the last section)           | Where to go from here, and why there, in one to three sentences. A page linked here is not also linked with "see ..." above.                                                                                                                                                                                              |
| P12 | Any fact                               | One home on the page and one home page in the docs; other places link to it. Exceptions: a prerequisite at the step that needs it, and a warning at the place where the mistake is made.                                                                                                                                  |
| P13 | Kind of text                           | One kind per section: steps, or a task, or facts, or reasons. A paragraph that starts as an instruction does not end as an explanation.                                                                                                                                                                                   |
| P14 | Words for reactivity                   | One verb per relation: a function reads a signal; it runs again when the signal changes; the text, attribute or style updates; an effect is subscribed. "Follow" is used for none of them; "changes with" is a synonym of "updates with" for a label or a text. RU: читает; запускается заново; обновляется; подписан на. |

Reference tables:

| Id  | Rule                                                                                                                                                                                                                                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 | The first column is the signature in code, with the parameter names of the type declarations and `?` for an optional one. It is not translated (an empty string in the Russian array). The export index of the `api` page is an exception: its first column is the name, because `apiRu` and `apiNames` are keyed by name; the signature is in the description. |
| T02 | The description of a function starts with a verb in the third person, present tense, without a subject and without the name: "Creates a writable signal." / "Создаёт сигнал ...".                                                                                                                                                                               |
| T03 | The description of a property, an option or a type is a noun phrase: "The current value." / "Текущее значение."                                                                                                                                                                                                                                                 |
| T04 | After the first sentence, in this order and only when it applies: what is returned, the default, what is thrown, a limit. One sentence each. No "you".                                                                                                                                                                                                          |
| T05 | The same action has the same verb in every table (Creates, Registers, Returns, Runs, Reads, Checks whether / Создаёт, Регистрирует, Возвращает, Запускает, Читает, Проверяет). A cell has at most four sentences; what is longer moves into the rules under the table.                                                                                          |

### English

- E01 Voice: the library is the subject of a description ("A signal holds a value"). The reader is addressed only to act, in the imperative. "You" is written where the reader's own code or choice is meant. No "we", no "let's".
- E02 Tense: present for behavior and results. "Will" only for what happens later. Never "you will".
- E03 Sentences: one idea each. Aim at 25 words or fewer; split above 30. A sentence that is long because it lists things becomes a list. The condition comes first.
- E04 Nouns: a compound where English has one ("the heading text", "the button label", "an effect function"). "The X of the Y" stays where a compound would be unclear or would stack three nouns.
- E05 Active voice when the actor is known and matters; passive is fine when the actor is the library and obvious.
- E06 An example is introduced by one sentence with a colon and followed by the observation. No "Try it:", no "Open the console", no "as you can see".
- E07 No judgement of the text or the task ("an honest list", "the best"), and none of: simply, just, easy, obviously, note that, in order to, please, currently, new.
- E08 Terms come from the glossary; one name per thing.
- E09 Headings keep their text, because the text is the address (D43, D75). A heading is reworded only with its old id as an alias. Sentence case, no full stop.
- E10 American spelling. A hyphen, not a dash. Code, file names and values in backticks; interface labels in bold. No contractions.

### Russian

- R01 The Russian text is written, not translated: take what a block says and write it as you would explain it to a colleague. Sentences may be split, joined and reordered; a list item and a table cell stay one string each, in the same order. The facts, the code spans and the links of the block do not change (a test checks the code spans and the link targets).
- R02 Address: a step is an imperative of "вы" ("Нажмите", "Сохраните файл"). A description has no person: the subject is the library, and what is possible is "можно" + infinitive. The pronoun "вы" only where the reader is set against the library, always lowercase. No "ты", no "мы".
- R03 No future tense about the reader ("Вы свяжете", "Вы увидите"). Present for behavior. The perfective future is right only for the result of a step just given ("Нажмите `+`. Счётчики покажут `x2`").
- R04 "Ваш" is dropped or becomes "свой".
- R05 Verbs, not verbal nouns ("проверяет типы", not "выполняет проверку типов"). A verbal noun stays when it is the term ("подписка", "сборка", "установка").
- R06 At most one "который" in a sentence, and none where a shorter form exists. In this order: a participle ("функция, читающая сигнал"), a preposition ("кнопка со счётчиком"), "где", "когда", "чей", a noun ("подписчик", not "тот, кто прочитал"), two sentences. A participle is used when it is one word or a short phrase; a long participial clause is no better than "который".
- R07 Russian word order: what is known first, what is new last. "The page shows ..." is "На странице ...", "Each row gives ..." is "В каждой строке ...".
- R08 No idiom is carried over: write what happens ("устаревший ответ отбрасывается", "в бандл попадает только импортированное").
- R09 One idea per sentence, 22 words or fewer, split above 28. A dash (written as a spaced hyphen `-`) at most once in a sentence; hyphens inside words do not count. " - это " only in a definition.
- R10 The summary of a how-to page is "Как + infinitive" or a statement about the subject; an imperative summary is kept for the tutorial. A heading is a short noun phrase, without "ваш" and without an imperative; its Latin letters and digits stay, because they are its id.
- R11 Terms from the glossary only. Names of APIs, files, commands and the labels inside a running example stay in English, in backticks or bold. An English word in Russian letters only when developers say it ("проп", "хук", "стор", "бандл"), not when a plain word exists ("фрагмент", not "сниппет").
- R12 "ё" is written. A hyphen, not a dash. A page of the docs is "страница", a part of a page is "раздел".

Banned in Russian before they appear: "данный", "осуществляет", "производит", "является" as a link verb, "в случае если", "для того чтобы", "при помощи", "в настоящее время", "пожалуйста", "Вы" with a capital letter.

### Banned patterns

| Pattern                                                                                 | Instead                                                                                 |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| "You will ..." / "Вы + future" as a first sentence                                      | Delete it: the summary says it.                                                         |
| The reader narrated in the present ("You make one client ...", "Вы создаёте ...")       | Describe the library: "One client holds the base URL ...", "Клиент создаётся один раз". |
| The page described from outside ("Open this page when ...", "Откройте эту страницу")    | Delete it; start with the first fact.                                                   |
| "follow" / "следует за", "следит за" for any relation                                   | The verbs of P14.                                                                       |
| "Try it:" and a paragraph of steps, "Open the console", "Откройте консоль: она выведет" | A numbered list; "The console shows ...", "В консоли появится ...".                     |
| A list inside a sentence                                                                | A list.                                                                                 |
| Judgement instead of fact ("an honest list", "the best documentation")                  | The fact.                                                                               |
| Two callouts in a row                                                                   | The tip becomes an item of the rules.                                                   |
| "сделаете так, чтобы", "заставите"                                                      | A plain verb: "подключите", "добавьте".                                                 |
| An idiom word for word                                                                  | What happens (R08).                                                                     |
| "Каждая строка даёт ...", "страница говорит ..."                                        | "В каждой строке - ...", "на странице появляется ..." (R07).                            |

### Glossary

| English                                                             | Russian                                   | Note                                                                                         |
| ------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| signal                                                              | сигнал                                    |                                                                                              |
| computed value                                                      | вычисляемое значение                      | Not also "derived value" in running text; the heading "Equality for derived values" stays.   |
| effect                                                              | эффект                                    | It "runs": "запускается", noun "запуск". "Выполняется" is for a request.                     |
| reader (of a signal), to subscribe                                  | подписчик, подписываться                  | "Читатель" only for a person.                                                                |
| reactive function                                                   | реактивная функция                        |                                                                                              |
| prop, props                                                         | проп, пропсы                              |                                                                                              |
| child, children                                                     | дочерний элемент, дочерние элементы       |                                                                                              |
| element, node                                                       | элемент, узел                             |                                                                                              |
| component                                                           | компонент                                 |                                                                                              |
| custom element                                                      | кастомный элемент                         | The site keeps "кастомный"; MDN writes "пользовательский".                                   |
| custom property (CSS)                                               | пользовательское свойство                 |                                                                                              |
| Shadow DOM, shadow root, Light DOM                                  | not translated                            |                                                                                              |
| listener                                                            | слушатель                                 | The function given to `subscribe` or `addEventListener`.                                     |
| handler                                                             | обработчик                                | The function in an `on<event>` prop or in `error`.                                           |
| hook                                                                | хук                                       |                                                                                              |
| lifecycle                                                           | жизненный цикл                            |                                                                                              |
| to mount, to unmount                                                | монтировать, размонтировать               |                                                                                              |
| to render, to render again                                          | рендерить, рендерится заново              | Not "отрисовка".                                                                             |
| cleanup                                                             | очистка, функция очистки                  |                                                                                              |
| to mutate                                                           | изменять (объект)                         |                                                                                              |
| lazy, memoized                                                      | ленивый, мемоизированный                  | Explained at first use: the value is computed when read and kept until a dependency changes. |
| store                                                               | стор                                      | "Хранилище" is only `localStorage` and the like.                                             |
| action, selector                                                    | действие, селектор                        |                                                                                              |
| router, routing, route                                              | роутер, роутинг, маршрут                  | The title "Роутинг" is pinned by a test.                                                     |
| guard                                                               | гард                                      | Not "охранник".                                                                              |
| view (of a route)                                                   | представление                             | Not "вид".                                                                                   |
| outlet                                                              | outlet                                    | The name of the API.                                                                         |
| code splitting, chunk                                               | разделение кода, чанк                     |                                                                                              |
| HTTP client, interceptor, retry, timeout                            | HTTP-клиент, интерцептор, повтор, таймаут |                                                                                              |
| resource                                                            | ресурс                                    |                                                                                              |
| widget, to embed, host page                                         | виджет, встраивать, страница-хост         |                                                                                              |
| scaffolder                                                          | генератор                                 |                                                                                              |
| starter                                                             | стартер                                   | The header link "Стартер" is pinned by a test.                                               |
| playground                                                          | песочница                                 | The app at `play.ecmact.dev`. Not the `sandbox` attribute, which stays code.                 |
| template (of the scaffolder)                                        | шаблон                                    |                                                                                              |
| tagged template                                                     | теговый шаблон                            | "Шаблонные литералы" for the literal; `styled.button`...`` is the first.                     |
| bundle, bundler, entry module                                       | бандл, сборщик, точка входа               |                                                                                              |
| tree-shaking                                                        | tree-shaking                              | Followed by what it means: "в бандл попадает только импортированное".                        |
| runtime dependency                                                  | runtime-зависимость                       |                                                                                              |
| dev server, headless                                                | dev-сервер, headless-режим                |                                                                                              |
| snippet                                                             | фрагмент (кода)                           | Not "сниппет".                                                                               |
| polyfill, fallback                                                  | полифил, запасной вариант                 |                                                                                              |
| scoped stylesheet                                                   | изолированная таблица стилей              |                                                                                              |
| type guard                                                          | type guard                                |                                                                                              |
| type declarations, inferred types                                   | объявления типов, выводимые типы          |                                                                                              |
| invoker commands                                                    | команды инвокеров                         |                                                                                              |
| page (of the docs), section (of a page)                             | страница, раздел                          |                                                                                              |
| Baseline widely available, Trusted Types, constructable stylesheets | not translated                            | The first two are pinned by a test.                                                          |

## Pull requests

Target `main`. Describe the problem, the resulting behavior and the checks performed. Include screenshots for visible changes and link related issues. Keep each pull request focused on one change.

Package versions and release tags are handled separately from routine contributions. The two packages have independent versions and release workflows; see [Release](#release).

## Release

Releases are published from CI with npm trusted publishing and provenance. Each package has its own tag and its own workflow, and each workflow first checks that the tag matches the version in `package.json`. A workflow then publishes to npm, publishes the package to GitHub Packages and creates a GitHub release with generated notes. `release.yml` also waits for the three engine jobs of `browsers.yml`.

| Package         | Tag pattern                | Workflow             |
| --------------- | -------------------------- | -------------------- |
| `ecmact`        | `v<version>`               | `release.yml`        |
| `create-ecmact` | `create-ecmact-v<version>` | `release-create.yml` |

```bash
npm version <patch|minor|major> --no-git-tag-version
npm run build && npm run llm
git commit -am "bump version to <version>"
git push
git tag v<version>
git push origin v<version>
```

The `ecmact` package ships the reference for AI tools from `llm/` (without `llms-full.txt`), and its manifest names the version, so `npm run llm` runs after `npm version`; `release.yml` builds and runs `npm run test:llm` before it publishes. After a release of `ecmact`, start the sync of the reference in [`eternalvision/ecmact-claude`](https://github.com/eternalvision/ecmact-claude).

For `create-ecmact`, bump `packages/create-ecmact/package.json` and push the tag `create-ecmact-v<version>`. The scaffolder pins the `ecmact` dependency of generated projects to the version of the root package at the time it is built, so release `ecmact` first.

Each package needs a trusted publisher on npmjs.com (repository `eternalvision/ecmact`, and the workflow name from the table) before its first release. Both workflows run format, lint, typecheck and `test:ci` before publishing. The CI workflow runs the full check (format, lint, typecheck, tests with coverage, build, production audit) on Node.js 22 and 24, the starter check with every package manager in the `template` job, and the consumer check (`npm run test:consumer`) on Node.js 22 only for every push to `main` and on pull requests, and the library tests in Chromium, Firefox and WebKit in jobs of their own (WebKit also in a job on macOS that does not block a merge). A pull request that changes only documentation (`docs/**`, and the markdown files that no test reads: `AGENTS.md`, `CLAUDE.md`, `SECURITY.md`, `SUPPORT.md`, `.github/**/*.md`) runs the same jobs under the same names, with the format check and the lint as their only work; the `changes` job decides it from `git diff` and prints its decision.

## Working together

Keep feedback respectful and focused on the work. Give enough context for someone else to reproduce a problem without access to your private project. Remove tokens, personal data and proprietary code from public reports.
