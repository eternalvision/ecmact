# Specification: PDF widgets - a package of building blocks, a ready `<pdf-viewer>` and a starter

- Version: 1.1 (2026-12-09). 1.0 was the first draft; 1.1 takes in the review of 1.0 by `sdd-reviewer` on Opus 5.5 (26 findings, none rejected) and the owner's answers to Q1, Q2 and Q3. What changed is listed in section 10
- State: approved by the owner on 2026-12-09 (version 1.1); the decisions are D90 of `docs/decisions.md`
- Phase: F1. Written on Fable 5.2 (`claude-fable-5-2`). No code and no plan exist yet
- Tracker: GitHub Issues of `eternalvision/ecmact`, milestone "PDF widgets 0.1", issues #146-#161 (the plan `docs/plans/2026-12-09-pdf-widgets-plan.md`, section 7)
- Assignment: D85 of `docs/decisions.md` (owner, 2026-12-06), with D38 and D77 for the browser rules and D81 for the starters
- Materials: `docs/sessions/09122026-PdfWidgets/`: `index.html` (the diagrams D1, D2 and the wireframes W01-W08), `probe.mjs` (the script behind section 2.3) and `probe-results.txt` (its output, summarised)

The package is `ecmact-pdf` (Q1). D85 calls it by its working name, `@ecmact/pdf`.

## 1. Purpose

ECMact builds widgets that are embedded with one tag in pages their author does not control. A PDF viewer is such a widget, and a common one: a price list, a contract, a manual shown inside a page instead of a link that leaves it. Today the author of that widget has to learn pdf.js alone: where its worker comes from on a foreign page, what a strict Content Security Policy blocks, how to tell a CORS failure from a broken file, how to cancel a render. None of that is specific to one viewer.

Goals:

1. A package, separate from `ecmact`, with building blocks on ECMact: the document as a reactive resource, a page with its text layer, search, thumbnails, the outline, download and print.
2. A ready `<pdf-viewer>` widget made only of those blocks, for the author who wants a viewer and no code.
3. `create-ecmact --template pdf`: a starter whose viewer is source code the author owns and changes.
4. An optional proxy for files whose server sends no CORS headers, as code the author deploys to an own Cloudflare account, which cannot be configured as an open proxy.
5. The core stays as it is: `ecmact` gets no dependency, no new export and no line of PDF code. pdf.js is requested only when a document has a source to load.

Non-goals are in section 4.

## 2. Evidence and decisions

Everything in 2.1-2.4 was read or measured on 2026-12-09, on `main` at `8706a1c` (`ecmact` 3.1.1, `create-ecmact` 0.5.0), with Node 22.23.4, unless it is marked "not verified". The list of what could not be verified is 2.6.

### 2.1 The code today

- `defineWidget(name, render, { attributes, css, shadow })` registers a custom element, renders into an open shadow root by default, reads attributes as reactive props in the type of their defaults (a number default reads the attribute with `Number`, so text gives `NaN`), gives `render` the `host` and an `emit` that dispatches a composed, bubbling, cancelable `CustomEvent`, and throws when the name is taken (`src/widget/widget.ts`). It returns the class and offers no way to add a method to it. When the element leaves the document, what `render` started is stopped in a microtask, and only if the element is still out: an element that is moved keeps its content (`:190-197`).
- The stylesheets of a widget go through `applyStyleSheets`, which adopts constructable stylesheets and puts the sheets of `configure({ styles })` before the widget's own `css` (`src/render/applyStyleSheets.ts`). A shadow root of a widget is therefore not isolated from the shared styles of an application that uses the same copy of `ecmact`.
- `resource(fetcher, options)` returns `{ data, error, loading, refetch, mutate, dispose }`. The fetcher gets an `AbortSignal`, runs again when a signal it read before its first `await` changes, and only the latest run counts (`src/data/resource.ts`). Every run sets `loading` to `true` at once and settles in a microtask at the earliest; `data` keeps its previous value while a new run loads and after it fails. `error` is typed `unknown`. A resource created under an owner is disposed with it.
- Errors of listeners and lifecycle hooks go to an `error` handler through `src/core/errors.ts`, which `src/index.ts` does not export, and `ErrorPhase` has no phase for work that finishes later. A block outside the core cannot report into that channel.
- `Getter<T>` is a signal or a function; `Reactive<T>` also admits the plain value and `null`, `undefined` and `false` (`src/types/props.ts:46-53`).
- `tags` builds HTML elements only: `src` has no `createElementNS`. An SVG icon is a DOM node the package creates itself and passes as a child.
- The repository is an npm workspace, `packages/*`, with `packages/create-ecmact` and `packages/site`. The root `npm test` runs the structure check, happy-dom, the three engines, then `npm run test --workspaces`; `npm run test:ci` is the same without the engines, and CI runs the engines in `browsers.yml`, one job per engine. `release.yml` waits for those jobs; `release-create.yml` does not.
- `create-ecmact` writes `template/base` and lays one overlay over it: `widget` for `--template widget`, `tailwind` for `--tailwind` (`packages/create-ecmact/src/project/scaffold.ts:41-43`); an overlay names the base files it removes in `_remove`. The type is `Template = 'app' | 'widget'`, and `--template widget --tailwind` is refused. The build injects one version, that of `ecmact`. The widget overlay builds its embeddable file in `iife` format.
- Releases: one tag pattern and one workflow per package, published with npm trusted publishing (`CONTRIBUTING.md`, "Release"). A new package needs its own pattern, workflow and trusted publisher.
- The 3.2 specification (branch `docs/release-3-2-spec`, not merged) turns the `app` starter into the router app, keeps `--template widget`, and makes the widget overlay's `_remove` list name the new files of `base` (its P10, K07). It adds `virtualList` with one fixed row height (P8); PDF pages have different heights, so the viewer cannot use it.
- `vite.config.ts` builds the library for `chrome111`, `edge111`, `firefox114`, `safari16.4`: the floor of `ecmact` 3.x.
- What happy-dom 21.0.4 offers for `canvas`, `Worker` and `IntersectionObserver` is not verified (2.6); the tests of section 7 do not depend on it.

### 2.2 pdf.js 6.5.438, read in the package

Source: the npm tarball `pdfjs-dist@6.5.438` (`npm pack`; `latest` on 2026-12-09), its `types/`, `build/pdf.mjs`, `build/pdf.worker.mjs`, `web/pdf_viewer.css` and `README.md`; the FAQ of the project wiki (`mozilla/pdf.js`, "Frequently Asked Questions", read 2026-12-09). Line numbers are of the unminified files of that tarball.

Package:

- License Apache-2.0. `main` is `build/pdf.mjs`, an ES module; there is no `exports` map, so deep paths such as `pdfjs-dist/legacy/build/pdf.mjs` resolve. The only dependency is the optional `@napi-rs/canvas`, for Node.
- Two builds of everything: `build/` and `legacy/build/`. The FAQ: the default build is "intended for _the latest_ browsers", with Firefox and Chrome in its table; the `legacy` build supports "Firefox ESR+", "Chrome 125+", Opera, Chromium Edge, and "Safari 18+" as "Mostly" ("Some missing features/defects have been reported, but no problems in general"). The default build calls `Promise.withResolvers`, `URL.parse`, `Promise.try`, `Map.prototype.getOrInsert`, `Math.sumPrecise` and `Uint8Array.fromBase64` without a fallback; the legacy build carries polyfills for them. Neither build can polyfill CSS: both size the text layer with the CSS function `round(down, ...)` (`setLayerDimensions`, `pdf.mjs:1711-1712`).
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
- `isEvalSupported`, which D85 asks about, no longer exists: the string does not occur in `pdf.mjs`, `pdf.worker.mjs`, `pdf_viewer.mjs` or the types, and neither build calls `eval` or `new Function`. PDF functions are compiled to WebAssembly inside a `try` that falls back to an interpreter (`buildPostScriptWasmFunction`, `pdf.worker.mjs:31692-31703`), and the image decoders (JBIG2, JPEG 2000) and the colour engine ship as `.wasm` files with `*_nowasm_fallback.js` next to them, which the worker loads with `import()` from the `wasmUrl` folder. The switch is `useWasm`, default `true`.
- The worker: pdf.js starts it with `new Worker(src, { type: 'module' })`. When `src` is on another origin than the page, pdf.js itself wraps it: it creates a `blob:` URL whose content is `await import("<src>")` and starts the worker from that (`getWorkerSrc`, `pdf.mjs:7196-7204`). When the worker cannot start, pdf.js warns "Setting up fake worker" and runs the same code on the main thread, loaded with `import(workerSrc)` (`pdf.mjs:17085-17152`, `:17185-17196`).
- A missing or wrong worker URL does not make `getDocument` throw. The failure is caught, the static flag that disables workers is set for the page, the rejected `import(workerSrc)` is cached, and the task rejects with `Setting up fake worker failed: "..."`. Every later load of that copy of the library fails the same way until the page is reloaded. A worker of another version rejects with `The API version "..." does not match the Worker version "..."`.
- A second, optional worker draws pages off the main thread when `GlobalWorkerOptions.rendererSrc` is set; without it pages are drawn on the main thread.
- `PDFDocumentProxy`: `numPages`, `getPage(n)`, `getOutline()`, `getDestination(id)`, `getPageIndex(ref)`, `getData()`, `loadingTask`. `PDFPageProxy`: `getViewport({ scale })`, `render({ canvas, viewport, intent })` returning a `RenderTask` with `promise` and `cancel()`, `streamTextContent()`, `getTextContent()`, `cleanup()`. `getTextContent` already normalises its text.
- `new TextLayer({ textContentSource, container, viewport })` with `render()`, `update({ viewport })`, `cancel()`, the static `cleanup()`, and the outputs `textDivs` and `textContentItemsStr`. It positions its spans with inline styles that refer to custom properties (`--total-scale-factor`, `--scale-round-x`, `--font-height`, `--scale-x`, `--rotate`, `--min-font-size`), which `pdf_viewer.css` defines on `.pdfViewer .page` and `.textLayer` (lines 648-700, 6371-6374). A page that does not load that stylesheet must define them itself.
- pdf.js writes into the document of the page, outside any shadow root: a measuring canvas in `body` that stays until `TextLayer.cleanup()` (`pdf.mjs:16094-16100`), a hidden SVG container for filters (`:12405-12420`), and every font of a document in `document.fonts` (`:12789`), under names that count per copy of the library.
- Search is not part of the library. `PDFFindController` lives in `web/pdf_viewer.mjs` and needs that file's `EventBus` and `PDFLinkService`.
- Errors: the library exports `InvalidPDFException`, `ResponseException` (with `status` and `missing`), `PasswordException`, `AbortException` and `RenderingCancelledException`. `UnknownErrorException` is not exported, and everything pdf.js does not recognise is wrapped in it (`wrapReason`, `pdf.mjs:7496-7515`); it can only be told by its `name`. `PasswordResponses` is `{ NEED_PASSWORD, INCORRECT_PASSWORD }`. When a password is needed the task calls `onPassword(updatePassword, reason)` and waits; without the callback it rejects (`pdf.mjs:17427-17447`).
- `pdf.mjs` assigns no `innerHTML`, calls no `insertAdjacentHTML` and no `document.write`.

