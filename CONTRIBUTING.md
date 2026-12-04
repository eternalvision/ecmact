# Contributing to ECMact

ECMact focuses on reactive interfaces and embeddable widgets built with native Web Components. Bug reports, documentation improvements and small, focused pull requests are welcome.

## Before you start

- Read the [documentation](https://eternalvision.github.io/ecmact/docs) and the [limitations](https://eternalvision.github.io/ecmact/docs/limitations).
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
| `npm run build:all`        | The library and every package in `packages/`                                                                                                        |
| `npm test`                 | Structure check, happy-dom, the three engines, then every package (needs the engines)                                                               |
| `npm run test:ci`          | `npm test` without the engines                                                                                                                      |
| `npm run test:dom`         | The library tests in happy-dom, with V8 coverage                                                                                                    |
| `npm run test:chromium`    | The library tests in headless Chromium, coverage in `coverage/chromium`                                                                             |
| `npm run test:firefox`     | The library tests in headless Firefox                                                                                                               |
| `npm run test:webkit`      | The library tests in headless WebKit                                                                                                                |
| `npm run test:browsers`    | The three engines one after another, fails if any fails                                                                                             |
| `npm run browsers:install` | Downloads Chromium, Firefox and WebKit for Playwright                                                                                               |
| `npm run test:structure`   | Checks that `tests/` mirrors `src/`, the browser-only list and the known failures                                                                   |
| `npm run test:template`    | Generates every variant of the starter and checks it                                                                                                |
| `npm run test:consumer`    | Packs the library and compiles fixtures against the declarations with TypeScript 5.4.5, 6.0.3 and 7.0.2 (needs the network, not part of `npm test`) |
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

| Path                      | Package         | What it is                                                                                                                             |
| ------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `.` (`src/`, `tests/`)    | `ecmact`        | The library                                                                                                                            |
| `packages/create-ecmact/` | `create-ecmact` | The `npm create ecmact` scaffolder and its template                                                                                    |
| `packages/site/`          | `ecmact-site`   | The public website: documentation and live demos in English and Russian, written with ECMact itself. Private, deployed to GitHub Pages |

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
scripts/                  check-tests.ts, check-browsers.ts, check-template.mjs, size.mjs, benchmark.mjs, brand-images.mjs, github-package.mjs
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

## Imports

Inside `src/` and `tests/` (of every package), import through aliases instead of relative paths:

| Alias            | Resolves to                         | Example                                                                       |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------- |
| `@em`            | `src/index.ts`                      | `import { em } from '@em';`                                                   |
| `@em/<path>`     | `src/<path>`                        | `import { applyStyle } from '@em/render/applyStyle';`                         |
| `@tests/<path>`  | `tests/<path>`                      | `import { tick } from '@tests/helpers';`                                      |
| `@create/<path>` | `packages/create-ecmact/src/<path>` | `import { run } from '@create/index';` (only inside `packages/create-ecmact`) |
| `@site/<path>`   | `packages/site/src/<path>`          | `import { brand } from '@site/lib/brand';` (only inside `packages/site`)      |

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

- It is enforced: `eslint-plugin-jsdoc` (`jsdoc/require-jsdoc`, `require-param`, `require-returns` and the rest of its recommended TypeScript rules) fails `npm run lint` for a function, interface, type alias or interface member without a proper comment. Types are never repeated in the comment, TypeScript has them.
- The comments end up in the published `.d.ts` files, so editors show them when you hover over `signal`, `createRouter` and the rest of the API. They are stripped from the JavaScript bundles (annotations such as `/* @__PURE__ */` stay), so they do not add to the code size.
- Tests and the generated template are not linted for this, but the template's `Counter` has one as an example.

## Test rules

- **`tests/` mirrors `src/`, one test file per source file.** The one exception is `tests/browser/`: browser-only tests with no source file, a closed list checked by `test:structure` (see [Browser tests](#browser-tests)). `src/render/props.ts` is tested by `tests/render/props.test.ts`, `src/signals/signals.ts` by `tests/signals/signals.test.ts`, and so on, including `index.ts` files and files that contain only types (their tests are type-level, checked by `npm run typecheck`).
- **100% coverage** of statements, branches, functions and lines. The run fails if coverage drops.
- Both are enforced: `npm test` first runs `npm run test:structure`, which fails on a source file without a test and on a test without a source file, except the closed list of `tests/browser/`. Adding a file to `src/` means adding its test in the same change.
- Shared test helpers live in `tests/helpers.ts`; it is not a test file and is not mirrored.

### Browser tests

The library tests run in four places: happy-dom (`npm run test:dom`) and the real engines Chromium, Firefox and WebKit through Playwright, headless. Run one of them alone while you work:

- `npm run test:dom`, `npm run test:chromium`, `npm run test:firefox`, `npm run test:webkit`; `npm run test:browsers` runs the three engines one after another and fails if any of them fails.
- `npm run test:ci` is `npm test` without the engines (structure check, happy-dom, the other packages). CI uses it in the `check` job, and the engines run in the separate `browsers` workflow, one job per engine.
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
git commit -am "bump version to <version>"
git push
git tag v<version>
git push origin v<version>
```

For `create-ecmact`, bump `packages/create-ecmact/package.json` and push the tag `create-ecmact-v<version>`. The scaffolder pins the `ecmact` dependency of generated projects to the version of the root package at the time it is built, so release `ecmact` first.

Each package needs a trusted publisher on npmjs.com (repository `eternalvision/ecmact`, and the workflow name from the table) before its first release. Both workflows run format, lint, typecheck and `test:ci` before publishing. The CI workflow runs the full check (format, lint, typecheck, tests with coverage, build, template check, production audit) on Node.js 22 and 24, and the consumer check (`npm run test:consumer`) on Node.js 22 only for every push to `main` and on pull requests, and the library tests in Chromium, Firefox and WebKit in jobs of their own.

## Working together

Keep feedback respectful and focused on the work. Give enough context for someone else to reproduce a problem without access to your private project. Remove tokens, personal data and proprietary code from public reports.
