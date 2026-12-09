# Specification: PDF widgets - a package of building blocks, a ready `<pdf-viewer>` and a starter

- Version: 1.0 (2026-12-09), the first draft
- State: draft for comments. Not approved; the questions of section 9 are open
- Phase: F1. Written on Fable 5.2 (`claude-fable-5-2`). No code and no plan exist yet
- Tracker: GitHub Issues of `eternalvision/ecmact`; no issue or milestone for this work exists (proposed in F3, created after "create")
- Assignment: D85 of `docs/decisions.md` (owner, 2026-12-06), with D38 and D77 for the browser rules and D81 for the starters
- Materials: `docs/sessions/09122026-PdfWidgets/`: `index.html` (the diagrams D1, D2 and the wireframes W01-W08), `probe.mjs` (the script behind section 2.3) and `probe-results.txt` (its output, summarised)

The package is called `@ecmact/pdf` in this text. That is the working name of D85; the name is question Q1.

## 1. Purpose

ECMact builds widgets that are embedded with one tag in pages their author does not control. A PDF viewer is such a widget, and a common one: a price list, a contract, a manual shown inside a page instead of a link that leaves it. Today the author of that widget has to learn pdf.js alone: where its worker comes from on a foreign page, what a strict Content Security Policy blocks, how to tell a CORS failure from a broken file, how to cancel a render. None of that is specific to one viewer.

Goals:

1. A package, separate from `ecmact`, with building blocks on ECMact: the document as a `resource`, a page with its text layer, search, thumbnails, the outline, download and print.
2. A ready `<pdf-viewer>` widget made only of those blocks, for the author who wants a viewer and no code.
3. `create-ecmact --template pdf`: a starter whose viewer is source code the author owns and changes.
4. An optional proxy for files whose server sends no CORS headers, as code the author deploys to an own Cloudflare account, which cannot be run as an open proxy.
5. The core stays as it is: `ecmact` gets no dependency, no new export and no line of PDF code. pdf.js is loaded only when a viewer has a document to show.

Non-goals are in section 4.

## 2. Evidence and decisions

Everything in 2.1-2.4 was read or measured on 2026-12-09, on `main` at `8706a1c` (`ecmact` 3.1.1, `create-ecmact` 0.5.0), with Node 22.23.4, unless it is marked "not verified". The list of what could not be verified is 2.6.

### 2.1 The code today

