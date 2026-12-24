# ECMact dev tools, layer 1: the dev overlay

Version 1.1 · F1 · waiting for the owner's approval (a draft for comments until he writes "approved") · written on Fable 5.2 (`claude-fable-5-2`), reviewed on Opus 5.6

Issue: [#289](https://github.com/eternalvision/ecmact/issues/289) "Dev tools: overlay in the starter, then a browser extension". Assignment: the owner's decision of 20 December 2026 in that issue and his design answers of the same day, relayed by the coordinating session (section 2.4). Materials: [docs/sessions/23122026-DevOverlaySpec/](../sessions/23122026-DevOverlaySpec/), the page [overlay.html](../sessions/23122026-DevOverlaySpec/overlay.html) with the diagrams D-A to D-D and the wireframes W1 to W4; the boards [DevPanel.dc.html](../sessions/20122026-DevOverlay/canvas/DevPanel.dc.html) and [DevStates.dc.html](../sessions/20122026-DevOverlay/canvas/DevStates.dc.html).

The decisions of this text carry provisional numbers DO1 to DO21, because another session takes D numbers in parallel. They get their D numbers in `docs/decisions.md` when the owner approves.

Changes in 1.1 (24 December 2026). The review of 1.0 by `sdd-reviewer` on Opus 5.6 gave thirty findings; each claim about the code was checked there and none was wrong; what the reviewer tried himself is taken as his (2.2). Twenty-nine findings are worked in as proposed, and one is answered by taking a field out (the action name of a store change). What changed most is the contract of the hook (section 7): the library no longer reports its own signals (DO20), `navigation` carries the result of matching, `read` tells a computed value that never ran from a stale one, `sources` answers what a node reads, a widget counts as connected only after it rendered, every member is called untracked (DO21), and a second tool wraps the hook instead of replacing it. The privacy rule is narrowed to what the hook can keep and moved onto the tools (DO8, E08, P12). The failure screen needs an attached copy (F01). The switch between the two builds is a module, not a global constant (DO19). The speed limits are absolute (N02, N03). Q2 now recommends `ecmact-devtools`, after D90. Ids of 1.0 keep their meaning; new ones continue: K13 to K16, E08, P12, AC-62 to AC-71, DO19 to DO21, B23 to B26, R16 and R17.

## 1. Purpose

A developer of an ECMact app sees today only what the browser shows: the DOM, the console, and the store through the Redux DevTools bridge. Which components are mounted, which signals they read, what an `error` handler caught and why the page stayed empty are not visible anywhere. D81 left "DevTools for the component tree" out of 3.2; the owner's decision in #289 brings them in, in two layers.

This specification covers layer 1: a small inspection hook in the library that exists only in development, and an overlay for the dev server, a floating button and a panel written in ECMact, delivered as a Vite plugin and wired into the starters. It says what the hook hands out and what it must never cost in production, what the overlay shows, how it stays out of the way of the app, and how layer 2, a browser extension, can reuse the hook and the panel later. It adds no runtime export to the library and changes no documented behaviour of 3.x.

## 2. Evidence and decisions

### 2.1 Checked in the repository

Checked on 23 December 2026 at `5e1a4b4` (`main`).

- **Package.** `package.json` exports `.` and `./package.json`, has `sideEffects: false` and no runtime dependency. The build is one ES module and one CommonJS file, not minified: `dist/index.js` 91 560 bytes (25 797 gzip), `dist/index.cjs` 92 301 bytes, their source maps 345 204 and 345 206 bytes. `npm pack --dry-run`: 385 574 bytes packed, 1 421 809 unpacked. `src` has no branch on a build mode: no `NODE_ENV`, no `import.meta`, no `process`. Three builds compile `src` directly and not `dist`: `scripts/size.mjs` (with no config file), `packages/site/vite.config.ts` and `packages/site/vite.widgets.config.ts`, which alias `ecmact` to the source; the last makes the embed bundle `ecmact-widgets.js` that is served in production. npm has `ecmact` 3.1.2 and `create-ecmact` 0.5.1; `src` on `main` holds the unreleased 3.2 work.
- **Sizes on `main`**, by `npm run size` (Vite 8.4.2 as installed by `npm ci`, Node 22.21.1), minified / gzip / brotli in kB: a counter widget 10.82 / 4.54 / 4.09; the widget of the starter template 13.36 / 5.46 / 4.89; the one bundle of the 22 widgets 185.14 / 53.09 / 44.63; the whole library 44.85 / 17.28 / 15.68; a router app 24.56 / 9.72 / 8.80; conditions 8.52 / 3.63 / 3.28; a virtual list 10.08 / 4.29 / 3.88. The rows are fixed in `scripts/size.mjs`; the limits are not in the script, each specification sets its own and the pull request shows the rows (3.2 spec, 7.2).
- **Signals** (`src/signals/signals.ts`). `signal(value)` takes one argument; `computed(fn, equals?)` already uses its second. A signal has no name. `subs`, `deps`, `SignalImpl`, `ComputedImpl` and `Effect` are private to the module. `peek()` of a computed value that is stale computes it and links it to its sources, so a tool that peeks changes when a computed value runs. `notify(source)` is the one place where readers are told. `flush` rethrows the first error of a run of effects and drops the others (`throw errors[0]`).
- **The library's own signals.** The library creates signals for itself: `attached` in `src/core/context.ts` (in every app), one in `show`, one in `virtualList`, the styles of a `styled` element, the wrap around a plain theme in `ThemeProvider`, one per attribute of a widget, the state of a store with a computed value per field made when the field is first read and one per `select`, in a router `location`, `current`, `match`, the view key and two per outlet, and the three of a resource. `router.match` is a computed value that nothing in the library reads (the outlet reads `current`), so it has no value until the application reads it.
- **Who reads a signal.** `bind(node, write)` in `src/render/bindings.ts` ties every binding to a DOM node and runs it through `watch`. The bindings are kept per node (a `WeakMap`), but a binding keeps only its function and its stop function, and the effect does not keep the node; so today nothing leads from a signal to the element that shows it or back. Each link is one field away.
- **Components** (`src/core/component.ts`, `src/core/em.ts`). `em.Counter(props, ...children)` makes the custom element `<em-counter>` (prefix `em` for a name of one word), calls `[init](props, children)` once, and the element has `connectedCallback` and `disconnectedCallback`. The props are applied to the element and not kept. The shadow root is always `mode: 'open'`. A component written as a plain function that returns `tags.*` elements is not a custom element and leaves no trace. The arguments of the user's own function (`Counter({ start })`) never reach the library.
- **Widgets** (`src/widget/widget.ts`). `defineWidget` makes its own class, also with an open root; its attributes are signals, the props that `render` gets are getters over them, and `render` runs in `connectedCallback` with no `guard`, so an error there is uncaught and happens after the element entered the document. A widget that is only moved keeps its content; one that was taken out drops it a microtask later and renders again when it is put back.
- **Errors** (`src/core/errors.ts`, `src/core/config.ts`). `report(error, element, phase, event?, scope?)` passes an error to the nearest `error` prop or to `onError`, and rethrows it when there is none. The phases are `event`, `mounted`, `cleanup`, `unmounted`; there is no phase for a binding. A reactive function that throws while it is created throws out of the factory call; one that throws later throws out of the signal write that started the flush.
- **Mount** (`src/utils/mount.ts`). `mount(target, ...children)`: the target is first. It throws `ecmact: mount target "#app" not found` for a selector that matches nothing. In `mount('#app', App())` an error inside `App()` is thrown while the arguments are evaluated, before `mount` is called.
- **Store** (`src/store/store.ts`, `src/store/devtools.ts`). `createStore(initial, actions?, options?)`. A store has a name only as `options.devtools.name`. The state is replaced, not mutated; `setState` of the base store knows the previous state and ignores a third argument, so the name of the running action is known only inside `createStore` (`<devtools.name>/<key>` when the store has that name, else the key). Each store holds one internal signal; the computed value of a field is made when the field is first read. The Redux DevTools bridge looks up `globalThis.__REDUX_DEVTOOLS_EXTENSION__` when a store is created.
- **Router** (`src/router/router.ts`). `createRouter({ routes, history, base, … })`: an options object with `routes: Route[]`. Public signals: `location` (`path`, `query`, `hash`) and `match` (`route`, `routes`, `params`). One place, `synchronize`, commits a location. The kind of a navigation (first load, push, replace, back or forward) is known inside and not exposed. Several routers can exist.
- **HTTP and resources** (`src/http/dispatch.ts`, `src/data/resource.ts`). Every request of `createHttp` goes through `dispatch`, which knows the method, the final URL, the status, the duration and the error (`HttpError`, `CanceledError`, both exported). `api.resource(url)` goes through it too. A bare `resource(fetcher)` only knows that a load started and settled. The option is `baseURL`; `http` is the default instance. An `HttpError` carries the `config` of the request (headers, data, auth) and the `response`; the default `validateStatus` accepts 200 to 299, so a 304 that reaches the application is an `HttpError`. Some messages hold the URL (`invalid url "…"`).
- **Starters** (`packages/create-ecmact/template`). Three variants: `base`, and the overlays `tailwind` and `widget`. `base/vite.config.ts` has no plugin; `tailwind/vite.config.ts` has Tailwind's. `App`, `Counter` and `Logo` are `em.App`, `em.Counter`, `em.Logo`, so the tree of the board (`<em-app>`, `<em-logo>`, `<em-counter>`) is the tree of the starter. `src/main.ts` calls `mount('#app', App())` on line 7. `count` is a `const` inside `Counter`. No file uses `import.meta.hot`, so every saved `.ts` file reloads the page. The dependency is `"ecmact": "^{{ecmactVersion}}"`, filled from the root `package.json` when the scaffolder is built. The starters ask for `vite` `^8.3.6`. `AGENTS.md` of a starter names files and scripts, and a test checks that each exists (D230). `scripts/check-template.mjs` packs `ecmact` and points each scaffolded project at that tarball; it packs nothing else.
- **Open issues the starters depend on.** #172 makes the app starter a router app in the light DOM (`configure({ shadow: false })`), #174 and #175 prepare `ecmact` 3.2.0 and `create-ecmact` 0.6.0, #270 redraws the welcome page; the DevPanel board is drawn over that redrawn page. The playground exports a project of four files with no `vite.config.ts` (#305, D176).
- **The site has no search.** No page, no route and no label of `packages/site` searches the guides.
- **Fonts.** Geist and Geist Mono are in the repository under the SIL Open Font License 1.1: `packages/site/public/fonts/geist-latin.woff2` (29 288 bytes) and `geist-mono-latin.woff2` (23 108 bytes), with `OFL.txt` (`CONTRIBUTING.md`, "Fonts").
- **Tests.** Coverage is 100% in every workspace, and `scripts/check-tests.ts` wants a test file for every source file. The browser-only tests are closed lists (`tests/browser/`, and `packages/playground/tests/browser/` by D180); a new browser-only area is the owner's decision. Browser mode does not evaluate a module again after `vi.resetModules()` (D29), so anything read once when a module is evaluated needs a way to be read again in a test.
- **Releases.** Two packages, two tag patterns (`v*`, `create-ecmact-v*`), two workflows with npm trusted publishing; a tag is the owner's. A third package needs a third pattern, workflow and trusted publisher.
- **A source map reader without a dependency** exists already: `packages/playground/src/sourceMap.ts`.
- **Earlier decisions.** D81 named "DevTools for the component tree" as not planned for 3.2; #289 is the later decision. D90: the owner named the PDF package `ecmact-pdf` and decided against an npm organization (9 December 2026). D91 plans the extension support as a package, a template and a guide, and found that the isolated world of a content script has `customElements === null`. D225: the starter at `starter.ecmact.dev` is a production build.
- **The boards.** `DevPanel.dc.html` draws the panel (452 by 596 px, tabs Components, Signals, Store, Router, Network, Errors, the picker, six empty states, the footer) over the redrawn starter; `DevStates.dc.html` draws the five states of the indicator, the corners, the mount failure and the phone sheet at 360 px. Both load Geist from Google Fonts and need the runtime of the design tool (`support.js`, not in the repository). Where they differ from the library or from each other is section 6.2.

### 2.2 Checked outside the repository

Read or tried on 23 December 2026. Sources are in section 10.

- **Vite, export conditions.** The default of `resolve.conditions` is `['module', 'browser', 'development|production']`; the last is replaced by `production` when `NODE_ENV` is `production` and by `development` otherwise (Vite documentation). Tried with Vite 8.4.2 and a package that has a `development` condition: the dev server pre-bundles the development file; `vite build` takes the production file, also with `--mode development`; Vitest 5.1.2 (`NODE_ENV=test`) takes the development file; `NODE_ENV=development vite build` takes the development file too (tried again for 1.1).
- **Vite, plugins.** `apply: 'serve'` limits a plugin to the dev server. Tried: a tag injected by `transformIndexHtml` with `injectTo: 'head-prepend'` is absent from the output of `vite build`; under Vitest the same plugin is active (`command` is `serve`, `mode` is `test`), so a plugin must leave Vitest out itself. A middleware that a plugin adds in `configureServer` runs before Vite's base middleware, so the request path still carries `base` (read in `vite@8.4.2`); `vite` exports `isFileServingAllowed` and `isFileLoadingAllowed`, the rule of `server.fs`.
- **Vite, the client** (read in `vite@8.4.2/dist/client/client.mjs`). The error overlay (`vite-error-overlay`) is shown only for an `error` message of the server, that is a file that does not transform or resolve. The listeners of `error` and `unhandledrejection` only forward to the terminal when `server.forwardConsole` asks for it. There is no screen for an error at run time. The client reports `vite:beforeUpdate`, `vite:afterUpdate` (the payload lists the updates), `vite:beforeFullReload` and `vite:error`. `/__open-in-editor?file=<path:line:column>` is a middleware of the dev server. The client reads a nonce from `meta[property=csp-nonce]`. `vite` exports `parseAst` and `parseAstAsync`.
- **Next.js, the dev indicator.** `devIndicators.position` defaults to `bottom-left`; the badge is dragged to another corner; hiding it from the browser lasts until the dev server restarts or a day has passed; with `devIndicators: false` the idle indicator is gone and errors still show (Next.js documentation).
- **npm.** `@ecmact/devtools` and `ecmact-devtools` do not exist; the registry search finds no package in the scope `ecmact`. Whether the organization `ecmact` exists on npm and who owns it is not verified.
- **Access keys.** MDN lists Alt + Shift + key as an access-key modifier of Firefox; on which platforms exactly was not readable in the copy fetched (not verified).
- **Tried by the reviewer** (Opus 5.6, with a small stand-in package, not repeated here): with a clean cache Vitest gives the app and an external component library the same development copy in `threads`, `forks`, `vmThreads` and happy-dom, and plain Node takes the production file, so an upgrade changes nothing for a 3.x user; the board's failure (`Counter is not a function` inside `App()`) gives an entry frame at column 15 in Chromium and Firefox and 18 in WebKit, and WebKit's message is longer; in a server-side dev run with `ssr.noExternal: ['ecmact']` and an external component library two copies load.
- **Not verified, named as risks or left to the first spike of the plan:** that Alt + Shift + E is free in Chrome, Firefox and Safari on Windows, Linux and macOS, and that the Windows shortcut Alt + Shift (switch the input language) does not swallow it; that a constructed stylesheet is allowed under a `style-src` without `'unsafe-inline'`; that Vite puts the nonce of `html.cspNonce` on a tag a plugin injects; that the dev server's source maps lead from the address in an error stack to the line of the `.ts` file in every case; the popover top layer together with a modal `<dialog>` of the app; Vite 8.3.6, the lower end of the peer range; webpack, Rollup, esbuild and Parcel with the `development` condition; how other libraries connect their tools (the global hook of React, the buffered hook of Vue, the import of Preact are named in DO1 and DO2 from memory, not from their documentation).

### 2.3 Measured with a throwaway prototype

A copy of `src` in a scratch folder got a hook module and about twenty guarded call sites behind a build-time constant. The last row tries the switch as a module instead (DO19). Each speed is a range over three runs, a run being the median of nine rounds of 100 000 operations. It is not committed. Node 22.21.1, Vite 8.4.2, Apple M5.

| What                                                                                                                           | Result                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production build with the constant `false`                                                                                     | every guarded call and the hook module are gone from the unminified `dist/index.js`; the only differences from `main` were three leftovers the prototype had not put behind the constant     |
| `npm run size`, the constant `false`                                                                                           | each row within 0.01 to 0.06 kB of `main`, all of it the three leftovers                                                                                                                     |
| `npm run size`, the calls kept in every build (minified / gzip, kB over `main`)                                                | a counter widget +1.25 / +0.41; the widget of the starter +0.49 / +0.21; the whole library +0.90 / +0.34; a router app +0.60 / +0.23; conditions +1.19 / +0.39; a virtual list +1.19 / +0.38 |
| Development build, unminified                                                                                                  | 93 128 bytes, 26 239 gzip: 1 568 and 442 more than production                                                                                                                                |
| The switch as a module that says `false`, swapped by an alias in the development build only; the production build sets nothing | the unminified production output holds no hook and no tap call, the development output holds them; equality with `main` byte for byte was not compared for this form                         |
| Speed without a hook (create a signal, write with one effect, read)                                                            | development and production builds within the noise of the run: 42 to 54 ns, 108 to 125 ns, about 2 ns                                                                                        |
| Speed with a tap that does nothing                                                                                             | within the same noise                                                                                                                                                                        |
| Speed with a tap that keeps a weak reference and a counter per signal                                                          | create 520 to 530 ns (about 0.48 µs more per signal); a write 10 to 30 ns more                                                                                                               |

The numbers of the overlay itself (N04, N05) are estimates; no overlay was built.

### 2.4 The owner's decisions

Not reopened here.

1. **20 December 2026, #289.** Two layers, the overlay first, the extension later on the same hook, reusing the panel. A dev-only inspection hook in the library: a new additive API of a 3.x minor, no runtime dependency; it covers mounted components, their props and signals, errors caught by `error` handlers and the current route. An overlay in the role of the Next.js dev indicator: a floating button in dev builds only, a panel in a Shadow DOM written in ECMact, delivered as a Vite plugin that injects it only in dev, wired into the `create-ecmact` templates. The Redux DevTools bridge `src/store/devtools.ts` stays.
2. **20 December 2026, design answers.** Alt + Shift + E opens the panel. On a desktop the panel floats over the page and never shifts the layout. A failed mount takes the whole screen.
3. **The boards** `DevPanel.dc.html` and `DevStates.dc.html` are approved in direction. In this project an approved board is binding, its copy included; section 6.2 lists every place where this text departs from them and why.
4. **Not answered yet:** the default corner (Q4). The design session recommends bottom left.
5. **Standing limits:** the API of 3.x is stable and only grows; no runtime dependency in the library; no tag and no publish without the owner; a new browser-only test area is his decision; coverage 100%, the gate on Node 22, JSDoc everywhere, the documentation in English and Russian.

### 2.5 Decisions of this specification (DO1 to DO21)

They take effect when the owner approves this text. DO2, DO17 and DO18 follow the recommendations of Q1, Q3 and Q6 and change with his answers. DO5 could have been a question; it is decided here because its recommendation adds nothing to the public API, and the owner may reverse it.

- **DO1, the tools and the library meet at one global object.** A tool puts an object on `globalThis.__ECMACT_DEVTOOLS__` before the library is evaluated. Each development copy of the library looks for it once, when it is evaluated, and calls `attach`; what `attach` returns is the tap the copy reports to (7.1). An extension cannot import a module of the page, so a global is the only meeting point that also serves layer 2. Set aside: a look-up at every call (a property of `globalThis` read on every signal write); a registration by import (`ecmact/devtools` as a second entry that shares state with the first: the build would no longer be one file, which the playground maps as it is, D175, and an extension could not use it); the library creating the global and keeping events for a tool that comes later (bookkeeping in every dev run and every test of a user, for a case the plugin avoids by order: G03). The object has room for more than one tool: a tool that finds one wraps it (7.1), because the overlay and the later extension meet on the same page.
- **DO2, development only by a second build (Q1).** The library is built twice from the same source: the production files as today, and development files under `dist/dev/`, chosen by the `development` export condition. A switch that only the development build turns on (DO19) removes the hook from the production build, so production pays nothing in bytes or time and no script of a production page can reach the internals through it (2.3). A build that is itself run with `NODE_ENV=development` takes the development files (R2). Set aside: one build with the calls in it (0.2 to 0.4 kB gzip in every bundle, 9% of a counter widget, and the hook open on every production page); a test of `process.env.NODE_ENV` left in the files (the playground and a `<script type="module">` load `dist/index.js` as it is, where `process` does not exist).
- **DO3, three parts with narrow seams.** The _agent_ runs in the page: it owns the global object, keeps weak registries and bounded logs, and answers questions with plain data. The _panel_ is the interface, written in ECMact; it knows the agent only through messages that survive `structuredClone`. The _host services_ are what only a dev server can do: map an address of an error stack to a source line, read a few lines around it, open the editor, report hot updates. The panel works without them and hides what needs them. This is what lets the extension reuse the panel: there the same messages cross the boundary between the page and the DevTools page (diagram D-D). Set aside: a panel that holds the objects of the page directly (simpler now, a rewrite for layer 2).
- **DO4, the overlay carries its own production copy of ECMact.** The interface is built against the production build and bundled into the package, with its own element prefix. A production build has no hook, so the overlay cannot observe itself, and `configure()` of the app (prefix, `shadow: false`, shared stylesheets such as Tailwind's) does not reach it. Set aside: the copy of the app (its configuration would restyle the panel, the panel's signals and components would fill its own lists, element names could clash, and the overlay would break with the app's version of the library).
- **DO5, names and places come from a dev-only transform.** The plugin marks, in the files of the project and only on the dev server, where a signal, a computed value, a store, a router, a resource or a component is created, and under which name it is declared (`const count = signal(0)` is `count`). Nothing is added to the API. Costs of the three ways: the transform costs a parse of each project file on the dev server and the care that source maps stay exact (G07), names exist only with the plugin, and a signal that is not declared under a name (`items.push(signal(i))`) has a place but no name (the forms are the table of G07); an optional name argument (`signal(0, { name: 'count' })`) is public API of 3.x for good, the strings ship in production bundles unless a tool strips them, `computed` would need a third argument, and every name is typed by hand, but it works without Vite; no names at all costs nothing and leaves a list of values that cannot be told apart above a handful. A thing without a name shows its kind and a number (`signal #12`) and its place when known.
- **DO6, a component owns the signals it shows.** The library does not know which function created a signal. It does know which element each binding writes to. So "read by" and "the signals of a component" are derived: a signal belongs to a component when a binding inside that component reads it. Only what a binding reads directly counts: a computed value that the component shows is the component's, the signals behind that computed value are not. This is what the board draws (`count` beside `<em-counter>`, and `count` read by `label` in the table), and it needs one field in the development build.
- **DO7, looking never runs the user's code.** The tools read a signal without subscribing, show the last value of a computed value and mark it stale instead of computing it, never call a function prop or a getter of a value, and never write. A prop that is a signal is read; a prop that is a function is shown as a function. The attributes of a widget are read from the element, not through the getters that `render` gets. Editing a value and time travel are out of scope (section 4).
- **DO8, privacy by default, kept by the tools.** The `request` record holds no header and no body, and no member of the tap is made to carry one. The hook cannot promise more: it hands a tool the application's own objects, an error as it was thrown (an `HttpError` carries the `config` of the request and the `response`) and the values of signals (the `data` of a resource is a response body). So the rule binds the tools. Of an error the agent keeps its name, message, stack and, for an `HttpError`, `code` and `status`, and never reads `config`, `response` or `request` (E08). Every URL, query and error text the panel shows or copies loses its user and password, and the value of a query parameter whose name contains `token`, `key`, `secret`, `password`, `auth`, `session` or `sig` becomes `…` (P12). Values of signals and stores are shown as they are: they are the developer's own page on his own machine. Nothing is sent anywhere: the overlay makes no request to another origin, and the fonts come from the dev server.
- **DO9, one host element.** The overlay is one custom element appended to `<html>`, after `<body>`, with an open shadow root, `position: fixed`, no size of its own and the highest `z-index`. It survives `document.body.replaceChildren()` and adds no box to the page. Set aside: a closed root (the browser tests and accessibility tools cannot look in); an `iframe` (focus, the shortcut and the highlight of page elements would each need a bridge); the popover top layer (it becomes inert under a modal `<dialog>` of the app, not verified; possible later).
- **DO10, the shortcut matches the key and the place.** Alt + Shift without Ctrl or Meta, and either `event.code === 'KeyE'` or a key that types `e`. On macOS Option + Shift + E gives `´` or a dead key, depending on the layout (not verified on a device), and a Russian layout types `У`, so the key value alone misses both; the code alone misses Dvorak. AltGr is Ctrl + Alt and does not match. The plugin option `shortcut` changes it or turns it off, because the conflicts of 2.2 are not verified.
- **DO11, Geist from the dev server.** The package ships the two Latin files of Geist and Geist Mono from the repository (52 396 bytes, OFL 1.1 with its licence file) and registers them under a private family name when the panel first opens. `@font-face` inside a shadow root does not load a font, so the faces are added to `document.fonts`; that is the overlay's one touch of the page besides its host element. If the page's policy refuses the files, the system stack is used. Set aside: Google Fonts as on the boards (a request to a third party from every dev page); the system stack only (the boards are binding).
- **DO12, what a failed mount is.** The board's example never reaches `mount`: `Counter is not a function` is thrown while `App()` is evaluated. So the rule is about the page, not about the function: a copy of the library has attached, an uncaught error or an unhandled rejection was seen, the page has finished loading, and nothing has ever rendered (no `mount()` returned, no component or widget was reported as connected). Without an attached copy the tools cannot know whether anything rendered, so they never take the screen there. Vite's own overlay owns files that do not compile; while it is shown, the failure screen is not (F02).
- **DO13, what is remembered.** The corner and the theme in `localStorage`, as the board says for the corner. What must survive a reload of the page, since every save reloads a starter: whether the panel is open, its tab and its selection, in `sessionStorage`. Refused storage falls back to defaults in memory.
- **DO14, the panel speaks English.** Its copy is the copy of the boards. The guide to the tools is in English and Russian like every guide.
- **DO15, stack addresses are mapped on the dev server without a new dependency.** The plugin reads the source map the dev server already holds for a module, with a reader like the playground's. If the plan finds that it needs a library for this, that is a dependency of the tools package and goes to the owner.
- **DO16, top window only.** The plugin's scripts do nothing inside a frame. A starter's widget page and the host pages of a site frame other pages; a button in each frame would be noise. The price is a known limit of version 1: a project shown inside an embedded preview, such as StackBlitz, has no tools until it is opened in its own tab. There is no option for this.
- **DO17, the hook is complete in one release, the panel grows in slices (Q3).** A release of the library needs the owner's tag, so the hook ships whole. The panel ships first with Components, Signals and Errors, the indicator and the failure screen; Store and Router follow, then Network. A tab that is not built yet is not drawn.
- **DO18, the hook is a versioned protocol for tools (Q6).** It is documented, carries `protocol: 1`, grows only by optional members, and is replaced, not changed, by a later protocol number.
- **DO19, the switch is a module, not a global constant.** `src` reads one flag module that says `false`. Only the development build of the library swaps it, by an alias, for one that says `true`. Every other build that compiles `src` (2.1: `scripts/size.mjs`, the site, the embed bundle) is a production build without any setting, and so is a build someone adds later. Tried in the prototype (2.3). Set aside: a `define` constant, which every such build has to set, where a forgotten one is a `ReferenceError` and a guarded default ships the bytes of the hook.
- **DO20, the library's own signals are made by a second factory that does not report.** `src/signals/signals.ts` gets a pair of factories for the library's own use. A site of the library (2.1) differs only in the name it imports; no development-only line stands outside the signals module for this, and in the production build the pair is the public pair. The owners hand out the ones a tool needs (`store`, `router` and `resource` in 7.2). Of the forms considered this spreads the least development code over the library. Set aside: `internal: true` in the info of `signal`, which needs a development-only argument at each of about sixteen sites and makes every tool filter; telling them apart by the plugin's marks, which leaves a tool without the plugin, the extension, with no list.
- **DO21, the copy wraps the tap once.** When a copy attaches, it wraps what the tool returned: each member runs untracked and inside a `try`. A call site stays one guarded line, a tap that reads a value subscribes no effect of the application, and a tap that throws does not reach it (K03, K04).

## 3. Terms

- **Hook**: the object on `globalThis.__ECMACT_DEVTOOLS__` and the contract around it (7.1).
- **Copy**: one evaluated instance of the library. A page can hold several.
- **Tap**: the object a tool returns from `attach`; the copy calls its members when something happens.
- **Inspect functions**: what a copy gives a tool to ask without side effects.
- **Agent**: the part of the tools that runs in the page, owns the hook and answers the panel with plain data.
- **Panel**: the interface with the tabs.
- **Indicator**: the 44 px button in a corner.
- **Failure screen**: the full-screen dialog of a failed mount.
- **Host services**: what the dev server does for the tools (DO3).
- **Development build**: the files under `dist/dev/`, the only ones that contain the hook.
- **Component**: here, a custom element made by `em.*` or by `defineWidget`.
- **Reader**: as in the glossary of `CONTRIBUTING.md`, what follows a signal.
- **Own signal**: a signal or computed value that the library creates for itself (DO20).

## 4. Scope

In scope:

- The hook in the library: the flag module, the development build, the `development` condition in `exports`, the call sites, the inspect functions, type exports, tests.
- A new workspace, `packages/devtools` (name by Q2): the Vite plugin, the agent, the panel, the host services, the two font files, its tests and its release workflow.
- The registration of the plugin in the starters `base` and `tailwind` (and so `widget`), once the versions exist on npm (T05).
- A guide to the tools and the reference of the hook, in English and Russian, and `llm/` regenerated.

Out of scope:

- **Layer 2, the browser extension.** This text only keeps it possible (DO3, P12).
- **Editing a value, calling an action, time travel.** The Redux DevTools bridge keeps time travel for stores; the panel links to it.
- **A timeline, a profiler, a graph of dependencies between signals.**
- **Users without Vite.** The development build and the hook work with any tool that sets the `development` condition, but version 1 has no overlay for them: no script-tag build, no webpack plugin. DO3 keeps the door open.
- **HTML that the dev server does not serve** (a backend that renders the page): the plugin injects through `transformIndexHtml` only.
- **Embedded previews.** The tools stay out of every frame (DO16), so a project inside StackBlitz or a similar preview has none until it is opened in its own tab. A known limit of version 1, with no option.
- **Vite older than 8.3.6** (the peer ranges are in 7.4) **and server-side rendering**: the guide only says that a library which imports `ecmact` must be bundled with it there.
- **The failure screen for an error before the library is evaluated** (an import that does not link): it shows in the indicator and in Errors only (F01).
- **Plain-function components** and `styled` or `tags` elements in the tree: the library cannot see them (2.1).
- **`console` output and requests made with `fetch` directly.**
- **A Russian panel** (DO14), **search on the site** (Q7), **a change of the playground's export** (four files, no plugin).
- **The redrawn starter** under the panel on the board: that is #270.
- **Any change to documented behaviour of 3.x**, and any release: tags are the owner's.

## 5. User stories and requirements

Requirement ids: K hook, G plugin, I indicator, E errors, F failure screen, P panel, C components, S signals, O store, U router, H network, T starters and documentation, N quality. The stories are grouped by part. They are delivered in this order: US1; US2 with US3; US6 with US4 and US5; US7 and US8, which complete the first version; US9; US10; US11 after the publications; US12 runs through all of them. A criterion is verified in its own story with what that story and the earlier ones deliver. Each criterion names how it is verified: _unit_ (Vitest, happy-dom and the engines as the gate runs them), _browser_ (a real engine against a dev server, as Q5 decides), _script_ (a check of the repository), or _by hand, recorded_.

### US1. The library has a development hook

As a tool author I want the library to tell me what it does, so that I can show it, and as a user of the library I want that to cost nothing in production.

- K01. The library is built twice from one source. The production files are those of today. The development files are `dist/dev/index.js` and `dist/dev/index.cjs` with their maps; `exports["."]` gets a `development` condition before `import` and `require`, and the declarations are shared. The switch between the two is the flag module of DO19. Every other build that compiles `src` directly, `scripts/size.mjs`, `packages/site/vite.config.ts` and `packages/site/vite.widgets.config.ts` (the embed bundle) today, is a production build with no setting.
- K02. A development copy reads `globalThis.__ECMACT_DEVTOOLS__` once, when it is evaluated. If it is an object with `protocol: 1` and a function `attach`, the copy calls `attach(copy)` and keeps the tap it returns. Anything else, and an `attach` that throws, leaves the copy unobserved; a throw is reported once with `warn`. The copy wraps the tap once (DO21).
- K03. The copy calls the members of the tap of 7.2 at the moments named there, synchronously and untracked: what a tap reads subscribes nothing, and no effect of the application is charged with it. A member that is missing is skipped. `signal` is called for the signals and computed values that the application creates, never for the library's own (DO20, the list of 2.1); no file of `src` outside the signals module calls the public factories, and a check holds that.
- K04. A member that throws does not reach the application: the error is caught and reported once per member with `warn`.
- K05. The copy offers the inspect functions of 7.3. None of them subscribes, computes a computed value, calls a function of the user, or writes.
- K06. No runtime export is added to `ecmact`. The types of 7.1 to 7.3 are exported as types.
- K07. The production files contain nothing of the hook: no call, no string, no module.
- K08. The `request` record has its seven fields and nothing else: no header, no body, no `HttpRequestConfig`. No member of the tap is made to carry one. The hook does pass the application's own objects, an error as it was thrown and the sources of values; what a tool takes from them is E08 and P12.
- K09. A development copy without a hook behaves as a production copy does.
- K10. Each copy on a page attaches by itself and names its version.
- K11. `error` is reported from `report`, before the handler runs or the error is rethrown, with whether a handler takes it.
- K12. The Redux DevTools bridge is unchanged.
- K13. `component` is reported once per element, before its first `connected`. `connected` says that the element is in a document and has its content: for a component at `connectedCallback`, for a widget after `render` returned and its nodes were placed. A widget whose `render` throws reports neither. `disconnected` follows only a `connected`: for a component when it leaves the document, for a widget when it drops its content; a widget that is only moved reports nothing, one that is put back later reports `connected` again after it rendered again.
- K14. `navigation` is reported for every location the router commits, the first one (`load`) included, with the result of matching: the pattern and the params, or nothing. The library computes it for the report; matching runs no code of the user, and `router.match` is not computed for it.
- K15. `store` is reported once the store exists and before any `storeChange` of it. What `persist` reads back while the store is created belongs to the state the store starts with.
- K16. A tool that finds a hook of its protocol on the global wraps it and does not replace it (7.1). With two tools on a page each gets every record, and one that throws does not silence the other.
- AC-01. _Unit._ With a recording tap installed, creating and writing a signal and a computed value, creating, connecting and removing a component and a widget, `mount`, an error in each of the four phases with and without a handler, a store change through an action, a navigation of each kind, a router's `dispose`, a resource, and a request that succeeds, fails with a status, times out and is cancelled each produce exactly the records of 7.2. [K02, K03, K11]
- AC-02. _Unit._ `read` of a computed value that never ran returns `state: 'never'`; of one whose source changed it returns the last value and `'stale'`, also when that value is `undefined`; in both cases the function of the computed value has not run. `readers` of a signal shown by a binding returns the node of that binding, and `sources` of that node returns the signal. [K05]
- AC-03 (edge). _Unit._ A tap whose every member throws: the whole test of AC-01 still passes for the application's side, and one warning per member is logged. A hook with `protocol: 2`, a hook that is a string, and an `attach` that throws each leave the copy unobserved. [K02, K04]
- AC-04 (edge). _Script._ After `npm run build:all`, `dist/index.js`, `dist/index.cjs`, the output of the site with its embed bundle `ecmact-widgets.js`, and a build of `src/index.ts` with no setting at all contain none of `__ECMACT_DEVTOOLS__`, `devtools` outside the Redux bridge, or an identifier of the hook module, whose list the check takes from that module; `dist/dev/index.js` contains the first. The check runs in CI. [K01, K07]
- AC-05. _Script._ The seven rows of `npm run size` equal those of `main` with two decimals. [K07, N01]
- AC-06 (edge). _Unit._ The records of a request hold `id`, `phase`, `method`, `url`, `status`, `code` and `duration` and no other key, for a request sent with an `Authorization` header and a body. [K08]
- AC-07. _Unit._ The dom run of the library's tests passes a second time, with no test changed, under a tap that is attached to every file, reads `.value` of every source of the kind `'signal'` it is told of and asks `read`, `readers` and `sources`; the tests of the Redux bridge are among them. [K03, K09, K12]
- AC-08. _Unit._ `tests/index.test.ts` lists the same runtime exports as before, and `npm run test:consumer` compiles a file that implements `DevtoolsHook`. [K06]
- AC-09 (edge). _Browser._ Two copies of the library on one page (the case of `tests/browser/copies.test.ts`) both attach; each record carries its own copy. [K10]
- AC-62 (edge). _Unit._ A fixture that uses `show`, a `virtualList`, a `styled` element under a theme, a router with an outlet, a store whose field is read, a widget with attributes and a resource reports `signal` only for the signals the fixture's own code created. The structure check fails for a file of `src` that calls a public factory. [K03]
- AC-63 (edge). _Unit._ In a router app whose code never reads `router.match`, the `navigation` of `load` and of a push to `/docs/signals` carry the pattern `/docs/:page` and `{ page: 'signals' }` where they match; a push to `/nope` carries no match; the function behind `router.match` has not run. [K14]
- AC-64 (edge). _Unit._ A widget whose `render` throws reports no `component` and no `connected`. A widget that is taken out, left for a microtask and put back reports `disconnected`, then `connected`, and `component` only the first time; one that is moved in one task reports nothing. [K13]
- AC-65 (edge). _Unit._ Two tools installed one after the other: both get the records of AC-01, in the order of installation; with every member of the first throwing, the second still gets them. A tool that finds an object of another protocol leaves it and stays off. [K16]
- AC-66 (edge). _Unit._ A tap reads `.value` of another signal inside `signal`, `change` and `error` while an effect of the application runs: writing that other signal afterwards does not run the effect again. [K03]
- AC-67 (edge). _Unit._ A store with `persist` over a storage that already holds a state reports `store` first and no `storeChange` for what was read back while it was created; a later `setState` reports `storeChange` with `state` and `previous`. [K15]

### US2. The plugin brings the tools into the dev server and nowhere else

As a developer I want one line in `vite.config.ts`, so that the tools are there when I run `npm run dev` and gone when I build.

- G01. The package exports `devtools(options?)`, a Vite plugin; `plugins: [devtools()]` is the whole setup. Options: `corner` (`'bottom-left'`, `'bottom-right'`, `'top-left'`, `'top-right'`; default by Q4) and `shortcut` (default `'Alt+Shift+E'`; `false` turns it off). A shortcut is one or more of `Alt`, `Shift`, `Ctrl` and `Meta` and then one letter or digit, joined by `+`, case ignored; anything else stops the dev server at its start with a message. The package names `vite` and `ecmact` as peers (7.4).
- G02. The plugin acts only on the dev server. It does nothing in `vite build`, in `vite preview` and under Vitest.
- G03. In every HTML page the dev server transforms it puts, first in `<head>`, a classic script that installs the agent, and a module script that draws the indicator. A classic script runs before every module of the page, so each copy of the library, also one inside a component library, finds the hook.
- G04. The scripts do nothing when the page is inside a frame (DO16).
- G05. The host services answer under one path of the dev server: the files of the overlay and the fonts, and `frame`, which maps the address of a stack frame to a file, a line and a column and returns up to five lines around it. `frame` answers only for a module that the dev server has served and whose file Vite's own rule of `server.fs` lets it serve, so a linked package of a workspace has its place and a file outside that rule has not; anything else is a 404. The plugin puts the `base` of the dev server in front of its path itself (2.2).
- G06. Opening the editor uses the dev server's own `/__open-in-editor`.
- G07. On the dev server the plugin marks the places and names of DO5 in the files of the project, not in `node_modules`, by the table below this list. The source map of a marked file still leads from every original token to its line and column.
- G08. The interface is bundled with its own production copy of ECMact and its own element prefix (DO4).
- G09. If no copy has attached (an `ecmact` older than the hook, or a production file by an alias), the indicator and the Errors tab still work for uncaught errors, and the other tabs say "This tab needs the development build of ECMact 3.3 or newer." (new copy, 6.3; the number is the release of Q3; the sentence also fits a newer version that an alias or custom conditions load as its production file). The failure screen never shows there (F01).
- G10. No request leaves the dev origin, except a link the developer clicks.
- G11. A script or style the plugin adds carries the nonce of Vite's `html.cspNonce` when one is set, and the overlay never uses `innerHTML`, `eval` or an inline event handler, so it runs under Trusted Types.

What G07 marks, for `signal`, `computed`, `createStore`, `createRouter` and `resource` alike:

| Form in a file of the project                                                                                                                             | Name                   | Place            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ---------------- |
| `const count = signal(0)`, also with `let` or `var`, also inside a function or the body of a loop                                                         | `count`                | yes              |
| `count = signal(0)`, `this.count = signal(0)`, a class field `count = signal(0)`                                                                          | `count`                | yes              |
| a property with a plain key, `{ count: signal(0) }`                                                                                                       | `count`                | yes              |
| any other direct call: an argument (`items.push(signal(i))`), an element of an array, a returned value, a computed key, the right side of a destructuring | none                   | yes              |
| the function imported from `ecmact` under another name or through a namespace (`import { signal as s }`, `import * as E`)                                 | as in the rows above   | yes              |
| a call through the user's own wrapper or re-export (`import { signal } from './reactive'`)                                                                | none                   | none             |
| `em.Counter(...)`, with `em` imported from `ecmact`                                                                                                       | the tag of the element | yes, of the call |
| a component function taken off `em` first (`const { Counter } = em`)                                                                                      | the tag of the element | none             |

- AC-10. _Browser._ On the dev server of a fixture app the indicator is in the page, and the agent holds the component of a component library that was imported before the entry module. [G01, G03]
- AC-11 (edge). _Script._ `vite build` of the fixture with the plugin: no file of `dist` contains `ecmact-devtools` or `__ECMACT_DEVTOOLS__`, and the sizes of its files equal those of a build without the plugin. `vite preview` of it serves no overlay. [G02]
- AC-12 (edge). _Unit._ Under Vitest (`mode` `test`) every hook of the plugin returns nothing; the fixture's own test passes with the plugin in its config. [G02]
- AC-13 (edge). _Browser._ The fixture inside an `iframe` of another page draws no indicator and installs no hook. [G04]
- AC-14 (edge). _Unit._ `frame` asked for `/etc/passwd`, for `../../package.json` and for a file that `server.fs` refuses answers 404; asked for a served module it answers the original line of a `.ts` file whose types were removed above that line, also for a module of a linked workspace package outside the root, and also under `base: '/app/'`. [G05]
- AC-15. _Unit._ A fixture file holds every row of the table of G07: each form gets the name and the place the table gives it, and the source map maps each original token to its own line and column. The output of `vite build` of the same file has no mark. [G07]
- AC-16 (edge). _Browser._ In an app with `configure({ shadow: false, prefix: 'my', styles: [tailwind] })` the indicator looks as in an app without it, and the agent holds no component and no signal of the overlay. The panel's side of this is AC-71. [G08]
- AC-17 (edge). _Browser._ With `ecmact` 3.1.2 from npm in the fixture, the indicator shows, an uncaught error is counted on it, the failure screen does not show, and nothing is thrown. The tabs' side of this is AC-70. [G09, F01]
- AC-18 (edge). _Browser._ During a session that opens every tab, no request goes to another origin. On a page with `Content-Security-Policy: default-src 'self'; require-trusted-types-for 'script'` plus what the Vite client itself needs, the panel opens and no violation is reported. [G10, G11, N05]

### US3. The indicator

As a developer I want one quiet button that tells me the state of the page, so that I notice an error without opening anything.

- I01. One round button of 44 px in a corner, 24 px from the edges plus the safe-area insets, in the host element of DO9. It adds nothing to the layout of the page.
- I02. Five states as on DevStates: Rest; Errors (a triangle and the count, a thicker ring); Updating (a turning arrow, still under reduced motion); Updated (a ring for 1.5 s and a polite live region that says "Updated"); Hidden (nothing drawn). A state shows by a shape and by a word in the accessible name, never by colour alone.
- I03. The accessible name is "ECMact dev tools" followed by the state: ", 2 errors", ", updating", ", updated 3 modules". The button has `aria-expanded` and `aria-keyshortcuts`. The count stops at "99+".
- I04. Updating starts with `vite:beforeUpdate` or `vite:beforeFullReload`. Updated follows `vite:afterUpdate` with the number of updates of its payload; after a full reload the indicator shows Updated without a number.
- I05. Dragging the button moves it; on release it snaps to the nearest corner. A movement under 4 px is a click. The corner is kept (DO13).
- I06. A menu on the button, opened by a right click, by Shift + F10 and by the menu key, offers the four corners and "Hide until reload" (the wording and how long it lasts are Q7). The corners are there because a drag must have an alternative without dragging.
- I07. Hidden: nothing is drawn; the shortcut still opens the panel.
- AC-19. _Browser._ Each of the five states can be reached in the fixture (an error thrown, a CSS file saved, a `.ts` file saved, the menu), and in each the accessible name is that of I03. [I02, I03, I04]
- AC-20. _Browser._ With and without the plugin, `document.documentElement.scrollWidth`, `scrollHeight` and the rectangle of `#app` are equal, at 1440 and at 360 px. [I01, N05]
- AC-21. _Browser._ A drag from bottom left to the upper right quarter leaves the button top right, also after a reload; a drag of 3 px opens the panel. [I05]
- AC-22 (edge). _Browser._ With `localStorage` and `sessionStorage` throwing, the indicator shows in the default corner, the panel opens, and nothing is thrown. With `prefers-reduced-motion: reduce` the arrow of Updating does not turn. [I02, DO13]
- AC-23 (edge). _Browser._ With the keyboard alone: focus the button, open its menu, choose "Top right", and the button is there. After "Hide until reload" nothing is drawn and Alt + Shift + E opens the panel. [I06, I07]

### US4. Errors

As a developer I want every error of the page in one list with its place, so that I do not hunt for it in the console.

- E01. The list holds every error that reaches `report`, taken by a handler or not, with its element, phase and event; and every uncaught error and unhandled rejection of the window that `report` has not shown already: the same object, or, for a thrown value that is not an object, the same text in the same task. A known limit: when several effects throw in one flush the library rethrows the first and drops the others, and the dropped ones reach neither the console nor this list.
- E02. Errors with the same message and the same top frame are one entry with a count ("2 times"). Newest first; the list keeps 100 entries.
- E03. An entry shows, as on the board: the place of the top frame in the project (`src/components/todo-list.ts:24`), the count, `Name: message`, "in `<tag>`, `phase` · time" when the component is known, and the stack.
- E04. In the stack, a frame of the project shows its function, file, line and column in the source; the frames of the library are one line, `ecmact`; a frame that cannot be mapped shows its address as the browser gave it, dimmed.
- E05. "Open in editor" opens the top frame of the project; it is not drawn without a place or without the host services. "Clear" empties the list and the count. "Search the docs" is Q7.
- E06. Anything thrown that is not an `Error` shows as `String(value)` with no stack. Every text of an error is rendered as text, never as markup, and cut at 2 000 characters.
- E07. An error inside the tools never reaches the application and never enters this list; it is logged once with `console.warn`.
- E08. Of an error the agent keeps and sends its name, its message, its stack of at most 50 lines, the tag of its element and the element itself only weakly, the phase, the type of the event, the time and, for an `HttpError`, `code` and `status`. It never reads `config`, `response`, `request` or `cause`, and it keeps no reference to the error.
- AC-24. _Browser._ In the fixture, a `mounted` hook that reads `items.map` of `undefined` twice gives one entry: place `src/components/todo-list.ts:<line>`, "2 times", "in `<em-todo-list>`, mounted", a stack whose first line is in the source file, with the column the engine gives; the indicator says "1 error" and the Errors tab has the badge. [E01 to E04]
- AC-25. _Browser._ The same error with an `error` prop above the component is listed once, and the handler still receives it. `Promise.reject(new HttpError(...))` in a click handler is listed with no component. [E01]
- AC-26. _Browser._ "Open in editor" requests `/__open-in-editor` with the source file, the line, and the column the engine gave for that frame. [E05, G06]
- AC-27 (edge). _Unit._ `throw '<img src=x onerror=alert(1)>'` is shown as those characters; a string thrown from a listener with no handler is one entry, not two; a message of 10 000 characters is cut; the 101st distinct error drops the oldest. [E01, E02, E06]
- AC-28 (edge). _Unit._ An agent whose own code throws while it handles a record: the application continues, the Errors list is unchanged, one warning is logged. [E07]
- AC-68 (edge). _Unit._ An unhandled `HttpError` of a request that was sent with an `Authorization` header and a body to `/api/x?access_token=abc`: the entry of Errors, what "Copy error" copies and every message the agent sends hold neither the value of the header nor the body nor `abc`. A resource row `user.error` shows `HttpError:` and its message, not its keys. [E08, P12, S04]

### US5. The failure screen

As a developer I want to see why the page is empty, so that an empty page is never the only signal.

- F01. The screen shows when all of this holds: at least one copy of the library has attached; an uncaught error or an unhandled rejection has been seen; the `load` event of the window has fired; and nothing has ever rendered on this page, that is no `mount()` has returned and no `connected` was reported. A page that rendered once and removed everything later is not a failure. The cost: an error that stops the page before the library is evaluated, such as an import that does not link, shows in the indicator and in Errors but not here.
- F02. It does not show while Vite's own error overlay is in the document.
- F03. Its content is the board's: the label "The app could not mount", `Name: message`, "in `<the source line of the entry's frame>` · file:line:column", the lines around the top frame of the project with that line marked and the token at the column the engine gave underlined, and the buttons "Open in editor", "Copy error" and "Dismiss (Esc)" ("Search the docs" is Q7).
- F04. It is an `alertdialog` over the whole viewport: focus moves into it, Tab stays inside, Esc and "Dismiss" close it and give focus back, and the indicator then shows the error.
- F05. It goes away by itself when a mount succeeds, and after a reload it shows again if the failure repeats, also when it was dismissed.
- F06. Without the source lines (no host services, a frame that cannot be mapped) the code frame is left out and the rest shows.
- F07. "Copy error" copies the message and the mapped stack; if the clipboard is refused, the text shows selected in a field.
- AC-29. _Browser._ `src/app.ts` of the fixture calls a function that does not exist: the screen shows a message that holds `Counter is not a function` (WebKit adds to it), "in `mount('#app', App())` · `src/main.ts:<line>:<column>`" with the line of the call and the column the engine gives, set per engine in the test (15 in Chromium and Firefox and 18 in WebKit in the reviewer's trial), the lines of `src/app.ts` with the line marked, and focus is on "Open in editor". Esc closes it; the indicator says "1 error". [F01, F03, F04]
- AC-30. _Browser._ `mount('#nope', App())` shows the screen with `Error: ecmact: mount target "#nope" not found`. A widget whose `render` throws on a page with nothing else shows it too. [F01]
- AC-31 (edge). _Browser._ A syntax error in `src/app.ts` shows Vite's overlay and not this screen. [F02]
- AC-32 (edge). _Browser._ An error thrown by another script before the app mounts, with the app mounting 300 ms after `load`: the screen may show, and it is gone as soon as `mount` returns; the error stays in Errors. An error after a successful mount never shows the screen. [F01, F05]
- AC-33 (edge). _Browser._ With the `frame` service answering 404, the screen shows without the code frame; with the clipboard refused, "Copy error" shows the field. [F06, F07]
- AC-69 (edge). _Browser._ No screen shows in these four cases, and the indicator says "1 error" in each: a page of the project that does not load ECMact, with an uncaught error; the fixture with `ecmact` 3.1.2; an app that mounted, removed everything and then threw; an import of a name that `src/app.ts` does not export, so that the modules do not link. [F01]

### US6. The panel

As a developer I want the panel to open at once, stay out of the way and be where I left it after a save.

- P01. The panel opens and closes with a click on the indicator and with the shortcut (DO10), from anywhere in the page, also from inside a text field. A key event that matches is cancelled, so it types nothing. It closes with its close button, and with Esc when focus is inside the tools.
- P02. On a desktop it is 452 by 596 px beside the indicator's corner, never taller or wider than the viewport minus 24 px on each side, and it floats: the page keeps its layout and stays usable. It is a `section` named "ECMact dev tools", not a dialog.
- P03. Opening moves focus to the selected tab. Closing gives focus back to the element that had it, if that is still in the document, otherwise to the indicator.
- P04. The tabs are a `tablist` with the arrow keys, Home and End. Only the tabs that are built are drawn (DO17). The Errors tab carries the count.
- P05. The footer has the version of the attached copy ("ecmact 3.3.0"; "+1" for a second copy), "Docs" to `https://ecmact.dev/docs` in a new tab, the playground link (Q7), and the theme switch Auto, Dark, Light. Auto follows `prefers-color-scheme`. The theme is kept (DO13).
- P06. After a reload of the page in the same tab the panel is as it was: open or closed, the same tab, the same selected component where it still exists. A restored panel does not take focus.
- P07. Below 600 px of viewport width the panel is a bottom sheet over the lower part of the page, 380 px high or 60% of the viewport if that is less, with the tabs scrolling sideways. Its grip is a button named "Close dev tools": a tap or a drag down closes the sheet.
- P08. The empty states are the board's, with the corrections of 6.2.
- P09. Under `prefers-reduced-motion: reduce` the panel appears without its entrance and a changed value gets a bar instead of a flash.
- P10. While the panel is closed it is not in the DOM, and the agent does no work for it: no timer, no walk of the tree, no formatting of a value. Two exceptions keep its memory bounded (N03): the text of an error (E08) and the short text of a store change (O02) are made when they happen.
- P11. Everything the panel receives from the agent survives `structuredClone` (DO3).
- P12. The rule of DO8 for addresses applies to every URL, query and text of an error that the panel shows or copies: Network, Router, Errors, the failure screen and "Copy error".
- AC-34. _Browser._ Alt + Shift + E opens the panel with focus on the selected tab; Esc closes it and focus is back in the text field it came from. The same with the key event of a Russian layout (`key` `У`, `code` `KeyE`) and with one whose `key` is `´` or `Dead`, as macOS gives for Option + Shift + E depending on the layout (not verified on a device). Pressed inside the text field, the shortcut adds no character to it. Ctrl + Alt + Shift + E does nothing. The arrow keys, Home and End move between the tabs. [P01, P03, P04]
- AC-35. _Browser._ With the panel open, the rectangle of `#app` is unchanged, and a click on the app's button outside the panel still counts. At a viewport of 700 by 400 px the panel fits inside it; at 500 by 400 px it is the sheet, 240 px high. [P02, P07]
- AC-36. _Browser._ Open the panel on Signals, save a `.ts` file: after the reload the panel is open on Signals and `document.activeElement` is `body`. [P06]
- AC-37. _Browser._ At 360 px the panel is the sheet; a tap on the grip closes it; the tabs scroll. [P07]
- AC-38 (edge). _Unit._ Every message of the agent in the tests of this package passes through `structuredClone` before the panel gets it. With the panel closed, a spy sees no call of `requestAnimationFrame`, `setInterval`, `getBoundingClientRect` or the formatter while 1 000 signals change. [P10, P11]
- AC-39 (edge). _Browser._ Theme "Light" on a system in dark mode: the panel is light, also after a reload. [P05]

### US7. Components

As a developer I want the tree of my components and to find one by pointing at it.

- C01. The tree has a row for each container of `mount()` ("mount #app") and for each connected component and widget, nested as their elements are nested, across shadow roots. A container's row stays while the container is in the document.
- C02. It is a `tree`: Up, Down, Left, Right, Home and End move as on the board. The row under the pointer or the selected row is outlined on the page with a label, the tag and the size ("em-counter 306×382").
- C03. The card of the selected row shows the file and "open ↗" when the place is known (G07); `<tag>` and its props, which are what the `em.*` call received without `css`, `mounted`, `unmounted` and `ref`: a listener as its name, a prop that is a signal as its current value, a prop that is a function as "ƒ"; for a widget its observed attributes, read from the element; and the sources that the bindings inside the component read directly (DO6), each with its kind and value, the first one large when it is a primitive. A source that belongs to a store or a router shows as the name of that store or router with its kind; other signals of the library are not listed.
- C04. A row shows on its right the first signal of the component ("count 3"), or the triangle and "error" when an error is attributed to it.
- C05. The filter narrows the tree by tag, prop name or signal name.
- C06. The picker: its button hides the panel and shows "Click an element on the page", "Esc" and "Cancel". The component under the pointer is outlined; a click selects it, opens the panel on Components, and does not reach the page. Esc and "Cancel" end it.
- C07. A component with no box on the page has no outline. A closed shadow root of someone else is a leaf. The overlay itself is never in the tree and cannot be picked.
- C08. While the tab is open the tree follows the page, at most once per animation frame: the rows after `component`, `connected` and `disconnected`, the sources of a component after a `change` of one of them or after it was connected again, because what a binding reads can change only then. Above 500 rows the list is virtual, and only the components in view are asked for their sources.
- AC-40. _Browser._ A page on which nothing is mounted yet shows the empty state of the board, "Nothing mounted yet" with its text and code. The starter shows "mount #app", `<em-app>`, `<em-logo>`, `<em-counter>` in that nesting; `<em-counter>` has "count 0" on its right; its card shows `src/components/counter.ts`, "props: none" and `count` with the kind "signal". After a click on the app's button the row says "count 1". [C01, C03, C04, P08]
- AC-41. _Browser._ Arrow keys move the selection; the outline of `<em-counter>` covers the button it holds, and its label has the tag and the size. Typing `count` into the filter leaves the rows whose tag, prop or signal holds it. [C02, C05]
- AC-42. _Browser._ The picker: a click on the counter selects `<em-counter>`, the panel is open on Components, and the counter did not count. Esc during picking returns to the panel with the old selection. [C06]
- AC-43 (edge). _Browser._ Removing the selected component moves the selection to its parent. A component in a light-DOM app (`shadow: false`) and one two shadow roots deep are both found by the picker. A page with 5 000 components opens the tab and scrolls it. With 10 000 live signals on the page and 20 components in view, a refresh asks `sources` only for nodes of those components and calls `readers` not at all. [C07, C08]
- AC-44 (edge). _Unit._ A prop that is a function is shown as "ƒ" and was not called; a prop that is a signal shows its value and gained no reader; the attributes of a widget are shown and no getter of its props was called. [C03, K05]
- AC-70 (edge). _Browser._ With `ecmact` 3.1.2 from npm in the fixture, Components and Signals show the sentence of G09, and Errors lists an uncaught error. [G09]

### US8. Signals

As a developer I want to see my signals change and who reads them.

- S01. A table with the columns of the board: the signal with its kind, its value, "×" (how often its readers were told since the tools attached), and "read by".
- S02. The rows are the signals and computed values that the application created (K03), one row "route" of the kind "router" per router with the current path as its value, and the three signals of a resource as `name.data`, `name.error` and `name.loading` of the kind "resource". What a store derives (its fields and `select`) and the library's other own signals are not rows.
- S03. A name comes from G07; without one a row is its kind and a number ("signal #12") and its place when known.
- S04. A value is one line of at most 80 characters: a string in quotes, a number, `Array(4)`, an object by its first keys, a function as "ƒ", an element as its tag. An error is `Name: message`, never its keys. A stale computed value shows its last value and the word "stale"; one that never ran shows "not read yet" (new copy, 6.3).
- S05. "read by" names the computed values and, for a binding, the component and the element inside it ("em-counter button"); effects that belong to no element are counted ("2 effects"); none is "none". A reader that is a computed value of the library, such as the route behind an outlet, is followed to its own readers.
- S06. A value that changes flashes for 0.9 s where it changed, in the table and in the card of Components.
- S07. A filter field as in Components, and a virtual list above 200 rows. A signal that the engine has collected leaves the table.
- AC-45. _Browser._ The starter shows one row: "count", "signal", `0`, `0`, "em-counter button". A click on the app's button makes it `1`, `1`, and the value flashes; under reduced motion it gets the bar. [S01, S03, S05, S06, P09]
- AC-46. _Browser._ A fixture with a computed value `label` and a router shows "label", "computed", its value and "em-counter button", and a row "route", "router", `"/"`. [S02]
- AC-47 (edge). _Unit._ A computed value that nothing reads shows "not read yet", and its function has not been called by the tools; after a dependency changes, one that was read shows "stale" and its old value. A signal created as `items.push(signal(i))` shows "signal #n" and its place; one from the user's own wrapper shows "signal #n" alone. [S03, S04]
- AC-48 (edge). _Browser, Chromium._ 10 000 signals are created and dropped; after a forced collection the table has fewer than 100 rows. With 10 000 live signals the tab opens and the filter answers. [S07, N03]
- AC-71 (edge). _Browser._ In an app with `configure({ shadow: false, prefix: 'my', styles: [tailwind] })` the panel looks as in an app without it, and neither Components nor Signals lists anything of the overlay. [G08]

### US9. Store and router

As a developer I want the state and the route beside the components that use them.

- O01. A card per store: its name (the `devtools.name` option, else the name of G07, else "store #1"), "createStore", the number of its values, and the values, read from the store while the tab is open, an object or a list opened one level at a time, 50 entries a level and then "and n more".
- O02. "last changes": the last 50 changes of a store, each with its time and, for each top-level key that changed, at most 20 of them, `store.key previous → next`. The text is made when the change happens, each side cut at 40 characters, and the agent keeps the text and not the states. A list that only grew at its end shows `push` and the new value; any other change of a list shows `Array(3) → Array(4)`.
- O03. The last line links "Redux DevTools ↗" to `https://ecmact.dev/docs/state#persistence-and-devtools`. The panel changes nothing in a store.
- U01. A section per live router, drawn from its `navigation` records: the path with its parameters in the accent colour, "pattern" with the pattern of the matched route, the params, the query, and "history", the last 50 navigations with their time, kind (`load`, `push`, `replace`, `pop`) and path.
- U02. A path that matches no route shows "no route matches" in place of the pattern (new copy, 6.3). A disposed router leaves the tab.
- AC-49. _Browser._ A fixture store `prefs` with `theme`, `visits` and `recent`: the card says "prefs", "createStore", "3 keys"; after an action that adds a visit and appends to `recent`, "last changes" has `prefs.visits 11 → 12` and `prefs.recent push "/docs"`; the last line of the tab links to the guide's section on the Redux bridge. [O01, O02, O03]
- AC-50. _Browser._ In a fixture with `/docs/:page` whose code never reads `router.match`, a click on a link to `/docs/signals?ref=readme` shows the path, "pattern /docs/:page", `page: "signals"`, `ref: "readme"` and a history line `push /docs/signals`; Back adds `pop`. [U01]
- AC-51 (edge). _Unit._ A store made without a name and without the plugin's mark is "store #1"; the 51st change drops the oldest; a state with a getter that throws is shown without calling it. A navigation to `/nope` shows "no route matches". [O01, O02, U02, K05]

### US10. Network

As a developer I want the requests of `createHttp` in the panel, so that a failed one is beside the component that shows it.

- H01. A table as on the board: method, URL, status and time of every request sent through `createHttp` and `http`, `api.resource` included; each attempt of a retry is a row. Newest first; the last 200.
- H02. The status is the code when the request was fulfilled, the triangle and the code when it was rejected with an answer (with the default `validateStatus` that is every status outside 200 to 299, a 304 included), "canceled", "timeout" or "failed" otherwise (the last two are new copy, 6.3).
- H03. The URL is shown by the rule of DO8: relative to the page's origin where it is the same, no user and password, the sensitive query values replaced. No header and no body is shown, because the tools never get one (K08).
- AC-52. _Browser._ In the fixture, a `GET` that answers 200, a `POST` that answers 500 and a request that is cancelled show three rows with "200", the triangle and "500", and "canceled", with times for the first two. [H01, H02]
- AC-53 (edge). _Unit._ `https://user:pw@api.example.com/x?access_token=abc&page=2` is shown as `https://api.example.com/x?access_token=…&page=2`; the 201st request drops the oldest; a request retried twice is three rows. [H01, H03]

### US11. The starters and the documentation

As someone who runs `npm create ecmact` I want the tools without doing anything.

- T01. `vite.config.ts` of `base` and of `tailwind` registers the plugin, and `package.json` of `base` gets the tools package as a dev dependency with a version filled in by the scaffolder. The `widget` variant has it through `base`; `vite.widget.config.ts` stays as it is. `scripts/check-template.mjs` packs the tools package as it packs `ecmact` and points each scaffolded project at both tarballs, so the check tests the commit and not what is on npm.
- T02. `AGENTS.md` and `README.md` of the starters name the tools in one line each, with the shortcut.
- T03. A guide in English and Russian, block for block: what the indicator and each tab show, the shortcut, the options, what is not shown (plain-function components, a bare `resource`, `fetch`), privacy (DO8), production (nothing of it is there, unless the build itself runs with `NODE_ENV=development`, R2), other bundlers (the `development` condition), embedded previews (DO16), and one line on server-side dev runs (a library that imports `ecmact` is bundled with it). The reference of the hook (7.1 to 7.3) for tool authors, with the rules of 7.1, marked as the protocol of Q6. `npm run build && npm run llm`.
- T04. The types of the hook get their rows in the API index of the site.
- T05. The starters are changed only after `ecmact` with the hook and the tools package are on npm; both publications and the release of `create-ecmact` are the owner's.
- AC-54. _Script._ `npm run build:all && npm run test:template`: a scaffolded project of each variant installs with each package manager from the two tarballs of the commit, `npm run build` passes and its `dist` has no trace of the tools (the check of AC-11), `npm test` passes. [T01]
- AC-55. _By hand, recorded._ `npm run dev` of a freshly scaffolded `base` project shows the indicator, the tree of AC-40 and the row of AC-45; recorded once the versions of T05 are on npm. [T01, T05]
- AC-56. _Unit._ The tests of `scaffold.test.ts` (D230) find the new line of `AGENTS.md` and every file and script it names. The test of the site that compares the English and the Russian guide passes, and `npm run test:llm` passes. [T02, T03, T04]
- AC-57 (edge). _Script._ A scaffolded project whose `vite.config.ts` has the plugin removed builds, tests and runs without the package being imported anywhere else. [T01]

### US12. Quality

As the maintainer I want numbers, so that "it costs nothing" stays true.

- N01. Production: the seven rows of `npm run size` equal those of `main` with two decimals, and AC-04 holds. Measured as possible in 2.3.
- N02. A development copy without a hook, in the benchmark of 2.3, taken as the median of five runs: creating a signal and writing one with an effect each take at most 15 ns more than in the production copy. Measured: no difference beyond the spread of the same build between runs, which was up to 12 ns.
- N03. With the tools attached and the panel closed, same benchmark and median: at most 1 000 ns more per signal created (measured about 480 with the bookkeeping of the prototype) and at most 60 ns more per write with one effect (measured 10 to 30). Both limits are twice the prototype's worst run and are estimates until the real agent is measured. The row "create" of `npm run bench` for 10 000 rows at most 10% slower (an estimate, not measured). Memory: the agent holds signals, elements, stores, routers and resources only weakly. A log entry is text and numbers: an error is E08, a store change is the text of O02, a navigation is its kind, time, masked address, pattern and params, a request is the record of 7.2 with a masked URL. No entry holds a state, an error, a response or an element strongly. The logs are bounded in count (errors 100, changes 50 a store, navigations 50 a router, requests 200) and each text in length.
- N04. The classic script of G03 is at most 3 kB gzip; the indicator with its copy of ECMact at most 15 kB gzip; the panel, loaded when it first opens, at most 30 kB gzip; the fonts are the 52 396 bytes of DO11, loaded with the panel. The first three are estimates; the first story that builds each part records its size, and the plan fixes the budgets from those numbers.
- N05. The page: no layout change (AC-20, AC-35) and no request to another origin (AC-18).
- N06. Accessibility: every control is reached and used with the keyboard; text has a contrast of at least 4.5:1 and the focus ring and the glyphs at least 3:1 in both themes (the token pairs of the boards were computed: the lowest is 4.57:1, the error text on a selected row in the light theme, with the two exceptions of 6.2, B14 and B15); a target is at least 24 by 24 px; axe reports no error on the panel in both themes, on the failure screen and on the sheet.
- N07. The rules of the repository hold in the new workspace: aliases, JSDoc, named arrow exports, a test per source file, coverage 100%, the gate on Node 22.
- AC-58. _Script._ A size script of the new workspace prints the four numbers of N04 and fails on a breach once the budgets are fixed; CI runs it, and the gate of the repository (lint, format, types, the structure check, the tests at 100% coverage) covers the new workspace. [N04, N07]
- AC-59. _Script, recorded._ The benchmark of 2.3 is a script of the repository; its numbers for N02 and N03 are recorded in the story that adds the hook and in the one that adds the agent. A breach is a median over the limit in two executions in a row; it stops the story and goes to the owner. [N02, N03]
- AC-60. _Browser._ axe on the panel in both themes, on the failure screen and on the sheet reports no error; a Tab walk reaches every control. [N06]
- AC-61 (edge). _Unit._ A test computes the contrast of every text pair of the two palettes and of the focus ring and fails under the limits of N06. [N06]

## 6. Wireframes

### 6.1 Where they are

The boards are the wireframes: [DevPanel.dc.html](../sessions/20122026-DevOverlay/canvas/DevPanel.dc.html) for the panel and its tabs, [DevStates.dc.html](../sessions/20122026-DevOverlay/canvas/DevStates.dc.html) for the indicator, the failure screen and the sheet. [overlay.html](../sessions/23122026-DevOverlaySpec/overlay.html) does not redraw them. It adds what they do not show: D-A the data flow from the library through the hook to the panel, D-B what the plugin injects and in which order, D-C the failure rule, D-D the extension later; W1 to W4 map the regions of the boards to the requirements, and a table draws the few states the boards leave out (6.3).

### 6.2 Departures from the boards

Each line is a place where the boards cannot be true to the library or contradict each other, and what this text does. The owner approves them with the text or strikes one. Where a line changes words of a board, the last column holds the proposed words in quotes.

| No  | The board                                                                                                                                             | The fact                                                                                                                       | This text                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| B1  | DevStates: `mount(App(), '#app')`                                                                                                                     | the target is first; DevPanel and the starter have `mount('#app', App())`                                                      | `mount('#app', App())` everywhere                                                                                           |
| B2  | the error glyph is `▲` on DevPanel, a drawn triangle on DevStates, `⚠` on the sheet                                                                   | three glyphs for one meaning                                                                                                   | one drawn triangle (SVG) everywhere; no `⚠`                                                                                 |
| B3  | the badge of the indicator: a pill with `▲2` on DevPanel, a 6 px corner with a triangle and `2` on DevStates                                          | two shapes                                                                                                                     | DevStates, the board of the indicator                                                                                       |
| B4  | the name of the indicator: "ECMact dev tools, 2 errors (Alt+Shift+E)" on DevPanel, "Open ECMact dev tools, 2 errors" on DevStates                     | two names; "Open" is wrong while the panel is open                                                                             | "ECMact dev tools, 2 errors" with `aria-expanded` and `aria-keyshortcuts` (I03)                                             |
| B5  | "the panel menu" with "Hide until reload"                                                                                                             | DevPanel draws no menu                                                                                                         | the menu is on the indicator only (I06), with the four corners added for the keyboard                                       |
| B6  | the empty state of Router: `createRouter({ '/': Home })`                                                                                              | the API is `createRouter({ routes: [...] })`                                                                                   | `createRouter({ routes })`                                                                                                  |
| B7  | the empty state of Signals: "A signal shows here once a component reads it."                                                                          | the table lists every signal, also one that only an effect reads                                                               | "A signal shows here once it is created."                                                                                   |
| B8  | the empty state of Errors: "Errors caught by error, mounted and cleanup show here."                                                                   | the list also holds the phases `event` and `unmounted` and uncaught errors                                                     | "Errors from event listeners, lifecycle hooks and uncaught errors show here."                                               |
| B9  | Components: a file and "open ↗" for every row; "props: items: undefined"                                                                              | a place exists only where the plugin marked it; the arguments of the user's function are not visible, only the props of `em.*` | the file and the link only when known; props as C03 says                                                                    |
| B10 | Errors: the stack line `at connectedCallback ecmact/core/em.ts`                                                                                       | the library is one bundled file on the dev server, and `connectedCallback` is in `component.ts`                                | the frames of the library are one line, `ecmact` (E04)                                                                      |
| B11 | Errors: the second entry ends in `<em-signup>` for an `HttpError`                                                                                     | a component is known only for an error that came through `report`                                                              | the component is shown when known                                                                                           |
| B12 | DevStates: "updated 3 modules" after a save                                                                                                           | the starters accept no hot update, so a saved `.ts` file reloads the page                                                      | the number only after a hot update; after a reload "updated" (I04)                                                          |
| B13 | Geist from Google Fonts                                                                                                                               | a dev tool must not call a third party                                                                                         | the files of the repository, from the dev server (DO11)                                                                     |
| B14 | the card of the selected component: "signal" at 70% and "open ↗" at 80% opacity on the bronze card                                                    | 3.70:1 and 4.48:1 in the dark theme, 3.76:1 and 4.35:1 in the light one                                                        | both at full opacity (6.02:1 and 5.75:1)                                                                                    |
| B15 | the focus ring is `#C6AD88` in both themes                                                                                                            | 2.16:1 on the white panel of the light theme                                                                                   | the ring takes the accent of the theme (`#745F44` in light, 6.06:1)                                                         |
| B16 | the sheet: a grip, no way to close, no picker, no theme switch, "Playground ↗"                                                                        | a phone has no Esc                                                                                                             | the grip is the close button (P07); no picker and no theme switch on the sheet, as drawn; the link's words are Q7           |
| B17 | Signals has no filter                                                                                                                                 | an app can have thousands of signals                                                                                           | the filter field of Components is added to Signals (S07)                                                                    |
| B18 | the failure screen names two places, `src/main.ts:6:1` in the text and `src/app.ts` in the code frame                                                 | both are frames of one stack: the entry's and the top one                                                                      | kept as drawn, with that meaning (F03); the line numbers are sample data                                                    |
| B19 | the corner demo of DevStates starts bottom right; DevPanel draws the indicator bottom left                                                            | the default is open                                                                                                            | Q4                                                                                                                          |
| B20 | "Search the docs", "Open in playground ↗", "Hide until reload"                                                                                        | the site has no search; the overlay has no single file to send; every save reloads a starter                                   | Q7                                                                                                                          |
| B21 | the footer: "ecmact 3.x"                                                                                                                              | a placeholder                                                                                                                  | the version of the attached copy (P05)                                                                                      |
| B22 | six tabs                                                                                                                                              | the panel ships in slices                                                                                                      | the first version draws Components, Signals and Errors (DO17, Q3)                                                           |
| B23 | the empty state of Network: "Requests made with createHttp or resource show here."                                                                    | a bare `resource(fetcher)` is never seen, and `http` is                                                                        | "Requests made with http or createHttp show here."                                                                          |
| B24 | the note under the Network table: "createHttp and resource requests. A cancel reads CanceledError, a failed status HttpError."                        | the same, and the table itself says "canceled" and draws the triangle with the code (H02)                                      | "Requests of http and createHttp, their resources included. A cancel reads canceled, a failed status ▲ and its code."       |
| B25 | the note under the Signals table: "Press "count is" on the page: the value flashes where it changed. With reduced motion the row gets a bar instead." | the first half names a button of the board's sample page, which the panel cannot know                                          | "A value flashes where it changed. With reduced motion the row gets a bar instead."                                         |
| B26 | the Network row `304` in the colour of a success                                                                                                      | with the default `validateStatus` a 304 that reaches the application is a rejected request                                     | drawn as the request ended: the triangle and `304` under the default, the plain code where the application accepts it (H02) |

### 6.3 Copy that is not on the boards

Needed for states the boards do not draw. Proposed here, the owner's to change.

| Where                          | Copy                                                                    |
| ------------------------------ | ----------------------------------------------------------------------- |
| a tab without an attached copy | "This tab needs the development build of ECMact 3.3 or newer."          |
| a thing without a name         | "signal #12", "computed #3", "store #1"                                 |
| a computed value               | "stale", "not read yet"                                                 |
| "read by"                      | "2 effects", "none"                                                     |
| the router without a match     | "no route matches"                                                      |
| Network status                 | "timeout", "failed"                                                     |
| long lists                     | "and 12 more"                                                           |
| the count of the indicator     | "99+"                                                                   |
| the menu of the indicator      | "Top left", "Top right", "Bottom left", "Bottom right" (from DevStates) |
| the grip of the sheet          | "Close dev tools"                                                       |
| after a full reload            | "updated" in the name of the indicator                                  |

## 7. Data and interfaces

What the owner approves here is the public surface of the hook. The names of the members are final with the approval; the plan may not add to them without him. The panel's messages and the host services are internal to the tools package and are not listed.

### 7.1 The hook, a copy and the rules

```ts
/** What a tool puts on `globalThis.__ECMACT_DEVTOOLS__` before the library is evaluated. */
interface DevtoolsHook {
  /** The protocol the tool speaks. */
  readonly protocol: 1;
  /** Called once by each development copy of the library. Returns the tap, or nothing to stay silent. */
  attach(copy: DevtoolsCopy): DevtoolsTap | undefined;
}

/** What a copy of the library tells a tool about itself. */
interface DevtoolsCopy {
  /** The protocol the copy speaks. */
  readonly protocol: 1;
  /** The version of the library, as in its package.json. */
  readonly version: string;
  /** Questions a tool can ask without side effects (7.3). */
  readonly inspect: DevtoolsInspect;
}
```

The library reads only `protocol` and `attach`. A tool may keep more members on the object for its own use (the marks of G07 arrive there).

The rules of protocol 1:

1. **Order.** The hook is on the global before a copy is evaluated. A copy that was evaluated earlier stays unobserved; nothing is replayed.
2. **More than one tool.** A tool that finds an object with `protocol: 1` on the global keeps it. It replaces the `attach` of that object by a function that calls the earlier `attach` first and returns one tap, whose every member calls the member of the earlier tap and then the tool's own, each inside a `try`. A tool that finds anything else on the global leaves it alone and stays off.
3. **Calls.** A copy calls a member synchronously, at the moment 7.2 names, untracked, and catches what it throws (DO21). Inside a call a tool writes no signal and changes nothing in the page; what it wants to do, it does later.
4. **Objects.** The library passes the objects themselves: sources, elements, stores, routers, the error as it was thrown. A tool holds them weakly and takes from an error only what E08 names.
5. **Growth.** Under protocol 1 the tap and the info objects gain only optional members, and no member changes its meaning. Another contract is another number; a copy and a tool of different numbers leave each other alone (K02, rule 2).

### 7.2 The tap

Every member is optional. `source` is a signal or a computed value.

| Member                     | When                                                                                                                                                                         | What it gets                                                                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `signal(source, info)`     | the application creates a signal or a computed value; never for the library's own (DO20)                                                                                     | `kind`: `'signal'` or `'computed'`                                                                                                                                 |
| `change(source)`           | the readers of a source are told: a write, or a computed value that became stale. Reported for every source, the library's own included; a tool ignores one it does not know |                                                                                                                                                                    |
| `component(element, info)` | once per element, before its first `connected` (K13)                                                                                                                         | `kind`: `'component'` or `'widget'`; for a component `props`, the object the `em.*` call received; for a widget `attributes`, the names of its observed attributes |
| `connected(element)`       | the element is in a document and has its content (K13)                                                                                                                       |                                                                                                                                                                    |
| `disconnected(element)`    | a component left the document; a widget dropped its content (K13)                                                                                                            |                                                                                                                                                                    |
| `mount(container, info)`   | `mount()` returned                                                                                                                                                           | `target`: the selector or the element it was called with                                                                                                           |
| `error(error, info)`       | `report` got an error, before the handler or the rethrow                                                                                                                     | the error as it was thrown; `element`, `phase`, `event` as in `ErrorInfo`; `handled`: whether a handler takes it                                                   |
| `store(store, info)`       | the store exists, before any `storeChange` of it (K15)                                                                                                                       | `name`: `devtools.name` if set; `signals.state`                                                                                                                    |
| `storeChange(store, info)` | the state of the store changed                                                                                                                                               | `state`, `previous`                                                                                                                                                |
| `router(router, info)`     | a router was created, before its first `navigation`                                                                                                                          | `signals.location`, `signals.match`                                                                                                                                |
| `navigation(router, info)` | the router committed a location, the first one included (K14)                                                                                                                | `kind`: `'load'`, `'push'`, `'replace'` or `'pop'`; `location`; `match`: `{ pattern, params }`, or nothing when no route matches                                   |
| `routerDisposed(router)`   | `dispose()`                                                                                                                                                                  |                                                                                                                                                                    |
| `resource(resource, info)` | a resource was created                                                                                                                                                       | `signals.data`, `signals.error`, `signals.loading`                                                                                                                 |
| `request(info)`            | `dispatch` sends a request, and again when it settles; each attempt of a retry is its own pair                                                                               | `id`, `phase` (`'start'` or `'end'`), `method`, `url`; at the end also `status`, `code` (an `HttpErrorCode`), `duration`                                           |

The signals in `store`, `router` and `resource` are the library's own (DO20). They are handed out so that a tool can show the route and a resource as rows and can recognise a store or a router among what `sources` and `readers` return.

`storeChange` carries no name of an action. The base store does not know it (2.1), the panel does not show it, and the Redux bridge goes on showing it; it can be added later as an optional field (rule 5). This is the one finding of the review that is answered by taking something out.

### 7.3 The inspect functions

```ts
interface DevtoolsInspect {
  /**
   * The value of a source, read without subscribing and without computing.
   * `fresh`: the value is current; a plain signal is always fresh.
   * `stale`: a computed value whose source changed; `value` is its last one.
   * `never`: a computed value that has not run yet; `value` is `undefined`.
   */
  read(source: object): { value: unknown; state: 'fresh' | 'stale' | 'never' };
  /** Who reads a source now: the nodes of the bindings, the computed values, the effects of no node. */
  readers(source: object): { nodes: Node[]; sources: object[]; effects: number };
  /** What the bindings of one node read now, directly; the library's own sources included. */
  sources(node: Node): object[];
}
```

A tool that wants the sources of a component asks for the nodes inside it (DO6). What a node reads changes only when one of those sources changed or when its component was connected again, so `change` and `connected` tell a tool when to ask again; no member reports a dependency by itself. `readers` is asked for the rows a developer looks at, never for every signal of a page (AC-43).

What each part of the tools needs from the contract, checked member by member for 1.1:

| Part               | Members                                                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Components         | `mount`, `component`, `connected`, `disconnected`, `sources`, `read`; `error` for the mark of a row; `store` and `router` to name their signals |
| Signals            | `signal`, `change`, `read`, `readers`; `router` and `resource` for their rows                                                                   |
| Errors             | `error`, and the window's own events                                                                                                            |
| The failure screen | that a copy attached, `mount`, `connected`, and the window's own events                                                                         |
| Store              | `store`, `storeChange`, and `getState()` of the store while the tab is open                                                                     |
| Router             | `router`, `navigation`, `routerDisposed`                                                                                                        |
| Network            | `request`                                                                                                                                       |
| The footer         | `version` of each copy                                                                                                                          |

### 7.4 The package and the plugin

```ts
// vite.config.ts of a starter
import { devtools } from 'ecmact-devtools'; // the name is Q2
export default defineConfig({ plugins: [devtools()] });

interface DevtoolsPluginOptions {
  /** Where the indicator starts. The developer's own choice in the browser wins. */
  corner?: 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
  /** The shortcut that opens the panel in the form of G01, or `false` for none. Default `'Alt+Shift+E'`. */
  shortcut?: string | false;
}
```

The type of the options is not called `DevtoolsOptions`, because `ecmact` already exports a type of that name for the Redux bridge.

Peers of the tools package: `vite` `^8.3.6`, the range of the starters (everything here was tried on 8.4.2; the plan tries 8.3.6), and `ecmact` from the release that carries the hook, `^3.3.0` by the recommendation of Q3. With an older `ecmact` the tools degrade by G09 and do not break.

`exports` of `ecmact` after K01 (`types` stays first, so the resolution of types does not change):

```json
".": {
  "types": "./dist/index.d.ts",
  "development": { "import": "./dist/dev/index.js", "require": "./dist/dev/index.cjs" },
  "import": "./dist/index.js",
  "require": "./dist/index.cjs"
}
```

The package grows by the development files, about 0.87 MB unpacked if they carry source maps like the production files (an estimate from the sizes of 2.1; the plan decides about the maps).

### 7.5 What is kept in the browser

| Where            | Key (prefix `ecmact:devtools:`) | Value                                              |
| ---------------- | ------------------------------- | -------------------------------------------------- |
| `localStorage`   | `corner`, `theme`               | the corner; `auto`, `dark` or `light`              |
| `sessionStorage` | `panel`                         | open or closed, the tab, the path of the selection |
| by Q7            | `hidden`                        | that the indicator is hidden                       |

The dev origin is shared by every project that runs on the same port, so the corner and the theme are shared too.

## 8. Risks

- R1. **The two builds drift.** A bug that exists only with the hook, or only without it. The development build differs by guarded blocks only; AC-07 runs the whole suite with a tap, AC-04 and AC-05 guard production.
- R2. **A build takes the development files.** `NODE_ENV=development vite build` does (tried), and a bundler that sets the `development` condition for a production build would. Then the hook ships, and any script of that page can attach to it. The guide names the case and how to check a bundle; AC-11 covers `vite build` as it is usually run, also with `--mode development`. Other bundlers are not verified (2.2).
- R3. **The shortcut is taken** by a browser, by Windows (Alt + Shift switches the input language) or by an access key of the page in Firefox (2.2, not verified). The option `shortcut` is the way out; the plan tries it by hand on the three systems before the first release and records it.
- R4. **The transform moves source positions.** A mark that shifts a column breaks breakpoints and the places in Errors. AC-15 tests the map; the plan starts with a spike that picks the mechanism (a wrap with an exact map, or a table of places read with the stack of the creation) and may drop names for a kind of declaration it cannot mark safely.
- R5. **Stack addresses do not map** in an engine or for a kind of file. Then a frame shows as the browser gave it (E04) and "Open in editor" is not drawn. The spike of R4 covers this in the three engines.
- R6. **Many signals.** A page with 100 000 signals pays about 50 ms more at creation (2.3) and a few megabytes of weak references. N03 bounds the usual case; the guide says that only removing the plugin from the config ends this cost; hiding the indicator does not.
- R7. **The overlay covers something.** A 44 px button in a corner can sit on a control of the app. It can be dragged, moved from the menu and hidden; the default corner is Q4.
- R8. **A modal `<dialog>` of the app** makes the rest of the page inert; the indicator may not be clickable while it is open (not verified). The shortcut still fires. Known limit of version 1.
- R9. **Strict policies.** A page with a Content Security Policy already has to allow the Vite client. G11 and AC-18 cover the overlay; the font may fall back to the system stack. Constructed stylesheets under a strict `style-src` are not verified.
- R10. **Order.** A copy evaluated before the hook exists stays unobserved (DO1). The plugin's classic script runs before every module, so this happens only where the plugin did not write the HTML, which is out of scope.
- R11. **Three releases in a row** (T05). Until the library with the hook is on npm, the tools run only inside the repository, and the starters cannot be changed. The release of 3.2.0 (#174) is not out yet; Q3 asks where the hook goes.
- R12. **A new package** needs an npm name, a trusted publisher and a workflow, and with option (a) of Q2 an organization (not verified); all of them steps of the owner.
- R13. **Privacy of values.** The panel shows the values of signals and stores, tokens included, on the developer's own screen; a screen share shows them too. The guide says so. Nothing leaves the page (DO8).
- R14. **The hook becomes a promise.** Whatever is documented in 3.x stays. Q6 asks how much is promised; the members of 7.2 are kept few for this reason.
- R15. **The boards need the design tool to render.** A reviewer without it reads their source. The departures of 6.2 were found by reading the source, not by looking at pixels; a pixel comparison belongs to the stories that build each part, as in the widget set.
- R16. **The failure screen stays away when it should show.** An import that does not link stops the page before the library is evaluated, so no copy attaches and F01 holds the screen back; the developer sees the count on the indicator and the console of the browser. Accepted for version 1 as the price of never covering a working page (AC-69).
- R17. **A new signal inside the library made with the public factory** would show as the application's. The check of K03 fails for it (AC-62).

## 9. To decide

Seven questions are the owner's. Everything else is decided above and may be reversed by him. Version 1.1 changed the recommendation of Q2 and added two facts to Q1 (a).

- **Q1. How the hook stays out of production.** (a) A second build chosen by the `development` export condition (DO2): production is unchanged byte for byte, the package grows by the development files, a bundler other than Vite needs the condition set, a build that is run with `NODE_ENV=development` takes the development files and ships the hook (tried), and the later extension will see only pages that run a development build; (b) one build with the calls in it, each behind a check: every bundle grows by 0.2 to 0.4 kB gzip (a counter widget by 9%), the hook is reachable by any script of a production page, the overlay needs a way to mute its own copy, and it works with every bundler and on production sites, which the extension could then inspect; (c) one build that asks `process.env.NODE_ENV`: nothing in production for bundler users, but `dist/index.js` no longer loads as it is in a browser, which the playground and a script tag do today. Recommendation: (a). It is the only one that keeps both "nothing in production" and "the files run as they are". With (b), K01, K07, AC-04, AC-05 and N01 are rewritten around a size budget.
- **Q2. The package and its npm name.** (a) `@ecmact/devtools`, a workspace `packages/devtools` with its own version, tag pattern and workflow; it needs the npm organization `ecmact` (not verified that it exists or is his) and reopens D90, where the owner decided against an organization for `ecmact-pdf` on 9 December 2026; it would give one family for the later extension package; (b) `ecmact-devtools`, the same workspace without an organization, in the line of `create-ecmact`, of `ecmact-pdf` (D90) and of the working name `ecmact-extension` of D91; (c) `ecmact/devtools`, a subpath of the library package: no new package and no new tag, but Node-only plugin code, the overlay and two fonts inside the library's package, every fix of the overlay waits for a tag of the library, and a dependency the plugin might need later would break "no runtime dependencies in the library". Recommendation: (b), which follows his answer of D90. Either way the first publication and the trusted publisher are his steps.
- **Q3. What the first version holds, and which release of the library carries the hook.** (a) The hook complete in the first minor after 3.2.0 (3.3.0); the tools in three releases: first the indicator, the failure screen, Errors, Components and Signals, then Store and Router, then Network (DO17); (b) the same slices, but the hook goes into 3.2.0, which is not released yet: the starters could get the tools one release earlier, at the price of new scope in a release whose plan is approved (D81, D89) and of holding 3.2.0 until the hook is reviewed; (c) all six tabs in one release of the tools, the hook in 3.3.0; (d) the indicator, the failure screen and Errors only at first. Recommendation: (a). Components and Signals are what no other tool shows; the store has Redux DevTools and the requests have the browser's Network panel in the meantime.
- **Q4. The default corner.** (a) Bottom left, as DevPanel draws it, as the design session recommends and as the Next.js indicator does; (b) bottom right, where the demo of DevStates starts, but also where chat widgets and cookie banners sit, and ECMact is a widget library; (c) top right. Recommendation: (a). The developer's own choice is remembered in any case.
- **Q5. Where the tests of the overlay run.** Focus in a shadow root, real key events with `code`, a drag, the picker's hit test, hot updates of a real dev server, a page with a strict policy and the contrast check need a real engine; `AGENTS.md` gives a new browser-only area to the owner. (a) A browser project of `packages/devtools` with its own closed list, run in the three engines by `browsers.yml` against a dev server of a fixture app, after the pattern of D180; (b) happy-dom only in the gate, and scripts of the session outside it (the way of D145); (c) (a) in Chromium only. Recommendation: (a). The "browser" criteria of section 5 assume it; with (b) they become recorded checks by hand.
- **Q6. What the hook promises.** `AGENTS.md` says that nothing documented changes within 3.x. (a) The hook is documented API like any other: frozen for 3.x, every member of 7.2 for good; (b) the hook is documented as a protocol for tools with its own number (`protocol: 1`): within 3.x it may gain optional members and fields, a member is never removed or changed in meaning under the same number, and a different contract is a new number that old tools refuse cleanly (DO18); (c) the hook is not documented and is internal until the extension exists. Recommendation: (b). It lets layer 2 teach us what is missing without a major version, and still gives a tool author something to rely on. What is promised is section 7 as it stands after the review, the rule for a second tool included.
- **Q7. Three things on the boards with nothing behind them.** "Search the docs": the site has no search. "Open in playground ↗": the playground takes one file, and the overlay has none to send. "Hide until reload": every save reloads a starter, so the indicator would be back at the next save. (a) "Search the docs" is not drawn until the site has a search; the link is "Playground ↗" to `https://play.ecmact.dev`, as the sheet says; hiding lasts until the dev server restarts, as in Next.js, and reads "Hide until restart"; (b) the boards to the letter: the button opens a web search for the message limited to `ecmact.dev` (the text of the error goes to a search engine on a click), the link reads "Open in playground ↗" and opens the empty playground, and the indicator is back at the next reload; (c) the three go back to the design session for a new board before the stories that draw them. Recommendation: (a). He may also answer each of the three on its own.

## 10. Sources

- Vite: https://vite.dev/config/shared-options (`resolve.conditions`), https://vite.dev/guide/api-plugin (`apply`, `transformIndexHtml`), https://vite.dev/guide/api-hmr, read through Context7 (`/vitejs/vite`); `vite@8.4.2` as installed: `dist/client/client.mjs`, `dist/node/index.d.ts`.
- Next.js: https://nextjs.org/docs/app/api-reference/config/next-config-js/devIndicators and the DevTools guide, read through Context7 (`/vercel/next.js`).
- npm: the registry (`npm view`, the search of the scope `ecmact`).
- MDN: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/accesskey.
- The repository at `5e1a4b4`: the files named in 2.1; `docs/decisions.md` D29, D81, D89, D90, D91, D145, D175, D176, D180, D225, D230.
- The review of version 1.0 by `sdd-reviewer` on Opus 5.6, 24 December 2026; what it tried itself is marked as the reviewer's in 2.2.
- The trials of 2.2 and the prototype of 2.3 ran from scratch folders of the session and are not committed; their results are in those sections.