### 2.3 What the three engines do, measured

A probe (`docs/sessions/09122026-PdfWidgets/probe.mjs`) serves a host page from one origin and pdf.js plus a sample PDF from another, as a CDN would, with the policy as an HTTP header, and runs 17 cases in the engines Playwright 1.65.1 pins, headless on macOS: Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2. The sample PDF has two pages, embedded fonts, a gradient and an outline entry, and is made by Chromium. In each case the page loads the document, reads the outline, draws page 1 to a canvas, builds the text layer inside a shadow root, drags the mouse over the first line and reads the selection, and puts an image of the page into an `about:blank` iframe. The three engines gave the same answer in every case.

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

- npm, 2026-12-09: `npm view ecmact-pdf` and `npm view @ecmact/pdf` both answer 404, so neither name is published.
- Cloudflare Workers documentation, read 2026-12-09. The rate limiting binding is declared under `ratelimits` in the Wrangler configuration (`name`, `namespace_id`, `simple: { limit, period }`, the period 10 or 60 seconds) and used as `const { success } = await env.NAME.limit({ key })`; the limits are "approximate and apply separately in each Cloudflare location" (`workers/runtime-apis/bindings/rate-limit`). Workers Free allows 100,000 requests a day and 10 ms of CPU per request, time spent waiting on `fetch` not counted; the size of a response body is not limited (`workers/platform/limits`).
- The CSS function `round()` is what the text layer needs (2.2). Which versions of Chrome, Firefox and Safari have it is not verified here (2.6); the package detects it at run time (D12).

### 2.5 Decisions

Decided by the owner:

| Decision       | Text                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D85            | A separate package with blocks and a ready `<pdf-viewer>`; `pdfjs-dist` is a peer dependency loaded lazily; `create-ecmact --template pdf`; the first version has paging and zoom, text selection and search, thumbnails and the outline, download and print; sources are a URL with CORS, an optional proxy on a Cloudflare Worker, and a file chosen or dropped; the proxy is deployed only on the owner's explicit request. |
| D38, D77       | The floor of `ecmact` 3.x; newer features behind detection; light DOM by default, a shadow root only for a leaf that nothing outside refers to.                                                                                                                                                                                                                                                                                |
| `AGENTS.md`    | The 3.x API is stable; no runtime dependency in the library; a tag only on the owner's explicit request; a new browser-only test area needs the owner's decision.                                                                                                                                                                                                                                                              |
| Q1, 2026-12-09 | The npm name is `ecmact-pdf`. No npm organisation is created.                                                                                                                                                                                                                                                                                                                                                                  |
| Q2, 2026-12-09 | `packages/pdf/tests/browser/` is allowed as a closed list of six files (P17).                                                                                                                                                                                                                                                                                                                                                  |
| Q3, 2026-12-09 | The project runs no proxy. The proxy is code an author deploys; the example stays undeployed (P18).                                                                                                                                                                                                                                                                                                                            |

Proposed by this specification and taken under the autonomy rule of `AGENTS.md`; each is listed with its alternatives so that the owner can overrule it.