- `defineWidget(name, render, { attributes, css, shadow })` registers a custom element, renders into an open shadow root by default, reads attributes as reactive props in the type of their defaults, gives `render` the `host` and an `emit` that dispatches a composed, bubbling, cancelable `CustomEvent`, stops the effects and resources of `render` when the element leaves the document, and throws when the name is taken (`src/widget/widget.ts`). Its `css` goes through `applyStyleSheets`, which adopts constructable stylesheets.
- `resource(fetcher, options)` returns `{ data, error, loading, refetch, mutate, dispose }`. The fetcher gets an `AbortSignal`, runs again when a signal it read before its first `await` changes, and only the latest run counts (`src/data/resource.ts`). `error` is typed `unknown`. A resource created under an owner is disposed with it (`onCleanup(dispose)`).
- `tags` builds HTML elements only: `src` has no `createElementNS` and no SVG tag. An SVG icon is therefore a DOM node the package creates itself and passes as a child.
- The repository is an npm workspace, `packages/*`, with `packages/create-ecmact` and `packages/site`. The root `npm test` runs the structure check, happy-dom, the three engines, then `npm run test --workspaces`; `npm run test:ci` is the same without the engines, and CI runs the engines in `browsers.yml`, one job per engine.
- `create-ecmact` writes `template/base` and lays one overlay over it: `widget` for `--template widget`, `tailwind` for `--tailwind` (`packages/create-ecmact/src/project/scaffold.ts:41-43`); an overlay names the base files it removes in `_remove`. The type is `Template = 'app' | 'widget'`. The widget overlay builds its embeddable file with `vite.widget.config.ts` in `iife` format.
- Releases: one tag pattern and one workflow per package, `v<version>` with `release.yml` and `create-ecmact-v<version>` with `release-create.yml`, published with npm trusted publishing (`CONTRIBUTING.md`, "Release"). A new package needs its own pattern, workflow and trusted publisher.
- The 3.2 specification (PR #118, not merged) turns the `app` starter into the router app and keeps `--template widget` (its P10, K07). It adds `virtualList` with one fixed row height (P8); PDF pages have different heights, so the viewer cannot use it.
- happy-dom 21.0.4 is the DOM of the `dom` test project. What it offers for `canvas`, `Worker` and `IntersectionObserver` is not verified (2.6); the tests of section 7 do not depend on it.

### 2.2 pdf.js 6.5.438, read in the package

Source: the npm tarball `pdfjs-dist@6.5.438` (`npm pack`, published 2026-11-01 by the `time.modified` of the registry, still `latest` on 2026-12-09), its `types/`, `build/pdf.mjs`, `build/pdf.worker.mjs`, `web/pdf_viewer.css` and `README.md`; the FAQ of the project wiki (`mozilla/pdf.js`, "Frequently Asked Questions", read 2026-12-09). Line numbers are of the unminified files of that tarball.

Package:

- License Apache-2.0. `main` is `build/pdf.mjs`, an ES module; there is no `exports` map, so deep paths such as `pdfjs-dist/legacy/build/pdf.mjs` resolve. `engines.node` is `>=22.13.0 || >=24`. The only dependency is the optional `@napi-rs/canvas`, for Node.
- Two builds of everything: `build/` and `legacy/build/`. The FAQ: the default build is "intended for _the latest_ browsers", with Firefox and Chrome in its table; the `legacy` build supports "Firefox ESR+", "Chrome 125+", Opera, Chromium Edge, and "Safari 18+" as "Mostly" ("Some missing features/defects have been reported, but no problems in general"). The default build calls `Promise.withResolvers`, `URL.parse`, `Promise.try`, `Map.prototype.getOrInsert`, `Math.sumPrecise` and `Uint8Array.fromBase64` without a fallback; the legacy build carries polyfills for them.
- Sizes, measured from the tarball with `gzip -9`:

| File                              |     Bytes |    gzip |
| --------------------------------- | --------: | ------: |
| `build/pdf.min.mjs`               |   474,284 | 136,151 |
| `build/pdf.worker.min.mjs`        | 1,271,915 | 378,396 |
| `legacy/build/pdf.min.mjs`        |   537,769 | 155,595 |
| `legacy/build/pdf.worker.min.mjs` | 1,327,591 | 394,374 |
| `build/pdf.renderer.min.mjs`      |   121,785 |  36,000 |
| `web/pdf_viewer.mjs` (not used)   |   322,241 |  71,690 |
| `web/pdf_viewer.css` (not used)   |   168,800 |  25,333 |

The numbers of D85 (463 KB and 133 KB gzip, 1.24 MB and 370 KB gzip) are the first two rows in units of 1024. The folders of assets: `cmaps/` 1.6 MB in 169 files, `standard_fonts/` 816 KB, `wasm/` 1.4 MB, `iccs/` 20 KB; each is fetched file by file, only when a document needs it.

The API the blocks need:

- `getDocument(params)` returns a `PDFDocumentLoadingTask` with `promise`, `onProgress`, `onPassword` and `destroy()`. Parameters used here: `url`, `data`, `httpHeaders`, `withCredentials`, `password`, `cMapUrl`, `standardFontDataUrl`, `wasmUrl`, `iccUrl`, `disableRange`, `useWasm`, `enableXfa`.
- `isEvalSupported`, which D85 asks about, no longer exists: the string does not occur in `pdf.mjs`, `pdf.worker.mjs`, `pdf_viewer.mjs` or the types, and neither build calls `eval` or `new Function`. PDF functions are now compiled to WebAssembly inside a `try` that falls back to an interpreter (`buildPostScriptWasmFunction`, `pdf.worker.mjs:31692-31703`), and the image decoders (JBIG2, JPEG 2000) and the colour engine ship as `.wasm` files with `*_nowasm_fallback.js` next to them. The switch is `useWasm`, default `true`.
- The worker: `GlobalWorkerOptions.workerSrc` must be set, or `getDocument` throws `No "GlobalWorkerOptions.workerSrc" specified.` pdf.js starts it with `new Worker(src, { type: 'module' })`. When `src` is on another origin than the page, pdf.js itself wraps it: it creates a `blob:` URL whose content is `await import("<src>")` and starts the worker from that (`getWorkerSrc`, `pdf.mjs:7196-7204`). When the worker cannot start, pdf.js warns "Setting up fake worker" and runs the same code on the main thread, loaded with `import(workerSrc)` (`pdf.mjs:17085-17152`, `:17185-17196`).
- A second, optional worker draws pages off the main thread when `GlobalWorkerOptions.rendererSrc` is set (`pdf.renderer.mjs`); without it pages are drawn on the main thread.
- `PDFDocumentProxy`: `numPages`, `getPage(n)`, `getOutline()`, `getDestination(id)`, `getPageIndex(ref)`, `getMetadata()`, `getData()`, `loadingTask`. `PDFPageProxy`: `getViewport({ scale })`, `render({ canvas, viewport, intent })` returning a `RenderTask` with `promise` and `cancel()`, `streamTextContent()`, `getTextContent()`, `cleanup()`.
- `new TextLayer({ textContentSource, container, viewport })` with `render()`, `update({ viewport })`, `cancel()`, and the outputs `textDivs` and `textContentItemsStr`. It positions its spans with inline styles that refer to custom properties (`--total-scale-factor`, `--scale-round-x`, `--font-height`, `--scale-x`, `--rotate`, `--min-font-size`), which `pdf_viewer.css` defines on `.pdfViewer .page` and `.textLayer` (lines 648-700, 6371-6374). A page that does not load that stylesheet must define them itself.
- Search is not part of the library. `PDFFindController` lives in `web/pdf_viewer.mjs` and needs that file's `EventBus` and `PDFLinkService`.
- Errors are classes exported by the library: `InvalidPDFException`, `ResponseException` (with `status` and `missing`), `PasswordException` (with `code`), `UnknownErrorException`, `AbortException`, `RenderingCancelledException`. `PasswordResponses` is `{ NEED_PASSWORD, INCORRECT_PASSWORD }`. When a password is needed the task calls `onPassword(updatePassword, reason)` and waits; without the callback it rejects (`pdf.mjs:17427-17447`).
- `pdf.mjs` assigns no `innerHTML`, calls no `insertAdjacentHTML` and no `document.write`.

### 2.3 What the three engines do, measured

A probe (`docs/sessions/09122026-PdfWidgets/probe.mjs`) serves a host page from one origin and pdf.js plus a sample PDF from another, as a CDN would, and runs 17 cases in the engines Playwright 1.65.1 pins, headless on macOS: Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2. The sample PDF has two pages, embedded fonts, a gradient and an outline entry, and is made by Chromium. In each case the page loads the document, reads the outline, draws page 1 to a canvas, builds the text layer inside a shadow root, drags the mouse over the first line and reads the selection, and puts an image of the page into an `about:blank` iframe. The three engines gave the same answer in every case.

| Case                                                                                            | Result in all three engines                                                                                                                       |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| No CSP, pdf.js on the other origin, default build                                               | works with a real worker (through the `blob:` wrapper)                                                                                            |
| The same with the legacy build                                                                  | works, the same output                                                                                                                            |
| Text layer in a shadow root, and in the light DOM                                               | 3 spans; a mouse drag selects "Sample document" and `getSelection().toString()` returns it, in both                                               |
| `rendererSrc` set                                                                               | the page is drawn in the renderer worker (`RenderTask.isWorkerRendering` is `true`)                                                               |
| `default-src 'none'; script-src 'self' <cdn>; connect-src <cdn>; worker-src blob:`              | works with a real worker; no violation. No `style-src`, `font-src` or `'wasm-unsafe-eval'` is needed for this document                            |
| The same without `blob:` in `worker-src`, or without `worker-src` at all                        | one violation (`worker-src`, `blob`), the warning "Setting up fake worker", and the document still loads and draws, on the main thread            |
| Everything on the page's own origin, `script-src 'self'; connect-src 'self'; worker-src 'self'` | works with a real worker and no `blob:`                                                                                                           |
| `script-src 'self'` while pdf.js is on the other origin                                         | the `import()` rejects with a `TypeError`; the text differs per engine                                                                            |
| `require-trusted-types-for 'script'` added                                                      | the worker is refused (a `blob:` string is not a `TrustedScriptURL`), pdf.js falls back to the main thread and the document loads                 |
| The image of a page in an `about:blank` iframe                                                  | decodes without a CSP; under `default-src 'none'` it is blocked, and it decodes when `img-src blob:` is added. The iframe's `print` is a function |
| The PDF on a server that sends no CORS header                                                   | `UnknownErrorException`; the message is the engine's ("Failed to fetch", "NetworkError when attempting to fetch resource.", "Load failed")        |
| The PDF on a host that does not answer                                                          | the same exception with the same message: pdf.js cannot tell the two apart                                                                        |
| A `HEAD` request with `mode: 'no-cors'` to those two URLs                                       | resolves with an opaque response for the server without CORS, rejects for the host that does not answer                                           |
| 404                                                                                             | `ResponseException`, `status` 404, `missing` `true`                                                                                               |
| A file that is not a PDF (random text after `%PDF-`, or an HTML page)                           | `InvalidPDFException`, "Invalid PDF structure."                                                                                                   |

### 2.4 Other facts

- npm, 2026-12-09: `npm view @ecmact/pdf` and `npm view ecmact-pdf` both answer 404, so neither name is published. Whether the scope `@ecmact` itself is free cannot be read without an account (2.6).
- Cloudflare Workers documentation, read 2026-12-09. The rate limiting binding is declared under `ratelimits` in the Wrangler configuration (`name`, `namespace_id`, `simple: { limit, period }`, the period 10 or 60 seconds) and used as `const { success } = await env.NAME.limit({ key })`; the limits are "approximate and apply separately in each Cloudflare location" (`workers/runtime-apis/bindings/rate-limit`). Workers Free allows 100,000 requests a day and 10 ms of CPU per request, time spent waiting on `fetch` not counted; the size of a response body is not limited (`workers/platform/limits`).

### 2.5 Decisions

Decided by the owner (not reopened here):

| Decision    | Text                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D85         | A separate package with blocks and a ready `<pdf-viewer>`; `pdfjs-dist` is a peer dependency loaded lazily; `create-ecmact --template pdf`; the first version has paging and zoom, text selection and search, thumbnails and the outline, download and print; sources are a URL with CORS, an optional proxy on a Cloudflare Worker, and a file chosen or dropped; the proxy is deployed only on the owner's explicit request. |
| D38, D77    | The floor of `ecmact` 3.x; newer features behind detection; light DOM by default, a shadow root only for a leaf that nothing outside refers to.                                                                                                                                                                                                                                                                                |
| `AGENTS.md` | The 3.x API is stable; no runtime dependency in the library; a tag only on the owner's explicit request; a new browser-only test area needs the owner's decision.                                                                                                                                                                                                                                                              |

Proposed by this specification. P1, P3 and P17 need the owner's answer (section 9); the others were taken under the autonomy rule of `AGENTS.md` and are listed with their alternatives so that the owner can overrule any of them.

| Id  | Proposal                                                                                                                                                                                                                                                                                               | Alternatives and why not                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | The package lives in `packages/pdf` of this repository, has its own version starting at 0.1.0, the tag pattern `pdf-v<version>` and the workflow `release-pdf.yml`. Its npm name is Q1.                                                                                                                | A repository of its own: a second CI, a second set of rules, and the template and the package could no longer be tested together.                                                                                                                                                                 |
| P2  | Peer dependencies: `ecmact` `>=3.1.0 <4` and `pdfjs-dist` `>=6.5.438 <7`. No `dependencies`. The package never imports `pdfjs-dist` statically; it calls a loader, by default `() => import('pdfjs-dist/legacy/build/pdf.mjs')`.                                                                       | A bundled pdf.js: a megabyte in every install and no way to take a security fix of pdf.js without a release of this package. A required loader with no default: every use starts with boilerplate.                                                                                                |
| P3  | The default is the legacy build, and the package states its own browser floor, the one of that build (2.2): higher than the floor of `ecmact` (D38). The loader option lets an author pick the default build. This is a consequence of D85, not a change of D38, and is reported to the owner as such. | The default build: 12% smaller, and it throws in every browser that lacks one of six recent built-ins (2.2), which no one can see in the three test engines.                                                                                                                                      |
| P4  | The package does not configure pdf.js behind the author's back: the worker URL and the folder of assets come from `configurePdf`. Without a worker URL a document fails with the code `setup` and a message that names the fix.                                                                        | A CDN default (jsDelivr): a third party the embedding site never agreed to, and a version that must match the installed pdf.js exactly. A URL guessed from `import.meta.url`: bundlers rewrite it differently.                                                                                    |
| P5  | `<pdf-viewer>` renders into a shadow root. The blocks are plain elements with classes, in the tree they are placed in, styled by one exported stylesheet `pdfCss`. No block has a shadow root of its own.                                                                                              | Light DOM for the viewer (D77's default): the text layer positions every span absolutely and a host page's `span`, `*` or `line-height` rule breaks it. A shadow root per page: a selection could not run from one page to the next, and D77 forbids a boundary that something outside refers to. |
| P6  | Search is the package's own: it reads the text of each page with `getTextContent`, matches a normalised string, and marks matches by splitting the spans of the text layer.                                                                                                                            | `PDFFindController`: 72 KB gzip of `pdf_viewer.mjs` with its event bus and link service, built for pdf.js's own viewer. The CSS Custom Highlight API: no DOM change, but not verified inside shadow trees in the three engines.                                                                   |
| P7  | Print goes through an `about:blank` iframe that holds one image per page, drawn with the `print` intent; the iframe's own `print()` is called. The host page is not touched.                                                                                                                           | pdf.js's way, a print container in `body` and `@media print` rules that hide everything else: it rewrites how a foreign page prints. Opening the file in a new tab: leaves the page and does nothing for a dropped file.                                                                          |
| P8  | The viewer is registered by a call, `definePdfViewer(name?, options?)`. Importing the package registers nothing.                                                                                                                                                                                       | Registration on import: a side effect that defeats tree shaking, and `defineWidget` throws when the name is taken.                                                                                                                                                                                |
| P9  | Events of the viewer are `pdf-load`, `pdf-error`, `pdf-pagechange`. They are not named `load` and `error`.                                                                                                                                                                                             | `error`: the event bubbles to `window`, where error monitors listen for exactly that name.                                                                                                                                                                                                        |
| P10 | A failed cross-origin fetch is classified with one `HEAD` request in `no-cors` mode (2.3): an opaque answer means `cors`, a rejection means `network`. With a proxy configured, a `cors` failure is retried through the proxy, and only then.                                                          | Always through the proxy: every file with correct CORS headers would cost the proxy a request. No classification: the most common failure of an embedded viewer would read "Failed to fetch".                                                                                                     |
| P11 | The proxy is a second entry point, `@ecmact/pdf/proxy`: a function that returns a `fetch` handler written against the Fetch API only. It refuses to be constructed without a list of allowed target hosts, and `*` is not a host.                                                                      | Proxy code copied into the starter: a security fix would never reach the copies. A package of its own: a third release train for 200 lines.                                                                                                                                                       |
| P12 | The proxy does not serve ranges: it answers with the whole file after checking its first bytes, and the viewer sets `disableRange` for a proxied URL.                                                                                                                                                  | Passing `Range` through: a 206 answer cannot be checked for being a PDF, so the proxy would relay any bytes of an allowed host.                                                                                                                                                                   |
| P13 | `--template pdf` is a third starter: an overlay on `base`, like `widget`. Its embeddable build is an ES module (`<script type="module">`), because the `iife` format cannot load pdf.js lazily. The worker and the assets are copied next to the script by a script of the starter.                    | An `iife` file: Rollup inlines dynamic imports in that format, so every visitor would download pdf.js with the page. A copy plugin: a new dependency of the starter for one `cp`.                                                                                                                 |
| P14 | The starter does not contain the proxy. The guide shows the ten lines and the Wrangler configuration.                                                                                                                                                                                                  | A `proxy/` folder in every starter: Wrangler as a dependency of authors who never need it.                                                                                                                                                                                                        |
| P15 | The first version does not turn on the renderer worker (`rendererSrc`): pages are drawn on the main thread, in idle slices that pdf.js already yields.                                                                                                                                                 | Turning it on: a third file to host and a second worker under the same CSP questions, for a feature that is new in pdf.js 6. It can be an option later.                                                                                                                                           |
| P16 | Texts of the viewer are English, and every one of them can be replaced through `labels`.                                                                                                                                                                                                               | A set of built-in languages: each needs a reviewer who speaks it. A Russian set can follow with the documentation.                                                                                                                                                                                |
| P17 | Tests that need real pdf.js (a canvas, a worker, layout) live in `packages/pdf/tests/browser/`, a closed list checked by a structure test, and run in the three engines. Everything else is tested with a fake library passed through the loader, in happy-dom and in the engines. This is Q2.         | Mocked tests only: no acceptance criterion about what is drawn or selected would have evidence from an engine.                                                                                                                                                                                    |
| P18 | The project runs no proxy of its own. The demo of the site reads a PDF from the site's own origin. This is Q3.                                                                                                                                                                                         | A public proxy of the project: an open-ended cost and an abuse surface under the owner's account.                                                                                                                                                                                                 |

### 2.6 Not verified

- The password flow was read in the source (2.2) and not run: no tool on this machine writes an encrypted PDF. F4 needs a fixture (section 7.1).
- Browsers older than the three engines of 2.3. The floor of the legacy build is the statement of the pdf.js FAQ, not a measurement.
- What a real print dialog produces from the iframe of P7, and whether Safari prints an iframe that is not visible. The probe only shows that the image arrives and that `print` exists.
- The WebAssembly paths under a CSP without `'wasm-unsafe-eval'`: the sample has no PostScript function, JBIG2 or JPEG 2000 image. The fallbacks were read, not run.
- A document that needs `cmaps/` or `standard_fonts/` when no asset folder is configured.
- Whether `getDocument({ data })` detaches the caller's buffer. D06 is written so that it does not matter.
- How Vite splits the lazy `import()` of pdf.js in an ES-module library build, and that a URL built from `import.meta.url` at run time is left alone. The starter's test proves it or the plan changes P13.
- Whether the npm scope `@ecmact` is free.
- The Cloudflare binding and limits were read in the documentation, not run.
- Canvas size limits of mobile browsers. V11 takes a conservative cap; the number is not a measurement.
- What happy-dom 21 offers for `canvas`, `Worker` and `IntersectionObserver`.

## 3. Terms

| Term        | Meaning here                                                                                                               |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| Block       | An exported function of the package that returns an element or a reactive object and can be used without the ready viewer. |
| Viewer      | The ready widget `<pdf-viewer>`, registered by `definePdfViewer`.                                                          |
| Host page   | The page a viewer is embedded in; it may belong to someone else and may have a strict CSP.                                 |
| Loader      | The function that imports pdf.js, `PdfConfig.pdfjs`.                                                                       |
| Library     | pdf.js, the module the loader returns.                                                                                     |
| Worker      | The script of pdf.js that parses a file off the main thread.                                                               |
| Fake worker | pdf.js's own fallback: the worker code on the main thread.                                                                 |
| Assets      | The folders `cmaps/`, `standard_fonts/`, `wasm/` and `iccs/` of `pdfjs-dist`.                                              |
| Text layer  | Transparent, positioned spans over the canvas of a page; they make its text selectable and searchable.                     |
| Source      | What a document is opened from: a URL, a `Blob` (a `File` is one), an `ArrayBuffer` or a `Uint8Array`.                     |
| Proxy       | A small server that fetches a PDF from an allowed host and returns it with CORS headers.                                   |
| Starter     | What `create-ecmact --template pdf` writes.                                                                                |

## 4. Scope

In scope, version 0.1.0 of the package and the matching `create-ecmact` release:

- The blocks, the viewer, the proxy entry point and the starter of section 5.
- Two guides in English and Russian, and a live demo on the site.
- Tests in happy-dom and in the three engines, size rows, the release workflow.

Out of scope (each can be a later version; none is prevented by this design):

- Links inside pages, form fields, annotations of any kind, editing, signatures, XFA forms, scripts of a document. The library's annotation layer, editor and sandbox are not loaded; `enableXfa` stays `false`.
- Rotation, two-page spreads, horizontal scrolling, presentation mode, pinch zoom and zoom with the wheel.
- The reading order and the structure tree of a tagged PDF: the text layer is in the order of the file.
- Search across a page break, with regular expressions, or that ignores diacritics.
- Saving a changed document: download returns the bytes that were opened.
- The renderer worker (P15) and WebGPU drawing.
- Built-in translations of the viewer's texts (P16).
- Server-side rendering of pages, and any use in Node.
- A change of `ecmact`: no export, no behaviour, no dependency. If the implementation finds it needs one, it stops and reports.

## 5. User stories, acceptance criteria and requirements

Requirement ids: P package and loading, D document, G page, S search, N thumbnails and outline, F download and print, V viewer, A accessibility, X proxy, C starter, M documentation, Q tests, sizes and release. Wireframes W01-W08 and diagrams D1, D2 are in `docs/sessions/09122026-PdfWidgets/index.html`. Signatures are in section 6.

### US1 The package and the lazy library

As an author I want to add the package without paying for pdf.js until a document is shown, and without the package choosing hosts for me.

Requirements:

- P01 `packages/pdf` is a workspace with its own `package.json`, build, type check, lint and tests; `sideEffects` is `false`; the published files are `dist` only; the license is MIT, and the README names pdf.js and its license.
- P02 `peerDependencies` are `ecmact` and `pdfjs-dist` in the ranges of P2; there are no `dependencies`. The built files contain no code of either peer.
- P03 Importing any export runs nothing: no element is registered, no stylesheet is created, the loader is not called.
- P04 The loader is called the first time a document has a source, once; its promise is shared by every document of the page. A rejected loader is not cached: the next `refetch` calls it again.
- P05 `configurePdf` merges options with those set before. `workerSrc` is written to the library's `GlobalWorkerOptions.workerSrc` when the library has loaded, unless the library already has a `workerSrc` or a `workerPort`.
- P06 `assets` is a folder URL with the layout of `pdfjs-dist`; the package passes `cMapUrl`, `standardFontDataUrl`, `wasmUrl` and `iccUrl` from it, each with a trailing slash. Without `assets` none of the four is passed.
- P07 The package and everything it renders assign no `innerHTML`, use no `html` prop, no `eval`, no inline event handler attribute and no `style` attribute written as a string; styles reach a shadow root as constructable stylesheets, through `defineWidget`.
- P08 The types of the package refer to the types of `pdfjs-dist` with `import type` only, and pass the consumer check of 7.1.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                        | Verified by                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| AC-01 | A page imports the package, calls `definePdfViewer()` and has a `<pdf-viewer>` without `src`: the loader is not called and no request for a file of pdf.js is made.                             | a test with a counting loader                  |
| AC-02 | Two viewers get a `src` at once: the loader is called once and both show their document.                                                                                                        | a test with a fake library; a browser test     |
| AC-03 | The built `dist` contains neither the string `GlobalWorkerOptions =` nor a copy of `signal` of `ecmact`: both peers stay external.                                                              | a check on the build output                    |
| AC-04 | Error case: the loader rejects (as under `script-src 'self'`, 2.3). The document has an error with the code `library` and the rejection as `cause`; after `refetch` the loader is called again. | a test with a rejecting loader                 |
| AC-05 | Error case: no `workerSrc` is configured and the library has none. The error has the code `setup` and its message contains `configurePdf({ workerSrc`.                                          | a test with the real library, in three engines |
| AC-06 | Edge case: the application set `GlobalWorkerOptions.workerPort` itself before the first document. The package does not write `workerSrc`, and the document loads.                               | a test with a fake library                     |

### US2 A document and its failures

As an author of a viewer I want a document as a `resource` that tells me why it failed, so that I can show the reader something better than "Failed to fetch".

Requirements:

- D01 `pdfDocument(source, options)` returns a `PdfDocument`: a `Resource` of the library's document proxy with `progress`, `password`, `name` and `unlock` (6.1). It is built on `resource` and has its rules: the source may be a value or a function, a function is followed, only the latest load counts, and it is disposed with its owner.
- D02 Without a source (`undefined`) there is no load: `data` is `undefined`, `loading` is `false`, `error` is `undefined`.
- D03 When a load is replaced, aborted or disposed, its loading task is destroyed, which ends its worker; when a loaded document is replaced or disposed, its task is destroyed too. No worker outlives its document.
- D04 `progress` is the loaded share from 0 to 1 while a load with a known total runs, otherwise `undefined`.
- D05 Sources: a string or `URL` is fetched by the library, without credentials unless `withCredentials` is set, with `httpHeaders` when given. A `Blob` is read with `arrayBuffer()`. `name` is the name of a `File`, else the last path segment of the URL when it ends in `.pdf`, else `document.pdf`.
- D06 An `ArrayBuffer` or `Uint8Array` given as a source is still usable by the caller after the load: the package hands the library a copy.
- D07 Every failure is a `PdfError` with a `code` and the original error as `cause`:

| Code        | When                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `library`   | the loader rejected                                                                                                                      |
| `setup`     | no worker URL (P4)                                                                                                                       |
| `not-found` | `ResponseException` with `missing`                                                                                                       |
| `http`      | any other `ResponseException`; `status` is set                                                                                           |
| `cors`      | `UnknownErrorException` for a URL on another origin, and the `no-cors` `HEAD` request resolved (P10)                                     |
| `network`   | `UnknownErrorException` otherwise: the same origin, or the `HEAD` request rejected                                                       |
| `proxy`     | the retry through the proxy failed; `status` is the proxy's answer when there was one, and `cause` is a `PdfError` of the direct attempt |
| `invalid`   | `InvalidPDFException`                                                                                                                    |
| `print`     | a page image was blocked or printing could not start (F06)                                                                               |
| `unknown`   | anything else                                                                                                                            |

- D08 The classifying request is sent only after a failure, only for another origin, with `method: 'HEAD'`, `mode: 'no-cors'`, `credentials: 'omit'`, and is aborted with the load.
- D09 With a proxy (`options.proxy`, else `PdfConfig.proxy`) a `cors` failure is followed by one load of `<proxy>?url=<encoded source>` with `disableRange`. No other code is retried, and a same-origin source never reaches the proxy. `options.proxy: false` turns the configured proxy off for one document.
- D10 When the library asks for a password, `password` becomes `'needed'`, or `'incorrect'` after a wrong one, and `loading` stays `true`. `unlock(text)` passes it on. `options.password` is tried first, without the state `'needed'` being shown. A wait for a password ends like any load: by a new source, `refetch` or `dispose`.
- D11 The package sends nothing anywhere except the requests above and the files of the library; it reports no usage.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                               | Verified by                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| AC-01 | A URL of the fixture with two pages: `loading` is `true`, then `data.numPages` is 2, `error` is `undefined`, and `progress` was a number between 0 and 1 on the way.                                   | a browser test, three engines                       |
| AC-02 | A `File` made from the fixture's bytes loads; `name` is the file's name; the `Uint8Array` the test passed in another run still has its length afterwards.                                              | a browser test                                      |
| AC-03 | The source signal changes while the first file loads: the first task is destroyed, only the second document arrives, and the count of live workers the test can observe returns to one.                | a test with a fake library; a browser test          |
| AC-04 | Error case: the fixture is served from another origin without `Access-Control-Allow-Origin`. `error.code` is `cors`. Served from a port nobody listens on, it is `network`.                            | a browser test with two origins of the test server  |
| AC-05 | Error case: a 404 gives `not-found`, a 500 gives `http` with `status` 500, a text file gives `invalid`.                                                                                                | a browser test                                      |
| AC-06 | Error case: an encrypted fixture. `password` is `'needed'` and `loading` is `true`; `unlock('wrong')` gives `'incorrect'`; `unlock` with the right one gives the document and `password` `undefined`.  | a browser test with the encrypted fixture           |
| AC-07 | Edge case: with a proxy set, the `cors` case of AC-04 requests `<proxy>?url=...` once and loads; a source with CORS headers never requests the proxy; a failing proxy gives `proxy` with its `status`. | a browser test with a stub proxy in the test server |
| AC-08 | Edge case: `dispose` while the password is awaited rejects nothing into the console, and the worker is gone.                                                                                           | a browser test that reads the console               |

### US3 A page with its text

As an author of a viewer I want one element per page that draws itself sharply, lets the reader select text, and frees its memory when it is far away.

Requirements:

- G01 `pdfPage(props)` returns an element with the class `em-pdf-page` and the box of the page at the current scale: the size in CSS pixels is the page's size in points times 96/72 times `scale`. Before the page object is loaded the box has the size of `placeholder`, or of US Letter without one.
- G02 It draws when it comes within one viewport height of the visible part of its scroll container (an `IntersectionObserver`), into a canvas whose backing store is the box times `devicePixelRatio`. Above 16,777,216 pixels the backing store is scaled down to that area and the canvas is stretched by CSS.
- G03 A change of `scale` cancels the running render, resizes the box at once, and draws again; the old picture is stretched until the new one is ready, never blank.
- G04 With `textLayer` (default `true`) the text layer is built after the canvas, with the library's `TextLayer`, inside the same element. `pdfCss` defines the custom properties and rules of 2.2 that the layer needs, under the package's class names.
- G05 Text can be selected with the mouse, touch and keyboard, within a page and from one page to the next, and copied. The layer has `forced-color-adjust: none` and transparent text, as in pdf.js.
- G06 A page farther than three viewport heights from the visible part releases its canvas (its backing store is set to zero) and its text layer, calls the page's `cleanup()`, and keeps its box.
- G07 The element has `role="region"` and `aria-label` "Page N" (a label, P16); the canvas is hidden from assistive technology; the text layer is what a screen reader reads.
- G08 A page that fails to draw shows a short text in its box ("This page could not be shown") and reports the error to the `error` handler of ECMact in scope; the other pages are not affected.
- G09 Removing the element cancels its render, its text layer and its observer.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                               | Verified by                                   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| AC-01 | Page 1 of the fixture at scale 1 in a visible container: the canvas has pixels that are not white, and its backing width is the box width times `devicePixelRatio`.                    | a browser test, three engines                 |
| AC-02 | Inside a shadow root, a mouse drag over the first line selects it: `getSelection().toString()` contains "Sample document" (the measurement of 2.3 as a permanent test).                | a browser test, three engines                 |
| AC-03 | `scale` goes from 1 to 2: the box doubles in the same task, one render is cancelled or finished, and the final backing width has doubled.                                              | a browser test                                |
| AC-04 | A page three viewports below the fold has no backing store and no spans; scrolled into view it draws; scrolled far away it releases both.                                              | a browser test with a tall container          |
| AC-05 | Error case: the library's `render` rejects for one page (a fake library): that page shows the text of G08, the handler given by `error` receives the error, the next page still draws. | a test with a fake library                    |
| AC-06 | Edge case: a scale that would need more than the cap: the backing store stays at or under 16,777,216 pixels and the box has the requested size.                                        | a test with a fake library that records sizes |
| AC-07 | Edge case: the element is removed during a render: the render task's `cancel` is called and nothing is logged.                                                                         | a test with a fake library; a browser test    |

### US4 Search

As a reader I want to find a word in the whole document, see how many times it occurs and step through the places.

Requirements:

- S01 `pdfSearch(document, query, options)` returns a reactive object with `matches`, `current`, `searching`, `next`, `previous` and `dispose` (6.1). It follows the document, the query and the options.
- S02 It reads the text of the pages in order, one page at a time, keeps the text of a page for the life of the document, and publishes the matches of each page as it finishes, so that the first results appear before the last page is read.
- S03 Matching: the items of a page are joined in the order of the file, with a space where an item ends a line; text and query are normalised with the library's `normalizeUnicode` and, unless `matchCase`, compared in lower case; `wholeWords` accepts a match only between characters that are not letters or digits. An empty query, or one of white space only, has no matches. A match never spans two pages (section 4).
- S04 `current` is the index of the selected match or -1. A new result set selects the first match on or after the page given by `options.from`, else the first. `next` and `previous` wrap around.
- S05 `pdfPage` takes `highlights`, the matches of its page, and marks them in its text layer by wrapping the matched characters in elements with the class `em-pdf-match`; the one that is `current` also has `em-pdf-match-current`. Marks are removed and written again when the list changes, and the text content of the layer is the same with and without marks.
- S06 The two marks differ by more than hue: the current one has an outline, also in forced colours.
- S07 A new query, document or option abandons the running pass; nothing of an abandoned pass is published.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                               | Verified by                                |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| AC-01 | In the fixture, "page" (lower case) finds the occurrences on both pages in page order; `current` is 0; `next` twice then `previous` three times wraps to the last match.               | a test with a fake library; a browser test |
| AC-02 | `matchCase` and `wholeWords` each remove the matches a table of cases says they remove (a different case; a word inside a longer word).                                                | a table test, happy-dom and engines        |
| AC-03 | A rendered page with two matches has two `em-pdf-match` elements, one of them current; after `next` the other is current; the layer's `textContent` equals the one without highlights. | a browser test                             |
| AC-04 | Error case: `getTextContent` rejects for page 2 (a fake library): the matches of the other pages are published, `searching` ends, and the error goes to the `error` handler once.      | a test with a fake library                 |
| AC-05 | Edge case: the query changes while page 1 of a slow fake document is read: no match of the old query is ever in `matches`.                                                             | a test with a fake library                 |
| AC-06 | Edge case: an empty query and a document with no text (a scanned page) both give no matches and `searching` `false`.                                                                   | a test with a fake library                 |

### US5 Thumbnails and the outline

As a reader I want to see small pictures of the pages and the table of contents of the file, and jump with either.

Requirements:

- N01 `pdfThumbnail(props)` returns an element that draws its page into a canvas of `width` CSS pixels (default 120), when it becomes visible in its scroll container, once. It never builds a text layer.
- N02 `pdfOutline(document)` is a `Resource` of the outline as a tree of `{ title, bold, italic, dest, url, items }`; a document without an outline gives an empty array.
- N03 `pdfDestinationPage(document, dest)` resolves a destination, named or explicit, to a page number from 1, or to `undefined` when it cannot be resolved.
- N04 An outline entry with `url` is offered as a link only for the `http:`, `https:` and `mailto:` schemes, with `rel="noopener noreferrer"` and `target="_blank"`; any other scheme is shown as plain text.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                   | Verified by                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| AC-01 | A thumbnail of page 2 in a visible container has a canvas 120 CSS pixels wide with pixels that are not white; one outside the container has drawn nothing. | a browser test                |
| AC-02 | The outline of the fixture is one entry, "Sample document", and `pdfDestinationPage` gives 1 for its destination.                                          | a browser test, three engines |
| AC-03 | Error case: a destination that names nothing, and a reference `getPageIndex` rejects, both resolve to `undefined` and reject nothing.                      | a test with a fake library    |
| AC-04 | Edge case: a document without an outline gives `[]`; an entry whose `url` starts with `javascript:` is rendered without a link.                            | a test with a fake library    |

### US6 Download and print

As a reader I want to keep the file and to print it, without the page around the viewer changing.

Requirements:

- F01 `pdfDownload(document, name)` reads the bytes with `getData()`, and saves them as `application/pdf` under `name` through a temporary link with `download`; the object URL is revoked afterwards.
- F02 `pdfPrint(document, options)` returns a job with `progress`, `done` and `cancel` (6.1). It draws the pages one after another with the `print` intent at `dpi` (default 150), turns each into an image, and collects them in an `about:blank` iframe that is in the page but takes no space. The iframe's document has one page box per PDF page, of that page's size, without margins.
- F03 When every image has decoded, the iframe's `print()` is called. After `afterprint`, or on `cancel`, the iframe and every object URL are removed.
- F04 At most one page is being drawn at a time, and a canvas is released as soon as its image exists.
- F05 The host page's DOM outside the viewer changes only by that one iframe, and no stylesheet is added to the host document.
- F06 When an image does not decode (2.3: a policy without `img-src blob:`) or `print` throws, `done` rejects with a `PdfError` of the code `print`, and F03's cleanup runs.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                  | Verified by                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| AC-01 | Download of the fixture clicks a link whose `download` is the given name and whose `href` is a `blob:` URL of the fixture's length; the URL is revoked.                                                   | a browser test that replaces `URL.createObjectURL` with `vi.stubGlobal` |
| AC-02 | Print of the two-page fixture, with the iframe's `print` replaced by a spy: the iframe holds two decoded images, `print` is called once, `progress` reached 1, and after `afterprint` the iframe is gone. | a browser test, three engines                                           |
| AC-03 | `cancel` after the first page: the second is not drawn, `print` is not called, the iframe is gone, `done` resolves.                                                                                       | a test with a fake library                                              |
| AC-04 | Error case: an image that fails to decode rejects `done` with the code `print`, and nothing of the job stays in the DOM.                                                                                  | a test that makes `decode` reject                                       |
| AC-05 | A real printout of the fixture from Chromium, Firefox and Safari shows both pages at their size, and nothing of the page around the viewer.                                                               | by hand, by the owner, once before the release; the result in the PR    |

### US7 The ready viewer

As an author I want to write `<pdf-viewer src="...">` and get a viewer a reader can use with a mouse, a keyboard, a touch screen and a screen reader.

Requirements:

- V01 `definePdfViewer(name = 'pdf-viewer', options)` registers the widget with `defineWidget` and a shadow root, and returns its class. Its `render` uses only exports of the package: no private path into a block.
- V02 Attributes, all reactive: `src`; `page` (a number, default 1: the page shown first, and again when the attribute changes); `zoom` (`page-width` by default, `page-fit`, or a percentage from 25 to 400 as a number); `sidebar` (`thumbnails`, `outline`, or absent for closed); `proxy`; `open-file` (a boolean).
- V03 The element has `open(source)`, `goToPage(number)` and the read-only `document`; they exist from the moment it is connected.
- V04 Layout W01: a toolbar and a scrolling column of pages, each a `pdfPage`. The host is `display: block` with a height of 600 px that the page overrides; the widget never grows with its document.
- V05 The page number shown is that of the page with the largest visible part. Previous, next, the page field and `goToPage` scroll the column; the field accepts only 1 to the number of pages and restores its value otherwise.
- V06 Zoom: `page-width` and `page-fit` follow the size of the widget (a `ResizeObserver`), the steps of the two buttons are 25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400 percent, and a change keeps the point at the top of the visible part in place.
- V07 The sidebar (W02) has two tabs, pages and outline. A thumbnail is a button that goes to its page, and the current one is marked. An outline entry with children can be opened and closed, starts closed below the first level, and goes to its page when activated.
- V08 Search (W03) opens from its button, and with Ctrl+F or Cmd+F while the focus is inside the viewer; the field feeds `pdfSearch` 250 ms after the last keystroke; Enter and Shift+Enter step; Escape closes it and returns the focus to the button. The current match is scrolled into view. The count reads "N of M", "M so far" while pages are being read, and "No matches".
- V09 States: W07 without a source; W04 while loading, with a percentage only when `progress` is known; W05 for an error, with a heading and a sentence per code of D07 and "Try again", which calls `refetch`; W06 for a password.
- V10 With `open-file` the toolbar has "Open", W07 and W05 offer the file dialog, and a file dropped on the viewer is opened when it is a PDF by type or by name; other files are refused with a message. Without `open-file` a drop is not intercepted.
- V11 Download and print buttons call the blocks; print shows its progress and can be cancelled; their failures are shown as a message that goes away and do not replace the document.
- V12 Events, composed: `pdf-load` with `{ pages }`, `pdf-error` with `{ code, message, status }`, `pdf-pagechange` with `{ page }`. None is fired for a state that did not change.
- V13 Look: system fonts and neutral colours, in a light and a dark variant by `prefers-color-scheme`; the custom properties `--pdf-accent`, `--pdf-surface`, `--pdf-canvas`, `--pdf-text`, `--pdf-border`, `--pdf-radius`, `--pdf-font`; the parts `toolbar`, `sidebar`, `pages`. `options.css` is added after the built-in stylesheet.
- V14 Under 480 px of the widget's own width (a container query, W08) the secondary actions move into a "More" menu and the sidebar covers the pages. A browser without container queries keeps the wide layout.
- V15 Every text comes from `labels` (6.1); a label that takes numbers is a function.

Accessibility (A):

- A01 Every control is a native `button`, `input`, `select` or `a`, reachable with Tab in visual order, with a visible focus ring and an accessible name; an icon alone is never the name. The toolbar is a `role="group"` with a label, without arrow-key navigation.
- A02 The column of pages can be focused and scrolled with the keyboard as any scrolling element; nothing but the shortcuts of V08 is taken from the browser.
- A03 The search count and the loading text are polite live regions; an error state is an alert; the widget is `aria-busy` while loading.
- A04 The password prompt is a native modal `dialog` with a labelled `type="password"` field with `autocomplete="off"`; it returns the focus when closed. The password is kept in no attribute, storage or event.
- A05 The current thumbnail has `aria-current="page"`; an outline entry with children has `aria-expanded`; the sidebar button has `aria-expanded` and `aria-controls`.
- A06 Contrast of text and of the focus ring meets WCAG 2.2 AA in both variants; every pointer target is at least 24 by 24 CSS pixels; in forced colours every control and both search marks stay visible.
- A07 With `prefers-reduced-motion: reduce` no scroll is animated.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                 | Verified by                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| AC-01 | `<pdf-viewer src>` with the fixture, in HTML only: page 1 is drawn, the field says 1 and the total 2, and `pdf-load` fired once with `{ pages: 2 }`.                                                                     | a browser test, three engines                          |
| AC-02 | Next, the field with "2" and Enter, `goToPage(1)`, and scrolling each change the visible page, the field and fire `pdf-pagechange` once per change; "7" in the field is put back.                                        | a browser test                                         |
| AC-03 | Zoom in from `page-width` picks the next step above the current scale; `zoom="page-fit"` makes a whole page fit the column; resizing the widget changes the scale of `page-width` and not of a percentage.               | a browser test                                         |
| AC-04 | With the keyboard only: Tab reaches every control of W01 in order, Ctrl+F opens search, typing finds, Enter steps, Escape closes and the focus is on the search button.                                                  | a browser test that sends keys                         |
| AC-05 | The sidebar opens, a click on thumbnail 2 goes to page 2 and marks it current, the outline tab lists "Sample document", and activating it goes to page 1.                                                                | a browser test                                         |
| AC-06 | Error case: for each code of D07 that a load can produce, W05 shows that code's heading, `pdf-error` carries the code, and "Try again" loads again.                                                                      | a table test with a fake library                       |
| AC-07 | Error case: the encrypted fixture opens W06 as a modal dialog; a wrong password shows the message and keeps the dialog; the right one shows the document; Cancel leaves the state with a button that reopens the dialog. | a browser test                                         |
| AC-08 | Edge case: with `open-file`, a dropped PDF file opens and a dropped image shows the refusal; without it a drop reaches the page's own listener.                                                                          | a browser test with synthetic drop events              |
| AC-09 | Edge case: at 360 px of width the "More" menu holds zoom, search, open, download and print, and each still works.                                                                                                        | a browser test                                         |
| AC-10 | Edge case: the element is removed while loading and put into another parent: no error is logged, no worker is left from the first run, and the document loads again.                                                     | a browser test                                         |
| AC-11 | An automated accessibility check of W01, W03, W05 and W06 finds no violation of A01, A03, A05, and the contrast pairs of A06 are computed from the stylesheet's values.                                                  | a test of names, roles and contrast; no new dependency |
| AC-12 | The viewer works on a page with `default-src 'none'; script-src 'self'; connect-src 'self'; worker-src 'self'; img-src blob:` when everything is on the page's origin: no violation is reported.                         | a browser test with the policy in a `meta` element     |

### US8 The proxy

As an author whose PDFs live on a server I cannot configure I want a proxy I deploy myself in a few minutes, that only ever serves PDFs from the hosts I named to the pages I named.

Requirements:

- X01 `createPdfProxy(options)` from `@ecmact/pdf/proxy` returns `{ fetch(request, env) }`. The module imports nothing: not `ecmact`, not `pdfjs-dist`, not the rest of the package, and uses only `fetch`, `Request`, `Response`, `Headers`, `URL` and streams.
- X02 `allowedHosts` is required and not empty; an entry is a host name or `*.` and a domain, which matches its subdomains only. An empty list, `*`, an IP address or an entry with a scheme, port or path throws when the proxy is created.
- X03 `allowedOrigins` is required: the origins of the pages that may use the proxy. A request needs an `Origin` header that is in the list, or it gets 403; the answer carries `Access-Control-Allow-Origin` with that origin and `Vary: Origin`. The single entry `*` allows any page and answers with `*`.
- X04 The contract is `GET` or `HEAD` to `?url=<absolute URL>`; `OPTIONS` is answered as a preflight; another method gets 405. The target must be `https:`, on the default port, without credentials, with a host that matches X02, or the answer is 400 (malformed) or 403 (not allowed).
- X05 The request to the target carries `Accept: application/pdf` and a fixed `User-Agent`, and nothing of the caller: no cookie, authorization, referrer or range.
- X06 Redirects are followed by hand, at most three, and each `Location` is checked as in X04; a redirect to a host that is not allowed is a 403.
- X07 Only a target answer of 200 is relayed. The body must begin with `%PDF-` within its first 1024 bytes, or the answer is 415. A `Content-Length` above `maxBytes` (default 52,428,800) is a 413 before any byte is relayed, and a body that grows past it is cut and the connection closed.
- X08 The relayed answer has `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cross-Origin-Resource-Policy: cross-origin`, `Cache-Control` from `cacheControl` (default `public, max-age=3600`), and the target's `Content-Length` when it had one. No other header of the target is passed on.
- X09 With `rateLimiter`, the name of a binding in `env` that has `limit({ key })` (2.4), a caller over the limit gets 429; the key is the `CF-Connecting-IP` header, else the origin. Without the binding in `env` the proxy works without a limit.
- X10 A target that does not answer within `timeout` (default 15,000 ms) is a 504; another failure of the target is a 502. Every refusal is a JSON body `{ "error": "<code>" }` with the CORS header of X03 when the origin is allowed, so that the viewer can read the status.
- X11 The proxy logs nothing and stores nothing.
- X12 The repository holds a deployable example, `packages/pdf/examples/proxy/` (an entry file and `wrangler.jsonc` with empty lists and the rate limit binding), that is not published and is never deployed by a script, a workflow or an agent without the owner's request in that conversation.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                               | Verified by                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| AC-01 | An allowed origin asks for an allowed host that serves the fixture: 200, the fixture's bytes, the headers of X08, `Access-Control-Allow-Origin` equal to the origin.                                   | unit tests with `fetch` replaced, happy-dom and engines  |
| AC-02 | Error case: each of an empty `allowedHosts`, `['*']`, `['10.0.0.1']` and `['https://a.example']` throws when the proxy is created.                                                                     | a table test                                             |
| AC-03 | Error case: a table of refused requests gives the stated status and no request to any target: no `Origin`, a foreign origin, `http:`, a port, credentials in the URL, a host outside the list, `POST`. | a table test that counts target requests                 |
| AC-04 | Error case: a target that answers with HTML is a 415; with `Content-Length` over the limit a 413; with a stream that exceeds the limit the relayed body ends at the limit; a timeout is a 504.         | unit tests with streams                                  |
| AC-05 | Edge case: an allowed host redirects to a host outside the list: 403, and the second host is never requested. Four redirects in a row: 502.                                                            | a unit test                                              |
| AC-06 | Edge case: the request's `Cookie`, `Authorization` and `Range` headers do not appear in the request to the target.                                                                                     | a unit test that records the target request              |
| AC-07 | Edge case: with a limiter that answers `success: false` the answer is 429 and the target is not requested; with `rateLimiter` set and no such binding the request is served.                           | a unit test                                              |
| AC-08 | The example runs under `wrangler dev` and serves the fixture to a local viewer through the `cors` path of US2.                                                                                         | by hand in F4, once; the output in the PR. No deployment |

### US9 The starter

As someone who starts a PDF widget I want `npm create ecmact -- --template pdf` to give me a working viewer whose source is mine.

Requirements:

- C01 `--template pdf` is accepted by the command line, the interactive question and the help text; `Template` becomes `'app' | 'widget' | 'pdf'`. `--tailwind` with it is refused as it is with `widget`.
- C02 The overlay `template/pdf` adds: `src/viewer.ts`, a viewer written with the blocks (a toolbar with paging, zoom and search, the pages, a sidebar with thumbnails) in under 250 lines, registered with `defineWidget`; `src/main.ts`, a demo page; `public/sample.pdf`; `scripts/copy-pdfjs.mjs`; `vite.widget.config.ts`; its `package.json` part with `@ecmact/pdf` and `pdfjs-dist` pinned to the versions it was built with; a README section; one test. Its `_remove` list names the base files it replaces.
- C03 `scripts/copy-pdfjs.mjs` copies the legacy worker and the four asset folders from `node_modules/pdfjs-dist` into `public/pdfjs/`; it runs before `dev` and `build`. `public/pdfjs/` is ignored by git.
- C04 `npm run build` writes `dist/widget/`: one ES module to load with `<script type="module">`, the chunk of pdf.js that it imports only when a document is shown, and `pdfjs/` with the worker and assets. The viewer finds `pdfjs/` relative to its own script, so the folder works from any path and any origin that serves it with CORS headers.
- C05 The starter's own `check` (type check, lint, format, test) and `build` pass in a fresh install, and its test opens `sample.pdf` data through a fake library, without a browser.
- C06 `sample.pdf` is made by a script of this repository, is under 50 KB and has no content that is not the project's own.
- C07 The starter needs the first release of the package: `create-ecmact` with this template is released after it.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                        | Verified by                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AC-01 | `npm run build:all && npm run test:template` passes with the new variant: it scaffolds, installs the packed library and the packed package, and passes `check` and `build`.                                                     | the script, locally and in CI                                                |
| AC-02 | In the built `dist/widget`, served from another origin than a bare HTML page that only has the script tag and `<pdf-widget src>`: the sample is drawn in Chromium, and pdf.js was requested only after the element had a `src`. | a Playwright script run by hand in F4, its output and a screenshot in the PR |
| AC-03 | Error case: `--template pdf --tailwind` exits with the same kind of message as `--template widget --tailwind`, and an unknown template name still lists the valid ones, now three.                                              | tests of `create-ecmact`                                                     |
| AC-04 | Edge case: the `app` and `widget` variants contain no file of the overlay and no `pdfjs-dist` in their `package.json`.                                                                                                          | `tests/project/scaffold.test.ts`                                             |
| AC-05 | The tests and the 100% coverage of the `create-ecmact` workspace pass on Node 22.                                                                                                                                               | `npm test`                                                                   |

### US10 Documentation and the demo

As a reader of the site I want to see a viewer working, embed it in five minutes, and know what my Content Security Policy has to allow.

Requirements:

- M01 Two guides in English and Russian, written by the rules of `CONTRIBUTING.md`, "Writing the documentation", and added to `rewritten` of the translation test: "PDF viewer" (install, `configurePdf`, the tag, attributes, events, theming, sources, the states and error codes, the proxy) and "PDF blocks" (a small viewer built from the blocks, each block's contract).
- M02 The viewer guide has the table of CSP directives per setup, taken from 2.3, and says where it was measured; the sizes of pdf.js it quotes come from a row of `npm run size` (Q05).
- M03 The viewer guide states the browser floor of the package next to the floor of ECMact, and that the two differ (P3).
- M04 The viewer guide has a live `<pdf-viewer>` that reads a sample from the site's own origin. pdf.js is a `devDependency` of the site, and the page requests it only when the demo scrolls into view.
- M05 The README of the package has the install lines, one example and links to the guides. `CONTRIBUTING.md` gets the row of the new package in its release table and the new test commands; `AGENTS.md` gets the commands that join the gate.
- M06 The glossary of `CONTRIBUTING.md` gets the Russian terms the guides need (viewer, text layer, outline, thumbnail, worker), chosen in the plan.

Acceptance criteria:

| AC    | Scenario                                                                                                                                | Verified by                                           |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| AC-01 | The site's tests pass with both guides in both languages: the same blocks, code spans and links.                                        | the translation test of `packages/site`               |
| AC-02 | Every code example of the two guides compiles against the built package.                                                                | the site's example check, or a type test added for it |
| AC-03 | Error case: with the demo's sample file missing, the page shows the viewer's `not-found` state and the rest of the guide is unaffected. | a test of the site                                    |
| AC-04 | Edge case: the built home page and a guide without the demo request no file of pdf.js.                                                  | a check on the built site's module graph              |

### US11 Tests, sizes and the release preparation

As the maintainer I want the package under the same gate as the library, and a release that needs only my tag.

Requirements:

- Q01 The package's tests are in `packages/pdf/tests`, mirroring `src` one file to one, with 100% coverage, measured in the Chromium run. Tests that use a fake library also run in happy-dom, where the same threshold applies to the files they cover alone; the plan lists which files those are.
- Q02 `packages/pdf/tests/browser/` is a closed list checked by the structure test (P17, Q2). Its tests use the real `pdfjs-dist` of the repository's `devDependencies` and a test server that serves the fixtures from two origins.
- Q03 Fixtures in `packages/pdf/tests/fixtures/`: `sample.pdf` (two pages, text, an outline entry), `encrypted.pdf` (the same with a user password), `broken.pdf`. Each under 50 KB, made by a script or a recorded command, and the README of the folder says how.
- Q04 The root scripts run the package: `test:ci` its happy-dom tests, `test:chromium`, `test:firefox` and `test:webkit` its browser tests, and `browsers.yml` with them. The gate of `AGENTS.md` stays one command.
- Q05 `npm run size` gets rows: the viewer alone (without `ecmact` and pdf.js), the blocks a minimal viewer needs, the proxy entry, and the four files of pdf.js of the table in 2.2, read from `node_modules`. Budgets: the viewer at most 14 KB gzip, the proxy at most 2 KB gzip. A budget is a limit checked by the script, not a measurement.
- Q06 The consumer check compiles the built declarations of the package as a consumer does, with `strict` and `skipLibCheck: false`, against the declarations of `pdfjs-dist` 6.5.438.
- Q07 `release-pdf.yml` follows `release-create.yml`: it checks that the tag `pdf-v<version>` matches `packages/pdf/package.json`, runs format, lint, type check and tests, and publishes with provenance. It is added and not run: the tag is the owner's.
- Q08 A known failure in one engine follows the existing rule (`tests/knownFailures.ts`), with the package's tests able to use it.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                               | Verified by                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| AC-01 | The gate of `AGENTS.md` passes on Node 22 with the package in it, in happy-dom and the three engines, with 100% coverage of `packages/pdf/src`.                                        | `npm run lint && npm run format:check && npm run typecheck && npm test` |
| AC-02 | `npm run size` prints the new rows and exits with an error when a budget is exceeded.                                                                                                  | the script; a run with a lowered budget                                 |
| AC-03 | Error case: a file added to `packages/pdf/tests/browser/` that is not on the list, or a source file without a test, fails the structure check.                                         | `npm run test:structure`                                                |
| AC-04 | Edge case: `npm pack` of the package lists only `dist`, `package.json`, the README and the license, and a project that installs the tarball with the two peers type-checks and builds. | the consumer check                                                      |
| AC-05 | Edge case: the release workflow, run on a branch with a tag that does not match the version, stops at its first step.                                                                  | reading the workflow; a dry run without publish, by the owner           |

## 6. Data and interfaces

### 6.1 The proposed signatures

Entry `@ecmact/pdf`. Types of pdf.js are imported as types only.

```ts
import type { Child, Reactive, Resource } from 'ecmact';
import type { PDFDocumentProxy } from 'pdfjs-dist';

/** The pdf.js module the loader returns. */
export type PdfLibrary = typeof import('pdfjs-dist');

export interface PdfConfig {
  /** Imports pdf.js. Default: `() => import('pdfjs-dist/legacy/build/pdf.mjs')`. */
  pdfjs: () => Promise<PdfLibrary>;
  /** The URL of the worker file of the same build and version as the library. */
  workerSrc: string | URL | undefined;
  /** A folder with `cmaps/`, `standard_fonts/`, `wasm/` and `iccs/`, as in `pdfjs-dist`. */
  assets: string | URL | undefined;
  /** The proxy used after a CORS failure. */
  proxy: string | URL | undefined;
}

export const configurePdf: (options: Partial<PdfConfig>) => void;

export type PdfSource = string | URL | Blob | ArrayBuffer | Uint8Array;

export type PdfErrorCode =
  | 'library'
  | 'setup'
  | 'not-found'
  | 'http'
  | 'cors'
  | 'network'
  | 'proxy'
  | 'invalid'
  | 'print'
  | 'unknown';

export class PdfError extends Error {
  readonly code: PdfErrorCode;
  /** The HTTP status, for `http`, `not-found` and `proxy`. */
  readonly status: number | undefined;
  constructor(code: PdfErrorCode, message: string, options?: { cause?: unknown; status?: number });
}

export interface PdfDocumentOptions {
  password?: string;
  withCredentials?: boolean;
  httpHeaders?: Record<string, string>;
  /** Overrides `PdfConfig.proxy` for this document; `false` uses none. */
  proxy?: string | URL | false;
}

export interface PdfDocument extends Resource<PDFDocumentProxy> {
  readonly error: PdfError | undefined;
  readonly progress: number | undefined;
  readonly password: 'needed' | 'incorrect' | undefined;
  readonly name: string;
  unlock(password: string): void;
}

export const pdfDocument: (
  source: PdfSource | undefined | (() => PdfSource | undefined),
  options?: PdfDocumentOptions,
) => PdfDocument;

export interface PdfMatch {
  /** The page, from 1. */
  page: number;
  /** The offset in the normalised text of the page, and the length. */
  start: number;
  length: number;
}

export interface PdfPageProps {
  document: PDFDocumentProxy;
  page: number;
  scale: Reactive<number>;
  textLayer?: boolean;
  /** The size in points to hold before the page is loaded. */
  placeholder?: { width: number; height: number };
  /** The matches of this page, and which of them is current. */
  highlights?: () => { matches: readonly PdfMatch[]; current: PdfMatch | undefined };
}

export const pdfPage: (props: PdfPageProps) => HTMLElement;

export interface PdfThumbnailProps {
  document: PDFDocumentProxy;
  page: number;
  width?: number;
}

export const pdfThumbnail: (props: PdfThumbnailProps) => HTMLElement;

export interface PdfSearchOptions {
  matchCase?: Reactive<boolean>;
  wholeWords?: Reactive<boolean>;
  /** The page a new result set starts from. */
  from?: () => number;
}

export interface PdfSearch {
  readonly matches: readonly PdfMatch[];
  readonly current: number;
  readonly searching: boolean;
  next(): void;
  previous(): void;
  dispose(): void;
}

export const pdfSearch: (
  document: () => PDFDocumentProxy | undefined,
  query: () => string,
  options?: PdfSearchOptions,
) => PdfSearch;

export interface PdfOutlineItem {
  title: string;
  bold: boolean;
  italic: boolean;
  dest: string | unknown[] | null;
  url: string | null;
  items: PdfOutlineItem[];
}

export const pdfOutline: (
  document: () => PDFDocumentProxy | undefined,
) => Resource<PdfOutlineItem[]>;

export const pdfDestinationPage: (
  document: PDFDocumentProxy,
  dest: string | unknown[] | null,
) => Promise<number | undefined>;

export const pdfDownload: (document: PDFDocumentProxy, name?: string) => Promise<void>;

export interface PdfPrintJob {
  /** From 0 to 1; reading it in a reactive function follows it. */
  readonly progress: number;
  readonly done: Promise<void>;
  cancel(): void;
}

export const pdfPrint: (document: PDFDocumentProxy, options?: { dpi?: number }) => PdfPrintJob;

/** The stylesheet of the blocks: the page box, the text layer, the search marks. */
export const pdfCss: string;

export interface PdfLabels {
  page: (number: number) => string;
  pageOf: (total: number) => string;
  matchOf: (current: number, total: number) => string;
  matchesSoFar: (total: number) => string;
  loading: (percent: number | undefined) => string;
  error: Record<PdfErrorCode, { title: string; text: string }>;
  // and one string per control and message of W01-W08; the full list is fixed in the plan
  [key: string]: unknown;
}

export interface PdfViewerOptions {
  labels?: Partial<PdfLabels>;
  css?: string;
}

export interface PdfViewerElement extends HTMLElement {
  open(source: PdfSource): void;
  goToPage(page: number): void;
  readonly document: PDFDocumentProxy | undefined;
}

export const definePdfViewer: (
  name?: string,
  options?: PdfViewerOptions,
) => CustomElementConstructor;
```

Entry `@ecmact/pdf/proxy`:

```ts
export interface PdfProxyOptions {
  allowedHosts: string[];
  allowedOrigins: string[];
  maxBytes?: number;
  timeout?: number;
  cacheControl?: string;
  /** The name of a rate limiting binding in `env`. */
  rateLimiter?: string;
}

export interface PdfProxy {
  fetch(request: Request, env?: Record<string, unknown>): Promise<Response>;
}

export const createPdfProxy: (options: PdfProxyOptions) => PdfProxy;
```

The answers of the proxy:

| Status | `error`        | When                                                                |
| ------ | -------------- | ------------------------------------------------------------------- |
| 400    | `bad-url`      | `url` is missing or not an absolute URL                             |
| 403    | `origin`       | no `Origin`, or one that is not allowed                             |
| 403    | `host`         | the target, or a redirect, is not allowed (X04, X06)                |
| 405    | `method`       | not `GET`, `HEAD` or `OPTIONS`                                      |
| 413    | `too-large`    | `Content-Length` over `maxBytes`                                    |
| 415    | `not-pdf`      | the body does not begin as a PDF                                    |
| 429    | `rate-limited` | the limiter refused                                                 |
| 502    | `upstream`     | the target failed, answered other than 200, or redirected too often |
| 504    | `timeout`      | the target did not answer in time                                   |

### 6.2 What the author writes

An application with a bundler:

```ts
import { configurePdf, definePdfViewer } from '@ecmact/pdf';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

configurePdf({ workerSrc, assets: '/pdfjs/' });
definePdfViewer();
```

```html
<pdf-viewer src="/files/price-list.pdf" style="height: 80vh"></pdf-viewer>
```

The `?url` import is Vite's; the guide shows the equivalent for a setup without it. A proxy, deployed by the author:

```ts
import { createPdfProxy } from '@ecmact/pdf/proxy';

export default createPdfProxy({
  allowedHosts: ['files.example.com'],
  allowedOrigins: ['https://www.example.com'],
  rateLimiter: 'PDF_RATE_LIMITER',
});
```

### 6.3 What a Content Security Policy has to allow

From 2.3, for the host page. The guide carries this table (M02).

| Setup                                                | Needed                                                                         | Without it                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Everything on the page's own origin                  | `script-src 'self'; worker-src 'self'; connect-src` with the origin of the PDF | -                                                                      |
| Library and worker on another origin                 | that origin in `script-src` and, for assets, `connect-src`; `worker-src blob:` | without `blob:` the file is parsed on the main thread: slower, working |
| Print                                                | `img-src blob:`                                                                | print fails with the code `print`; everything else works               |
| A proxy                                              | its origin in `connect-src`                                                    | the `cors` error stays                                                 |
| Trusted Types (`require-trusted-types-for 'script'`) | nothing can be granted                                                         | the main-thread fallback, as in row 2                                  |

`'unsafe-eval'`, `'unsafe-inline'`, `style-src` and `font-src` are not needed. `'wasm-unsafe-eval'` was not needed for the sample; its absence is expected to slow some images and functions down, not to break them (2.6).

### 6.4 Compatibility

- `ecmact`: nothing changes. The package uses `defineWidget`, `resource`, `signal`, `computed`, `effect`, `tags` and types that 3.0 already has; the range starts at 3.1.0 because that is the oldest line still tested.
- `create-ecmact`: a new value of `--template`; the existing two write what they write today.
- pdf.js: the range is one major line. A new major is a new version of this package after its tests pass against it.
- The package is 0.x: its API may change in a minor until 1.0, and the guides say so.

## 7. Tests, sizes and the release

### 7.1 Test strategy

- The loader is the seam. A test passes `configurePdf({ pdfjs: async () => fake })` and needs no module mock; the fake records calls and resolves or rejects on demand. Those tests run in happy-dom and in the three engines.
- What a fake cannot show - pixels, selection, layout, a real worker, real errors of real files, a CSP - is tested in `packages/pdf/tests/browser/` with the real library (Q02), in the three engines. Proposed files of the closed list: `document.test.ts`, `page.test.ts`, `search.test.ts`, `navigation.test.ts`, `print.test.ts`, `viewer.test.ts`.
- The proxy is plain functions over `Request` and `Response`, tested with `fetch` replaced by `vi.stubGlobal` inside each test.
- The encrypted fixture is made once with a tool the plan names, the command is recorded in the fixtures' README, and the password is in the test, because it protects sample data.
- Checks of the browser rules of `AGENTS.md` apply unchanged: `vi.stubGlobal` inside a test, no deleted built-in, `knownFailure` for a defect in one engine.
- By hand, once before the release, by the owner: US6 AC-05 (a real printout) and US11 AC-05. By hand in F4, with the output in the PR: US8 AC-08 and US9 AC-02.

### 7.2 Size budgets

| Row of `npm run size`                   | Budget, gzip | Source                              |
| --------------------------------------- | -----------: | ----------------------------------- |
| the viewer, without `ecmact` and pdf.js |        14 KB | a budget, to be measured in F4      |
| `pdfDocument` and `pdfPage` alone       |         4 KB | a budget, to be measured in F4      |
| the proxy entry                         |         2 KB | a budget, to be measured in F4      |
| pdf.js legacy library and worker        |            - | 2.2: 155,595 and 394,374 bytes gzip |

A budget that F4 cannot meet is reported with the measured number, not raised silently.

### 7.3 What the release needs besides code

- The owner: the npm name (Q1) and, for a scoped name, the organisation; a trusted publisher for `release-pdf.yml`; the tag `pdf-v0.1.0`; then the tag of `create-ecmact` with the starter.
- Order: the package first, the starter after it (C07), the guides with either.

## 8. Risks

| Id  | Risk                                                                                                   | Handling                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R01 | pdf.js changes an API the blocks use inside the 6.x line.                                              | The peer range starts at the tested version; CI installs the newest 6.x in one job and the browser tests run against it.                                                   |
| R02 | The floor of the legacy build is a statement, and Safari is "Mostly" supported.                        | M03 states it as pdf.js's claim; the three engines of CI are the only measured ones.                                                                                       |
| R03 | The author's bundler does not split the lazy import, or rewrites the asset URLs (2.6).                 | US9 AC-02 measures it for the starter; the guide documents Vite and names the option to set elsewhere.                                                                     |
| R04 | Print is the least testable feature: no engine in CI shows a print dialog.                             | F02-F06 are tested up to the call of `print`; the printout is a manual criterion before the release.                                                                       |
| R05 | A long document: hundreds of page elements, their observers, the search text of every page.            | G06 releases canvases and layers; the plan adds a 500-page generated fixture to `npm run bench` and reports memory and time.                                               |
| R06 | The text layer's CSS is copied in meaning from `pdf_viewer.css` and may drift from the library.        | US3 AC-02 fails when the spans stop lining up enough to be selected; R01's job catches it early.                                                                           |
| R07 | A proxy with a careless allow list relays files of an internal host that happens to be public by name. | X02 refuses IP addresses and `*`; the guide says to list only hosts whose every PDF is public. Residual: DNS that points at a private address is not detected in a Worker. |
| R08 | The fake worker hides a misconfiguration: the viewer works, slowly, and nobody notices.                | pdf.js already warns in the console; the guide's CSP table explains the warning.                                                                                           |
| R09 | 100% coverage with code that only a real engine reaches.                                               | Q01 measures coverage in the Chromium run, as the library does for `tests/browser/`.                                                                                       |
| R10 | The 3.2 work (PR #118) changes the starters at the same time.                                          | The overlay touches only its own folder, `scaffold.ts`, `args.ts` and their tests; whichever merges second rebases those few lines.                                        |
| R11 | Ctrl+F inside the viewer surprises a reader who wanted the browser's search.                           | It applies only while the focus is inside the viewer (V08); the browser's own search still finds the text of drawn pages.                                                  |

## 9. To decide

Questions for the owner:

- Q1 The npm name. (a) `ecmact-pdf`: free on 2026-12-09, no organisation to create, the same pattern as `create-ecmact` and the planned `ecmact-ui`. (b) `@ecmact/pdf`, the working name of D85: needs the npm organisation `ecmact`, which only the owner can create and whose availability is not verified; it protects the name space for later packages. Recommended: (a), unless the owner wants the scope for a family of packages, in which case the collection of D77 should take the same form.
- Q2 A closed list `packages/pdf/tests/browser/` with the six files of 7.1 (P17). `AGENTS.md` asks for the owner's decision for a new browser-only area. Recommended: yes.
- Q3 Does the project run a proxy of its own, for the demo or for users (P18)? Recommended: no. The demo reads from the site's origin, and the example of X12 stays undeployed. A yes is a new cloud resource and needs the owner's explicit request to deploy.

Taken under the autonomy rule, for the owner to overrule: P2-P16 of 2.5. The two with the widest effect are P3 (a browser floor above the one of `ecmact`, forced by pdf.js) and P13 (the starter's embeddable build is an ES module, not the `iife` file of the widget starter).
