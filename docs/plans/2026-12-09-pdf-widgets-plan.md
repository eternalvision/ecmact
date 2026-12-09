# Plan: PDF widgets - the package `ecmact-pdf`, the ready `<pdf-viewer>` and the starter

- Version: 1.0 (2026-12-09), the first draft
- State: draft for comments. Not approved
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`), in the session that finished the specification (allowed by the rule: specification and plan may share a session). No code is written in this phase
- Specification: `docs/plans/2026-12-09-pdf-widgets-spec.md`, version 1.1, approved by the owner on 2026-12-09 (D89)
- Tracker: GitHub Issues of `eternalvision/ecmact`; the issues of section 7 are proposed, none is created (F3, after the owner's "create")
- Materials: `docs/sessions/09122026-PdfWidgets/`: `index.html` (D1, D2, W01-W08), `probe.mjs` and `probe-results.txt` (specification 2.3), `fixtures.mjs` (the draft of the fixture generator, section 4)

The specification says why, this plan says how, in which order and how each step is verified. The acceptance criteria are those of the specification, quoted by story and number ("spec US2 AC-05"); this plan adds its own only where a step needs one, as "PAC-n". Requirement ids (P01, D08, ...) are the specification's; the decisions of this plan are PL1-PL22, so that they cannot be confused with the specification's P1-P21.

## 1. Order of delivery

| Phase | Story | What                                                                                                   | Spec story        | Size | Depends on                 |
| ----- | ----- | ------------------------------------------------------------------------------------------------------ | ----------------- | ---- | -------------------------- |
| P0    | US0.1 | Three probes before any code: two copies of pdf.js, the print frame under a CSP, the Vite build        | 2.6, R03, R12     | S    | -                          |
| P1    | US1.1 | The workspace `packages/pdf`: build, tests in happy-dom and three engines, fixtures, the test server   | US11 Q01-Q04, Q08 | L    | US0.1                      |
| P1    | US1.2 | `configurePdf`, the loader, `PdfError`, the support check                                              | US1               | M    | US1.1                      |
| P2    | US2.1 | `pdfDocument`: sources, failures, the CORS classification, the proxy retry, the password               | US2               | L    | US1.2                      |
| P2    | US2.2 | `pdfPage` with the text layer, `pdfCss`                                                                | US3               | L    | US2.1                      |
| P2    | US2.3 | `pdfSearch` and the marks in `pdfPage`                                                                 | US4               | M    | US2.2                      |
| P2    | US2.4 | `pdfThumbnail`, `pdfOutline`, `pdfDestinationPage`, `isSafePdfLink`                                    | US5               | M    | US2.2                      |
| P2    | US2.5 | `pdfDownload`, `pdfPrint`                                                                              | US6               | M    | US2.1                      |
| P3    | US3.1 | The viewer: registration, layout, attributes, methods, paging, zoom, states, events                    | US7               | L    | US2.2                      |
| P3    | US3.2 | The viewer: sidebar, search, password form, open and drop, download and print, messages, narrow layout | US7               | L    | US3.1, US2.3, US2.4, US2.5 |
| P3    | US3.3 | The viewer: look, theming, the accessibility criteria, the CSP test                                    | US7               | M    | US3.2                      |
| P4    | US4.1 | The proxy entry `ecmact-pdf/proxy` and its example                                                     | US8               | M    | US1.1                      |
| P5    | US5.1 | The starter `--template pdf`                                                                           | US9               | M    | US3.2                      |
| P5    | US5.2 | Size rows, the consumer check, the long-document bench, the newest-6.x job, `release-pdf.yml`          | US11 Q05-Q07, Q09 | M    | US3.3, US4.1               |
| P5    | US5.3 | The two guides in English and Russian, the demo, README, `CONTRIBUTING.md`, `AGENTS.md`                | US10              | L    | US3.3, US4.1, US5.2        |
| P5    | US5.4 | Release preparation: version 0.1.0, the manual criteria, the notes                                     | 7.3               | S    | US5.1, US5.3               |

Why this order. The probes come first because two of them can overturn a decision of the specification (P7 print frame, P13 the starter's build) and the third can return a question to the owner (R12); finding that after the page block is written would cost the block. The workspace comes before any block because every later story is tested in it, in the three engines, against real files. The document comes before the page, and the page before search, thumbnails and the viewer, because each takes the earlier one as its input. US2.3 and US2.4 both add to what US2.2 made (`src/page.ts`, `src/observe.ts`), so they run one after the other, US2.3 first, never in parallel. US2.5 touches neither and may run beside US2.2-US2.4. The proxy depends on nothing but the workspace and may run beside P2 and P3. The guides come after the sizes, because they quote them.

## 2. Common rules for every story

- One story is one issue, one branch `feature/<issue number>-<slug>` from `main`, one pull request with a title only. No git worktrees. Commits are one-line Conventional Commits in English without attribution.
- A story starts only when the pull request of every story it depends on is merged into `main`; otherwise the session stops and says which merge it waits for. The branch is cut from the `main` that has those merges.
- Autonomy (`AGENTS.md`): commit and push without asking. Merging a pull request stays with the owner. A tag is never created. Nothing is deployed: not the proxy example, not a preview.
- The gate before every commit, on Node 22: `npm run lint && npm run format:check && npm run typecheck && npm test`. From US1.1 that command includes the package in happy-dom and in the three engines (PL8). When a file under `packages/create-ecmact/template` changes, also `npm run build:all && npm run test:template`. From US5.2, when a file under `packages/pdf/src` changes a type, also `npm run build:all && npm run test:consumer`.
- Conventions an implementer cannot infer: imports only through aliases (`@pdf/...` for `packages/pdf/src`, `@tests/...` for its tests, `ecmact` for the library), never relative; named arrow function exports, no default export except where a tool demands one (a Worker entry in the example, a Vite config); every function, interface and interface member in `packages/pdf/src` has a JSDoc block; every `src/**/x.ts` has `tests/**/x.test.ts`; coverage is 100%; a replaceable global is replaced with `vi.stubGlobal` or `vi.spyOn` inside the test and restored; no built-in is deleted.
- Rules of the package that come from the specification and that every story keeps: no static import of `pdfjs-dist` (types only); no `innerHTML`, no `html` prop, no `style` element, no `style` attribute as a string (P07); nothing imported from `ecmact` that 3.1.0 does not export; no change of any file under the root `src/`. A story that seems to need one of these stops and reports.
- Tests first where it is possible: the failing test is written before the change, and the pull request says which test fails without it.
- The real library is used only in the six files of `packages/pdf/tests/browser/` (Q2). Everything else gets the fake library of US1.1 through `configurePdf({ pdfjs })`.
- The implementer stops and reports, and does not choose, when a step needs something this plan does not cover: a dependency, a changed signature of specification 6.1, a new exported name, a seventh file in `tests/browser/`, a change of `ecmact`, or a result that contradicts a fact of section 2 of the specification or section 4 of this plan.
- Models: implementation by `sdd-implementer` (Sonnet) in a new session per story; review by `sdd-reviewer` (Opus). Review timing: once at the end of the feature, and on their own US2.1 (it decides when a file is sent through a proxy) and US4.1 (the proxy), because both are security boundaries. Every report names the model.
- Measured numbers in documents come from `npm run size` or `npm run bench` and say where they were measured.
- The 3.2 work may merge between two stories (spec R10). A story that touches `packages/create-ecmact` or the site first reads what `main` has now, and follows it.

## 3. Decisions of this plan

Details inside the approved specification, decided here so that the implementer does not have to. They become one entry of `docs/decisions.md` at the approval of the plan.

| Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PL1  | Aliases of the workspace, in its own `tsconfig.json`, as `create-ecmact` has them: `@pdf/*` to `./src/*`, `@tests/*` to `./tests/*`, `ecmact` to `../../src/index.ts` (as the site does). `lib` is `["ES2022", "DOM"]` and `types` is `[]`, as in the root; the Vite config and the scripts are type-checked by a `tsconfig.node.json` of the workspace.                                                                                                                                                                                                                                                                                                                                                                                               |
| PL2  | The build is a Vite library build with two entries, `src/index.ts` and `src/proxy.ts`, in ES module format only, unminified, with declarations from `vite-plugin-dts`. `ecmact` and everything that starts with `pdfjs-dist` are external. `exports` of `package.json`: `.` and `./proxy`, each with `types` and `import`, and `./package.json`. There is no CommonJS build: the package runs in a browser or a Worker, and pdf.js itself is an ES module.                                                                                                                                                                                                                                                                                             |
| PL3  | `pdfjs-dist` is added twice to `packages/pdf/package.json`: as a peer dependency in the range of specification P2 and as a `devDependency` pinned to exactly `6.5.438`, which the tests, the site and the starter's version (PL14) read. It is a development dependency of the repository and a peer of the package; the library `ecmact` gets nothing.                                                                                                                                                                                                                                                                                                                                                                                                |
| PL4  | Fixtures are written by a script, `packages/pdf/scripts/fixtures.mjs`, made from the draft `docs/sessions/09122026-PdfWidgets/fixtures.mjs`: a two-page PDF written by hand (Helvetica, the lines "Sample document", "Second chapter", one outline entry), the same document encrypted with the standard security handler (RC4, 40 bit, the user password `sample`), and a broken file. No tool, no dependency, the same bytes on every run. The three files are committed; a test compares them with what the script writes. They need the standard fonts, so every browser test configures `assets`.                                                                                                                                                 |
| PL5  | The second origin of the browser tests is a plain Node HTTP server started in a Vitest `globalSetup` of the package on a free port of `localhost`, while the tests themselves run on Vitest's origin. Its address reaches a test through `provide` and `inject`. It serves the fixtures under paths that choose the behaviour: `/cors/<file>`, `/nocors/<file>`, `/cut/<file>` (CORS headers, the body cut after 1 KB), `/status/<code>`, `/proxy?url=` (a stub with a switch to fail), `/frame/<policy name>` (an HTML page answered with a named policy as a header), and it gives the test one port on which nothing listens. It lives in `packages/pdf/tests/server.ts`, which is not a test file.                                                 |
| PL6  | The fake library is `packages/pdf/tests/fakePdf.ts`: a function that returns an object with the members of pdf.js the blocks call (`getDocument`, `GlobalWorkerOptions`, `TextLayer`, the exception names), each recording its calls and resolving, rejecting or waiting as the test says. It is a helper, not a test file, and the structure check skips it as it skips `tests/helpers.ts`.                                                                                                                                                                                                                                                                                                                                                           |
| PL7  | The structure check learns closed lists per root: `browserOnly` in `scripts/check-tests.ts` becomes a record keyed by the root (`.` and `packages/pdf`), the filter that today exempts `tests/browser/` of the repository root applies to every root that has a list, and the scan for `knownFailure` uses covers `packages/*/tests` too. The package's tests import `knownFailure` from the root registry through a path alias `@root-tests/*`.                                                                                                                                                                                                                                                                                                       |
| PL8  | Scripts. The package: `test` is its happy-dom run with coverage, `test:chromium` (with coverage), `test:firefox`, `test:webkit`. The root: `test:ci` already runs every workspace's `test`; `test:chromium`, `test:firefox` and `test:webkit` each run the library and then the package (`... && npm run test:<engine> -w ecmact-pdf`), so `npm test`, the gate and `browsers.yml` cover the package without a new job.                                                                                                                                                                                                                                                                                                                                |
| PL9  | Coverage. The Chromium run of the package has the 100% thresholds over `src/**/*.ts`. The happy-dom run has the 100% thresholds over the files it can cover alone: `config.ts`, `error.ts`, `support.ts`, `library.ts`, `classify.ts`, `fold.ts`, `search.ts`, `outline.ts`, `links.ts`, `viewer/labels.ts`, `viewer/zoom.ts`, `proxy.ts` and `proxy/*.ts`. A story that moves code may move a file out of that list, and says so in its pull request.                                                                                                                                                                                                                                                                                                 |
| PL10 | Source layout, one file per concern; a story may split a file further and adds the test of every file it adds. `src/`: `index.ts`, `proxy.ts`, `config.ts`, `error.ts`, `support.ts`, `library.ts`, `document.ts`, `classify.ts`, `observe.ts`, `page.ts`, `textLayer.ts`, `css.ts`, `fold.ts`, `search.ts`, `highlights.ts`, `thumbnail.ts`, `outline.ts`, `links.ts`, `download.ts`, `print.ts`; `src/viewer/`: `viewer.ts`, `element.ts`, `toolbar.ts`, `pages.ts`, `zoom.ts`, `sidebar.ts`, `searchBar.ts`, `password.ts`, `states.ts`, `messages.ts`, `labels.ts`, `icons.ts`, `styles.ts`; `src/proxy/`: `options.ts`, `target.ts`, `relay.ts`, `responses.ts`.                                                                                  |
| PL11 | Folding for search (S03): each UTF-16 code unit is replaced by its `toLowerCase()` only when that result is one code unit long; otherwise it stays as it is. Offsets in the folded text are then offsets in the page text by construction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| PL12 | The scroll root (G02) is found once, when the element is connected: the nearest ancestor whose computed `overflow-y` is `auto` or `scroll`, walking through shadow roots by their hosts; none means the viewport. `src/observe.ts` is the only place that creates an `IntersectionObserver`, with one observer per root shared by its pages and thumbnails.                                                                                                                                                                                                                                                                                                                                                                                            |
| PL13 | The methods of the viewer (specification P8): `definePdfViewer` takes the class `defineWidget` returns and defines `open`, `goToPage` and `pdf` on its prototype. They read and write a per-element record kept in a `WeakMap`, which `render` of the widget also reads; `open` and `goToPage` on an element that has not rendered store their argument there.                                                                                                                                                                                                                                                                                                                                                                                         |
| PL14 | The starter's versions (C03): the Vite config of `create-ecmact` defines `__PDF_VERSION__` from `packages/pdf/package.json` and `__PDFJS_VERSION__` from the `devDependency` of PL3, beside `__ECMACT_VERSION__`; the scaffolder writes `^<pdf version>` and the exact pdf.js version.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| PL15 | The starter's tag is `pdf-widget` and its built script `dist/widget/pdf-widget.js`; `scripts/check-template.mjs` gets a fourth variant, `pdf`, that also packs `packages/pdf`, installs that archive, and expects the script and `dist/widget/pdfjs/pdf.worker.min.mjs`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| PL16 | The full list of `PdfLabels` is fixed in US3.1 from the wireframes and written into the guide; it has, beside the six members of specification 6.1: `toolbar`, `sidebar`, `previous`, `next`, `pageNumber`, `zoomOut`, `zoomIn`, `zoom`, `pageWidth`, `pageFit`, `search`, `searchField`, `previousMatch`, `nextMatch`, `matchCase`, `wholeWords`, `noMatches`, `closeSearch`, `open`, `download`, `print`, `printing`, `cancel`, `more`, `thumbnails`, `outline`, `noOutline`, `expand`, `collapse`, `noDocument`, `dropHere`, `chooseFile`, `notPdf`, `tryAgain`, `openInNewTab`, `passwordTitle`, `password`, `passwordWrong`, `passwordNeeded`, `enterPassword`, `unlock`, `pageFailed`, `close`. A story that needs one more adds it and says so. |
| PL17 | The site: the guides are `pdf-viewer` and `pdf-blocks`, placed after `widgets` in the sidebar. The site resolves `ecmact-pdf` to `packages/pdf/src/index.ts` by an alias, as it resolves `ecmact`. A small Vite plugin of the site copies the legacy worker and the four asset folders of `pdfjs-dist` into the built site under `pdfjs/` and serves them in development; they are not committed. The published site grows by about 5 MB of files that are fetched only by the demo.                                                                                                                                                                                                                                                                   |
| PL18 | Russian terms for the glossary of `CONTRIBUTING.md`: viewer - "просмотрщик", text layer - "текстовый слой", outline - "оглавление", thumbnail - "миниатюра", worker - "воркер", proxy - "прокси".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| PL19 | The job of Q09 is `pdfjs-latest` in `ci.yml`: Chromium only, `npm install pdfjs-dist@6 --no-save -w ecmact-pdf` before the package's Chromium tests, `continue-on-error: true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| PL20 | `release-pdf.yml` is `release.yml` with the tag pattern `pdf-v*`, the version read from `packages/pdf/package.json`, `npm publish -w ecmact-pdf`, and the same GitHub Packages and release steps. `package.json` of the package has `publishConfig` with `access: public` and `provenance: true`, and `prepublishOnly` builds it.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| PL21 | The milestone is "PDF widgets 0.1". Labels: the phase (`P0`-`P5`; those that do not exist yet are created with the issues) and the topic from the existing ones (`enhancement`, `documentation`, `github_actions`, `browser-tests`), plus one new label, `pdf`. Type, estimate and dependencies go into the body of the issue.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| PL22 | Print (F04): the image of a page is a JPEG of quality 0.92 from `canvas.toBlob`; the size of a page in pixels is its size in points times the resolution over 72, rounded up; the resolution is chosen before the first page is drawn, from the page sizes read with `getPage`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## 4. Facts this plan relies on

Verified on 2026-12-09, beyond section 2 of the specification:

- `scripts/check-tests.ts` walks `src` and `tests` of the repository root and of every folder of `packages/`, exempts `tests/browser/` only for the root, and reads uses of `knownFailure` only in the root `tests/`. A `tests/browser/` folder in a workspace fails the check today; PL7 changes that.
- The root Vitest configuration has two projects, `dom` (happy-dom, without `tests/browser/**`) and `browser` with the instances `chromium`, `firefox`, `webkit`; coverage is v8 with thresholds of 100. `create-ecmact` has its own Vitest configuration and its own `test` script, which `npm run test --workspaces` runs.
- `eslint.config.ts` already applies the JSDoc rules to `packages/*/src/**/*.ts` and the test rules to `packages/*/tests/**/*.ts`.
- `browsers.yml` runs `npm run test:<engine>` per engine; `ci.yml` runs `test:ci`, `build:all`, `test:consumer` and the template matrix; `release.yml` waits for `browsers.yml`.
- The draft generator `docs/sessions/09122026-PdfWidgets/fixtures.mjs` was run with pdf.js 6.5.438 (legacy build) in Node 22.23.4. `sample.pdf` is 1,397 bytes, `encrypted.pdf` 1,629. pdf.js reads two pages, the outline entry "Sample document", the text of both pages, and resolves the entry's destination to page 1.
- The password flow, which the specification could only read (its 2.6), now ran: for `encrypted.pdf` the `onPassword` callback is called with the reason 1 (`NEED_PASSWORD`), and after the answer `wrong` with the reason 2 (`INCORRECT_PASSWORD`); the answer `sample` opens the document. Without the callback the task rejects with `PasswordException`, code 1. The `password` parameter opens the file without the callback.
- `getDocument({ data })` detaches the caller's `Uint8Array`: its length is 0 afterwards. Requirement D06 (hand the library a copy) is therefore needed, not a precaution.
- Opening the hand-written fixtures warns `Ensure that the standardFontDataUrl API parameter is provided`: a document with a standard font that is not embedded needs the assets (PL4).

Not verified, and where it is settled: the three questions of US0.1; how the browser mode of Vitest 5 passes a value from `globalSetup` to a test in each engine (US1.1; the fallback is a fixed port range read from an environment variable); the folder the site's build plugin must write to (US5.3).

## 5. Stories

Each story lists what it changes, the criteria it must meet, its tests, and where it stops.

### US0.1 Three probes before any code

Extend `docs/sessions/09122026-PdfWidgets/probe.mjs` and record the output in `probe-results.txt`. No file outside that folder changes.

1. Two copies of pdf.js on one page (spec R12, P09): the page loads the library from two different URLs, opens with each a document whose fonts are embedded but differ (two PDFs made by Chromium from two font families), draws both, and compares each canvas with the canvas of the same document drawn alone.
2. The print frame (spec F02, 2.6): under `default-src 'none'; script-src 'self'; img-src blob:` an `about:blank` iframe adopts a stylesheet made with the iframe's own `CSSStyleSheet` constructor that has an `@page` rule and a rule that sizes a box; the probe reads the computed size of the box and the list of violations.
3. The starter's build (spec P13, R03): a throwaway Vite project outside the repository builds an ES-module library entry that calls `import('pdfjs-dist/legacy/build/pdf.mjs')` lazily and builds a URL from `import.meta.url` at run time; the probe lists the output files and checks that pdf.js is a separate chunk and that the URL expression survived.

- PAC-1 `probe-results.txt` has the three results for the three engines (the third for the build alone), with the date and versions.
- PAC-2 Error case: if a result contradicts the specification - glyphs differ in (1), the rule is not applied or a violation is reported in (2), pdf.js is inlined or the URL rewritten in (3) - the story ends with a report to the owner with options, and US1.1 does not start. This is the one story whose "failure" is a valid outcome.
- Estimate S. Depends on nothing. By the session that takes it, on Sonnet; the report names what was measured.

### US1.1 The workspace

Changes: new `packages/pdf/` (`package.json` per PL2, PL3, PL20 without the release workflow; `tsconfig.json` and `tsconfig.node.json` per PL1; `vite.config.ts` with the build of PL2 and the two test projects; `LICENSE`; a short `README.md`; `src/index.ts` and `src/proxy.ts` as empty entries with their tests; `scripts/fixtures.mjs`, `tests/fixtures/` with the three files and a README, `tests/server.ts`, `tests/fakePdf.ts`, `tests/browser/` with the six files, each holding one real test that opens `sample.pdf` with the real library); `scripts/check-tests.ts` and its expectations (PL7); the root `package.json` scripts (PL8); `eslint.config.ts` only if a glob misses the new scripts; `package-lock.json`.

- Requirements: P01, P02 (the manifest), Q01-Q04, Q08.
- Spec criteria: US11 AC-01, AC-03.
- PAC-3 The fixture test: the committed files equal what `scripts/fixtures.mjs` writes.
- PAC-4 In each engine a browser test loads `sample.pdf` from the second origin with CORS headers and reads two pages, and gets the address of that origin without a hard-coded port.
- PAC-5 Error case: a seventh file in `packages/pdf/tests/browser/`, and a `knownFailure` used in the package without an entry, each fail `npm run test:structure` (shown by a test of the check or by a recorded manual run in the pull request).
- Tests: the two entry tests, the fixture test, six smoke tests, the structure check.
- Estimate L. Depends on US0.1.

### US1.2 Configuration, the loader, errors, the support check

Changes: `src/config.ts` (`configurePdf`, the merged state, a reset for tests), `src/library.ts` (calls the loader once, shares the promise, forgets a rejection, writes `workerSrc` under the rule of P05, builds the four asset URLs of P06, counts live documents and calls `TextLayer.cleanup()` at zero), `src/error.ts` (`PdfError`, `PdfErrorCode`), `src/support.ts` (the checks of D12 in one module), their exports and tests.

- Requirements: P03-P06, P08, P09, D07 (the class and the codes `library`, `setup`, `unsupported`), D12.
- Spec criteria: US1 AC-01 (the part without a viewer: a `pdfDocument` is not needed yet, the test calls the loader function directly), AC-04, AC-06, AC-07, AC-08; US2 AC-08.
- PAC-6 Error case: a loader that rejects once and resolves on the second call gives the library on the second call.
- Tests: happy-dom and engines, with the fake library.
- Estimate M. Depends on US1.1.

### US2.1 The document

Changes: `src/document.ts` (`pdfDocument`, built on signals of `ecmact`, with the rules of D01-D06, D10; it checks the worker URL before `getDocument`, D13), `src/classify.ts` (the two requests of D08 and the mapping of D07, by the `name` of the library's errors and the two message patterns for `setup`), the proxy retry of D09, exports, tests; `tests/browser/document.test.ts` in full.

- Requirements: D01-D11, D13, P04 (through a document).
- Spec criteria: US1 AC-02 (the fake part), AC-05; US2 AC-01 to AC-07, AC-09 to AC-11.
- Stops: if the two-request classification gives another answer in one engine than specification 2.3 recorded, report with the output; do not loosen the three conditions.
- Tests: the fake library for order, cancellation and codes; the real library and the test server for the rest. The test that breaks the library on purpose (a worker URL that answers 404) runs in an iframe page of its own (spec 7.1).
- Estimate L. Depends on US1.2. Reviewed on its own.

### US2.2 The page and its text layer

Changes: `src/observe.ts` (PL12), `src/page.ts`, `src/textLayer.ts`, `src/css.ts` (`pdfCss`: the page box, the custom properties and rules of specification 2.2 under `em-pdf-` class names, the forced-colours and selection rules), exports, tests; `tests/browser/page.test.ts` in full.

- Requirements: G01-G09 (G05 as far as selection goes).
- Spec criteria: US3 AC-01 to AC-08.
- Tests: the fake library for sizes, the cap, cancellation and errors; the real library for pixels, selection in a shadow root and across two pages, release when far away.
- Estimate L. Depends on US2.1.

### US2.3 Search

Changes: `src/fold.ts` (PL11), `src/search.ts`, `src/highlights.ts` (splitting and restoring the spans of a text layer), the `highlights` prop in `src/page.ts`, the mark rules in `src/css.ts`, exports, tests; `tests/browser/search.test.ts` in full.

- Requirements: S01-S08.
- Spec criteria: US4 AC-01 to AC-06.
- Estimate M. Depends on US2.2.

### US2.4 Thumbnails and the outline

Changes: `src/thumbnail.ts` (uses `src/observe.ts`), `src/outline.ts` (`pdfOutline` on `resource`, `pdfDestinationPage`), `src/links.ts` (`isSafePdfLink`), exports, tests; the thumbnail and outline cases of `tests/browser/navigation.test.ts`.

- Requirements: N01-N04.
- Spec criteria: US5 AC-01 to AC-04.
- Estimate M. Depends on US2.2 (the observer), after US2.3 when both are in work.

### US2.5 Download and print

Changes: `src/download.ts`, `src/print.ts` (the budget of F04 and PL22, the frame, the constructable stylesheet in the frame's realm, the cleanup of F03), exports, tests; `tests/browser/print.test.ts` in full.

- Requirements: F01-F07.
- Spec criteria: US6 AC-01 to AC-07. AC-08 is the owner's, in US5.4.
- Stops: if US0.1 (2) showed that the adopted stylesheet is not applied, this story does not start until the owner has chosen.
- Estimate M. Depends on US2.1.

### US3.1 The viewer: core

Changes: `src/viewer/viewer.ts` (`definePdfViewer`), `element.ts` (PL13), `toolbar.ts` (paging and zoom controls), `pages.ts` (the column, the current page), `zoom.ts` (the steps, `page-width`, `page-fit`, the anchor of V06, the edge values of V02), `states.ts` (W04, W05, W07), `labels.ts` (PL16, the merge of overrides), `icons.ts`, `styles.ts` (structure only), exports, tests; the core cases of `tests/browser/viewer.test.ts` and `navigation.test.ts`.

- Requirements: V01-V06, V09 (without the password), V13, V16; A01-A03 for the controls it adds.
- Spec criteria: US7 AC-01, AC-02, AC-03, AC-06, AC-10, AC-11; US1 AC-01 and AC-02 in full, with a viewer.
- Estimate L. Depends on US2.2.

### US3.2 The viewer: the rest of its functions

Changes: `src/viewer/sidebar.ts`, `searchBar.ts`, `password.ts`, `messages.ts`, the open and drop handling and the download and print buttons in `toolbar.ts`, the "More" menu and the container query in `styles.ts`, tests; the remaining cases of the two browser files.

- Requirements: V07, V08, V10, V11, V12, V15; A04.
- Spec criteria: US7 AC-04, AC-05, AC-07, AC-08, AC-09, AC-16.
- Estimate L. Depends on US3.1, US2.3, US2.4, US2.5.

### US3.3 The viewer: look and accessibility

Changes: `src/viewer/styles.ts` (the two variants, the custom properties, the parts, focus rings, forced colours, reduced motion, target sizes), fixes that the criteria below expose, tests.

- Requirements: V14; A01-A06 as a whole.
- Spec criteria: US7 AC-12, AC-13, AC-14, AC-15.
- PAC-7 The pull request has one screenshot per wireframe W01-W08 from Chromium, light and dark, taken from the test page of the package; they are evidence for the owner's look at the result, not a test.
- Estimate M. Depends on US3.2.

### US4.1 The proxy

Changes: `src/proxy.ts` (the entry), `src/proxy/options.ts` (validation of X02, X03 at creation), `target.ts` (X04, X06), `relay.ts` (X05, X07, X08, the limit stream), `responses.ts` (the table of specification 6.1, the CORS headers, the preflight, the limiter of X09), tests; `packages/pdf/examples/proxy/` with `src/index.ts`, `wrangler.jsonc` (empty lists, the rate limit binding, a comment that it is not deployed from this repository) and a README.

- Requirements: X01-X12.
- Spec criteria: US8 AC-01 to AC-09. AC-09 is run by hand with `npx wrangler dev`, locally, and its output goes into the pull request; no account, no deployment.
- PAC-8 The built `dist/proxy.js` has no `import` statement.
- Stops: any wish to relax a refusal (an open host list, `HEAD`, ranges) is a question to the owner.
- Estimate M. Depends on US1.1. Reviewed on its own.

### US5.1 The starter

Changes: `packages/create-ecmact/template/pdf/` (the files of C02, C04), `src/project/scaffold.ts`, `src/cli/args.ts`, `src/index.ts`, `global.d.ts`, `vite.config.ts` (PL14), their tests, the README of `create-ecmact`; `scripts/check-template.mjs` (PL15); a script that writes the starter's `sample.pdf` from the generator of PL4.

- Requirements: C01-C08.
- Spec criteria: US9 AC-01 to AC-05. AC-02 is a Playwright script run by hand, with its output and a screenshot in the pull request.
- Stops: if US0.1 (3) showed that the build inlines pdf.js, this story does not start until the owner has chosen.
- Estimate M. Depends on US3.2. The version of `create-ecmact` is not bumped here.

### US5.2 Sizes, the consumer check, the bench, CI

Changes: `scripts/size.mjs` (the rows and budgets of specification 7.2, the exit code), `scripts/check-consumer.ts` and its fixtures (the package's declarations with `pdfjs-dist` types), `scripts/benchmark.mjs` (a 500-page document from the generator: time to the first page, time of a full search, memory where the engine reports it), `.github/workflows/ci.yml` (PL19), `.github/workflows/release-pdf.yml` (PL20).

- Requirements: Q05, Q06, Q07, Q09; P08.
- Spec criteria: US11 AC-02, AC-04; AC-05 by reading, the dry run is the owner's.
- PAC-9 Error case: a budget that the measured size exceeds is reported with the number in the pull request and to the owner; the budget is not edited in the same change.
- Estimate M. Depends on US3.3, US4.1.

### US5.3 Documentation and the demo

Changes: `packages/site/src/content/docs/pdf-viewer.ts`, `pdf-blocks.ts` and their `ru/` twins, the sidebar and messages they need, `rewritten` in `packages/site/tests/content/translation.ts`, the demo component and its tests, the Vite plugin of PL17, the site's aliases; `packages/pdf/README.md`; `CONTRIBUTING.md` (the release table, the test commands, the glossary of PL18); `AGENTS.md` (the gate lines).

- Requirements: M01-M06; P09 and V14 where they say "the guide says so".
- Spec criteria: US10 AC-01 to AC-04.
- The texts follow `CONTRIBUTING.md`, "Writing the documentation"; the Russian pages are written from the meaning, not translated; every number comes from `npm run size`.
- Estimate L. Depends on US3.3, US4.1, US5.2.

### US5.4 Release preparation

Changes: `packages/pdf/package.json` version `0.1.0` (it is `0.0.0` until here), the text of the release notes in the pull request, `docs/handoff.md`.

- Spec criteria: US11 AC-01 on the final `main`; the list of section 6 handed to the owner.
- No tag is created and nothing is published.
- Estimate S. Depends on US5.1, US5.3.

## 6. Manual steps of the owner

1. Merge each pull request; the next story waits for it.
2. After US0.1: read its report. Only a contradiction needs a decision.
3. Before the release: a real printout of the fixture from Chromium, Firefox and Safari on a desktop, and a try on iOS Safari (spec US6 AC-08); a dry run of `release-pdf.yml` without publishing (spec US11 AC-05).
4. On npmjs.com: a trusted publisher for the package `ecmact-pdf` (repository `eternalvision/ecmact`, workflow `release-pdf.yml`).
5. The tags, in this order: `pdf-v0.1.0`, then the `create-ecmact` tag of the version that carries the starter.

## 7. Issues proposed for F3

None is created. After the owner's "create": the milestone "PDF widgets 0.1", the labels of PL21, and these sixteen issues, each with its story number in the body.

| Title                                                            | Type  | Story | Labels                        | Size | Blocked by                 |
| ---------------------------------------------------------------- | ----- | ----- | ----------------------------- | ---- | -------------------------- |
| Probe two pdf.js copies, the print frame and the lazy build      | Task  | US0.1 | `P0`, `pdf`                   | S    | -                          |
| Add the `ecmact-pdf` workspace with tests in three engines       | Task  | US1.1 | `P1`, `pdf`, `browser-tests`  | L    | US0.1                      |
| Load pdf.js lazily and configure it                              | Story | US1.2 | `P1`, `pdf`, `enhancement`    | M    | US1.1                      |
| Open a PDF as a reactive document with clear failures            | Story | US2.1 | `P2`, `pdf`, `enhancement`    | L    | US1.2                      |
| Draw a page with selectable text                                 | Story | US2.2 | `P2`, `pdf`, `enhancement`    | L    | US2.1                      |
| Search a document and mark the matches                           | Story | US2.3 | `P2`, `pdf`, `enhancement`    | M    | US2.2                      |
| Add thumbnails and the outline                                   | Story | US2.4 | `P2`, `pdf`, `enhancement`    | M    | US2.2                      |
| Download and print a document                                    | Story | US2.5 | `P2`, `pdf`, `enhancement`    | M    | US2.1                      |
| Build the `<pdf-viewer>` widget: paging, zoom, states            | Story | US3.1 | `P3`, `pdf`, `enhancement`    | L    | US2.2                      |
| Add the sidebar, search, password and file actions to the viewer | Story | US3.2 | `P3`, `pdf`, `enhancement`    | L    | US3.1, US2.3, US2.4, US2.5 |
| Style the viewer and meet the accessibility criteria             | Story | US3.3 | `P3`, `pdf`, `enhancement`    | M    | US3.2                      |
| Add the PDF proxy entry point                                    | Story | US4.1 | `P4`, `pdf`, `enhancement`    | M    | US1.1                      |
| Add the `pdf` template to `create-ecmact`                        | Story | US5.1 | `P5`, `pdf`, `enhancement`    | M    | US3.2                      |
| Measure sizes and prepare the release workflow of `ecmact-pdf`   | Task  | US5.2 | `P5`, `pdf`, `github_actions` | M    | US3.3, US4.1               |
| Document the PDF viewer and blocks in both languages             | Story | US5.3 | `P5`, `pdf`, `documentation`  | L    | US3.3, US4.1, US5.2        |
| Prepare the release of `ecmact-pdf` 0.1.0                        | Task  | US5.4 | `P5`, `pdf`                   | S    | US5.1, US5.3               |

## 8. Coverage of the requirements

| Requirements           | Story                                                                         |
| ---------------------- | ----------------------------------------------------------------------------- |
| P01, P02               | US1.1 (the manifest and the build); P02's criterion, spec US1 AC-03, in US5.2 |
| P03-P06, P08, P09      | US1.2; P08's check in US5.2; P09's sentence in the guide in US5.3             |
| P07                    | every story (section 2); checked by the review at the end                     |
| D01-D11, D13           | US2.1                                                                         |
| D07 (the class), D12   | US1.2                                                                         |
| G01-G09                | US2.2                                                                         |
| S01-S08                | US2.3                                                                         |
| N01-N04                | US2.4                                                                         |
| F01-F07                | US2.5; the manual criterion in US5.4                                          |
| V01-V06, V09, V13, V16 | US3.1                                                                         |
| V07, V08, V10-V12, V15 | US3.2                                                                         |
| V14                    | US3.3                                                                         |
| A01-A06                | US3.1 and US3.2 for the controls they add; US3.3 for the criteria             |
| X01-X12                | US4.1                                                                         |
| C01-C08                | US5.1                                                                         |
| M01-M06                | US5.3                                                                         |
| Q01-Q04, Q08           | US1.1                                                                         |
| Q05-Q07, Q09           | US5.2                                                                         |
| Spec 2.6, R03, R12     | US0.1                                                                         |

Every user story of the specification has its error and edge criteria carried into the story that implements it; the three stories of this plan without a specification story (US0.1, US1.1, US5.4) have PAC-2, PAC-5 and the manual list.

## 9. Risks of the plan

| Id  | Risk                                                                                                                | Handling                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR1 | US1.1 is large and everything waits for it.                                                                         | It writes no feature; its six browser tests are smoke tests. If it grows, the test server is split into its own pull request first.                  |
| PR2 | The browser tests of the package lengthen `npm test` and the three engine jobs, whose limit is 15 minutes.          | US1.1 reports the added time per engine; if a job passes 10 minutes the package gets its own matrix entry, which is a change of `browsers.yml` only. |
| PR3 | Sixteen stories in a row, each waiting for a merge.                                                                 | US2.5 and US4.1 run beside the main line; the owner may merge in batches.                                                                            |
| PR4 | The viewer stories (US3.1, US3.2) are where the size budget of 14 KB is decided, two stories before it is measured. | Each of the two reports the gzip size of the viewer entry from a local build in its pull request.                                                    |
| PR5 | The hand-written fixtures have no embedded font, no image and no gradient; a defect that needs one is not seen.     | US0.1 already draws Chromium-made PDFs with embedded fonts; US2.2 adds one such file to the fixtures if a test needs it, by a script, under 50 KB.   |

## 10. Changes

None yet: this is version 1.0.