| Id  | Proposal                                                                                                                                                                                                                                                                                | Alternatives and why not                                                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | The package lives in `packages/pdf` of this repository, has its own version starting at 0.1.0, the tag pattern `pdf-v<version>` and the workflow `release-pdf.yml`.                                                                                                                     | A repository of its own: a second CI, a second set of rules, and the template and the package could no longer be tested together.                                                                                                                                                                 |
| P2  | Peer dependencies: `ecmact` `>=3.1.0 <4` and `pdfjs-dist` `>=6.5.438 <7`. No `dependencies`. The package never imports `pdfjs-dist` statically; it calls a loader, by default `() => import('pdfjs-dist/legacy/build/pdf.mjs')`.                                                        | A bundled pdf.js: a megabyte in every install and no way to take a security fix of pdf.js without a release of this package. A required loader with no default: every use starts with boilerplate.                                                                                                |
| P3  | The default is the legacy build, and the package has its own browser floor, the one of that build (2.2), higher than the floor of `ecmact` (D38). A browser under it gets a stated error, not a broken page (D12). The loader option lets an author pick the default build.             | The default build: its library file is 12% smaller (the pair with the worker 6%), and it throws in every browser that lacks one of six recent built-ins, which no one can see in the three test engines.                                                                                          |
| P4  | The package does not configure pdf.js behind the author's back: the worker URL and the folder of assets come from `configurePdf`. A missing worker URL is found before pdf.js is asked for a document, because pdf.js does not recover from that failure (2.2).                         | A CDN default (jsDelivr): a third party the embedding site never agreed to, and a version that must match the installed pdf.js exactly. A URL guessed from `import.meta.url`: bundlers rewrite it differently.                                                                                    |
| P5  | `<pdf-viewer>` renders into a shadow root. The blocks are plain elements with classes, in the tree they are placed in, styled by one exported stylesheet `pdfCss`. No block has a shadow root of its own.                                                                               | Light DOM for the viewer (D77's default): the text layer positions every span absolutely and a host page's `span`, `*` or `line-height` rule breaks it. A shadow root per page: a selection could not run from one page to the next, and D77 forbids a boundary that something outside refers to. |
| P6  | Search is the package's own: it reads the text of each page with `getTextContent`, matches a folded string, and marks matches by splitting the spans of the text layer.                                                                                                                 | `PDFFindController`: 72 KB gzip of `pdf_viewer.mjs` with its event bus and link service, built for pdf.js's own viewer. The CSS Custom Highlight API: no DOM change, but not verified inside shadow trees in the three engines.                                                                   |
| P7  | Print goes through an `about:blank` iframe that holds one image per page, drawn with the `print` intent, within a budget of pixels; the iframe's own `print()` is called.                                                                                                               | pdf.js's way, a print container in `body` and `@media print` rules that hide everything else: it rewrites how a foreign page prints. Opening the file in a new tab: leaves the page and does nothing for a dropped file.                                                                          |
| P8  | The viewer is registered by a call, `definePdfViewer(name?, options?)`. Importing the package registers nothing. Its methods are put on the prototype of the class `defineWidget` returns, so they exist on an element that was never connected.                                        | Registration on import: a side effect that defeats tree shaking, and `defineWidget` throws when the name is taken. Methods assigned in `render`: missing before the element is connected.                                                                                                         |
| P9  | Events of the viewer are `pdf-load`, `pdf-error`, `pdf-pagechange`. They are not named `load` and `error`.                                                                                                                                                                              | `error`: the event bubbles to `window`, where error monitors listen for exactly that name.                                                                                                                                                                                                        |
| P10 | A failed cross-origin load is called `cors` only on evidence: no byte of the file arrived, a request that asks for CORS is refused, and a request in `no-cors` mode is answered (D08). With a proxy configured, a `cors` failure is retried through the proxy, and only then.           | Always through the proxy: every file with correct CORS headers would cost the proxy a request. One `no-cors` request alone, as 1.0 proposed: a broken file on a server with correct headers would be called a CORS failure and sent to the proxy.                                                 |
| P11 | The proxy is a second entry point, `ecmact-pdf/proxy`: a function that returns a `fetch` handler written against the Fetch API only. It refuses to be constructed without a list of allowed target hosts, and `*` is not a host.                                                        | Proxy code copied into the starter: a security fix would never reach the copies. A package of its own: a third release train for 200 lines.                                                                                                                                                       |
| P12 | The proxy does not serve ranges: it answers with the whole file after checking its first bytes, and the viewer sets `disableRange` for a proxied URL.                                                                                                                                   | Passing `Range` through: a 206 answer cannot be checked for being a PDF, so the proxy would relay any bytes of an allowed host.                                                                                                                                                                   |
| P13 | `--template pdf` is a third starter: an overlay on `base`, like `widget`. Its embeddable build is an ES module (`<script type="module">`), because the `iife` format cannot load pdf.js lazily. The worker and the assets are copied next to the script by a script of the starter.     | An `iife` file: a dynamic import cannot be split out of that format, so every visitor would download pdf.js with the page. A copy plugin: a new dependency of the starter for one `cp`.                                                                                                           |
| P14 | The starter does not contain the proxy. The guide shows the ten lines and the Wrangler configuration.                                                                                                                                                                                   | A `proxy/` folder in every starter: Wrangler as a dependency of authors who never need it.                                                                                                                                                                                                        |
| P15 | The first version does not turn on the renderer worker (`rendererSrc`).                                                                                                                                                                                                                 | Turning it on: a third file to host and a second worker under the same CSP questions, for a feature that is new in pdf.js 6. It can be an option later.                                                                                                                                           |
| P16 | Texts of the viewer are English, and every one of them can be replaced through `labels`.                                                                                                                                                                                                | A set of built-in languages: each needs a reviewer who speaks it. A Russian set can follow with the documentation.                                                                                                                                                                                |
| P17 | Tests that need real pdf.js (a canvas, a worker, layout) live in `packages/pdf/tests/browser/`, a closed list checked by a structure test, and run in the three engines (Q2). Everything else is tested with a fake library passed through the loader, in happy-dom and in the engines. | Mocked tests only: no acceptance criterion about what is drawn or selected would have evidence from an engine.                                                                                                                                                                                    |
| P18 | The project runs no proxy of its own (Q3). The demo of the site reads a PDF from the site's own origin.                                                                                                                                                                                 | A public proxy of the project: an open-ended cost and an abuse surface under the owner's account.                                                                                                                                                                                                 |
| P19 | A block reports a failure through its own channel: an `onError` prop of `pdfPage` and `pdfThumbnail`, an `error` member of `pdfSearch`. Nothing is added to `ecmact`.                                                                                                                   | The `error` handler of ECMact: it has no public entry (2.1), and an export for it would break goal 5.                                                                                                                                                                                             |
| P20 | `PdfDocument` has the members of a resource that make sense for a document and is not a `Resource`: it has no `mutate`, and its `data` is `undefined` whenever there is no live document.                                                                                               | Extending `Resource`, as 1.0 proposed: `data` would keep a destroyed document while the next one loads (2.1), and `mutate` would take a document nobody owns.                                                                                                                                     |
| P21 | The password prompt is a form inside the viewer, not a modal dialog.                                                                                                                                                                                                                    | A native modal `dialog`: it goes to the top layer of the host page, makes that page inert and takes its focus, for a viewer that may be below the fold and that the reader never touched.                                                                                                         |

### 2.6 Not verified

- The password flow was read in the source (2.2) and not run: no tool on this machine writes an encrypted PDF. F4 needs a fixture (section 7.1).
- Browsers older than the three engines of 2.3. The floor of the legacy build is the statement of the pdf.js FAQ, not a measurement. Which browser versions have CSS `round()` was not looked up; the reviewer's statement that Chrome 111-124 lacks it is not verified either.
- What a real print dialog produces from the iframe of P7, whether Safari prints an iframe that is not visible, and print on iOS Safari. The probe only shows that the image arrives and that `print` exists.
- That a constructable stylesheet with `@page` rules, adopted by the iframe's document, is applied under `default-src 'none'`.
- The WebAssembly paths under a CSP without `'wasm-unsafe-eval'`: the sample has no PostScript function, JBIG2 or JPEG 2000 image. The fallbacks were read, not run.
- A document that needs `cmaps/` or `standard_fonts/` when no asset folder is configured.
- Whether `getDocument({ data })` detaches the caller's buffer. D06 is written so that it does not matter.
- Two copies of pdf.js on one page (another widget, or the host's own): they give fonts the same family names (2.2). What is drawn then was not run (R12).
- How Vite splits the lazy `import()` of pdf.js in an ES-module library build, and that a URL built from `import.meta.url` at run time is left alone. The starter's test proves it or the plan changes P13.
- The Cloudflare binding and limits were read in the documentation, not run; so was the behaviour of `Content-Length` next to `Content-Encoding` on Workers.
- Canvas size limits of mobile browsers. G02 takes a conservative cap; the number is not a measurement. The same holds for the print budget of F04.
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
| Scroll root | The element whose scrolling shows and hides pages; by default the nearest scrolling ancestor of a block.                   |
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
- Printing a document larger than the pixel budget of F04.
- The renderer worker (P15) and WebGPU drawing.
- Built-in translations of the viewer's texts (P16).
- Server-side rendering of pages, and any use in Node.
- A change of `ecmact`: no export, no behaviour, no dependency. If the implementation finds it needs one, it stops and reports.

## 5. User stories, acceptance criteria and requirements

Requirement ids: P package and loading, D document, G page, S search, N thumbnails and outline, F download and print, V viewer, A accessibility, X proxy, C starter, M documentation, Q tests, sizes and release. Wireframes W01-W08 and diagrams D1, D2 are in `docs/sessions/09122026-PdfWidgets/index.html`. Signatures are in section 6. Where a requirement is checked by reading the code and not by a test, its story says so under "By review".

### US1 The package and the lazy library

As an author I want to add the package without paying for pdf.js until a document is shown, and without the package choosing hosts for me.

Requirements:

- P01 `packages/pdf` is a workspace with its own `package.json`, build, type check, lint and tests; `sideEffects` is `false`; the published files are `dist` only; the license is MIT, and the README names pdf.js and its license.
- P02 `peerDependencies` are `ecmact` and `pdfjs-dist` in the ranges of P2; there are no `dependencies`. In the built files both peers are import specifiers, not code.
- P03 Importing any export runs nothing: no element is registered, no stylesheet is created, the loader is not called.
- P04 The loader is called the first time a document has a source, once; its promise is shared by every document of the page. A rejected loader is not cached: the next `refetch` calls it again.
- P05 `configurePdf` merges options with those set before. `workerSrc` is written to the library's `GlobalWorkerOptions.workerSrc` when the library has loaded, unless the library already has a `workerSrc` or a `workerPort`.
- P06 `assets` is a folder URL with the layout of `pdfjs-dist`; the package passes `cMapUrl`, `standardFontDataUrl`, `wasmUrl` and `iccUrl` from it, each with a trailing slash. Without `assets` none of the four is passed.
- P07 The package and everything it renders assign no `innerHTML`, use no `html` prop, no `eval`, no inline event handler attribute, no `style` element and no `style` attribute written as a string; styles reach a shadow root as constructable stylesheets, through `defineWidget`.
- P08 The types of the package refer to the types of `pdfjs-dist` with `import type` only, and pass the consumer check of Q06.
- P09 What pdf.js itself adds to the host document (2.2: a measuring canvas, a filter container, fonts) is documented in the guide. When the last document of the page is disposed, the package calls `TextLayer.cleanup()`.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                             | Verified by                                    |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| AC-01 | A page imports the package, calls `definePdfViewer()` and has a `<pdf-viewer>` without `src`: the loader is not called and no request for a file of pdf.js is made.                                                                                                  | a test with a counting loader                  |
| AC-02 | Two viewers get a `src` at once: the loader is called once and both show their document.                                                                                                                                                                             | a test with a fake library; a browser test     |
| AC-03 | In the built `dist`, every import of `ecmact` and of `pdfjs-dist` is a bare specifier, and the only one of `pdfjs-dist` is a dynamic `import()`.                                                                                                                     | a check that parses the build output           |
| AC-04 | Error case: the loader rejects (as under `script-src 'self'`, 2.3). The document has an error with the code `library` and the rejection as `cause`; after `refetch` the loader is called again.                                                                      | a test with a rejecting loader                 |
| AC-05 | Error case: no `workerSrc` is configured and the library has none. The error has the code `setup`, its message contains `configurePdf({ workerSrc`, and `getDocument` was not called. After `configurePdf({ workerSrc })` and `refetch`, on the same page, it loads. | a test with the real library, in three engines |
| AC-06 | Edge case: the application set `GlobalWorkerOptions.workerPort` itself before the first document. The package does not write `workerSrc`, and the document loads.                                                                                                    | a test with a fake library                     |
| AC-07 | With `assets` `'/pdfjs'` the fake library receives the four URLs, each ending in a slash; without `assets` it receives none of the four keys. A second `configurePdf` call keeps the options of the first.                                                           | a test with a fake library                     |
| AC-08 | After the last of two documents is disposed, `TextLayer.cleanup` has been called once.                                                                                                                                                                               | a test with a fake library                     |

By review: P01, P03 (also covered by AC-01), P07 (with a lint rule for `innerHTML` where one exists).

### US2 A document and its failures

As an author of a viewer I want a document as a reactive resource that tells me why it failed, so that I can show the reader something better than "Failed to fetch".

Requirements:

- D01 `pdfDocument(source, options)` returns a `PdfDocument` (6.1): `data`, `error`, `loading`, `progress`, `password`, `name`, `refetch`, `unlock`, `dispose`. The source may be a value, a signal or a function; a signal or function is followed. Only the latest load counts, and the document is disposed with its owner. It is not a `Resource` (P20).
- D02 `data` is the document of the latest successful load and nothing else: it is `undefined` from the moment a new load starts, a load fails, the source becomes `undefined`, or `dispose` is called. Without a source there is no load and the loader is not called; `loading` is `false` and `error` is `undefined` once the change has settled.
- D03 When a load is replaced, aborted or disposed, its loading task is destroyed, which ends its worker; when a loaded document is replaced or disposed, its task is destroyed after `data` has become `undefined`. No worker outlives its document, and no block is handed a destroyed document.
- D04 `progress` is the loaded share from 0 to 1 while a load with a known total runs, otherwise `undefined`.
- D05 Sources: a string or `URL` is fetched by the library, without credentials unless `withCredentials` is set, with `httpHeaders` when given. A `Blob` is read with `arrayBuffer()`. `name` is the name of a `File`, else the last path segment of the URL when it ends in `.pdf`, else `document.pdf`.
- D06 An `ArrayBuffer` or `Uint8Array` given as a source is still usable by the caller after the load: the package hands the library a copy.
- D07 Every failure is a `PdfError` with a `code` and the original error as `cause`. Errors of the library are told by their `name`, because one of them is not exported (2.2).

| Code          | When                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `unsupported` | the browser lacks what D12 checks                                                                                                             |
| `library`     | the loader rejected                                                                                                                           |
| `setup`       | no worker URL (P4); or the library reports that its fake worker could not be set up, or that the worker has another version                   |
| `not-found`   | `ResponseException` with `missing`                                                                                                            |
| `http`        | any other `ResponseException`; `status` is set                                                                                                |
| `cors`        | the three conditions of D08 hold                                                                                                              |
| `network`     | `UnknownErrorException` for a URL, when D08 does not say `cors`: the same origin, a server that does not answer, or a transfer that broke off |
| `proxy`       | the retry through the proxy failed; `status` is the proxy's answer when there was one, and `cause` is the `PdfError` of the direct attempt    |
| `invalid`     | `InvalidPDFException`                                                                                                                         |
| `print`       | F07                                                                                                                                           |
| `unknown`     | anything else                                                                                                                                 |

- D08 A load is classified as `cors` only when all three hold: the URL is on another origin and the library's progress callback never reported a byte; a `GET` request with `mode: 'cors'`, aborted as soon as its headers arrive, rejects; a `HEAD` request with `mode: 'no-cors'` resolves. Both requests are sent only after the failure, with `credentials: 'omit'`, without the document's `httpHeaders`, and are aborted with the load.
- D09 With a proxy (`options.proxy`, else `PdfConfig.proxy`) a `cors` failure is followed by one load of `<proxy>?url=<encoded source>` with `disableRange`. No other code is retried, and a same-origin source never reaches the proxy. A document with `httpHeaders` or `withCredentials` is never retried through the proxy: its headers are meant for the file's host. `options.proxy: false` turns the configured proxy off for one document.
- D10 When the library asks for a password, `password` becomes `'needed'`, or `'incorrect'` after a wrong one, and `loading` stays `true`. `unlock(text)` passes it on, and does nothing when no password is awaited. `options.password` is tried first, without the state `'needed'` being shown. A wait for a password ends like any load: by a new source, `refetch` or `dispose`.
- D11 The package sends nothing anywhere except the requests above and the files of the library; it reports no usage.
- D12 Before the loader is called, the package checks what no build of pdf.js can supply: `CSS.supports` for the `round()` function the text layer needs, and `Worker`. A browser that fails the check gets the code `unsupported`, and the loader is not called. All checks are in one module, as D77 asks, so that a test can turn one off.
- D13 After a `setup` failure that came from the library (a wrong worker URL, another version), the library stays broken until the page is reloaded (2.2). The message of the error says so; the package does not hide it by loading a second copy.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                                                                     | Verified by                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| AC-01 | A URL of the fixture with two pages: `loading` is `true`, then `data.numPages` is 2, `error` is `undefined`, and `progress` was a number between 0 and 1 on the way.                                                                                                                                         | a browser test, three engines                                       |
| AC-02 | A `File` made from the fixture's bytes loads and `name` is the file's name; a `Uint8Array` passed as a source still has its length afterwards; a URL ending in `/files/a.pdf` gives the name `a.pdf` and one ending in `/download?id=3` gives `document.pdf`.                                                | a browser test; a table test for the names                          |
| AC-03 | The source changes from one file to another after the first has loaded: `data` is `undefined` in the same task as the change, never the first document again, then the second document; `destroy` of the first task was called once.                                                                         | a test with a fake library                                          |
| AC-04 | The source signal changes while the first file loads: with `Worker` wrapped by a counting subclass, as many workers were terminated as were created minus one, and only the second document arrives.                                                                                                         | a browser test                                                      |
| AC-05 | Error case: the fixture is served from another origin without `Access-Control-Allow-Origin`: `cors`. From a port nobody listens on: `network`. From another origin with correct CORS headers, by a server that cuts the body after 1 KB: not `cors`, and with a proxy configured the proxy is not requested. | a browser test with two origins of the test server                  |
| AC-06 | Error case: a 404 gives `not-found`, a 500 gives `http` with `status` 500, a text file gives `invalid`, a worker URL that answers 404 gives `setup`.                                                                                                                                                         | a browser test; the last in a page of its own                       |
| AC-07 | Error case: an encrypted fixture. `password` is `'needed'` and `loading` is `true`; `unlock('wrong')` gives `'incorrect'`; `unlock` with the right one gives the document and `password` `undefined`. `unlock` on a loaded document changes nothing.                                                         | a browser test with the encrypted fixture                           |
| AC-08 | Error case: with the `round()` check turned off, the error is `unsupported` and the loader was not called.                                                                                                                                                                                                   | a test that replaces the check module                               |
| AC-09 | Edge case: with a proxy set, the `cors` case of AC-05 requests `<proxy>?url=...` once and loads; a source with CORS headers never requests the proxy; a failing proxy gives `proxy` with its `status`; a document with `httpHeaders` gets `cors` and no proxy request.                                       | a browser test with a stub proxy in the test server                 |
| AC-10 | Edge case: `dispose` while the password is awaited logs nothing to the console, and the worker was terminated. The two classifying requests carry no cookie and no header of `httpHeaders`, and are aborted when the source changes.                                                                         | a browser test that reads the console; a test with `fetch` recorded |
| AC-11 | Edge case: a source of `undefined` never calls the loader; `data` and `error` are `undefined` and `loading` is `false` after a microtask.                                                                                                                                                                    | a test with a counting loader                                       |

### US3 A page with its text

As an author of a viewer I want one element per page that draws itself sharply, lets the reader select text, and frees its memory when it is far away.

Requirements:

- G01 `pdfPage(props)` returns an element with the class `em-pdf-page` and the box of the page at the current scale: the size in CSS pixels is the page's size in points times 96/72 times `scale`. Before the page object is loaded the box has the size of `placeholder`, or of US Letter without one.
- G02 It draws when it comes within one height of its scroll root from the visible part, into a canvas whose backing store is the box times `devicePixelRatio`. Above 16,777,216 pixels the backing store is scaled down to that area and the canvas is stretched by CSS. The scroll root is `props.root`, else the nearest ancestor that scrolls, else the viewport; it is the `root` of the `IntersectionObserver`.
- G03 A change of `scale` cancels the running render, resizes the box at once, and draws again; the old picture is stretched until the new one is ready, never blank.
- G04 With `textLayer` (default `true`) the text layer is built after the canvas, with the library's `TextLayer`, inside the same element. `pdfCss` defines the custom properties and rules of 2.2 that the layer needs, under the package's class names.
- G05 The text of the layer can be selected with the pointer, within a page and from one page to the next, and copied; the package does nothing that stops the selection a browser offers by touch or keyboard, and adds none of its own. The layer has `forced-color-adjust: none` and transparent text, as in pdf.js.
- G06 A page farther than three heights of its scroll root from the visible part releases its canvas (its backing store is set to zero) and its text layer, calls the page's `cleanup()`, and keeps its box.
- G07 The element has `role="region"` and an `aria-label` from `props.label`, by default "Page N"; the canvas is hidden from assistive technology; the text layer is what a screen reader reads.
- G08 A page that fails to draw shows `props.failedText`, by default "This page could not be shown", in its box and calls `props.onError` with the error; the other pages are not affected. A cancelled render is not a failure.
- G09 Removing the element cancels its render, its text layer and its observer.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                                                             | Verified by                                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| AC-01 | Page 1 of the fixture at scale 1 in a visible container: the canvas has pixels that are not white. With `devicePixelRatio` replaced by 2, its backing width is twice the width of the box.                                                                                                           | a browser test, three engines                 |
| AC-02 | Inside a shadow root, a mouse drag over the first line selects it: `getSelection().toString()` contains "Sample document". A drag from the last line of page 1 to the first of page 2 selects text of both.                                                                                          | a browser test, three engines                 |
| AC-03 | `scale` goes from 1 to 2: the box doubles in the same task, one render is cancelled or finished, and the final backing width has doubled.                                                                                                                                                            | a browser test                                |
| AC-04 | In a scrolling container 400 px high that is itself far down a long page: a page three container heights below the fold has no backing store and no spans; scrolled into view it draws; scrolled far away it releases both. Before its page object is loaded, its box has the size of `placeholder`. | a browser test                                |
| AC-05 | Error case: the library's `render` rejects for one page (a fake library): that page shows the text of G08, `onError` is called once with the error, the next page still draws. A render cancelled by a scale change never calls `onError`.                                                           | a test with a fake library                    |
| AC-06 | Edge case: a scale that would need more than the cap: the backing store stays at or under 16,777,216 pixels and the box has the requested size.                                                                                                                                                      | a test with a fake library that records sizes |
| AC-07 | Edge case: the element is removed during a render: the render task's `cancel` is called and nothing is logged.                                                                                                                                                                                       | a test with a fake library; a browser test    |
| AC-08 | The element has the role and the label of G07, with a custom `label` when one is given, and its canvas has `aria-hidden="true"`.                                                                                                                                                                     | a test with a fake library                    |

### US4 Search

As a reader I want to find a word in the whole document, see how many times it occurs and step through the places.

Requirements:

- S01 `pdfSearch(document, query, options)` returns a reactive object with `matches`, `current`, `searching`, `error`, `next`, `previous` and `dispose` (6.1). It follows the document, the query and the options, and is disposed with its owner.
- S02 It reads the text of the pages in order, one page at a time, keeps the text of a page for the life of the document, and publishes the matches of each page as it finishes, so that the first results appear before the last page is read.
- S03 Matching: the page text is the items of the page joined in the order of the file, with a space where an item ends a line; it is not normalised again (2.2). Unless `matchCase`, text and query are folded character by character, so that an offset in the folded text is an offset in the page text even where lower-casing changes a length. `wholeWords` accepts a match only between characters that are not letters or digits. An empty query, or one of white space only, has no matches. A match never spans two pages (section 4).
- S04 A match is `{ page, start, length }`, offsets in the page text. `current` is the index of the selected match or -1. A new result set selects the first match on or after the page given by `options.from`, else the first. `next` and `previous` wrap around.
- S05 `pdfPage` takes `highlights`, the matches of its page, and marks them in its text layer by wrapping the matched characters in elements with the class `em-pdf-match`; the one that is `current` also has `em-pdf-match-current`. Marks are removed and written again when the list changes, and the text content of the layer is the same with and without marks.
- S06 The two marks differ by more than hue: the current one has an outline, also in forced colours.
- S07 A new query, document or option abandons the running pass; nothing of an abandoned pass is published.
- S08 A page whose text cannot be read is skipped; `error` holds the failure of the latest pass, and the pass goes on.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                | Verified by                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| AC-01 | In the fixture, "page" (lower case) finds the occurrences on both pages in page order; `current` is 0; `next` twice then `previous` three times wraps to the last match.                                                                                | a test with a fake library; a browser test |
| AC-02 | A table of cases: `matchCase` and `wholeWords` each remove the matches they should (a different case; a word inside a longer word); a text with `İ` before the match still gives the offset of the match in the page text.                              | a table test, happy-dom and engines        |
| AC-03 | A rendered page with two matches has two `em-pdf-match` elements, one of them current, and the current one has a computed outline that the other lacks; after `next` the other is current; the layer's `textContent` equals the one without highlights. | a browser test                             |
| AC-04 | Error case: `getTextContent` rejects for page 2 (a fake library): the matches of the other pages are published, `searching` ends, and `error` is that rejection.                                                                                        | a test with a fake library                 |
| AC-05 | Edge case: the query changes while page 1 of a slow fake document is read: no match of the old query is ever in `matches`.                                                                                                                              | a test with a fake library                 |
| AC-06 | Edge case: an empty query and a document with no text (a scanned page) both give no matches and `searching` `false`. A search created in a widget's `render` reads no page after the widget is removed.                                                 | a test with a fake library                 |

### US5 Thumbnails and the outline

As a reader I want to see small pictures of the pages and the table of contents of the file, and jump with either.

Requirements:

- N01 `pdfThumbnail(props)` returns an element that draws its page into a canvas of `width` CSS pixels (default 120), when it becomes visible in its scroll root (as G02), once. It never builds a text layer. A failure goes to `props.onError`.
- N02 `pdfOutline(document)` is a `Resource` of the outline as a tree of `{ title, bold, italic, dest, url, items }`; a document without an outline gives an empty array.
- N03 `pdfDestinationPage(document, dest)` resolves a destination, named or explicit, to a page number from 1, or to `undefined` when it cannot be resolved.
- N04 An outline entry with `url` is offered as a link only for the `http:`, `https:` and `mailto:` schemes, with `rel="noopener noreferrer"` and `target="_blank"`; any other scheme is shown as plain text. The check is a function the package exports, `isSafePdfLink`, so that an author's own outline uses the same rule.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                  | Verified by                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| AC-01 | A thumbnail of page 2 in a visible container has a canvas 120 CSS pixels wide with pixels that are not white; one outside the container has drawn nothing.                | a browser test                |
| AC-02 | The outline of the fixture is one entry, "Sample document", and `pdfDestinationPage` gives 1 for its destination.                                                         | a browser test, three engines |
| AC-03 | Error case: a destination that names nothing, and a reference `getPageIndex` rejects, both resolve to `undefined` and reject nothing.                                     | a test with a fake library    |
| AC-04 | Edge case: a document without an outline gives `[]`; `isSafePdfLink` is `false` for `javascript:`, `data:`, `file:` and a relative URL, and `true` for the three schemes. | a table test                  |

### US6 Download and print

As a reader I want to keep the file and to print it, without the page around the viewer being rewritten.

Requirements:

- F01 `pdfDownload(document, name)` reads the bytes with `getData()`, and saves them as `application/pdf` under `name` (default `document.pdf`) through a temporary link with `download`; the object URL is revoked afterwards.
- F02 `pdfPrint(document, options)` returns a job with `progress`, `done` and `cancel` (6.1). It draws the pages one after another with the `print` intent, turns each into a JPEG image, and collects them in an `about:blank` iframe that is in the page but takes no space. The iframe's document has one page box per PDF page, of that page's size, without margins; its rules are in a constructable stylesheet adopted by that document, because a `style` element would fall under the host's policy.
- F03 When every image has decoded, the iframe's `print()` is called. The iframe and every object URL are removed after `afterprint`, on `cancel`, when another job starts, or five minutes after `print()` returned, whichever is first.
- F04 The pixels of all page images together stay within `maxPixels` (default 134,217,728, about half a gigabyte when decoded). The resolution is `dpi` (default 150) when the document fits, else the highest resolution at which it fits, down to 96. A document that does not fit at 96 is not printed: `done` rejects with the code `print`, and the viewer advises to download the file.
- F05 At most one page is being drawn at a time, and a canvas is released as soon as its image exists.
- F06 The package adds to the host page, outside the viewer, only that one iframe, and no stylesheet. What pdf.js itself adds is P09.
- F07 When an image does not decode (2.3: a policy without `img-src blob:`), the budget of F04 is exceeded, or `print` throws, `done` rejects with a `PdfError` of the code `print` whose message names the reason, and F03's cleanup runs.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                         | Verified by                                                                  |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AC-01 | Download of the fixture clicks a link whose `download` is the given name and whose `href` is a `blob:` URL of the fixture's length; the URL is revoked. Without a name the link says `document.pdf`.                                                             | a browser test with `vi.spyOn(URL, 'createObjectURL')` and `revokeObjectURL` |
| AC-02 | Print of the two-page fixture, with the iframe's `print` replaced by a spy: the iframe holds two decoded images in two page boxes of the pages' size, `print` is called once, `progress` reached 1, and after `afterprint` the iframe is gone.                   | a browser test, three engines                                                |
| AC-03 | `cancel` after the first page: the second is not drawn, `print` is not called, the iframe is gone, `done` resolves.                                                                                                                                              | a test with a fake library                                                   |
| AC-04 | Error case: an image that fails to decode rejects `done` with the code `print`, and nothing of the job stays in the DOM.                                                                                                                                         | a test that makes `decode` reject                                            |
| AC-05 | Error case: a fake document of 500 Letter pages with the default budget: `done` rejects with `print` before any page is drawn. One of 100 pages is drawn at a resolution under 150 and at least 96, and at no moment do two canvases with a backing store exist. | a test with a fake library that records sizes and live canvases              |
| AC-06 | Edge case: `afterprint` never fires: with fake timers, the iframe is gone after five minutes; a second job removes the iframe of the first at once.                                                                                                              | a test with fake timers                                                      |
| AC-07 | While a job runs and after it, `document.styleSheets`, `document.adoptedStyleSheets` and the children of `body` other than the iframe and those of P09 are what they were before.                                                                                | a browser test                                                               |
| AC-08 | A real printout of the fixture from Chromium, Firefox and Safari on a desktop shows both pages at their size, and nothing of the page around the viewer. iOS Safari is tried and the result recorded, pass or fail.                                              | by hand, by the owner, once before the release; the result in the PR         |

### US7 The ready viewer

As an author I want to write `<pdf-viewer src="...">` and get a viewer a reader can use with a mouse, a keyboard, a touch screen and a screen reader.

Requirements:

- V01 `definePdfViewer(name = 'pdf-viewer', options)` registers the widget with `defineWidget` and a shadow root, and returns its class, typed as a constructor of `PdfViewerElement`. Its `render` uses only exports of the package: no private path into a block.
- V02 Attributes, all reactive: `src`; `page` (a number, default 1: the page shown first, and again when the attribute changes); `zoom` (`page-width` by default, `page-fit`, or a percentage from 25 to 400 as a number); `sidebar` (`thumbnails`, `outline`, or absent for closed); `proxy`; `open-file` (a boolean). A `page` that is not a whole number from 1 to the number of pages is taken as the nearest page in that range, and as 1 when it is not a number; a `zoom` that is neither keyword is clamped to 25-400, and unknown text is `page-width`.
- V03 The element has the methods `open(source)` and `goToPage(number)` and the read-only property `pdf`, the loaded document or `undefined`. They are on the prototype (P8): on an element that is not connected, `open` and `goToPage` are remembered and applied when it is connected, and `pdf` is `undefined`. The source of the viewer is whichever was set last, the `src` attribute or `open`; `open` does not change the attribute, and a later change of `src` replaces what `open` gave.
- V04 Layout W01: a toolbar and a scrolling column of pages, each a `pdfPage` with the column as its scroll root. The host is `display: block` with a height of 600 px that the page overrides; the widget never grows with its document.
- V05 The page number shown is that of the page with the largest visible part. Previous, next, the page field and `goToPage` scroll the column; the field accepts only 1 to the number of pages and restores its value otherwise.
- V06 Zoom: `page-width` and `page-fit` follow the size of the widget (a `ResizeObserver`), the steps of the two buttons are 25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400 percent, and after a change the page that was at the top of the visible part is still there, at the same share of its height, within one CSS pixel.
- V07 The sidebar (W02) has two tabs, pages and outline. A thumbnail is a button that goes to its page, and the current one is marked. An outline entry with children can be opened and closed, starts closed below the first level, and goes to its page when activated.
- V08 Search (W03) opens from its button, and with Ctrl+F or Cmd+F while the focus is inside the viewer; the field feeds `pdfSearch` 250 ms after the last keystroke; Enter and Shift+Enter step; Escape closes it and returns the focus to the button. The current match is scrolled into view. The count reads "N of M", "M so far" while pages are being read, and "No matches".
- V09 States: W07 without a source; W04 while loading, with a percentage only when `progress` is known; W05 for an error, with a heading and a sentence per code of D07 and "Try again", which calls `refetch`; W06 for a password. For `cors` with a URL source, W05 also has a plain link to the file that opens it in a new tab, with the attributes of N04. For `unsupported` and for a `setup` failure of D13 there is no "Try again".
- V10 The password prompt (W06, P21) is a form in the pages area of the viewer, not in the top layer: a labelled `type="password"` field with `autocomplete="off"`, "Open" and "Cancel". It takes the focus only if the focus was inside the viewer when it appeared. Cancel leaves the text "A password is needed" and a button that shows the form again. A change of `src` or `open` while it is shown removes it. The password is kept in no attribute, storage or event.
- V11 With `open-file` the toolbar has "Open", W07 and W05 offer the file dialog, and a file dropped on the viewer is opened when it is a PDF by type or by name; other files are refused with a message. Without `open-file` a drop is not intercepted.
- V12 Download and print buttons call the blocks, download with the document's `name`; print shows its progress and can be cancelled; their failures, and those the pages and the search report (P19), are shown as a message in a polite live region that goes away after eight seconds or on its close button, and do not replace the document.
- V13 Events, composed: `pdf-load` with `{ pages }`, `pdf-error` with `{ code, message, status }` for a failed load, `pdf-pagechange` with `{ page }`. None is fired for a state that did not change.
- V14 Look: system fonts and neutral colours, in a light and a dark variant by `prefers-color-scheme`; the custom properties `--pdf-accent`, `--pdf-surface`, `--pdf-canvas`, `--pdf-text`, `--pdf-border`, `--pdf-radius`, `--pdf-font`; the parts `toolbar`, `sidebar`, `pages`. `options.css` is added after the built-in stylesheet. In an application that shares its copy of `ecmact`, the sheets of `configure({ styles })` are adopted before both (2.1); the guide says so.
- V15 Under 480 px of the widget's own width (a container query, W08) the secondary actions move into a "More" menu and the sidebar covers the pages. A browser without container queries keeps the wide layout.
- V16 Every text comes from `labels` (6.1); a label that takes numbers is a function; an override replaces single labels and single error codes.

Accessibility (A):

- A01 Every control is a native `button`, `input`, `select` or `a`, reachable with Tab in visual order, with a visible focus ring and an accessible name; an icon alone is never the name. The toolbar is a `role="group"` with a label, without arrow-key navigation.
- A02 The column of pages can be focused (`tabindex="0"`) and scrolled with the keyboard as any scrolling element; the package listens for no key but those of V08.
- A03 The search count and the loading text are polite live regions; an error state is an alert; the widget is `aria-busy` while loading.
- A04 The current thumbnail has `aria-current="page"`; an outline entry with children has `aria-expanded`; the sidebar button has `aria-expanded` and `aria-controls`.
- A05 Contrast of text and of the focus ring meets WCAG 2.2 AA in both variants; every pointer target is at least 24 by 24 CSS pixels; in forced colours every control and both search marks stay visible.
- A06 With `prefers-reduced-motion: reduce` no scroll is animated: every scroll the viewer starts uses `behavior: 'auto'`.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                                                                                                                        | Verified by                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| AC-01 | `<pdf-viewer src>` with the fixture, in HTML only: page 1 is drawn, the field says 1 and the total 2, and `pdf-load` fired once with `{ pages: 2 }`; `pdf` is the document.                                                                                                                                                                                     | a browser test, three engines                   |
| AC-02 | Next, the field with "2" and Enter, `goToPage(1)`, and scrolling each change the visible page, the field and fire `pdf-pagechange` once per change; "7" in the field is put back. `page="9"` shows page 2, `page="x"` page 1.                                                                                                                                   | a browser test                                  |
| AC-03 | Zoom in from `page-width` picks the next step above the current scale; `zoom="page-fit"` makes a whole page fit the column; resizing the widget changes the scale of `page-width` and not of a percentage; `zoom="900"` is 400; a zoom step with page 2 half scrolled leaves page 2 at the top, at half its height within one pixel.                            | a browser test                                  |
| AC-04 | With the keyboard only: Tab reaches every control of W01 in order, Ctrl+F opens search, typing finds, Enter steps, Escape closes and the focus is on the search button. With the focus on the pages column, PageDown scrolls it. A key pressed outside the viewer reaches no listener of the package.                                                           | a browser test that sends keys                  |
| AC-05 | The sidebar opens, a click on thumbnail 2 goes to page 2 and gives it `aria-current="page"`; the outline tab lists the entries of a fake two-level outline, the second level closed with `aria-expanded="false"`; opening shows the children; activating one goes to its page.                                                                                  | a browser test; a test with a fake library      |
| AC-06 | Error case: for each code of D07 that a load can produce, W05 shows that code's heading, `pdf-error` carries the code, and "Try again" loads again where V09 offers it. For `cors` with a URL, the link to the file is there.                                                                                                                                   | a table test with a fake library                |
| AC-07 | Error case: the encrypted fixture shows the form of V10 inside the viewer; `document.activeElement` of the page is unchanged and no element of the page is inert; a wrong password shows the message and keeps the form; the right one shows the document; Cancel leaves the button that shows the form again.                                                  | a browser test                                  |
| AC-08 | Edge case: with `open-file`, a dropped PDF file opens and a dropped image shows the refusal; without it a drop reaches the page's own listener.                                                                                                                                                                                                                 | a browser test with synthetic drop events       |
| AC-09 | Edge case: at 360 px of width the "More" menu holds zoom, search, open, download and print, and each still works.                                                                                                                                                                                                                                               | a browser test                                  |
| AC-10 | Edge case: an element moved to another parent in one task keeps its document and starts no load. An element removed, and put back after a microtask, logs nothing, has terminated the worker of the first run, and loads its source again.                                                                                                                      | a browser test                                  |
| AC-11 | Edge case: `document.createElement('pdf-viewer')`, then `open(file)` and `goToPage(2)` before it is connected: once connected it shows page 2 of the file. With `src` set and `open(file)` called after it, the file is shown; setting `src` again shows the URL.                                                                                               | a browser test                                  |
| AC-12 | In W01, W03, W05 and W06: every `button`, `input`, `select` and `a` has a non-empty accessible name computed from its label, `aria-label` or text; the roles and states of A03 and A04 are present; every control's box is at least 24 by 24; the contrast of each pair of the stylesheet's colour values listed in the test is at least 4.5, in both variants. | a test that lists these assertions              |
| AC-13 | With `forced-colors: active` emulated, the border or outline of every control and of both marks has a computed colour other than the background. With `prefers-reduced-motion: reduce` emulated, `goToPage` calls `scrollTo` with `behavior: 'auto'`.                                                                                                           | a browser test in Chromium with emulated media  |
| AC-14 | `labels: { error: { cors: { title: 'X' } } }` changes that heading and no other text; `options.css` and `--pdf-accent` on the host change a computed colour inside; the three parts exist; with `prefers-color-scheme: dark` emulated the surface colour differs.                                                                                               | a browser test                                  |
| AC-15 | The viewer works in an iframe page served with the header `default-src 'none'; script-src 'self'; connect-src 'self'; worker-src 'self'; img-src blob:`, everything on its origin: it draws, prints up to the call of `print`, and the page records no `securitypolicyviolation`.                                                                               | a browser test; the test server sets the header |
| AC-16 | A failed print and a failed page each show the message of V12, which is gone after eight seconds of fake time, and the document is still shown.                                                                                                                                                                                                                 | a test with a fake library and fake timers      |

### US8 The proxy

As an author whose PDFs live on a server I cannot configure I want a proxy I deploy myself in a few minutes, that only ever fetches PDFs from the hosts I named.

What the proxy can and cannot promise: the list of target hosts holds against every caller. The list of origins holds against pages in browsers only, because any other program can send any `Origin` header; against those, the limits are the host list, the size limit and the rate limiter. The requirements and the guide say this in these words.

Requirements:

- X01 `createPdfProxy(options)` from `ecmact-pdf/proxy` returns `{ fetch(request, env) }`. The module imports nothing: not `ecmact`, not `pdfjs-dist`, not the rest of the package, and uses only `fetch`, `Request`, `Response`, `Headers`, `URL` and streams.
- X02 `allowedHosts` is required and not empty; an entry is a host name or `*.` and a domain, which matches its subdomains only. An empty list, `*`, an IP address or an entry with a scheme, port or path throws when the proxy is created.
- X03 `allowedOrigins` is required and not empty: the origins of the pages that may use the proxy, each exactly as `new URL(entry).origin` gives it, or the creation throws (a trailing slash or a path is an error, not a silent mismatch). A request needs an `Origin` header that is in the list, or it gets 403; the answer carries `Access-Control-Allow-Origin` with that origin and `Vary: Origin`. The single entry `*` allows any page, also a request without `Origin`, and answers with `*`.
- X04 The contract is `GET` to `?url=<absolute URL>`. `OPTIONS` is answered as a preflight with 204, `Access-Control-Allow-Methods: GET`, no allowed request header and `Access-Control-Max-Age: 86400`. Any other method, `HEAD` included, gets 405. The target must be `https:`, on the default port, without credentials, with a host that matches X02, or the answer is 400 (malformed) or 403 (not allowed).
- X05 The request to the target is a `GET` that carries `Accept: application/pdf` and a fixed `User-Agent`, and nothing of the caller: no cookie, authorization, referrer or range.
- X06 Redirects are followed by hand, at most three, and each `Location` is checked as in X04; a redirect to a host that is not allowed is a 403.
- X07 Only a target answer of 200 is relayed. The body must begin with `%PDF-` within its first 1024 bytes, or the answer is 415. A `Content-Length` above `maxBytes` (default 52,428,800) is a 413 before any byte is relayed; a body that grows past the limit makes the relayed stream fail with an error, so that the reader's side sees a failed transfer and not a short file.
- X08 The relayed answer has `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Cross-Origin-Resource-Policy: cross-origin`, `Cache-Control` from `cacheControl` (default `public, max-age=3600`), and the target's `Content-Length` when it had one and sent no `Content-Encoding`. No other header of the target is passed on.
- X09 With `rateLimiter`, the name of a binding in `env` that has `limit({ key })` (2.4), a caller over the limit gets 429; the key is the `CF-Connecting-IP` header, else the origin. That header is trustworthy only on Cloudflare, which the guide says. When `rateLimiter` is named and `env` has no such binding, every request gets 500 `misconfigured`: a misspelt name must not run the proxy without a limit. Without `rateLimiter` there is no limit, and the guide's example always sets it.
- X10 A target that does not answer within `timeout` (default 15,000 ms) is a 504; another failure of the target is a 502. Every refusal is a JSON body `{ "error": "<code>" }` with the CORS header of X03 when the origin is allowed, so that the viewer can read the status.
- X11 The proxy logs nothing and stores nothing.
- X12 The repository holds a deployable example, `packages/pdf/examples/proxy/` (an entry file and `wrangler.jsonc` with empty lists and the rate limit binding), that is not published and is never deployed by a script, a workflow or an agent without the owner's request in that conversation.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                                                                  | Verified by                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| AC-01 | An allowed origin asks for an allowed host that serves the fixture with ten other headers (`Set-Cookie`, `Server`, `ETag` among them): 200, the fixture's bytes, exactly the headers of X08 and X03 and no other.                                                         | unit tests with `fetch` replaced, happy-dom and engines  |
| AC-02 | Error case: each of an empty `allowedHosts`, `['*']`, `['10.0.0.1']`, `['https://a.example']`, an empty `allowedOrigins` and `['https://a.example/']` throws when the proxy is created.                                                                                   | a table test                                             |
| AC-03 | Error case: a table of refused requests gives the stated status and no request to any target: no `Origin`, a foreign origin, `http:`, a port, credentials in the URL, a host outside the list, `POST`, `HEAD`. A preflight gets the answer of X04.                        | a table test that counts target requests                 |
| AC-04 | Error case: a target that answers with HTML is a 415; with `Content-Length` over the limit a 413; with a stream that exceeds the limit, reading the relayed body rejects; a timeout is a 504; a target with `Content-Encoding: gzip` is relayed without `Content-Length`. | unit tests with streams                                  |
| AC-05 | Edge case: an allowed host redirects to a host outside the list: 403, and the second host is never requested. Four redirects in a row: 502.                                                                                                                               | a unit test                                              |
| AC-06 | Edge case: the request's `Cookie`, `Authorization`, `Referer` and `Range` headers do not appear in the request to the target, whose method is `GET`.                                                                                                                      | a unit test that records the target request              |
| AC-07 | Edge case: with a limiter that answers `success: false` the answer is 429 and the target is not requested; with `rateLimiter` set and no such binding the answer is 500 `misconfigured` and the target is not requested.                                                  | a unit test                                              |
| AC-08 | Edge case: with `allowedOrigins: ['*']` a request without `Origin` is served with `Access-Control-Allow-Origin: *`.                                                                                                                                                       | a unit test                                              |
| AC-09 | The example runs under `wrangler dev` and serves the fixture to a local viewer through the `cors` path of US2.                                                                                                                                                            | by hand in F4, once; the output in the PR. No deployment |

By review: X01 (also a check that the built entry has no import), X11.

### US9 The starter

As someone who starts a PDF widget I want `npm create ecmact -- --template pdf` to give me a working viewer whose source is mine.

Requirements:

- C01 `--template pdf` is accepted by the command line, the interactive question and the help text; `Template` becomes `'app' | 'widget' | 'pdf'`. `--tailwind` with it is refused as it is with `widget`.
- C02 The overlay `template/pdf` adds: `src/viewer.ts`, a viewer written with the blocks (a toolbar with paging, zoom and search, the pages, a sidebar with thumbnails) in under 250 lines, registered with `defineWidget`; `src/main.ts`, a demo page; `public/sample.pdf`; `scripts/copy-pdfjs.mjs`; `vite.widget.config.ts`; its `package.json` part with `ecmact-pdf` and `pdfjs-dist`; a README section; one test. Its `_remove` list names the base files it replaces, and is kept in step with the widget overlay's list when `base` changes.
- C03 The versions of `ecmact-pdf` and `pdfjs-dist` in a generated project are those of the repository at the time `create-ecmact` is built, injected the way the version of `ecmact` is today: `ecmact-pdf` as a caret range, `pdfjs-dist` exact, because the worker file must match the library.
- C04 `scripts/copy-pdfjs.mjs` copies the legacy worker and the four asset folders from `node_modules/pdfjs-dist` into `public/pdfjs/`; it runs before `dev` and `build`. `public/pdfjs/` is ignored by git.
- C05 `npm run build` writes `dist/widget/`: one ES module to load with `<script type="module">`, the chunk of pdf.js that it imports only when a document has a source, and `pdfjs/` with the worker and assets. The viewer finds `pdfjs/` relative to its own script, so the folder works from any path and any origin that serves it with CORS headers.
- C06 The starter's own `check` (type check, lint, format, test) and `build` pass in a fresh install, and its test opens `sample.pdf` data through a fake library, without a browser.
- C07 `sample.pdf` is made by a script of this repository, is under 50 KB and has no content that is not the project's own.
- C08 The starter needs the first release of the package: `create-ecmact` with this template is released after it.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                                                                                        | Verified by                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AC-01 | `npm run build:all && npm run test:template` passes with the new variant: it scaffolds, installs the packed library and the packed package, and passes `check` and `build`.                                                     | the script, locally and in CI                                                |
| AC-02 | In the built `dist/widget`, served from another origin than a bare HTML page that only has the script tag and `<pdf-widget src>`: the sample is drawn in Chromium, and pdf.js was requested only after the element had a `src`. | a Playwright script run by hand in F4, its output and a screenshot in the PR |
| AC-03 | Error case: `--template pdf --tailwind` exits with the same kind of message as `--template widget --tailwind`, and an unknown template name still lists the valid ones, now three.                                              | tests of `create-ecmact`                                                     |
| AC-04 | Edge case: the `app` and `widget` variants contain no file of the overlay and no `pdfjs-dist` in their `package.json`; the `package.json` of the pdf variant has the two versions of C03 in the two forms.                      | `tests/project/scaffold.test.ts`                                             |
| AC-05 | The tests and the 100% coverage of the `create-ecmact` workspace pass on Node 22.                                                                                                                                               | `npm test`                                                                   |

### US10 Documentation and the demo

As a reader of the site I want to see a viewer working, embed it in five minutes, and know what my Content Security Policy has to allow.

Requirements:

- M01 Two guides in English and Russian, written by the rules of `CONTRIBUTING.md`, "Writing the documentation", and added to `rewritten` of the translation test: "PDF viewer" (install, `configurePdf`, the tag, attributes, events, theming, sources, the states and error codes, the proxy and what it does not protect against) and "PDF blocks" (a small viewer built from the blocks, each block's contract).
- M02 The viewer guide has the table of CSP directives per setup (6.3), and says where it was measured; the sizes of pdf.js it quotes come from a row of `npm run size` (Q05).
- M03 The viewer guide states the browser floor of the package next to the floor of ECMact, that the two differ, and that the floor is pdf.js's own statement (P3).
- M04 The viewer guide has a live `<pdf-viewer>` that reads a sample from the site's own origin. pdf.js is a `devDependency` of the site. The demo's element gets its `src` from an `IntersectionObserver` of the guide page when it first comes into view; until then, by P04, nothing of pdf.js is requested.
- M05 The README of the package has the install lines, one example and links to the guides. `CONTRIBUTING.md` gets the row of the new package in its release table and the new test commands; `AGENTS.md` gets the commands that join the gate.
- M06 The glossary of `CONTRIBUTING.md` gets the Russian terms the guides need (viewer, text layer, outline, thumbnail, worker), chosen in the plan.

Acceptance criteria:

| AC    | Scenario                                                                                                                                                             | Verified by                                           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| AC-01 | The site's tests pass with both guides in both languages: the same blocks, code spans and links.                                                                     | the translation test of `packages/site`               |
| AC-02 | Every code example of the two guides compiles against the built package.                                                                                             | the site's example check, or a type test added for it |
| AC-03 | Error case: with the demo's sample file missing, the page shows the viewer's `not-found` state and the rest of the guide is unaffected.                              | a test of the site                                    |
| AC-04 | Edge case: the built home page and a guide without the demo have no static import of pdf.js; on the viewer guide the demo has no `src` until the observer has fired. | a check on the built site; a test of the demo         |

### US11 Tests, sizes and the release preparation

As the maintainer I want the package under the same gate as the library, and a release that needs only my tag.

Requirements:

- Q01 The package's tests are in `packages/pdf/tests`, mirroring `src` one file to one, with 100% coverage, measured in the Chromium run. Tests that use a fake library also run in happy-dom, where the same threshold applies to the files they cover alone; the plan lists which files those are.
- Q02 `packages/pdf/tests/browser/` is a closed list checked by the structure test (Q2): `document.test.ts`, `page.test.ts`, `search.test.ts`, `navigation.test.ts`, `print.test.ts`, `viewer.test.ts`. Its tests use the real `pdfjs-dist` of the repository's `devDependencies` and a test server that serves the fixtures from two origins and can set response headers.
- Q03 Fixtures in `packages/pdf/tests/fixtures/`: `sample.pdf` (two pages, text, an outline entry), `encrypted.pdf` (the same with a user password), `broken.pdf`. Each under 50 KB, made by a script or a recorded command, and the README of the folder says how.
- Q04 The root scripts run the package: `test:ci` its happy-dom tests, `test:chromium`, `test:firefox` and `test:webkit` its browser tests, and `browsers.yml` with them. The gate of `AGENTS.md` stays one command.
- Q05 `npm run size` gets rows: the viewer alone (without `ecmact` and pdf.js), `pdfDocument` with `pdfPage` alone, the proxy entry, and the legacy library and worker of pdf.js, read from `node_modules`. Budgets are in 7.2 and are checked by the script.
- Q06 The consumer check compiles the built declarations of the package as a consumer does, with `strict` and `skipLibCheck: false`, against the declarations of `pdfjs-dist` 6.5.438.
- Q07 `release-pdf.yml` follows `release.yml`, not `release-create.yml`: it checks that the tag `pdf-v<version>` matches `packages/pdf/package.json`, runs format, lint, type check and tests, waits for the three engine jobs, and publishes with provenance. It is added and not run: the tag is the owner's.
- Q08 A known failure in one engine follows the existing rule (`tests/knownFailures.ts`), with the package's tests able to use it.
- Q09 One CI job installs the newest `pdfjs-dist` of the 6.x line and runs the package's Chromium tests against it. It reports and does not block a merge: its failure means the peer range needs attention (R01).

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

Entry `ecmact-pdf`. Types of pdf.js are imported as types only.

```ts
import type { Getter, Resource } from 'ecmact';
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
  | 'unsupported'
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

export interface PdfDocument {
  /** The loaded document; `undefined` whenever there is no live one. */
  readonly data: PDFDocumentProxy | undefined;
  readonly error: PdfError | undefined;
  readonly loading: boolean;
  readonly progress: number | undefined;
  readonly password: 'needed' | 'incorrect' | undefined;
  readonly name: string;
  refetch(): void;
  unlock(password: string): void;
  dispose(): void;
}

export const pdfDocument: (
  source: PdfSource | undefined | Getter<PdfSource | undefined>,
  options?: PdfDocumentOptions,
) => PdfDocument;

export interface PdfMatch {
  /** The page, from 1. */
  page: number;
  /** The offset in the text of the page, and the length. */
  start: number;
  length: number;
}

export interface PdfPageProps {
  document: PDFDocumentProxy;
  page: number;
  scale: number | Getter<number>;
  textLayer?: boolean;
  /** The scroll root; by default the nearest scrolling ancestor, else the viewport. */
  root?: Element;
  /** The size in points to hold before the page is loaded. */
  placeholder?: { width: number; height: number };
  /** The matches of this page, and which of them is current. */
  highlights?: Getter<{ matches: readonly PdfMatch[]; current: PdfMatch | undefined }>;
  label?: string;
  failedText?: string;
  onError?: (error: unknown) => void;
}

export const pdfPage: (props: PdfPageProps) => HTMLElement;

export interface PdfThumbnailProps {
  document: PDFDocumentProxy;
  page: number;
  width?: number;
  root?: Element;
  onError?: (error: unknown) => void;
}

export const pdfThumbnail: (props: PdfThumbnailProps) => HTMLElement;

export interface PdfSearchOptions {
  matchCase?: boolean | Getter<boolean>;
  wholeWords?: boolean | Getter<boolean>;
  /** The page a new result set starts from. */
  from?: Getter<number>;
}

export interface PdfSearch {
  readonly matches: readonly PdfMatch[];
  readonly current: number;
  readonly searching: boolean;
  /** Why a page of the latest pass could not be read, or `undefined`. */
  readonly error: unknown;
  next(): void;
  previous(): void;
  dispose(): void;
}

export const pdfSearch: (
  document: Getter<PDFDocumentProxy | undefined>,
  query: Getter<string>,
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
  document: Getter<PDFDocumentProxy | undefined>,
) => Resource<PdfOutlineItem[]>;

export const pdfDestinationPage: (
  document: PDFDocumentProxy,
  dest: string | unknown[] | null,
) => Promise<number | undefined>;

export const isSafePdfLink: (url: string) => boolean;

export const pdfDownload: (document: PDFDocumentProxy, name?: string) => Promise<void>;

export interface PdfPrintOptions {
  dpi?: number;
  maxPixels?: number;
}

export interface PdfPrintJob {
  /** From 0 to 1; reading it in a reactive function follows it. */
  readonly progress: number;
  readonly done: Promise<void>;
  cancel(): void;
}

export const pdfPrint: (document: PDFDocumentProxy, options?: PdfPrintOptions) => PdfPrintJob;

/** The stylesheet of the blocks: the page box, the text layer, the search marks. */
export const pdfCss: string;

/**
 * Every text of the viewer. A closed interface: the plan fixes its full list of members from W01-W08,
 * and a key that is not a member is a compile error.
 */
export interface PdfLabels {
  page: (number: number) => string;
  pageOf: (total: number) => string;
  matchOf: (current: number, total: number) => string;
  matchesSoFar: (total: number) => string;
  loading: (percent: number | undefined) => string;
  error: Record<PdfErrorCode, { title: string; text: string }>;
  // ... one member per control and message
}

export type PdfLabelOverrides = Partial<Omit<PdfLabels, 'error'>> & {
  error?: Partial<Record<PdfErrorCode, Partial<{ title: string; text: string }>>>;
};

export interface PdfViewerOptions {
  labels?: PdfLabelOverrides;
  css?: string;
}

export interface PdfViewerElement extends HTMLElement {
  open(source: PdfSource): void;
  goToPage(page: number): void;
  /** The loaded document, or `undefined`. */
  readonly pdf: PDFDocumentProxy | undefined;
}

export const definePdfViewer: (
  name?: string,
  options?: PdfViewerOptions,
) => { new (): PdfViewerElement; prototype: PdfViewerElement };
```

Entry `ecmact-pdf/proxy`:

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

| Status | `error`         | When                                                                |
| ------ | --------------- | ------------------------------------------------------------------- |
| 400    | `bad-url`       | `url` is missing or not an absolute URL                             |
| 403    | `origin`        | no `Origin`, or one that is not allowed                             |
| 403    | `host`          | the target, or a redirect, is not allowed (X04, X06)                |
| 405    | `method`        | not `GET` or `OPTIONS`                                              |
| 413    | `too-large`     | `Content-Length` over `maxBytes`                                    |
| 415    | `not-pdf`       | the body does not begin as a PDF                                    |
| 429    | `rate-limited`  | the limiter refused                                                 |
| 500    | `misconfigured` | `rateLimiter` names a binding that `env` does not have              |
| 502    | `upstream`      | the target failed, answered other than 200, or redirected too often |
| 504    | `timeout`       | the target did not answer in time                                   |

### 6.2 What the author writes

An application with a bundler:

```ts
import { configurePdf, definePdfViewer } from 'ecmact-pdf';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

configurePdf({ workerSrc, assets: '/pdfjs/' });
definePdfViewer();
```

```html
<pdf-viewer src="/files/price-list.pdf" style="height: 80vh"></pdf-viewer>
```

The `?url` import is Vite's; the guide shows the equivalent for a setup without it. A proxy, deployed by the author:

```ts
import { createPdfProxy } from 'ecmact-pdf/proxy';

export default createPdfProxy({
  allowedHosts: ['files.example.com'],
  allowedOrigins: ['https://www.example.com'],
  rateLimiter: 'PDF_RATE_LIMITER',
});
```

### 6.3 What a Content Security Policy has to allow

From 2.3 and 2.2, for the host page. The guide carries this table (M02).

| Setup                                                | Needed                                                                                                                                          | Without it                                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Everything on the page's own origin                  | `script-src 'self'; worker-src 'self'; connect-src 'self'` and the origin of the PDF                                                            | -                                                                      |
| Library, worker and assets on another origin         | that origin in `script-src` (the library, the worker's import, the fallbacks of the decoders) and in `connect-src` (assets); `worker-src blob:` | without `blob:` the file is parsed on the main thread: slower, working |
| Print                                                | `img-src blob:`                                                                                                                                 | print fails with the code `print`; everything else works               |
| A proxy                                              | its origin in `connect-src`                                                                                                                     | the `cors` error stays                                                 |
| Trusted Types (`require-trusted-types-for 'script'`) | nothing can be granted                                                                                                                          | the main-thread fallback, as in row 2                                  |

`'unsafe-eval'`, `'unsafe-inline'`, `style-src` and `font-src` are not needed: the package writes no `style` element (P07, F02). `'wasm-unsafe-eval'` was not needed for the sample; its absence is expected to slow some images and functions down, not to break them (2.6).

### 6.4 Compatibility

- `ecmact`: nothing changes. The package uses `defineWidget`, `resource`, `signal`, `computed`, `effect`, `tags` and types that 3.0 already has; the range starts at 3.1.0 because that is the oldest line still tested.
- `create-ecmact`: a new value of `--template`; the existing two write what they write today.
- pdf.js: the range is one major line. A new major is a new version of this package after its tests pass against it.
- The package is 0.x: its API may change in a minor until 1.0, and the guides say so.

## 7. Tests, sizes and the release

### 7.1 Test strategy

- The loader is the seam. A test passes `configurePdf({ pdfjs: async () => fake })` and needs no module mock; the fake records calls and resolves or rejects on demand. Those tests run in happy-dom and in the three engines.
- What a fake cannot show - pixels, selection, layout, a real worker, real errors of real files, a CSP - is tested in the six files of `packages/pdf/tests/browser/` with the real library (Q02), in the three engines. A test that needs a policy runs its page in an iframe that the test server answers with the policy as a header; a `meta` policy would bind the test runner for the rest of the file.
- A test that breaks the library on purpose (a wrong worker URL, US2 AC-06) runs in a page of its own, because the library does not recover (D13).
- The proxy is plain functions over `Request` and `Response`, tested with `fetch` replaced by `vi.stubGlobal` inside each test.
- The encrypted fixture is made once with a tool the plan names, the command is recorded in the fixtures' README, and the password is in the test, because it protects sample data.
- The browser rules of `AGENTS.md` apply unchanged: `vi.stubGlobal` or `vi.spyOn` inside a test, no deleted built-in, `knownFailure` for a defect in one engine.
- By hand, once before the release, by the owner: US6 AC-08 (a real printout) and US11 AC-05. By hand in F4, with the output in the PR: US8 AC-09 and US9 AC-02.

### 7.2 Size budgets

| Row of `npm run size`                   | Budget, gzip | Source                                |
| --------------------------------------- | -----------: | ------------------------------------- |
| the viewer, without `ecmact` and pdf.js |        14 KB | a budget, to be measured in F4        |
| `pdfDocument` and `pdfPage` alone       |         4 KB | a budget, to be measured in F4        |
| the proxy entry                         |         2 KB | a budget, to be measured in F4        |
| pdf.js legacy library                   |            - | 2.2: 155,595 bytes gzip; printed only |
| pdf.js legacy worker                    |            - | 2.2: 394,374 bytes gzip; printed only |

A budget that F4 cannot meet is reported with the measured number, not raised silently.

### 7.3 What the release needs besides code

- The owner: a trusted publisher on npmjs.com for `ecmact-pdf` and `release-pdf.yml`; the tag `pdf-v0.1.0`; then the tag of `create-ecmact` with the starter.
- Order: the package first, the starter after it (C08), the guides with either.

## 8. Risks

| Id  | Risk                                                                                                                                         | Handling                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R01 | pdf.js changes an API the blocks use inside the 6.x line, or the text of the two messages D07 reads for `setup`.                             | The peer range starts at the tested version; Q09 runs the tests against the newest 6.x. An unknown message falls to `unknown`, never to a wrong code.                                                      |
| R02 | The floor of the legacy build is a statement, and Safari is "Mostly" supported.                                                              | M03 states it as pdf.js's claim; D12 refuses what can be detected; the three engines of CI are the only measured ones.                                                                                     |
| R03 | The author's bundler does not split the lazy import, or rewrites the asset URLs (2.6).                                                       | US9 AC-02 measures it for the starter; the guide documents Vite and names the option to set elsewhere.                                                                                                     |
| R04 | Print is the least testable feature: no engine in CI shows a print dialog.                                                                   | F02-F07 are tested up to the call of `print`; the printout is a manual criterion before the release.                                                                                                       |
| R05 | A long document: hundreds of page elements, their observers, the search text of every page; and the print budget refuses it.                 | G06 releases canvases and layers; F04 bounds print; the plan adds a 500-page generated fixture to `npm run bench` and reports memory and time.                                                             |
| R06 | The text layer's CSS is copied in meaning from `pdf_viewer.css` and may drift from the library.                                              | US3 AC-02 fails when the spans stop lining up enough to be selected; Q09 catches it early.                                                                                                                 |
| R07 | A proxy with a careless allow list relays files of an internal host that happens to be public by name; a script forges the `Origin` header.  | X02 refuses IP addresses and `*`; the limiter fails closed (X09); the guide says to list only hosts whose every PDF is public. Residual: DNS that points at a private address is not detected in a Worker. |
| R08 | The fake worker hides a misconfiguration: the viewer works, slowly, and nobody notices.                                                      | pdf.js already warns in the console; the guide's CSP table explains the warning.                                                                                                                           |
| R09 | 100% coverage with code that only a real engine reaches.                                                                                     | Q01 measures coverage in the Chromium run, as the library does for `tests/browser/`.                                                                                                                       |
| R10 | The 3.2 work changes the starters at the same time: `scaffold.ts`, `args.ts`, their tests, and the `_remove` lists that follow `base` (K07). | Whichever merges second rebases those files and brings the pdf overlay's `_remove` list in step with the new `base`; `test:template` fails until it is.                                                    |
| R11 | Ctrl+F inside the viewer surprises a reader who wanted the browser's search.                                                                 | It applies only while the focus is inside the viewer (V08); the browser's own search still finds the text of drawn pages.                                                                                  |
| R12 | Another copy of pdf.js on the host page gives fonts the same names in `document.fonts` (2.2, 2.6).                                           | P09 documents it. The plan adds a probe case with two copies before F4 writes the page block; if glyphs are wrong, the finding returns to the owner with options.                                          |
| R13 | The owner of a host page sees pdf.js's canvas, filter container and fonts in the page's document and takes them for a leak.                  | P09: documented, and cleaned up when the last document goes.                                                                                                                                               |

## 9. To decide

Nothing is open. The owner answered on 2026-12-09, each as recommended:

- Q1 The npm name is `ecmact-pdf`: free on that day, no organisation to create, the pattern of `create-ecmact` and the planned `ecmact-ui`. The alternative was `@ecmact/pdf`, the working name of D85, which needs an npm organisation.
- Q2 `packages/pdf/tests/browser/` is a closed list of six files (P17). The alternative was mocked tests only.
- Q3 The project runs no proxy (P18). The alternative was one instance for the demo of the site.

Taken under the autonomy rule, for the owner to overrule: P1-P16 and P19-P21 of 2.5. The three with the widest effect are P3 (a browser floor above the one of `ecmact`, forced by pdf.js), P13 (the starter's embeddable build is an ES module, not the `iife` file of the widget starter) and P21 (the password prompt is a form in the viewer, not a modal dialog).

## 10. Changes in 1.1

The review of 1.0 by `sdd-reviewer` (Opus 5.5) had 26 findings: 12 major, 14 minor, none critical. All were accepted; none was rejected.

- Errors of blocks (finding 1): ECMact's `error` handler has no public entry. P19: `onError` props and `PdfSearch.error`; G08, S08, V12 and their criteria rewritten.
- CORS classification (2): one `no-cors` request cannot tell a broken file from missing CORS. P10 and D08 now need three conditions; US2 AC-05 has the server that cuts the body.
- Setup failures (3, 13): `getDocument` does not throw without a worker URL and the library does not recover. 2.2 corrected; P4, D07, D13, US1 AC-05, US2 AC-06 changed. `UnknownErrorException` is told by name.
- `PdfDocument` (4): no longer a `Resource`; `data` never holds a destroyed document; no `mutate`. P20, D01-D03, US2 AC-03 and AC-11.
- Password prompt (5): not a modal dialog. P21, V10, US7 AC-07, the note of W06.
- Proxy (6, 15, 16): the limiter fails closed; what the origin list does not protect against is stated; no `HEAD`; origins are validated; the preflight is specified; `Content-Length` only without `Content-Encoding`; an over-long body is an errored stream; a document with headers or credentials is never retried through the proxy.
- Scroll root (7): `root` in `PdfPageProps` and `PdfThumbnailProps`; G02, G06, N01.
- Viewer element (8, 26): methods on the prototype, a typed constructor, last write wins between `src` and `open`, `pdf` instead of `document`, the edge values of `page` and `zoom`. P8, V02, V03, US7 AC-11.
- Print (9, 18): a pixel budget, JPEG images, a constructable stylesheet in the iframe, cleanup without `afterprint`, iOS Safari in 2.6 and in the manual criterion. F02-F07.
- Browser floor (10): detection before loading and the code `unsupported`. D12, US2 AC-08.
- Missing and weak criteria (11, 12): criteria added for G01, G05, G07, V06, V07, V12, V14, V16, A02, A05, A06, X08, D05, D08, P05, P06, P09, F05, F06, M04; those of US1 AC-03, US2 AC-04, US3 AC-01, US6 AC-01, US7 AC-10, AC-12, AC-15 and US8 AC-04 rewritten so that their check proves them. G05 no longer promises keyboard selection the package cannot give.
- Search offsets (14): no second normalisation; folding keeps offsets. S03, S04, US4 AC-02.
- What pdf.js writes into the host document (17): 2.2, P09, F06, R12, R13.
- The CSP table (19), the link to the file in W05 (20), the API shapes (21: `Getter`, no `Reactive` for `scale`, a closed `PdfLabels`, `PdfLabelOverrides`), the shared styles in the shadow root (22), the release workflow after `release.yml` and the job of Q09 (23), the versions in the starter and R10 (24), the consistency of 7.2, Q05, 2.6, P3 and M04 (25).
- The owner's answers: Q1 (`ecmact-pdf` in every signature and example), Q2, Q3.
