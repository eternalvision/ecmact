# ECMact playground at `play.ecmact.dev`

Version 1.2 · F1 · version 1.1 approved by the owner on 20 December 2026, 1.2 by his decision D194 of 21 December · written on Opus 5.5

Changes in 1.2 (21 December 2026, D194, the owner's decision after the spike): AC-16 is narrowed to the browsers where the frame is isolated; P09 and R2 say where an endless loop freezes the shell.

The owner approved this text on 20 December 2026 and answered every question of section 9 with its recommendation, in his words, relayed by the coordinating session: Q7 "Да, allow-forms (Recommended)"; Q8 "Свой браузерный проект (Recommended)", the option "packages/playground со своим закрытым списком, 3 движка в browsers.yml на локальном сервере с _headers. исключение из D145/D158 для этого пакета"; and for the rest "Да, approved (Recommended)", the option "все рекомендации + ответы Q7/Q8 выше записываются в спеку и decisions, мержим #290, F2 в новой сессии". D171 to D179 are in effect with the approval, D180 records the answers to Q1 to Q10, and section 9 keeps the options as the record of what was set aside.

Changes in 1.1 (20 December 2026): the findings of the review by `sdd-reviewer` (Opus 5.5) are worked in. Among them: `/preview.html` sends its own `sandbox` and `frame-ancestors` in its response header, so it is opaque however it is loaded (H03); the bridge is inline and hashed, because every script of an opaque frame is fetched with `Origin: null`; the runtime path carries a hash of its content; drafts survive a reload; the threat model of a hostile link is written out (H06 to H09, R8); the endless loop, `allow-forms`, the browser tests, the StackBlitz SDK and the running of shared code are questions for the owner (Q3, Q7 to Q10); every requirement has an acceptance criterion; the quality requirements are N01 to N04, so they do not clash with the questions.

Issue: [#288](https://github.com/eternalvision/ecmact/issues/288) "Playground at play.ecmact.dev: spec (F1)". Assignment: the owner's answers of 20 December 2026 in the coordinating session, relayed to this session in summary (section 2.3). Hosting: [#285](https://github.com/eternalvision/ecmact/issues/285), the move of the site to Cloudflare Workers. Materials: [docs/sessions/20122026-Playground/](../sessions/20122026-Playground/), the page [playground.html](../sessions/20122026-Playground/playground.html) with the diagrams D-A to D-C and the wireframes W1 to W3.

## 1. Purpose

A reader of the guides can copy an example into a starter, but cannot change it and see the result without installing anything. The owner wants a playground on its own origin, `play.ecmact.dev`: an editor that knows the types of the library, a preview that runs the code at once, a link that carries the code, a way out to a full project, and a way in from every example of the site.

This specification says what the playground does, how it runs untrusted code safely, where the library and its types come from, how code is shared without a server, how the site links into it, and how it is tested. It does not change the library or its API.

## 2. Evidence and decisions

### 2.1 Checked in the repository

Checked on 20 December 2026 at `5e18d5f` (`main`); the branch was rebased on `0d2747b`, which adds only the documents of #283.

- The library build is one ES module, `dist/index.js`, with no `import` of its own: 91 560 bytes, 25 797 bytes gzip (measured with `wc -c` and `gzip -c` on a local build of `main`, whose `package.json` says 3.1.2 but which holds the unreleased 3.2 work (2.2, R4); `npm run size` measures the minified bundle and is the number for the documentation). It can be mapped by an importmap as it is. `vite-plugin-dts` writes 58 declaration files next to it, 145 687 bytes together; `package.json` points `types` at `dist/index.d.ts`. `files: ["dist"]`, no runtime dependencies. [vite.config.ts](../../vite.config.ts) · [package.json](../../package.json)
- The gallery registry is `packages/site/src/demos/index.ts`: twelve demos (`exposure`, `setlist`, `fieldbook`, `typecase`, `customs`, `gels`, `switchboard`, `catalog`, `departures`, `darkroom`, `seedpacket`, `atlas`). A `Demo` has `id`, `title`, `description`, `page`, `group`, `answers` (old ids), an optional `open` (a page of the site that runs it), `create: () => Node`, `files: DemoFile[]` and `style`. Each source is read with `?raw` and cleaned of JSDoc by `single(id, raw)`, so the page shows `<id>.ts`. Every demo is one file, imports only from `ecmact`, and exports `create()`, which returns the node and does not mount it.
- What the demos touch that a sandboxed frame changes: `fieldbook` keeps its tally in `localStorage` through a `try`/`catch` (`careful`), so it degrades to memory; `customs`, `fieldbook` and `setlist` handle `submit` of a form (Q7); `switchboard`, `departures` and `catalog` fake their network with a `fetch` of their own; `atlas` in the registry is a teaser, and its routes (`atlasRoute`) are a branch of the routes of the site (`open: '/examples/atlas'`). No demo calls `alert`, `confirm`, `prompt` or `window.open`.
- `packages/site/src/demos/estimate.ts` holds the entry file of the home page, `source`, a complete module that mounts into `#app` (12 lines), and a test runs that text against `create`.
- The guides are `packages/site/src/content/docs/*.ts`, blocks of `content/types.ts`. A `CodeBlock` has `language`, `code` and an optional `title`; there are 85 calls of the builder `code(...)` in the English guides, 73 of them TypeScript, many of them fragments that do not run alone. A `DemoBlock` names a demo by id (six of them). There is no flag that marks a block as runnable. The Russian pages lay their texts over the English blocks; code blocks are shared (`localize.ts`).
- The labels of the site are in `packages/site/src/content/messages.ts`, typed by `Messages`; its `code` group has `copy`, `copied`, `failed`, `copyLabel`, `run`, `stage`, `guide` and `open` in both languages. The home page (`pages/home.ts`) shows `estimate` outside the blocks of the guides. The frame of a demo is `packages/site/src/ui/demoFrame.ts`.
- The Russian texts already say "песочница" in five places: three descriptions of widgets in `messages.ts` name the `sandbox` attribute of a frame ("во фрейме с песочницей"), and two guides use it in its security sense, `content/docs/ru/widgets.ts:60` ("это не песочница безопасности") and `content/docs/ru/security.ts:21`. The glossary of `CONTRIBUTING.md` has no entry for a playground (Q1).
- The starter template `packages/create-ecmact/template/base` has, among others, `index.html` (`<div id="app">` and `/src/main.ts`), `src/main.ts`, `src/app.ts`, `src/setup.ts`, the CSS, `package.json` (`"ecmact": "^{{ecmactVersion}}"`, Vite, TypeScript, ESLint, Vitest), `tsconfig.json`, `vite.config.ts` and `eslint.config.ts`. Its `tsconfig.json` has `module: Preserve`, `moduleResolution: Bundler`, `strict`, `noUnusedLocals`, `noUnusedParameters`, `isolatedModules`, `verbatimModuleSyntax`, `skipLibCheck`, `noEmit` and `types: ["vite/client"]`, and no `target` or `lib`.
- D145 and D158 keep the checks that need a real engine outside the gate for the widget set, as scripts of the session, and `AGENTS.md` gives any new browser-only test area to the owner (Q8).
- Workspaces are `packages/*`; a new `packages/playground` is picked up by `npm test`, `typecheck` and `build:all` through `--workspaces --if-present`. `scripts/check-tests.ts` (`test:structure`) requires a test file for every source file of every package; coverage is 100% in the library and in the site.
- The site is still published by `.github/workflows/pages.yml` to GitHub Pages under `/ecmact/`; the repository has no `wrangler.*` and no `_headers` yet. #285 brings both.
- The toolchain of the repository is TypeScript `~6.0.3`, Vite `^8.3.8`, Vitest `^5.1.0`.

### 2.2 Checked outside the repository

Read on 20 December 2026. Sources are in section 10; anything not confirmed there says "not verified".

- **Monaco.** `monaco-editor` 0.58.0 (23 November 2026), MIT, 80 MB unpacked. The package has an ESM build (`esm/vs/…`, the `exports` of `"."`) and the AMD build `min/vs`, which is deprecated since 0.53.0 and "will be removed in future versions"; since 0.53 the ESM build with a bundler is the supported way. Workers come from `self.MonacoEnvironment.getWorker(workerId, label)`; the guide for ESM says Vite needs no plugin, with `?worker` imports. Since 0.56 the entry points can be tree-shaken (`monaco-editor/editor` plus the features that are registered).
- **Monaco's TypeScript.** Since 0.55.0 the API is `monaco.typescript` (the old `monaco.languages.typescript` is typed as deprecated): `typescriptDefaults.addExtraLib(content, filePath)`, `setExtraLibs`, `setCompilerOptions`, `getTypeScriptWorker()`. The worker still has `getEmitOutput(fileName)`, so the editor's own compiler can transpile (D172). The compiler inside 0.58.0 is TypeScript 5.9.3; this repository writes its declarations with `~6.0.3` (R3).
- **Sizes of Monaco**, measured on the `min` build of 0.58.0 (raw, then `gzip -9`): the core chunk 2.88 MB / 743 kB, a second shared chunk 1.32 MB / 323 kB, the CSS 397 kB / 129 kB, the editor worker 314 kB / 89 kB, the TypeScript worker 7.08 MB / 1.55 MB. So about 1.2 MB gzip on the main thread and 1.55 MB more for the TypeScript worker. The size of a tree-shaken ESM bundle built by Vite is not measured; the plan measures it (N02).
- **Other compilers**, for D172: `typescript` on npm is 7.1.2, the native compiler, with no `typescript.js` and no `transpileModule` in JavaScript; the last JavaScript compiler, 6.0.3, is 982 kB minified and gzipped (bundlephobia). `esbuild-wasm` 0.28.2: a 3.73 MB gzip WebAssembly file and an `initialize({ wasmURL })` step, then `transform(code, { loader: 'ts' })`. `sucrase` 3.35.1: 43.5 kB minified and gzipped; tried on 20 December: `enum` and parameter properties work, a `namespace` with runtime code throws ("N is not defined"). `@babel/standalone` 8.1.9: 548 kB gzip.
- **StackBlitz SDK.** `@stackblitz/sdk` 1.11.1, MIT, about 3 kB gzip. `openProject(project, options)`: `title`, `description`, `template` and `files` are required; the template `node` runs a `package.json` from `files` (WebContainers on stackblitz.com); files are text. The SDK builds a hidden `<form method="POST">` to `https://stackblitz.com/run` with `target="_blank"` and submits it (read in `bundles/sdk.m.js`): no frame and no WebContainer on the calling page. The licence page of WebContainers asks for a licence for "production usage of the API in a commercial, for-profit setting" and does not mention the SDK or `openProject`; that `openProject` needs no licence is not verified, and the playground is not for profit. A limit on the size or the number of files of a project is not documented (not verified).
- **The sandboxed frame**, tried on 20 December in Chromium, Firefox and WebKit (Playwright 1.65.2), `srcdoc` with `sandbox="allow-scripts"`: the origin is `"null"` and the parent sees `event.origin === "null"`; `postMessage(x, '*')` works; `localStorage` throws `SecurityError`; `document.cookie` throws in Chromium and Firefox and reads empty in WebKit; an inline importmap that maps `ecmact` to another origin works, and the module loads when that origin answers with `Access-Control-Allow-Origin: *`; a `<meta http-equiv="Content-Security-Policy">` in the frame is enforced. That a `srcdoc` document inherits the policy of the page that frames it is the rule of the HTML standard (the policy container), not tried here (not verified). The `csp` attribute of an `iframe` is Chromium only.
- **Not tried** and left to the spike of F4 (D172): `import()` of a `blob:` address made inside an opaque frame; whether `'self'` in the policy of an opaque document matches its own address (engines have differed, so the policies of this spec name the origin); that the module requests of an opaque frame carry `Origin: null` (the CDNs answer `Origin: null` with `*` when asked by `curl`).
- **Platform.** Import maps are Baseline widely available since March 2023; `CompressionStream` with `deflate-raw` since May 2023 (Chrome 103, Firefox 113, Safari 16.4). Both fit the browser support of D38. A fragment is not sent to the server.
- **Cloudflare static assets.** `_headers` works for the static assets of a Worker: at most 100 rules, 2 000 characters a line, and not applied to responses made by Worker code. At most 20 000 files a version on the free plan and 25 MiB a file; the TypeScript worker (7 MB) fits. Cloudflare's pages give the longest address as 16 kB and as 32 kB (they disagree, not verified); a fragment does not count, because it is not sent.
- **npm CDNs.** jsDelivr, esm.sh and unpkg answer `ecmact@3.1.2` with `Access-Control-Allow-Origin: *`. The published 3.1.2 has 50 declaration files, 125 kB, and a `dist/index.js` of 74.9 kB; the build of `main` has 58 files and 91.6 kB (2.1), because `main` has the unreleased 3.2 work (R4). The declarations import each other by relative paths, so Monaco needs every file at its path (D175).

### 2.3 The owner's decisions (20 December 2026, D170)

Relayed by the coordinating session; not reopened here.

1. The playground lives on its own origin, `play.ecmact.dev`, because it runs code that a link brings. It is an assets-only Cloudflare Worker like the other hosts of the map in #285 (`ecmact.dev`, `starter.`, `widget.`, `embed.`, `hosts.`, later `ui.`).
2. The editor is Monaco with the declarations of `ecmact`, so completion and errors work out of the box. `monaco-editor` is therefore a dependency of the playground by the owner's choice.
3. TypeScript is transpiled in the browser. There is no bundler: the library has no dependencies, so an importmap that maps `ecmact` is enough.
4. The preview is an `iframe` with `sandbox="allow-scripts"` and an opaque origin. The owner added `allow-forms` on approval (Q7, D180).
5. Code is shared through the address; there is no backend.
6. "Open in StackBlitz" exports a full npm and Vite project.
7. The docs examples and the gallery get "open in playground" links.
8. Set aside by the owner: CodeMirror 6 (completion from the types would be built by hand), StackBlitz WebContainers embedded in the page (a third party, COOP and COEP headers, licence not verified), vscode.dev (cannot run a preview).

### 2.4 Decisions of this specification (D171 to D179)

In effect since the owner approved this text on 20 December 2026 (D180). Each is recorded in `docs/decisions.md`.

- **D171, Monaco is bundled, not loaded from a CDN.** `monaco-editor` is a dependency of the workspace `packages/playground`, and Vite bundles its ESM build and its workers into the assets of the Worker (the AMD build is deprecated, 2.2). The playground then works from one origin and needs no third-party host at run time. Set aside: the AMD loader from jsDelivr (deprecated, a third party at run time, a second origin in the policy); `@monaco-editor/react` and similar wrappers (React).
- **D172, one compiler.** The shell transpiles with the TypeScript worker that Monaco already loads: it asks for the syntactic diagnostics of the model, and when there are none, for the emit output (`getEmitOutput`, which exists in 0.58, 2.2). The playground downloads no second compiler. A spike at the start of F4 proves the call on the bundled build together with the points left untried in 2.2 (`blob:` import and the policy in an opaque frame). If the spike fails, the work stops and returns to the owner before any other compiler is added, because that is a new dependency. Set aside: `typescript` 6.0.3 (a second copy of the compiler, 982 kB gzip; version 7 has no compiler in JavaScript), `esbuild-wasm` (a 3.73 MB gzip WebAssembly file and an `initialize` step), `sucrase` (43.5 kB, but a second tool whose output can differ from what the editor checks, and it fails on a `namespace` with runtime code).
- **D173, the preview is a static page that sandboxes itself.** `/preview.html` on the play origin, framed by the shell with `sandbox="allow-scripts allow-forms"` (Q7) and no `allow-same-origin`. Its response header repeats the sandbox as a policy directive (`Content-Security-Policy: sandbox allow-scripts …`) and allows only the shell as its framer (`frame-ancestors https://play.ecmact.dev`), so the page is opaque even when it is opened alone or framed by another site. The page has a static importmap and an inline bridge, both allowed by their hashes; the shell sends the JavaScript of a run with `postMessage`, and the bridge imports it from a `blob:` address. The bridge runs code only when `self.origin === 'null'`, it is framed (`parent !== self`) and the message comes from `parent`. Each run replaces the frame. Not granted: `allow-same-origin`, `allow-popups`, `allow-modals`, `allow-top-navigation*`, `allow-downloads`. Set aside: a `srcdoc` frame (by the HTML standard it takes the policy of the shell, so the shell would have to allow inline scripts in its own policy; not tried, 2.2); a separate host for the preview (`run.ecmact.dev`): the opaque origin already isolates it, and it would be the same site, so it buys no separate process for an endless loop either.
- **D174, the address carries the code in its fragment.** Share writes `#code=v1.<data>`, where `<data>` is the UTF-8 text compressed with `CompressionStream('deflate-raw')` and written in base64url. A fragment is never sent to a server, so the code is not in any log of Cloudflare. `v1` names the format, so a later format can read old links. The shell keeps the last code in its own `localStorage` as a draft, written on each pause in typing and before each run, and the first edit after opening a link drops `#code` and `?example` from the address (`history.replaceState`), so a reload shows the edits, not the link again. Set aside: a query string (sent to the server, logged, limited by the server); a paste service or a KV store (a backend, which the owner ruled out); `lz-string` (a dependency, where the platform has deflate).
- **D175, the runtime and the types come from the same commit, under a path of their content.** The build copies `dist/index.js` to `/runtime/<hash>/index.js` and writes the declaration files of the build (58 on `main` today) into `/runtime/<hash>/types.json`, where `<hash>` is a short hash of both files. The importmap of the preview maps `ecmact` to that file; the shell gives the declarations to Monaco (`monaco.typescript.typescriptDefaults.setExtraLibs`) under `file:///node_modules/ecmact/dist/…`, with a `package.json` whose `types` points at `index.d.ts`. A new build is a new path, so a long cache never serves an old runtime to a new shell, and the version string of `package.json` is shown beside the short commit, because on `main` the same version string covers different builds (2.1, R4). `/runtime/*` answers with `Access-Control-Allow-Origin: *`, because a module request of an opaque frame carries `Origin: null`. Set aside: an npm CDN (jsDelivr, esm.sh, unpkg) at run time (a third party, and it serves the last release, not the API the guides describe); a path by version string (the content behind it changes on `main`); `embed.ecmact.dev` as the host of the runtime (it would tie two Workers to one build; possible later).
- **D176, the export opens a project on stackblitz.com.** "Open in StackBlitz" sends a Vite project of four files, `index.html`, `src/main.ts`, `package.json` and `tsconfig.json`, reduced from the template `base` of `create-ecmact` to what one file needs, with the compiler options of that template, to `openProject` of `@stackblitz/sdk` or a form of our own (Q9). The project opens on stackblitz.com in a new tab; no WebContainer runs on the play origin. `ecmact` in `package.json` is `^<version>` of the root `package.json` at build time; while `main` is ahead of npm, a run in the playground can use an export that the exported project does not have yet (R4). Set aside: embedding (ruled out by the owner).
- **D177, the examples are the gallery's.** The playground lists the twelve demos of the registry and `estimate` (the default), with the same ids. Its build reads the sources, titles and groups from the site, so there is one copy of each example (D179 names the boundary). `?example=<id>` opens one; an old id from `answers` opens its demo too. `atlas` opens its teaser, because its routes belong to the site (section 4). Set aside: a second copy of the examples in the playground; fetching the sources from `ecmact.dev` at run time (a second origin, and a broken link when the site changes first).
- **D178, a guide opts a code block in.** A `CodeBlock` gets an optional `play` mark (the plan names the field and the builder). Only marked blocks get the link, and a test of the site checks each of them: it is a complete module, its only imports are from `ecmact`, and the TypeScript compiler of the repository finds no error in it against the declarations of the library with the options of the starter. Set aside: a link on every TypeScript block (most are fragments that would open broken); a separate list of runnable snippets (a second place to keep in step).
- **D179, the boundaries between the site and the playground.** The share format (encode, decode, the limits of S03 and S06) is one module of the workspace `packages/playground`; the site imports it when it builds the links of L01. The playground imports from the site only data: the sources of the demos as text, their ids, groups, old ids and titles in both languages, through one module of the site that holds no `create` and no library code, so the shell bundle does not carry the demos. The plan names the files and the aliases. Set aside: a shared third package (a workspace more for two small modules); copying the format into the site (two copies that can drift).

## 3. Terms

- **Playground**: the app at `play.ecmact.dev`. Russian name by Q1.
- **Shell**: the page of the playground that holds the editor, the toolbar and the console; origin `https://play.ecmact.dev`.
- **Preview frame**: the `iframe` that runs the code, `/preview.html`, origin opaque (`null`).
- **Bridge**: the inline script of `/preview.html` that receives the code, runs it and reports to the shell.
- **Run**: one transpile and one new preview frame. A run has an id; messages of another run are ignored.
- **Runtime**: the copy of `dist/index.js` and its declarations under `/runtime/<hash>/`.
- **Share link**: an address with `#code=v1.<data>`.
- **Draft**: the last code, kept by the shell in its own `localStorage`.
- **Example**: a demo of the registry or `estimate`, opened by `?example=<id>`.
- **Export**: "Open in StackBlitz".

## 4. Scope

In scope:

- The workspace `packages/playground` (shell, preview page, bridge, examples list, export, share format), its tests, its build, and its Worker configuration (`wrangler.jsonc`, `_headers`) following the pattern #285 sets.
- The links into it from the guides (marked code blocks) and from the frame of a demo (guides and gallery), in English and Russian, with their labels in `messages.ts`.
- A glossary entry for the playground in `CONTRIBUTING.md`, and the Russian wording that Q1 changes.

Out of scope:

- The move of the site to Cloudflare and the DNS of `ecmact.dev` (#285). The playground starts after #285 has set up Workers Builds.
- A link from the home page; the owner named the docs examples and the gallery. The home example is in the playground's menu as the default.
- More than one file per project in the playground (imports between files of the user); the export is the way to a project of many files.
- npm packages other than `ecmact` in the playground: there is no bundler and the importmap maps one name.
- Running `atlas` with its routes.
- A version picker of `ecmact`: the playground runs the build it was built with (Q4).
- Accounts, saved projects on a server, embedding the playground in other sites, analytics.
- The Claude Code plugin's use of the playground. The spec of #283 plans an MCP server and `llms.txt`; a later version of either can write share links, because the format of D174 is versioned and documented (7.3). Named here as a future consumer only.
- Any change to the API of the library.

## 5. User stories and requirements

Requirement ids: H hosting and security, E editor, P preview and run, S sharing, X examples and export, L links from the site, N quality. The stories are in order of delivery; F2 turns them into a plan. Where a requirement has no criterion of its own, the criterion that covers it names it in brackets. Criteria that need a real engine run as Q8 decides; until then "in the three engines" means Chromium, Firefox and WebKit through Playwright.

### US1. The playground is served and isolated

As the owner I want the playground on its own origin with a strict policy, so that code from a link can harm nothing.

- H01. `packages/playground` builds with `npm run build:all` into static files: `index.html` (the shell), `preview.html`, the bundles of Monaco and its workers, `/runtime/<hash>/index.js` and `types.json`, and `_headers`. Its Worker is assets-only, one `wrangler.jsonc` beside it, deployed by Workers Builds on a push to `main` as #285 sets up.
- H02. The shell answers with a Content Security Policy that allows scripts, workers and styles only from `https://play.ecmact.dev` (plus what Monaco needs, which the spike measures, for example `blob:` for workers), frames only `https://play.ecmact.dev/preview.html`, `connect-src https://play.ecmact.dev`, and `frame-ancestors 'none'`.
- H03. `/preview.html` answers with its own policy: `sandbox allow-scripts allow-forms` (Q7); `frame-ancestors https://play.ecmact.dev`; `script-src` with `https://play.ecmact.dev`, `blob:` and the hashes of its importmap and bridge; `style-src 'unsafe-inline' https://play.ecmact.dev` (the library injects `<style>` elements); `img-src`, `font-src` and `media-src` with `* data: blob:`; `connect-src *`, so user code may `fetch` public APIs.
- H04. `/runtime/*` answers with `Access-Control-Allow-Origin: *` and a long immutable cache; the preview page loads no other script than the runtime and the `blob:` of a run.
- H05. The shell frames the preview with the sandbox of H03 and a `title`.
- H06. The bridge runs code only when its origin is `null`, it is framed, the message comes from `parent`, and the run id is the one in its own address; it accepts one `run` message and sends one `ready`.
- H07. The bridge replaces `alert`, `confirm`, `prompt`, `print` and `open` with functions that write a warning to the console ("`alert` is not available in the playground") and return what a blocked call returns.
- H08. The shell renders every text from the frame, from the address and from `?example` as text, never as markup.
- H09. Share links decode to at most 1 MiB of text (the plan may tune the number); a larger one is refused as in S05.
- AC-01. In the three engines, a run of `localStorage.length`, `parent.document` and `top.location = 'https://example.com'` throws or is blocked and the console of the shell shows each failure; `document.cookie` throws or reads empty (WebKit reads empty, 2.2); the shell's draft in its `localStorage` is unchanged. [H05]
- AC-02 (edge). `/preview.html` opened at the top level, and framed by a page of another origin that posts a `run` message, runs nothing in the three engines (the code would write a marker that the test looks for). [H03, H06]
- AC-03. A unit test parses `_headers` and checks the policies of H02 to H04 line by line; the deployed headers are checked once with `curl -I` against the first deployment and recorded. [H01 to H04]
- AC-04 (edge). A run that calls `alert('x')` or `window.open('https://example.com')` shows the warning of H07 in the console and opens nothing. [H07]
- AC-05 (edge). `console.log('<img src=x onerror=alert(1)>')`, an error with the same text and `?example=<img src=x onerror=alert(1)>` show the characters as text; nothing runs in the shell. [H08]
- AC-06 (edge). A share link of 2 MiB of text is refused with the message of S05. [H09]

### US2. The editor knows ECMact

As a reader I want completion, hover and errors for `ecmact`, so that I write correct code without looking it up.

- E01. Monaco, bundled (D171), edits one TypeScript model `file:///main.ts`, with the compiler options of the starter template (2.1) except those that only make sense for a project (`noEmit`, `types`), plus `target` ES2022 and `lib` with `DOM`, so that what passes here passes `tsc` in the exported project.
- E02. The declarations of `/runtime/<hash>/types.json` are added as extra libraries before the first model opens, so `import { signal } from 'ecmact'` resolves (D175).
- E03. Errors show as underlines and as a count in the status bar, the number of the worker's diagnostics.
- E04. Light and dark follow `prefers-color-scheme`; the editor font is the monospace of the site.
- E05. Keys: `Ctrl/⌘ + Enter` runs; `Ctrl/⌘ + S` shares and does not open the browser's save dialog.
- E06. If the TypeScript worker does not start or dies, a message bar says that run and completion are off and offers a reload; no unhandled error.
- AC-07. Typing `signal(1).` offers `value` and `peek`; hovering `mount` shows its JSDoc from the build. [E01, E02]
- AC-08. `signal<number>('a')` shows one underline and the count "1 error"; fixing it shows "0 errors". [E03]
- AC-09. With the system in dark mode the editor is dark; `Ctrl/⌘ + S` writes the share link and no save dialog opens. [E04, E05]
- AC-10 (edge). If `types.json` cannot be loaded, the editor still opens and runs code and a message bar says completion is off; if the worker cannot start (blocked by a test), the bar of E06 shows. [E02, E06]

### US3. Code runs

As a reader I want to see the result of my change, so that I learn by trying.

- P01. A run asks the worker for the syntactic diagnostics of `main.ts`, then for its emit (D172), makes a new preview frame and sends it the JavaScript once the frame says it is ready.
- P02. A run starts on `Ctrl/⌘ + Enter` and on Run, and on a pause in typing if Q3 turns that on.
- P03. The frame has `<div id="app"></div>` and the importmap `{"imports": {"ecmact": "/runtime/<hash>/index.js"}}`, written into `preview.html` at build time.
- P04. The bridge forwards `console.log`, `info`, `warn` and `error`, `error` events and `unhandledrejection` to the shell with the run id. The shell accepts a message only when `event.source` is the current frame and the run id is the current one.
- P05. The console panel shows the messages of the current run, with a count and Clear. A value is shown as text (`String`, or JSON for plain objects and arrays) and cut at 2 000 characters; a run shows at most 500 messages, then one line "and n more" (the plan may tune both numbers).
- P06. A syntax error stops the run: the old preview stays, dimmed, with the message and the line.
- P07. A type error does not stop the run.
- P08. A runtime error names the line of `main.ts` where the browser gives one (the emit keeps the lines of the source, or the plan adds a source map).
- P09. Reset and a new run remove the old frame, which ends its timers and loops. An endless loop can be ended this way only where the frame runs apart from the shell (D194).
- P10. A run that uses `localStorage`, `sessionStorage`, `indexedDB` or cookies gets the browser's error; the console shows it.
- P11. If the runtime cannot be loaded in the frame (an old tab after a deployment, or a network error), the shell says "The playground was updated or is offline. Reload to run." instead of a list of module errors.
- AC-11. `?example=gels` shows the running demo once the page has loaded. [P01, P03]
- AC-12. Changing `'Usher'` to `'Ushers'` in `gels` and pressing `Ctrl/⌘ + Enter` shows the new text. [P02]
- AC-13. `console.log({ a: 1 })` shows `{"a":1}`; a loop of 1 000 `console.log` calls shows 500 lines and "and 500 more", and the shell stays responsive. [P04, P05]
- AC-14 (edge). `const x = ;` keeps the old preview, dimmed, with the message on line 1; `const n: number = 'a'; console.log(n)` runs and logs `a`. [P06, P07]
- AC-15 (edge). `throw new Error('x')` on line 3 shows `Error: x` and line 3; a message posted by the frame of an older run is not shown. [P04, P08]
- AC-16 (edge). `while (true) {}`, then Reset: where the frame is isolated (the full Chromium), the editor accepts typing within 5 s and the preview is empty. In Firefox, WebKit and the headless shell of Chromium the loop freezes the shell; the owner accepts this for version 1, because a draft and code from a link never run on their own (Q10, D194). [P09]
- AC-17 (edge). With `/runtime/<hash>/index.js` answering 404, a run shows the message of P11 and no other error. [P11]
- AC-18. The demo `fieldbook` runs and keeps its tally in memory; `localStorage.setItem('a', '1')` shows a `SecurityError` in the console. [P10]

### US4. A link carries the code

As a reader I want to send my code as a link, so that someone else sees it running.

- S01. Share encodes the code (D174), puts it in the address with `history.replaceState`, copies the address to the clipboard, and confirms with a short message; if the clipboard is refused, it shows the link in a field to copy by hand.
- S02. Opening an address reads, in order: `#code=v1.…`, then `?example=<id>`, then the draft, then the default example `estimate`. Whether code from `#code` runs before a click is Q10.
- S03. Share refuses a link longer than a limit the plan fixes (a fragment is not sent, so the server's limit does not apply; the limits of browsers and of the places where links are pasted are not verified, and the plan measures them) and offers the export instead.
- S04. Reset returns to the example the session started from, or to the default, after a confirmation, and clears the draft.
- S05. An address that cannot be read (unknown format version, bad base64url, failed inflate, more than H09, not UTF-8) opens the default example with a message bar; the address stays as it was, so the user can copy it into a report.
- S06. The draft (D174) is written on each pause in typing and before each run; the first edit after opening a link or an example drops `#code` and `?example` from the address.
- AC-19. The twelve sources and `estimate` survive encode and decode byte for byte (a unit test). [S01, 7.3]
- AC-20. A share link opened in a fresh browser profile shows the same code and runs it as Q10 decides. [S01, S02]
- AC-21 (edge). `#code=v2.abc`, `#code=v1.@@@` and a link cut in half each show the message bar and the default example, and nothing is thrown. [S05]
- AC-22 (edge). Code longer than the limit of S03 makes Share show the refusal and the export button; with the clipboard refused (a test stubs it), the link shows in a field. [S01, S03]
- AC-23 (edge). Open a share link, edit, reload: the edits are there and the address has no `#code`. Freeze a run, close the tab, open the playground again: the draft holds the code of that run. Reset asks before it clears the draft. [S04, S06]

### US5. The examples of the site are in the playground

As a reader of the gallery I want every example in the playground, so that I can change it.

- X01. The examples menu lists `estimate` and the twelve demos by group, with their titles in the language of the shell (Q5).
- X02. Opening an example puts its source in the editor and mounts it as Q2 decides; `estimate` opens as it is, because it mounts itself.
- X03. `?example=` with an unknown id shows "There is no example <id>" and the menu; an old id from `answers` opens the demo that answers for it.
- X04. The sources come from the site at build time (D177, D179).
- AC-24. Each of the thirteen examples, opened in a real frame in the three engines, puts a node in `#app` and logs no error. [X02, X04]
- AC-25. The menu has thirteen entries in four groups plus the default, titled in English with `lang=en` and in Russian with `lang=ru`. [X01]
- AC-26 (edge). `?example=counter` (an old id) opens `exposure`; `?example=nope` shows the message and the menu. [X03]

### US6. Out to a full project

As a reader I want to take my code to a real project, so that I can keep working with npm and Vite.

- X05. "Open in StackBlitz" exports the current code as `src/main.ts` of a Vite project (D176): `index.html` with `<div id="app">`, `package.json` with `ecmact`, `vite` and `typescript` and the scripts `dev`, `build` (`tsc && vite build`) and `preview`, `tsconfig.json` with the options of the template, the title of the example or "ECMact playground", and a description.
- X06. The export opens a new tab and leaves the playground as it was; beside it, "Copy code" always copies the code, because the shell cannot see whether the new tab was blocked.
- AC-27. A unit test with a spy on the export function checks the four files, the title, the template `node` and `"ecmact": "^<version>"` taken from the root `package.json` of the build. [X05]
- AC-28. The exported project of `gels` runs `npm run dev` and `npm run build` on StackBlitz without an error (by hand, once per release of the playground, recorded). [X05, X06]
- AC-29 (edge). With `window.open` blocked by the browser, the export does not throw and "Copy code" still works. [X06]

### US7. A way in from the site

As a reader of a guide I want to open an example in the playground with one click.

- L01. A code block marked `play` (D178) shows a link "Open in playground" beside Copy, to `https://play.ecmact.dev/?lang=<locale>#code=v1.<data>` of its own text, computed when the site is built.
- L02. The frame of a demo shows the same link to `https://play.ecmact.dev/?example=<id>&lang=<locale>`, in the guides and in the gallery.
- L03. The links open a new tab (`target="_blank"`, `rel="noopener"`) and carry the language of the page.
- L04. Both labels are in `messages.ts` in English and Russian; the Russian name follows Q1, and the glossary of `CONTRIBUTING.md` gets the entry.
- L05. A test of the site checks every marked block (D178).
- AC-30. At least one block of `getting-started` is marked, and a test of the site finds its link with the `lang` of each page and a fragment that decodes to the block's code. [L01, L03]
- AC-31. A test of the demo frame finds the link with `?example=<id>&lang=<locale>`, `target="_blank"` and `rel="noopener"` for each demo of the registry, in both languages. [L02, L03]
- AC-32. The type `Messages` makes a missing label a compile error; the glossary row exists. [L04]
- AC-33 (edge). A block marked `play` that imports `./app`, or has a type error, fails the test of L05 with the name of the page and the block. [L05]

### US8. Quality of the workspace

As the maintainer I want the playground held to the rules of the repository, so that it stays as reliable as the site.

- N01. `packages/playground` follows the rules of the repository: aliases, JSDoc, named arrow exports, a test per source file, 100% coverage, the gate of `AGENTS.md`. Tests that need a real engine run as Q8 decides.
- N02. A script records the size of the shell without Monaco, of Monaco and its workers, and of the first load, in the record of the story; the plan sets the budgets from these numbers and from 2.2.
- N03. Keyboard: every control of the toolbar is reachable and named; the split and the tabs of the narrow layout work with the keyboard; the preview frame has a title.
- N04. The shell is in English and Russian (Q5), with the writing rules of the site; its labels are typed like `Messages`, so a missing translation does not compile.
- AC-34. Lint, format, typecheck and the tests of the workspace pass in the gate; the size record exists. [N01, N02]
- AC-35. axe finds no error on the shell's own controls (Monaco's own DOM excluded, its findings listed); every toolbar control is reached by Tab in order. [N03]
- AC-36 (edge). A label added in English only fails the typecheck. [N04]

## 6. Wireframes

In [playground.html](../sessions/20122026-Playground/playground.html):

- D-A architecture, D-B one run, D-C sharing and the entry points.
- W1 desktop: toolbar (examples, Run, Share, Reset, Open in StackBlitz, version, Docs, language), editor left, preview right, console under the preview.
- W2 narrow: tabs Code and Result, the toolbar folded into a menu.
- W3 the entry points: the link on a code block beside Copy, and on the frame of a demo beside Guide.
- A table of the error and edge states.

## 7. Data and interfaces

### 7.1 Addresses

| Address                                  | Meaning                                                                                            |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `https://play.ecmact.dev/`               | the draft, or the default example                                                                  |
| `/?example=<id>`                         | an example of D177; an old id from `answers` works                                                 |
| `/#code=v1.<data>`                       | shared code, D174; wins over `example`                                                             |
| `?lang=en` or `?lang=ru`                 | the language of the shell (Q5), a query parameter in every case, for example `/?lang=ru#code=v1.…` |
| `/preview.html?run=<id>`                 | the preview page, only inside the frame (H03)                                                      |
| `/runtime/<hash>/index.js`, `types.json` | the runtime and the declarations, D175                                                             |

### 7.2 Messages between the shell and the frame

| Direction     | Message                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| frame → shell | `{ type: 'ready', run }` once, when the bridge is loaded                                                                 |
| shell → frame | `{ type: 'run', run, js }` once                                                                                          |
| frame → shell | `{ type: 'console', run, level, text }`, `{ type: 'error', run, text, line? }`, `{ type: 'runtime-missing', run }` (P11) |

The shell posts with `targetOrigin` `'*'`, because the frame's origin is `null`, and checks `event.source`, not `event.origin`. The bridge checks H06.

### 7.3 The share format

`v1.` followed by base64url (no padding) of `deflate-raw` of the UTF-8 code, at most 1 MiB once inflated (H09). Decoding refuses anything else. The format is documented in the README of the workspace, so that other tools (the plugin of #283) can write links.

## 8. Risks

- R1. Size. Monaco with its TypeScript worker is large: about 1.2 MB gzip on the main thread and 1.55 MB for the TypeScript worker in the `min` build (2.2). The site links into the playground and never loads it, so the guides stay as fast as today. N02 records the size; the plan may delay the worker until the editor is idle.
- R2. An endless loop in the frame freezes the shell in Firefox, WebKit and the headless shell of Chromium (measured in US0.1; the likely reason, the frame running in the process of the shell, is not verified). No guard can run on a frozen thread; a guard would have to change the emitted code (Q3). Accepted for version 1 (D194).
- R3. Monaco 0.58.0 carries TypeScript 5.9.3, older than the `~6.0.3` that writes the declarations (2.2). A declaration that the editor's compiler cannot read breaks completion. The plan adds a test that loads `types.json` into the TypeScript of Monaco and expects no error.
- R4. The guides describe the API of `main`, which can be ahead of npm (the 3.2 work today). The playground runs `main`; the export names the version of `package.json`. Code that uses an unreleased export runs in the playground and fails in StackBlitz until the release; the shell shows the version and the commit (D175, Q4).
- R5. Monaco on touch screens was not checked (not verified); Q6.
- R6. The playground depends on #285 for its host. Until #285 is merged, the plan can build and test it, not deploy it, and AC-03's deployed check waits.
- R7. A share link can carry hostile code. The defences are the opaque frame (H03, H05, H06), the bridge's checks, text-only rendering (H08) and the size cap (H09). The shell never runs code outside the frame.
- R8. Phishing inside the frame: hostile code can draw a form in the preview under the address `play.ecmact.dev`, send what is typed with `fetch` (`connect-src *`), or navigate the frame to another site. The frame cannot reach the shell or the top window. The preview is labelled as the output of the code in the editor; whether code from a link runs before a click is Q10.

## 9. To decide

Answered on 20 December 2026 (D180): every question takes its recommendation. Q7 is (a), `allow-forms`; Q8 is (a), a browser project of `packages/playground` with its own closed list, an exception to D145 and D158 for this package only. The options stay below as the record of what was set aside.

- **Q1. The Russian name of the playground.** "Песочница" is used today for the `sandbox` attribute (three descriptions of widgets in `messages.ts`) and in its security sense in two guides (`ru/widgets.ts:60`, `ru/security.ts:21`), and E08 of `CONTRIBUTING.md` wants one name per thing. (a) "песочница" for the playground; the three descriptions name the attribute by its code ("во фрейме с `sandbox`") and the two guides say "изоляция" for the security sense; (b) "площадка"; (c) "Playground" as a proper name in English in both languages; (d) "плейграунд". Recommendation: (a). Russian developers call such a tool "песочница" (the Russian pages of other projects name theirs so); the attribute is clearer by its code, and "изоляция" is the plain word for the security sense. The five sentences change in the story of L04.
- **Q2. How an example is mounted.** A demo exports `create()` and mounts nothing. (a) The editor shows the source of the demo followed by two lines under a comment, `import { mount } from 'ecmact';` and `mount('#app', create());`; one file, which the share format and the export already handle; (b) two files, the demo and a `main.ts` that imports it, which needs several files in the importmap, the share format and the editor; (c) change the demos to mount themselves, which changes the site. Recommendation: (a).
- **Q3. When a run starts, and the endless loop.** No guard can stop a loop once the shell's thread is frozen (R2). (a) Runs on `Ctrl/⌘ + Enter` and Run; a switch "Run as I type" (after a pause of 600 ms) is off by default and remembered; no loop guard; (b) run as I type on by default, with a loop guard that changes every loop of the emitted code to check a time budget (needs a transform of the emitted JavaScript, which Monaco's worker does not offer; a custom worker is not verified); (c) run as I type on by default, no guard. Recommendation: (a). Half-typed loops (`while (i < 10) {`) do not run by surprise, and it needs no transform; AC-16 still proves that Reset recovers.
- **Q4. Which `ecmact` runs, and which the export names.** (a) The playground runs the build of its own commit (D175) and shows "ecmact <version> · <commit>"; the export names `^<version>` of `package.json`; (b) the playground runs the last release from npm, so playground and export agree, but the guides can show an API that does not run and the build needs the network; (c) a picker of both. Recommendation: (a), because the playground is the companion of the guides; the gap of R4 closes at each release.
- **Q5. The language of the shell.** (a) English and Russian, chosen by `lang` in the address (the site's links pass the language of the page), then by the browser's language, then English, with a switch in the toolbar; (b) English only. Recommendation: (a), because the site is bilingual by rule and half of its pages would open an English tool.
- **Q6. Phones.** (a) Monaco on every screen, with W2; (b) on touch screens a plain text area without completion, with the same run, share and export. Recommendation: (a) for version 1, with R5 recorded; (b) later if the owner sees it fail on a phone.
- **Q7. `allow-forms` in the sandbox.** Without it a form in the frame is never submitted, so its `submit` handler never runs; three demos handle `submit` (`customs`, `fieldbook`, `setlist`). It does not change the origin, and it eases phishing in the frame only a little, because `fetch` can send what is typed anyway (R8). (a) `sandbox="allow-scripts allow-forms"`; (b) `allow-scripts` only, as the owner said, and the three demos lose their submit in the playground; (c) `allow-scripts` only, and the three demos listen to `click` and `keydown` instead, which changes the site. Recommendation: (a).
- **Q8. Where the tests that need a real engine run.** AC-01, AC-02, AC-04, AC-16 and AC-24 need a real browser and the production headers; D145 and D158 keep such checks outside the gate for the widget set, and `AGENTS.md` gives a new browser-only area to the owner. (a) A browser project of the workspace `packages/playground` with its own closed list, run in the three engines by `browsers.yml` against a local static server that applies `_headers` (the plan picks the server; whether `wrangler dev` applies `_headers` is not verified); (b) scripts of the session, as D145, outside the gate; (c) (b) now, (a) once the owner answers Q15. Recommendation: (a). The isolation of untrusted code is exactly what must not break unseen, and the project touches only the new workspace, not the site's tests.
- **Q9. The StackBlitz SDK as a dependency.** `AGENTS.md` keeps a new runtime dependency for the owner; Monaco is his choice, the SDK is not. (a) `@stackblitz/sdk` 1.11.1, MIT, about 3 kB gzip, kept up by StackBlitz; (b) a form of our own, about 20 lines, that posts the same fields to `https://stackblitz.com/run` as the SDK does (2.2), with no dependency but against an endpoint that StackBlitz does not document. Recommendation: (a).
- **Q10. Does code from a link run before a click?** The frame is isolated (R7), but a link can draw a convincing form (R8). (a) Code from `#code` runs at once, like an example; (b) code from `#code` shows in the editor, and the preview shows "Run the code of this link" with a button; examples from `?example` run at once, because they come from the build. Links from the guides carry `#code` too and also wait for the click, since the shell cannot tell them from a forged one. Recommendation: (b), one click for a safer default.

## 10. Sources

- Monaco: https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/CHANGELOG.md, https://cdn.jsdelivr.net/npm/monaco-editor@0.58.0/monaco.d.ts, https://github.com/microsoft/monaco-editor/blob/main/docs/integrate-esm.md, the npm registry (`npm view monaco-editor`).
- Compilers: the npm registry (`typescript`, `esbuild-wasm`, `sucrase`, `@babel/standalone`), https://bundlephobia.com, https://esbuild.github.io/api/, https://github.com/alangpierce/sucrase, https://github.com/nodejs/node/blob/main/doc/api/typescript.md.
- StackBlitz: https://developer.stackblitz.com/platform/api/javascript-sdk, https://developer.stackblitz.com/platform/api/javascript-sdk-options, `@stackblitz/sdk@1.11.1/bundles/sdk.m.js`, https://webcontainers.io/enterprise.
- Frames and platform: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe, https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap, https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream, https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment.
- Cloudflare: https://developers.cloudflare.com/workers/static-assets/headers/, https://developers.cloudflare.com/workers/platform/limits/, https://developers.cloudflare.com/fundamentals/reference/connection-limits/, https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-414.
- The trials in three engines of 20 December 2026 ran from a scratch folder of the session and are not committed; their results are in 2.2.
