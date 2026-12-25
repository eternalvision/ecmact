# Plan: ECMact dev tools, layer 1: the dev overlay

- Version: 1.1 (24 December 2026)
- Changed on 25 December 2026: the lowest Vite is 8.3.7 (D244), the limit of the classic script is 5 kB gzip (D245); the specification is 1.2.1
- State: approved by the owner on 24 December 2026 (D234), with the recommendation of Q-A, Q-B and Q-C
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`). The spike of section 3 ran on Opus 5.6. No code is written in this phase
- Specification: [2026-12-23-dev-overlay-spec.md](2026-12-23-dev-overlay-spec.md), version 1.2, approved by the owner on 24 December 2026 (D233)
- Tracker: GitHub Issues of `eternalvision/ecmact`, issue [#289](https://github.com/eternalvision/ecmact/issues/289). The story issues #361 to #389 were created on 24 December 2026 (section 9), milestone "Dev tools"
- Materials: the boards in [docs/sessions/20122026-DevOverlay/canvas/](../sessions/20122026-DevOverlay/canvas/), the diagrams and wireframes in [docs/sessions/23122026-DevOverlaySpec/overlay.html](../sessions/23122026-DevOverlaySpec/overlay.html). Records and captures of the stories go to a new folder `docs/sessions/24122026-DevOverlay/`
- Review: version 1.0 by `sdd-reviewer` on Opus 5.6, nineteen findings; version 1.1 again, fourteen; all worked in (section 13)

The specification says why, this plan says how, in which order and how each step is verified. The requirement ids (K01 ... N07), the criteria AC-01 to AC-75, the decisions DO1 to DO21, the departures B1 to B26, the risks R1 to R17 and the answers Q1 to Q7 are the specification's. This plan adds the decisions PO1 to PO22 (section 4, no D number), the checks PC-01 and PC-02 (section 2) and the questions Q-A to Q-C (section 10). Its story ids (US0.1 ... US5.2) are not the story numbers of the specification.

## 1. Order of delivery

Six phases, twenty-nine stories, two tracks. Track A changes the library (`src/`, `tests/`, the root scripts). Track B builds the new workspace `packages/devtools`. A story is one issue, one branch from `main`, one session and one pull request with a title only.

Phases (section 6): P0 the ground of the tools package, P1 the hook, P2 the tools of release 1, P3 the switch-on, the first releases, the guide and the starters, P4 release 2, P5 release 3.

Each line reads "what must be merged -> the story"; a chain continues to the right.

```
plan approved -> US0.1 workspace, plugin -> US0.2 browser project, fixtures
US0.1 -> US0.3 transform
US0.1 -> US0.4 frame
plan approved, Q-A answered -> US1.1 flag, build, types -> US1.2 attach, signals -> US1.3 components, inspect -> US1.4 errors, stores, resources, requests
US1.3 -> US1.5 routers
US0.1, US1.1 -> US2.1 agent
US2.1, US0.2, US0.3, US1.2 -> US2.2 indicator -> US2.3 panel: open, tabs, state -> US2.4 panel: sheet, theme, policy
US2.4, US0.4, US1.4 -> US2.5 Errors -> US2.6 failure screen
US2.6, US1.5 -> US2.7 Components -> US2.8 picker -> US2.9 Signals
US2.9, tag v3.2.0 (owner) -> US3.1 switch on -> US3.2 closing of release 1 -> US3.3 prepare 3.3.0 -> tag v3.3.0 (owner)
US3.2, 3.3.0 on npm -> US3.4 workflow, 0.1.0 -> first publication (owner) -> US3.6 starters -> tag create-ecmact-v0.7.0 (owner)
US3.3 -> US3.5 guide
US3.4 -> US4.1 Store -> US4.2 Router
US4.2, US3.5, US3.6 -> US4.3 closing, 0.2.0 -> US5.1 Network -> US5.2 closing, 0.3.0
```

- **The hook merges before 3.2.0 and stays off (PO1), if the owner says yes to Q-A.** `ecmact` 3.2.0 is not released (#174 is open, the root version is 3.1.2), and Q3 puts the hook into 3.3.0. US1.1 to US1.5 merge at once; the `development` condition, the development files inside `dist` and the type exports stay off until US3.1. Each hook story proves for its own part that the two production files are unchanged.
- **The switch-on is late on purpose (PO22).** Until US3.1 `main` can still give a clean 3.2.x patch. US3.1 comes right before the closing of release 1, which then tests the packed commit as it is.
- **Track B waits for track A in three places only:** the agent needs the types (US1.1), the indicator an attached copy (US1.2), Errors and Components the records (US1.4, US1.5).
- **Critical path:** US0.1 and US1.1, then US2.1 to US2.9, US3.1, US3.2, US3.3, US3.4, US3.6, US4.3, US5.1, US5.2. Its outside gates are the answer to Q-A, the tags `v3.2.0` and `v3.3.0` and the first publication of `ecmact-devtools`.
- **Reviews by `sdd-reviewer` (Opus)** are named in each story: after every story that changes the library, reads or rewrites files, keeps or shows an error, or releases; and of each release as a whole in US3.2, US4.3 and US5.2.

## 2. Common rules for every story

- Branch `feature/<issue number>-<slug>` from `main`, no worktree. Commits: one-line Conventional Commits in English, lowercase, a hyphen instead of a dash, no body, no attribution.
- The gate before a commit is the one of `AGENTS.md` (`npm run lint && npm run format:check && npm run typecheck && npm test`, Node 22). From US0.2 on `npm test` includes the browser project of the workspace through the root engine scripts (PO8). A story names what it adds.
- **Track A, additional gate.** `npm run build:all && npm run test:hook`, then `node scripts/check-hook.ts --base <merge base>` (PO6): `dist/index.js` and `dist/index.cjs` equal those of the merge base byte for byte and every row of `npm run size` is equal; the output goes into the record. Before US3.1, `npm run build && npm run llm` must leave `llm/` unchanged.
- **Limits no story crosses.** The members of section 7.2 of the specification are final. No runtime dependency in the library. `ecmact-devtools` has no dependency besides its peers. Nothing documented of 3.x changes. No tag, no publish and no step on npmjs.com by a session. The copy of the boards is binding, with B1 to B26 and the copy of 6.3.
- Conventions: imports through aliases only (`@dev/*` and `@dev-tests/*` in the workspace; `@em/*` there for type-only imports of the hook's types; `ecmact` points at `src/index.ts` of the root, as in the site); named arrow exports; a JSDoc block on every function, interface and member in `src`; every `src/**/x.ts` has `tests/**/x.test.ts`; coverage 100%.
- **Tests first.** A story writes the tests of its criteria before the code; "Tests first" names the failing test it starts from. A test that fails in one engine because of a defect follows the rule of `AGENTS.md`, never a skip.
- **Checks of this plan that are not criteria of the specification:**
  - PC-01. Every module of `src`, imported alone as the first module of a fresh graph under the switched flag, loads, and from US1.2 on its copy attaches (the import order of PO2).
  - PC-02. A development copy names the version of the root `package.json`, and the development file holds no other field of it.
- A number in a record names the script, the engine, the system, the Node version and the commit. Records go to `docs/sessions/24122026-DevOverlay/measure/<story>-record.md`, captures beside the board in both themes to `captures/<story>/`.
- The guide exists in English and Russian block for block. After a change of the guide or of `src`: `npm run build && npm run llm`, commit `llm/`; a conflict there is never solved by hand.
- Models: implementation `sdd-implementer` (`claude-sonnet-5-6`), review `sdd-reviewer` (`claude-opus-5-6`). After two failed attempts a task goes one tier up.
- A deviation from this plan is recorded in `docs/decisions.md` with the next free number of `main` and reported. The implementer stops when the plan does not cover a new dependency, a data shape, a member or type name of the hook, a scope change or a contradiction in the specification. At the end of a phase: `docs/handoff-dev-overlay.md` and the Obsidian folder.

## 3. Measurements

**The spike** (24 December 2026, Opus 5.6, a scratch folder, not committed; Node 22.21.1, macOS, Playwright 1.65.2, Vite 8.3.6, 8.4.2 and 8.4.6, the repository at `288c93b`).

- Measured, the builds: a statement `if (dev) tap?.x?.()` folds away completely. The development files are 92 129 and 92 870 bytes with a partial hook; the package with them and their maps is 615 605 bytes packed and 2 304 087 unpacked (today 385 574 and 1 421 809), 694 378 bytes of the growth are maps.
- Measured, the tests: the dom tests a second time under a tap (project `dom-dev`) pass unchanged, and the two projects merge to 100% coverage; 4.9 s become 9.5 s.
- Measured, the condition: `vite build`, also with `--mode development`, takes production and leaves no trace of the plugin; the dev server pre-bundles one copy, shared with a component library; Vitest takes the development file; Node, esbuild 0.28.2 and webpack take production by default.
- Measured, the transform: `parseAst` of `vite` with insertions only (`__em_mark__(signal(0),"count",7,22)`, one hoisted helper after the last line): 28 creation forms right, 580 of 580 tokens map to their own place, 0.3 to 0.5 ms a file.
- Measured, `frame`: the right line on the three Vite versions, base `/` and `/app/`, three engines, for erased types, an enum, an await, a dynamic import, a linked package and a dependency; the column differs by engine. 404 for `/etc/passwd`, `/../../package.json`, `/@fs/etc/passwd`, `/package.json` and a file never served.
- Measured, the strict policy `default-src 'self'; require-trusted-types-for 'script'`: the classic script runs and constructed stylesheets work in three engines.
- Failed: `NODE_ENV=development vite build` takes the development file (R2). The plugin without a guard marks files under Vitest. WebKit drops the query from stack addresses. A frame of an older module version maps wrongly after a hot update. `transformIndexHtml` with order `pre` doubles `base`. An inline module script cannot be mapped. A `<style>` element in the shadow root is refused by the strict policy. Each has its answer in PO9 to PO11, in US0.1 (the guard for Vitest) or in the guide (US3.1).
- Not tried: the shortcut on real systems, macOS dead keys, touch, a modal `<dialog>`, the nonce of Vite on injected tags, Rollup, Parcel, server-side dev runs, Windows paths, the bundled dev mode of Vite, N02 and N03 with the real agent.

**After the review** (the coordinating session and the reviewer, 24 December 2026, the same machine):

- One swapped module in the form of PO2: `dist/index.js` and `dist/index.cjs` are byte-identical to `main`, production holds no `__ECMACT`, all seven size rows are equal. Each of the 57 modules of `src` imported alone under the switched flag loads and works. The development ES and CJS files attach and report `signal`, `change`, `change` for one application signal, one write and one store creation, so a store's own signals make no `signal` record. The copy's version reads 3.1.2 and nothing else of `package.json` is bundled. The type check passes with a `tsconfig` alias for `package.json`.
- The library's tests over exactly that form, the flag off and on: happy-dom 1155 passed and 3 skipped, Chromium and Firefox 1275 passed and 7 skipped each. WebKit hung on that machine in both states; with an earlier form it passed once with the flag off (1275), so the cause is not known and CI decides.
- `vi.mock` of the swapped module covers the development branches in the Chromium coverage run (tried with the older two-module form). Vite 8.4.2 beside `npm:vite@8.3.6` installs and loads. `npm install` with a workspace whose peer is `ecmact` puts the registry's `ecmact` into `node_modules/ecmact`.

The byte identity is measured for the flag and a partial hook. For the complete hook it is the gate of each hook story, not yet a fact.

## 4. Decisions of this plan

Choices inside the approved specification, each with what was set aside. The owner may reverse any of them. New file names are proposals; the implementer may adjust a name and reports it.

- PO1. **The hook merges into `main` before 3.2.0 and stays off**, assumed until Q-A is answered. Until US3.1: no `development` condition in `exports`; the development build goes to `.dev-dist/` (ignored), which `npm run build` does not write and `files` does not list; `src/index.ts` exports no type of the hook, so the API index, the guides and `llm/` hold nothing of it. What does reach the package of 3.2.0 is named in Q-A. Set aside: waiting for the tag; an integration branch.
- PO2. **One swapped module (DO19 as written).** `src/devtools/flag.ts` re-exports the public pair as `ownSignal` and `ownComputed` and says `dev = false` and `version = ''`. The development build aliases it to `src/devtools/flagOn.ts`: the silent pair of `signals.ts` under the same two names, `dev = true`, and `version` re-exported from the root `package.json` through an alias. `src/devtools/hook.ts` has `export const tap = /* @__PURE__ */ readHook();` and never reads `dev` at its top level, because flag, signals and hook import each other in a circle and a graph entered through the flag would read it too early (a copy that silently does not attach; PC-01 guards it). Every use stands behind `if (dev)`, so production drops it; `version` is handed out through a getter for the same reason. The nine files with a signal of the library's own import the own pair from the flag. Set aside: two swapped modules (flag and own pair), the form of 1.0; it stays the fallback if an engine fails on the circle, and would then go to the owner because DO19 names one module.
- PO3. **The development build.** The same `vite.config.ts` under a switch: the alias of PO2, no declarations, the output `.dev-dist/` until US3.1 and `dist/dev/` after, where `npm run build` becomes the production build followed by `npm run build:dev`. The development files keep their maps (K01); the cost is in section 3. Set aside: no maps (694 378 bytes less unpacked), because K01 is approved with them and they let a developer step into the library.
- PO4. **Tests and coverage of the hook.** `vite.config.ts` gets a project `dom-dev`: the dom tests under the alias of PO2, from US1.2 on with a setup file `tests/devTap.ts` that installs a tap (AC-07). `npm run test:dom` runs `dom` and `dom-dev` in one coverage run. The hook's test files replace the flag module with `flagOn` through `vi.mock`, so they cover the development branches in every engine and `test:chromium` keeps its threshold with one run. `hook.ts` exports the function that reads the global, so a test can read it again (D29). Set aside: a second chromium instance (the fallback); `v8 ignore` or a lower threshold (the owner's).
- PO5. **Where the hook lives.** `src/devtools/hook.ts` is the only file of `src` with the name of the global. The types of 7.1 to 7.3 are `src/types/devtools.ts` with `tests/types/devtools.test.ts`, beside the library's other types (outside coverage, under the `test:consumer` rule of `AGENTS.md`), complete in US1.1 and not exported before US3.1. US3.1 exports exactly four names, `DevtoolsHook`, `DevtoolsCopy`, `DevtoolsTap` and `DevtoolsInspect`; the info objects stay inline types of the members. Set aside: a named type per info object (a dozen public names for good); the types in US0.1 (a workspace story would change `src` and wait for Q-A).
- PO6. **Checks of the hook as scripts.** `npm run test:hook` builds the development file and runs `scripts/check-hook.ts` (a step of `check` in `ci.yml`): AC-04. With `--base <ref>` it also builds that ref outside the repository (`git archive`, no worktree) and fails unless the two production files and every size row are equal (AC-05, the rows `main` has at the merge base); sessions run this part. `scripts/bench-hook.mjs` (`npm run bench:hook`) is the benchmark of 2.3 (AC-59). The rule that no file of `src` outside the signals module calls a public factory is a part of `scripts/check-tests.ts`. Set aside: the byte comparison in CI, which a later feature breaks on purpose.
- PO7. **The workspace layout.** `packages/devtools/`: `src/index.ts` (`devtools`, `DevtoolsPluginOptions`), `src/plugin/` (`options`, `plugin`, `transform`, `frame`, `sourceMap`), `src/agent/` (`main` the classic script, `install`, `copies`, `errors`, `components`, `signals`, `stores`, `routers`, `resources`, `requests`), `src/shared/` (`messages`, `mask`, `text`, `shortcut`, `storage`), `src/ui/` (`main` the module script, `host`, `indicator`, `menu`, `theme`, `failure`), `src/panel/` (`main`, `shell`, `sheet`, `fonts`, `outline`, `picker`, `tabs/<name>`), `scripts/{size,check-build}.mjs`, `fixtures/`, `tests/`. `private` until US3.4; peer `vite` `^8.3.7` (D244); the peer `ecmact` `^3.3.0` is written in US3.4. Set aside: one file per requirement group.
- PO8. **The browser project and its closed list.** A second Vitest project in Node that drives each engine with the repository's `playwright`, after PG4, with `fileParallelism: false`: one dev server and one fixture copy per engine job, files one after another, because tests save files into the fixture and wait for the reload. The root scripts `test:chromium`, `test:firefox` and `test:webkit` each end with the workspace's script, so `browsers.yml` and the ruleset do not change. The files of `packages/devtools/tests/browser/` are exactly: `setup.ts`, `page.ts`, `plugin.test.ts`, `indicator.test.ts`, `panel.test.ts`, `errors.test.ts`, `failure.test.ts`, `components.test.ts`, `signals.test.ts`, `store.test.ts`, `router.test.ts`, `network.test.ts`, `access.test.ts`, `floor.test.ts`. US0.2 writes the whole list into `scripts/check-tests.ts` as `devtoolsBrowser`; the check fails on any other file there. The owner approves the list with this plan (Q5). Set aside: Vitest browser mode (the overlay needs a top-level page of a real dev server); a server and a fixture copy per test file (the first remedy if R-P2 bites); a new job in `browsers.yml` (a new required check).
- PO9. **What the fixtures run on.** The global setup builds the root itself (`npm run build` with `NODE_ENV=production`, and `npm run build:dev` when that script exists), because `browsers.yml` builds nothing and a clean runner has neither folder; it then packs the root (`npm pack`) and unpacks it into `.test-fixture/node_modules/ecmact`, so the app and its pre-bundled component library share one copy. While the root has `build:dev` and no `development` condition (US1.1 to US3.1), the setup copies `.dev-dist/` into the unpacked package as `dist/dev/` and writes the condition into the unpacked manifest; after US3.1 it uses the package as it is. The setup decides by reading the root `package.json`, so no hook story changes the workspace. The old library of AC-17, AC-69 and AC-70 is a development-only alias dependency `ecmact-3-1-2` (`npm:ecmact@3.1.2`). The lower end of the peer range is `vite-8-3-7` (`npm:vite@8.3.7`): `floor.test.ts` repeats a smoke on it (the indicator, one mark, one mapped frame, a build without a trace). The plugin injects its tags with order `post` and writes `base` itself. Set aside: an alias to `.dev-dist` (a second copy for the pre-bundled library, and no such folder at US0.2); 3.1.2 fetched at test time; the root on Vite 8.3.7.
- PO10. **The transform and `frame`.** The transform is the wrap of section 3 with an exact map, `enforce: 'pre'`, project files only, off under Vitest. A mark arrives at `mark`, an extra member of the object on the global, which 7.1 allows; the agent keeps a mark only for an object a copy told it of. `frame` answers only for a module the dev server served and `isFileServingAllowed` lets it serve, refuses a stale version by `t` against `lastHMRTimestamp` and an inline script, and looks a module up by file when the address has no query; the page restores a missing query from Resource Timing. Mapping runs when the developer opens Errors or the failure screen shows, never earlier (P10). The map reader is the workspace's own file (DO15). Set aside: places read from a stack per creation; the playground's reader (private workspace, lines only).
- PO11. **The interface.** Three bundled files under the path of the host services: the classic script (the agent), the module script (host element, indicator, failure screen) and the panel, loaded when it first opens. Constructed stylesheets only. The two Latin fonts and `OFL.txt` are copied from `packages/site/public/fonts/` by the build. Set aside: a `<style>` element (refused by the strict policy); a second copy of the fonts.
- PO12. **The overlay's copy of ECMact is built from `src`** by the alias the site uses, with the flag as it is, so it is a production copy and cannot attach (DO4). Set aside: the published 3.x.
- PO13. **"Hide until restart" (Q7).** The plugin gives each start of the dev server an id; `hidden` in `localStorage` (7.5) holds it, and the indicator is hidden while they are equal. Set aside: `sessionStorage` (lost in a new tab).
- PO14. **The budgets of N04.** The workspace's `size` script prints the four numbers from US0.2 on; the story that builds a part records its number. US3.2 fixes each budget at the measured number plus 10%, never above N04 (5, 15 and 30 kB gzip; D245), and the script fails on a breach from then on. A story that adds a tab after that (US4.1, US4.2, US5.1) raises the panel's budget in its own pull request, inside the 30 kB, or the required check would stop it; US4.3 and US5.2 set it again at measured plus 10%. A number above a limit of N04 stops the story and goes to the owner. Set aside: budgets from estimates.
- PO15. **The checks of a build.** `npm run test:build --workspace packages/devtools` (`scripts/check-build.mjs`, a step of `check` in `ci.yml`): `vite build` of the fixture with and without the plugin, also with `--mode development`, equal sizes and no trace (the mark helper included), `vite preview` without the overlay (AC-11), and the fixture's own Vitest run (AC-12). Set aside: the same inside the browser project, three times per run.
- PO16. **One guide page in two steps.** `devtools` in `packages/site/src/content/docs/` and `ru/`: US3.1 creates it with the reference of the hook, because the API rows of the four types need a page; US3.5 adds the tools, US4.3 and US5.2 their tabs. Set aside: two pages; the reference inside `tooling`.
- PO17. **Versions and the release.** `ecmact-devtools` 0.1.0, 0.2.0, 0.3.0. `.github/workflows/release-devtools.yml` on a tag `ecmact-devtools-v*`, after `release-create.yml` with its guard "already on npm", and it waits for `browsers.yml`. `v*` matches neither of the other two patterns. Set aside: 1.0.0 at once.
- PO18. **The starters.** The scaffolder fills `{{devtoolsVersion}}` from the version of the workspace when it is built, as it fills `{{ecmactVersion}}`. A caret range of a 0.x version stops at the next minor (`^0.1.0` excludes 0.2.0), so each tools release is followed by a release of `create-ecmact`: 0.7.0 with 0.1.0 (US3.6), 0.7.1 with 0.2.0 (US4.3), 0.7.2 with 0.3.0 (US5.2), always after the tools are on npm. `scripts/check-template.mjs` and `scripts/build-worker.mjs` pack both packages and install both tarballs. Set aside: a range `>=0.1.0 <1` (a starter would install versions nobody tested with it); the tools from npm in the Worker build.
- PO19. **What the panel is tested on.** The fixture keeps the three components of the starter at `288c93b` (`App`, `Logo`, `Counter`, `count` a `const` inside `Counter`), so AC-40 and AC-45 do not move with #172 and #270 (Q-B). AC-16 and AC-71 run on a fixture page built with the real `@tailwindcss/vite` and `tailwindcss` `^4.3.4`, the range of the Tailwind starter, as development dependencies of the workspace. Set aside: a project scaffolded from the live template in the setup; a stylesheet that imitates Tailwind's reset (not what the criterion names).
- PO20. **The second benchmark.** `scripts/bench-hook.mjs` runs in Node, as the prototype of 2.3 did; the agent's tap is made by a function that needs no window, so the same script measures N03 with the real agent. The row "create" of N03 comes from `scripts/benchmark.mjs` with an optional development file and agent, added in US3.2. Set aside: a benchmark in a browser only.
- PO21. **The registries of release 1.** `src/agent/stores.ts`, `routers.ts` and `resources.ts` exist from US2.1: they keep the records `store`, `router`, `routerDisposed` and `resource` weakly and answer which named owner a signal belongs to. The card of Components (AC-74) and the rows of Signals (AC-46) read them. US4.1 and US4.2 add the change log, the navigation history and the tabs; `requests.ts` comes with US5.1. Set aside: the registries in release 2, which leaves AC-46 and AC-74 without a source.
- PO22. **The switch-on comes right before the closing of release 1.** Between US3.1 and the tag `v3.3.0` a build of `main` carries the `development` condition, so a 3.2.x patch in that window is cut from the commit before US3.1 (R-P11). Set aside: the switch-on right after the tag `v3.2.0`, which opens that window for the whole of release 1.

## 5. Facts this plan relies on

Checked on 24 December 2026 at `288c93b` unless marked.

- Root `package.json`: version 3.1.2; `exports["."]` has `types`, `import`, `require`; `files` lists `dist` and parts of `llm/`; `prepublishOnly` runs `npm run build`; `test`, `typecheck` and `build:all` run every workspace that has the script; `test:chromium` has `--coverage`, then the playground's script. Vite 8.4.2 and Vitest 5.1.2 are installed.
- The library build has `sourcemap: true` and `vite-plugin-dts`: 58 declaration files, one per source file. Coverage leaves `src/types/**` out.
- `release.yml` (tag `v*`) waits for `browsers.yml`; `release-create.yml` (tag `create-ecmact-v*`) does not; both skip npm when the version is already there. `browsers.yml` has `timeout-minutes: 15`. The ruleset requires `check (22)`, `check (24)`, the three `browsers` jobs and the `worker (<name>)` jobs by name.
- `scripts/check-tests.ts` holds the closed lists and fails on a file that is not listed, not on a listed file that is missing. `scripts/check-template.mjs` and `scripts/build-worker.mjs` each pack the root and install the tarball into a scaffolded project.
- The site holds a row with a page for every export of `src/index.ts` (`packages/site/src/content/api.ts`, tested); `llm/types.md` is written from the names `dist/index.d.ts` exports. A guide page is registered in `content/docs/index.ts`.
- The starters: `template/base/vite.config.ts` has no plugin, `template/tailwind/vite.config.ts` has Tailwind's, the widget overlay keeps the one of `base`.
- `CONTRIBUTING.md`, "Release": after a release of `ecmact` the reference in `eternalvision/ecmact-claude` is synced.
- The tracker: #172 to #175 are open in "ECMact 3.2", #270 and #271 in "Widget set". The labels `P0` to `P9`, `enhancement`, `documentation`, `browser-tests`, `github_actions` and `site` exist; `devtools` does not; milestones 1 to 9 exist.
- **Not verified**, each checked first by the story named: WebKit with the form of PO2 (US1.1, in CI); how the second copy of AC-09 is loaded (US1.2); that `git archive` of the merge base builds with the installed `node_modules` linked in (US1.1; the fallback is a clone in the session's scratch folder); the real Tailwind plugin in the fixture (US0.2); the time of an engine job (US0.2, R-P2); the nonce of `html.cspNonce` on injected tags (US0.1); Windows paths in `frame` (US0.4, by Node's path functions, no Windows run in CI); whether #172 touches `template/base/vite.config.ts` or `package.json`; whether npmjs.com lets a trusted publisher be set before a package exists; when 3.2.0 is tagged; everything "not tried" of section 3.

## 6. Stories

Paths of the stories that build the workspace (P0, P2, P4, P5, US3.2, US3.4) are written from `packages/devtools/` unless they start at the root. "Shared" names the files of 7.2. A criterion split between stories names its part.

### P0. The ground of the tools package

### US0.1 The workspace and the plugin's frame

Description: `packages/devtools` with the plugin `devtools(options?)`: the options and their check, the dev server only, the two tags first in `<head>` with order `post` and the nonce, the one path of the host services under `base`, the top-window guard in both scripts, which do nothing else yet; the unit project.
Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `README.md`, `src/index.ts`, `src/plugin/{options,plugin}.ts`, `src/plugin/{transform,frame}.ts` as modules that do nothing, `src/agent/main.ts`, `src/ui/main.ts`, `src/shared/shortcut.ts`, their tests. Shared: `package-lock.json`, `CONTRIBUTING.md`.

- Requirements: G01, G02, G03 (the tags), G04, G05 (the path and `base`), G11 (the nonce), N07.
- Criteria: AC-12 (every hook of the plugin returns nothing under Vitest).
- Edge: a shortcut `'Alt+Shift'`, `'E'` or `'Alt+Shift+F1'` stops the dev server at its start with a message; `vite build` and `vite preview` get no hook of the plugin.
- Tests first: `tests/plugin/options.test.ts` (the forms of G01) fails on the empty plugin.
- Review: with US0.3 and US0.4. Estimate: M. Depends on: the plan approved.

### US0.2 The browser project, the fixtures and the build check

Description: the browser project of PO8 with one smoke case, the setup of PO9 in its three states, the fixtures of PO19 (the three-component app, the Tailwind page, the 3.1.2 copy, the component library, the framing page and the strict-policy page on a second origin), `test:build` (PO15) and the size script (PO14).
Files: `tests/browser/{setup,page}.ts`, `tests/browser/plugin.test.ts`, `fixtures/`, `scripts/{size,check-build}.mjs`, `vite.config.ts`, `package.json`. Shared: `package.json` (the three engine scripts), `package-lock.json`, `scripts/check-tests.ts` (`devtoolsBrowser`), `ci.yml` (`test:build`, `size`), `.gitignore` and the two other ignore lists (`.test-fixture`), `AGENTS.md` (the second browser exception, D233), `CONTRIBUTING.md`.

- Requirements: G02, N04 (the script prints), N07.
- Criteria: AC-11, AC-12 (the fixture's own Vitest run), AC-58 (the numbers are printed and the gate covers the workspace).
- Edge: a stray file in `tests/browser/` fails `npm run test:structure` (run once with one, recorded); two test files never write to the fixture at the same time; the setup passes on a clone without `dist/` and `.dev-dist/`, and its second state is tested with a stand-in `build:dev`, so US1.1 cannot turn the engine jobs red.
- Tests first: `plugin.test.ts`: the page of the fixture holds the two tags, in each engine.
- Gate: `npm run build:all && npm run test:build --workspace packages/devtools`; the record holds the time of each engine job (R-P2).
- Review: with US0.3 and US0.4. Estimate: M. Depends on: US0.1.

### US0.3 The transform that names and places

Description: the marks of G07 by PO10, with an exact map, for every row of the table of G07 and the 28 forms of the spike.
Files: `src/plugin/transform.ts`, `tests/plugin/transform.test.ts`. The part of AC-15 about `vite build` is a unit case here (a build config gets no transform); `test:build` of US0.2 looks for the mark helper in the output.

- Requirements: G07.
- Criteria: AC-15.
- Edge: a marked file evaluated with no hook on the global gives the same values and throws nothing; a parameter named `signal` is marked harmlessly; a file that does not parse comes back unchanged and never stops the dev server.
- Tests first: the table of G07 as a table test of names and places, then the map test (every original token to its own line and column).
- Review: `sdd-reviewer` after the story. Estimate: M. Depends on: US0.1.

### US0.4 The `frame` service

Description: the service of G05 by PO10: the address of a stack frame to a file, a line and a column, with up to five lines around it.
Files: `src/plugin/{frame,sourceMap}.ts`, their tests.

- Requirements: G05 (`frame`).
- Criteria: AC-14.
- Edge: every refused address of section 3, a file `server.fs` refuses, an address with an old `t` and an inline script answer 404; an address without a query is found by its file.
- Tests first: `tests/plugin/frame.test.ts` with the refused addresses, which must answer 404 before anything answers 200.
- Review: `sdd-reviewer` after the story. Estimate: M. Depends on: US0.1.

### P1. The hook in the library

### US1.1 The flag, the development build and the types

Description: the flag module and its switched twin (PO2), the silent pair, the own pair in the nine files, `hook.ts` with a `readHook` that finds nothing yet, the development build (PO3), the project `dom-dev` with nothing on the global, the types (PO5), the checks of PO6. Waits for the answer to Q-A.
Files: `src/devtools/{flag,flagOn,hook}.ts`, `src/types/devtools.ts`, `src/signals/signals.ts`, `src/core/{context,show,virtualList}.ts`, `src/styled/{styled,theme}.ts`, `src/widget/widget.ts`, `src/store/store.ts`, `src/router/router.ts`, `src/data/resource.ts`, their tests, `vite.config.ts`, `tsconfig.json`, `scripts/check-hook.ts`. Shared: `package.json` (`build:dev`, `test:dom`, `test:hook`), `scripts/check-tests.ts` (the factory rule), `ci.yml` (`test:hook`), `.gitignore` and the two other ignore lists (`.dev-dist`), `AGENTS.md`, `CONTRIBUTING.md`.

- Requirements: K01 (the two builds), K07, K09, N01.
- Criteria: AC-04 (the script; no production file holds the name), AC-05, AC-07 (the project runs every dom test with nothing on the global), AC-62 (the structure check), PC-01.
- Edge: the structure check fails for a file of `src` that calls `signal` (run once, recorded); the type test rejects a tap with a misspelled member; if Firefox or WebKit fails on the circle of PO2 in CI, the story stops and reports.
- Tests first: `tests/devtools/flagOn.test.ts` with PC-01: one fresh graph per module of `src`.
- Gate: track A. Review: `sdd-reviewer` after the story. Estimate: M. Depends on: the plan approved, Q-A.

### US1.2 The attach and the signal records

Description: the attach of K02 and the wrapped tap of DO21 with one warning per member, the copy with its version, the records `signal` and `change`, the tap of `tests/devTap.ts`, the benchmark of N02.
Files: `src/devtools/hook.ts`, `src/signals/signals.ts`, their tests, `tests/devTap.ts`, `tests/browser/copies.test.ts`, `vite.config.ts`, `scripts/bench-hook.mjs`. Shared: `package.json` (`bench:hook`).

- Requirements: K02, K03 (signals), K04, K10, N02.
- Criteria: AC-01 (a signal and a computed value created and written), AC-03, AC-04 (the development file holds the name), AC-05, AC-07 (under the tap), AC-09, AC-62 (the records), AC-66 (`signal`, `change`), AC-59 (N02), PC-01 (each copy attaches), PC-02.
- Edge: AC-03; three hooks that must leave the copy unobserved (not an object, another `protocol`, an `attach` that throws); a breach of N02 stops the story and goes to the owner.
- Tests first: `tests/devtools/hook.test.ts`: the three refused hooks, then a recording tap that sees `signal` and `change`.
- Gate: track A. Review: `sdd-reviewer` after the story. Estimate: M. Depends on: US1.1.

### US1.3 Components, widgets, `mount` and the inspect functions

Description: the records `component`, `connected`, `disconnected` and `mount` at the moments of K13; `read`, `readers` and `sources` with the field that ties a binding to its node and the look-through of 7.3.
Files: `src/core/component.ts`, `src/core/em.ts` or `src/core/element.ts`, `src/widget/widget.ts`, `src/utils/mount.ts`, `src/render/bindings.ts`, `src/signals/signals.ts`, their tests, `tests/devTap.ts` (it now asks the inspect functions).

- Requirements: K03 (components, mount), K05, K13.
- Criteria: AC-01 (a component and a widget created, connected and removed, `mount`), AC-02, AC-03 (the new members), AC-05, AC-07, AC-64, AC-73 (the styled element, the write inside a `batch`, `readers(tone)`).
- Edge: AC-64; `read` of a computed value never runs its function.
- Tests first: AC-02 in `tests/signals/signals.test.ts` (`read` of a computed value that never ran returns `'never'`).
- Gate: track A. Review: `sdd-reviewer` after the story. Estimate: L. Depends on: US1.2.

### US1.4 Errors, stores, resources and requests

Description: `error` from `report` before the handler or the rethrow (K11); `store` and `storeChange` (K15); `resource`; `request` with its seven fields (K08). The parts of AC-01 and AC-03 are tested in the test files of these call sites, not in `hook.test.ts`, so this story and US1.5 share no file.
Files: `src/core/errors.ts`, `src/store/store.ts`, `src/data/resource.ts`, `src/http/dispatch.ts`, their tests.

- Requirements: K03, K08, K11, K12, K15.
- Criteria: AC-01 (an error in each phase with and without a handler, a store change, a resource, the four ends of a request), AC-03 (the new members), AC-05, AC-06, AC-07, AC-66 (`error`), AC-67, AC-73 (the store field and `user.data`), AC-75 (`storeChange`).
- Edge: AC-06 and AC-75; the tests of the Redux bridge pass in `dom-dev` unchanged (K12).
- Tests first: AC-06 in `tests/http/dispatch.test.ts`.
- Gate: track A. Review: `sdd-reviewer` after the story. Estimate: M. Depends on: US1.3.

### US1.5 Routers

Description: `router`, `navigation` for every committed location with the result of matching computed for the report, also when a reader throws, and `routerDisposed` (K14). Its parts of AC-01 and AC-03 are in the router's own tests.
Files: `src/router/router.ts` and, only if matching needs it, `src/router/match.ts`; their tests.

- Requirements: K03, K14.
- Criteria: AC-01 (a navigation of each kind, `dispose`), AC-03 (the new members), AC-05, AC-07, AC-63, AC-73 (`router.link`), AC-75 (`navigation`).
- Edge: AC-63 and AC-75 (a view throws while the location is committed).
- Tests first: AC-63 in `tests/router/router.test.ts`.
- Gate: track A. Review: `sdd-reviewer` after the story. Estimate: M. Depends on: US1.3.

### P2. The tools, release 1

### US2.1 The agent

Description: the classic script: the object on the global with `protocol: 1`, `attach` and `mark`, installed by the rule for a second tool (7.1, rule 2); one tap per copy with its version; the weak registries of PO21; the error log with the window's own events (E01, E02), what is kept of an error (E08), text only (E06), the tools' own errors (E07); the messages to the panel, each safe for `structuredClone`. Its types come from `src/types/devtools.ts` through `@em/*`, type-only.
Files: `src/agent/{main,install,copies,errors,stores,routers,resources}.ts`, `src/shared/messages.ts`, their tests.

- Requirements: G03 (the classic script), K16, E01, E02, E06, E07, E08, P11, N03 (what is held weakly).
- Criteria: AC-65 (with a fake copy), AC-28, AC-27 (one entry for a string thrown from a listener, the cut at 2 000 characters, the 101st error), AC-38 (every message passes `structuredClone`), AC-68 (no message holds the header, the body or the value of the token).
- Edge: AC-28, and in AC-65 a first tool that throws or stays silent and a member the second does not know.
- Tests first: `tests/agent/install.test.ts` with the cases of AC-65.
- Review: `sdd-reviewer` after the story (E08). Estimate: L. Depends on: US0.1, US1.1.

### US2.2 The indicator

Description: the host element of DO9 and the button with its five states, the events of the Vite client (I04), the drag and the corners, the menu with "Hide until restart" (PO13), the storage of DO13 with its fallback, what shows without an attached copy (G09); the first run of the agent against the real development build.
Files: `src/ui/{main,host,indicator,menu,theme}.ts`, `src/shared/storage.ts`, their tests, `tests/browser/indicator.test.ts`, cases in `tests/browser/plugin.test.ts`.

- Requirements: I01 to I06, I07 (nothing is drawn while hidden), G03 (the module script), G04, G08 (the indicator), G09 (the indicator), G11, N04 (the classic script and the indicator recorded), N05.
- Criteria: AC-19, AC-20, AC-21 (the drag and the corners), AC-22 (the indicator), AC-23 (the menu and the hidden state), AC-10 (the indicator is in the page), AC-13, AC-16 (the look under `configure` with Tailwind), AC-17 (the indicator, the count, nothing thrown), AC-65 (two tools on the real development build both get its records), AC-59 (N03 with the agent as it is).
- Edge: AC-22 (both storages throw; reduced motion) and AC-13.
- Tests first: AC-20 (the page measures the same with and without the plugin).
- Review: with US3.2. Estimate: L. Depends on: US2.1, US0.2, US0.3, US1.2.

### US2.3 The panel: open, close, focus, tabs and state

Description: open and close by the click and the shortcut (DO10), focus (P03), the tab list with the three tabs of release 1 and their empty states of the boards (P08), the footer with the versions of the attached copies, the two links and the theme switch as a control (P05), the state kept over a reload (P06), nothing in the DOM and no work while closed (P10), the sentence of G09 on a tab without an attached copy.
Files: `src/panel/{main,shell}.ts`, `src/panel/tabs/{errors,components,signals}.ts` (the empty states), `src/ui/indicator.ts`, their tests, `tests/browser/panel.test.ts`.

- Requirements: P01, P03, P04, P05 (the footer), P06, P08, P10, I07 (the shortcut while hidden), G05 (the panel file), G09 (the tabs).
- Criteria: AC-34, AC-36, AC-21 (a drag of 3 px opens the panel), AC-22 (the panel opens), AC-23 (the shortcut opens the panel while the indicator is hidden), AC-70 (the sentence on Components and Signals).
- Edge: AC-34 (the Russian layout, a dead key, Ctrl + Alt + Shift + E); the footer reads "ecmact" with the version of PC-02 and "+1" for a second copy; a restored panel does not take focus.
- Tests first: AC-34 for focus on the selected tab.
- Review: with US3.2. Estimate: M. Depends on: US2.2.

### US2.4 The panel: size, sheet, theme, fonts and the strict policy

Description: the size and place of P02, the sheet (P07), the two palettes and the kept theme (P05), reduced motion (P09), the fonts with their fallback (DO11), the panel under the strict policy, the contrast test.
Files: `src/panel/{shell,sheet,fonts}.ts`, `src/ui/theme.ts`, their tests, cases in `tests/browser/{panel,plugin}.test.ts`.

- Requirements: P02, P05 (the theme), P07, P09, G05 (the fonts), G08 (the panel), G10, N04 (the panel recorded), N06 (contrast).
- Criteria: AC-35, AC-37, AC-39, AC-61, AC-18 (the panel opens under the strict policy with no violation).
- Edge: AC-39; AC-61 fails for one token pair darkened by hand (shown once, then removed); a font the policy refuses falls back to the system stack.
- Tests first: AC-61 in `tests/ui/theme.test.ts`.
- Review: with US3.2. Estimate: M. Depends on: US2.3.

### US2.5 Errors

Description: the list of E03 with its count, the stack with the frames of E04 mapped through `frame` when the tab opens, "Open in editor" through `/__open-in-editor` (G06), "Clear", and the rule of DO8 for every text shown or copied.
Files: `src/panel/tabs/errors.ts`, `src/shared/mask.ts`, `src/agent/errors.ts`, their tests, `tests/browser/errors.test.ts`, `tests/browser/floor.test.ts` (the smoke of PO9 on Vite 8.3.7: this is the first story with the indicator, a mark and a mapped frame).

- Requirements: E03, E04, E05, E06 (the rendering), G06, G09 (Errors), P12 (errors).
- Criteria: AC-24, AC-25, AC-26, AC-27 (the markup shown as characters), AC-68 (the entry and what is copied), AC-70 (Errors lists an uncaught error with 3.1.2).
- Edge: AC-27 and AC-68; a frame that `frame` refuses shows its address dimmed and no "Open in editor".
- Tests first: AC-68 in `tests/shared/mask.test.ts`.
- Review: `sdd-reviewer` after the story (P12). Estimate: M. Depends on: US2.4, US0.4, US1.4.

### US2.6 The failure screen

Description: the rule of F01 with its five conditions, checked once; the `alertdialog` of F03 and F04 with the code frame, "Open in editor", "Copy error" and "Dismiss (Esc)"; away after a successful mount (F05); without source lines (F06); the field when the clipboard is refused (F07).
Files: `src/ui/failure.ts`, `src/agent/copies.ts` (whether anything rendered), their tests, `tests/browser/failure.test.ts`.

- Requirements: F01 to F07, P12 (the screen and "Copy error").
- Criteria: AC-29, AC-30, AC-31, AC-32, AC-33, AC-69, AC-72, AC-17 (no screen with 3.1.2).
- Edge: AC-69, AC-72 and AC-33.
- Tests first: the unit test of the rule in `tests/ui/failure.test.ts`, one case per condition that is not met.
- Review: with US3.2. Estimate: M. Depends on: US2.5.

### US2.7 Components: the tree and the card

Description: the tree of C01 as a `tree` with its keys, the outline with its label (C02), the card (C03) with the names and places of the marks and the owners of PO21, the right side of a row (C04), the filter (C05), the refresh once per frame and the virtual list above 500 rows (C08), the selected component kept over a reload (P06).
Files: `src/agent/components.ts`, `src/panel/tabs/components.ts`, `src/panel/outline.ts`, `src/shared/text.ts`, their tests, `tests/browser/components.test.ts`, cases in `tests/browser/plugin.test.ts`.

- Requirements: C01 to C05, C07 (the tree), C08, P06 (the selected component), P08 (Components).
- Criteria: AC-40, AC-41, AC-43 (the selection moves to the parent, 5 000 components, `sources` only for the nodes in view), AC-44, AC-74, AC-10 (the agent holds the component of the library imported first), AC-16 (the agent holds nothing of the overlay).
- Edge: AC-43 and AC-44; a browser case: after a saved file the selected component is selected again, and nothing is selected when it is gone.
- Tests first: AC-44 in `tests/agent/components.test.ts`.
- Review: with US3.2. Estimate: L. Depends on: US2.6, US1.5.

### US2.8 Components: the picker

Description: the picker of C06: the panel hides, the hint shows, the component under the pointer is outlined, a click selects it and does not reach the page, Esc and "Cancel" end it.
Files: `src/panel/picker.ts`, its test, cases in `tests/browser/components.test.ts`.

- Requirements: C06, C07 (the picker).
- Criteria: AC-42, AC-43 (a component in a light-DOM app and one two shadow roots deep are found).
- Edge: a click on the overlay itself picks nothing; a component with no box has no outline; Esc returns to the old selection.
- Tests first: AC-42 (the counter did not count).
- Review: with US3.2. Estimate: M. Depends on: US2.7.

### US2.9 Signals

Description: the table of S01 with the rows of S02 and the owners of PO21, names and numbers (S03), the one-line value (S04), "read by" (S05), the flash and its bar in the table and in the card of Components (S06), the filter and the virtual list above 200 rows (S07).
Files: `src/agent/signals.ts`, `src/panel/tabs/{signals,components}.ts`, `src/shared/text.ts`, their tests, `tests/browser/signals.test.ts`.

- Requirements: S01 to S07, P08 (Signals), P09 (the bar instead of the flash), P10 (the agent while closed).
- Criteria: AC-45, AC-46, AC-47, AC-48, AC-71, AC-38 (no timer, no measuring and no formatting while 1 000 signals change with the panel closed), AC-68 (the row `user.error`), AC-59 (N03 with the signals kept).
- Edge: AC-47 and AC-48 (Chromium with `--expose-gc`).
- Tests first: AC-47 in `tests/agent/signals.test.ts`.
- Review: with US3.2. Estimate: L. Depends on: US2.8.

### P3. The first release, the guide and the starters

### US3.1 Switch the development build on

Description: after the owner has tagged `v3.2.0`: the `development` condition in `exports` (7.4), `npm run build` writes `dist/dev/` too, the four type names of PO5 leave `src/index.ts` with `@since 3.3.0`, their API rows, and the guide page of PO16 with the reference of the hook in English and Russian, which says that a tool calls the functions of a copy only after `attach` has returned (during it the module of the signals is not evaluated yet).
Files: `src/index.ts`, `src/types/devtools.ts`, `scripts/check-hook.ts`, `scripts/check-dist.ts`, `consumer/fixtures/devtools-hook.ts` (new), `packages/site/src/content/docs/{devtools,index,api}.ts` and `ru/`, their tests. Shared: `package.json` (`exports`, `build`), `llm/`, `content/api.ts`, `AGENTS.md`, `CONTRIBUTING.md`.

- Requirements: K01 (`exports`, `dist/dev`), K06, K16 (the rule in the reference), T03 (the reference, production, other bundlers), T04.
- Criteria: AC-04 (with `dist/dev/index.js`), AC-05, AC-08, AC-56 (the English and the Russian page compared, `npm run test:llm`).
- Edge: `npm pack --dry-run` lists `dist/dev/index.js`, `dist/dev/index.cjs` and their maps and no `.dev-dist`; Node resolves `ecmact` to the production file and with `-C development` to the development file; the fixture of AC-08 with a misspelled member does not compile (shown once).
- Tests first: the fixture of AC-08 fails to compile before the export exists.
- Gate: track A without the `llm/` rule, plus `npm run build:all && npm run test:llm && npm run test:consumer && npm run test:template`; the browser project now runs on the package as it is (PO9).
- Review: `sdd-reviewer` after the story. Estimate: L. Depends on: US2.9, the tag `v3.2.0` (the owner).

### US3.2 The closing of release 1

Description: on the packed commit as it is: the budgets become a failing check (PO14); axe and a Tab walk on the panel in both themes, the failure screen and the sheet; one session through every tab with no request to another origin; N03 with the whole agent and the row "create" (PO20); a walk of the table of 7.3 for Store, Router and Network against the real records, before 3.3.0 freezes the hook (R-P5); the page for the owner's shortcut trial; captures beside the boards; the review of release 1; the handoff.
Files: `scripts/size.mjs` of the workspace, `tests/browser/access.test.ts`, a case in `tests/browser/plugin.test.ts`, `scripts/benchmark.mjs` of the root, the record, `docs/handoff-dev-overlay.md`.

- Requirements: N03, N04, N05, N06, G10, G11.
- Criteria: AC-58 (fails on a breach), AC-59 (N03 repeated), AC-60, AC-18 (the whole session).
- Edge: a control taken out of the Tab order fails AC-60 (shown once with `inert`); the size script fails with a budget lowered by hand (recorded).
- Tests first: `access.test.ts` on the panel as it is.
- Review: `sdd-reviewer` on the whole of release 1. Estimate: M. Depends on: US3.1.

### US3.3 Prepare `ecmact` 3.3.0

Description: `npm version 3.3.0 --no-git-tag-version`, `npm run build && npm run llm`, the release wording of the guide page and of the four API rows, the text of the release notes as a comment of the pull request.
Files: the guide page in both languages where it says "not released yet". Shared: `package.json` (version), `package-lock.json`, `llm/`, `content/api.ts`.

- Requirements: K01, K06 (released).
- Criteria: none new; the full gate, `npm run build:all && npm run test:template && npm run test:consumer`, and the track A gate once more.
- Edge: `git tag --list 'v3.3*'` and `git ls-remote --tags origin 'v3.3*'` are empty.
- Tests first: `npm run test:llm` fails after the version change until `llm/` is written again.
- Review: `sdd-reviewer` after the story, before the owner tags `v3.3.0` (the tag freezes the hook). Estimate: S. Depends on: US3.2.

### US3.4 The release workflow and `ecmact-devtools` 0.1.0

Description: `release-devtools.yml` of PO17; the manifest made public: version 0.1.0, the peer `ecmact` `^3.3.0`, `files`, `publishConfig` with provenance, the licence file of the fonts; another default shortcut if the owner's trial asks for one (section 8, step 5); the README; the release table of `CONTRIBUTING.md` with the command of the first publication by hand.
Files: `.github/workflows/release-devtools.yml`, `package.json`, `README.md`, `LICENSE`, `src/shared/shortcut.ts` only after that trial, a unit test of the configs. Shared: `package-lock.json`, `CONTRIBUTING.md`.

- Requirements: N07.
- Criteria: none new; `npm pack --dry-run --workspace packages/devtools` lists the plugin, the three scripts, the two fonts and `OFL.txt` and nothing of `fixtures/` or `tests/` (recorded).
- Edge: the workflow fails on a tag that does not match the version and skips npm when the version is already there; a tag `v3.3.0` or `create-ecmact-v0.7.0` does not start it; with the peer written, `npm install` puts the registry's `ecmact` into `node_modules/ecmact` (section 3), so a unit test asserts that the configs of the workspace resolve `ecmact` to `src/index.ts` of the root, and the record holds `npm ls ecmact`.
- Tests first: the test of the configs; the pack listing against the list above.
- Review: `sdd-reviewer` after the story (the workflow). Estimate: M. Depends on: US3.2; `ecmact` 3.3.0 on npm (the owner).

### US3.5 The guide to the dev tools

Description: the page of PO16 gets the tools: the indicator and each tab of release 1, the shortcut and the options, how a project moves to a newer `ecmact-devtools` (PO18), what is not shown, privacy (DO8, R13), the cost with many signals (R6), embedded previews (DO16), server-side dev runs; one sentence in the guide `tooling`. English and Russian, block for block.
Files: `packages/site/src/content/docs/{devtools,tooling}.ts` and `ru/`, their tests. Shared: `llm/`.

- Requirements: T03.
- Criteria: AC-56 (the two languages compared, `npm run test:llm`).
- Edge: the page states nothing that section 5 of the specification does not; a tab of a later release is not described as present.
- Tests first: the translation test fails while the Russian page lacks the new blocks.
- Gate: `npm run build:all && npm run test:llm`. Review: with US3.6. Estimate: M. Depends on: US3.3; it merges once 0.1.0 is on npm.

### US3.6 The starters use the tools

Description: the plugin in `vite.config.ts` of `base` and `tailwind`, the dev dependency with `{{devtoolsVersion}}`, one line with the shortcut in `AGENTS.md` and `README.md` of the starters, both tarballs in the template check and in the Worker build (PO18), `create-ecmact` 0.7.0, the record of AC-55.
Files: `packages/create-ecmact/template/base/{vite.config.ts,package.json,AGENTS.md,README.md}`, `packages/create-ecmact/template/tailwind/vite.config.ts`, `packages/create-ecmact/template/widget/{AGENTS.md,README.md}`, `packages/create-ecmact/{package.json,vite.config.ts,global.d.ts}`, `packages/create-ecmact/src/index.ts`, `packages/create-ecmact/src/project/scaffold.ts`, `packages/create-ecmact/tests/project/scaffold.test.ts`, `scripts/check-template.mjs`, `scripts/build-worker.mjs`. Shared: `package-lock.json`.

- Requirements: T01, T02, T05.
- Criteria: AC-54, AC-55, AC-56 (`scaffold.test.ts`), AC-57.
- Edge: AC-57: one more cell of the template check (npm `latest`, the plain variant) removes the plugin from `vite.config.ts`, runs `check` and `build`, starts the dev server and gets the page; a scaffolded `dist` has no trace of the tools.
- Tests first: `scaffold.test.ts` for the new line of `AGENTS.md` and the dev dependency.
- Gate: `npm run build:all && npm run test:template && node scripts/build-worker.mjs all`.
- Review: `sdd-reviewer` after the story, with US3.5. Estimate: M. Depends on: US3.4 and its publication (the owner), Q-B, the order of 7.3.

### P4. Release 2: Store and Router

### US4.1 Store

Description: a card per store (O01), "last changes" as text made when the change happens (O02), the link to the Redux bridge (O03), the sentence of G09 on the tab.
Files: `src/agent/stores.ts`, `src/panel/tabs/store.ts`, `src/panel/shell.ts`, `scripts/size.mjs` (the budget, PO14), their tests, `tests/browser/store.test.ts`.

- Requirements: O01, O02, O03, P08 (Store), G09 (Store).
- Criteria: AC-49, AC-51 (the store).
- Edge: AC-51; with 3.1.2 the tab shows the sentence of G09.
- Tests first: AC-51 in `tests/agent/stores.test.ts`.
- Review: with US4.3. Estimate: M. Depends on: US3.4 (0.1.0 is published from the commit of US3.4, so nothing of release 2 may be in `main` before it).

### US4.2 Router

Description: a section per live router from its `navigation` records (U01), "no route matches" and a disposed router (U02), the rule of DO8 for paths and queries, the sentence of G09 on the tab.
Files: `src/agent/routers.ts`, `src/panel/tabs/router.ts`, `src/panel/shell.ts`, `scripts/size.mjs` (the budget, PO14), their tests, `tests/browser/router.test.ts`.

- Requirements: U01, U02, P08 (Router), P12 (Router), G09 (Router).
- Criteria: AC-50, AC-51 (the navigation to `/nope`).
- Edge: AC-51; a query `?token=abc` shows its value replaced; with 3.1.2 the tab shows the sentence of G09.
- Tests first: the case of `/nope` in `tests/agent/routers.test.ts`.
- Review: with US4.3. Estimate: M. Depends on: US4.1.

### US4.3 The closing of release 2

Description: the panel's budget set again after the two tabs (PO14), axe and the session of AC-18 again, the two tabs in the guide in both languages, `ecmact-devtools` 0.2.0 and `create-ecmact` 0.7.1, whose starter takes `^0.2.0` (PO18), the review of release 2.
Files: `scripts/size.mjs` of the workspace, `tests/browser/{access,plugin}.test.ts`, the guide page and `ru/`, `package.json`, `packages/create-ecmact/package.json`. Shared: `package-lock.json`, `llm/`.

- Requirements: N04, N06, T03 (the two tabs).
- Criteria: AC-58, AC-60, AC-18, AC-56.
- Edge: a panel above 30 kB gzip stops the story and goes to the owner; `npm run test:template` passes with the new range from the two tarballs.
- Tests first: `access.test.ts` extended to the two tabs.
- Review: `sdd-reviewer` on release 2. Estimate: S. Depends on: US4.2, US3.5, US3.6.

### P5. Release 3: Network

### US5.1 Network

Description: the table of H01 with the status of H02 and the address by the rule of DO8 (H03), the sentence of G09 on the tab.
Files: `src/agent/requests.ts`, `src/panel/tabs/network.ts`, `src/panel/shell.ts`, `scripts/size.mjs` (the budget, PO14), their tests, `tests/browser/network.test.ts`.

- Requirements: H01, H02, H03, P08 (Network), P12 (Network), G09 (Network).
- Criteria: AC-52, AC-53.
- Edge: AC-53; with 3.1.2 the tab shows the sentence of G09.
- Tests first: AC-53 in `tests/agent/requests.test.ts`.
- Review: with US5.2. Estimate: M. Depends on: US4.3.

### US5.2 The closing of release 3

Description: as US4.3 for Network: `ecmact-devtools` 0.3.0, `create-ecmact` 0.7.2 with `^0.3.0`, and the review of the whole feature against the specification.
Files: as US4.3, and `docs/handoff-dev-overlay.md`. Shared: `package-lock.json`, `llm/`.

- Requirements: N04, N06, T03 (Network).
- Criteria: AC-58, AC-60, AC-18, AC-56.
- Edge: as US4.3.
- Tests first: `access.test.ts` extended to Network.
- Review: `sdd-reviewer` on the whole feature. Estimate: S. Depends on: US5.1.

## 7. Parallel work, shared files and the order against other issues

### 7.1 What can run side by side

No story on the left touches a file of a story on the right, and neither waits for the other.

| Left                | Right                      | Why they share no file                                                                      |
| ------------------- | -------------------------- | ------------------------------------------------------------------------------------------- |
| US0.3               | US0.4                      | `src/plugin/transform.ts` against `src/plugin/{frame,sourceMap}.ts`                         |
| US0.2               | US0.3, US0.4               | the browser project, fixtures and scripts against files of `src/plugin/`                    |
| US1.1, US1.2, US1.3 | US0.3, US0.4               | the root (`src/`, `tests/`, scripts) against `packages/devtools/src/plugin/`                |
| US1.2               | US2.1                      | `src/devtools/hook.ts` and `src/signals/` against `packages/devtools/src/agent/`            |
| US1.4               | US1.5                      | errors, store, resource and dispatch against `src/router/`                                  |
| US1.3, US1.4, US1.5 | US2.1, US2.2, US2.3, US2.4 | `src/` and `tests/` of the root against `packages/devtools/`                                |
| US3.5               | US3.4, US3.6               | the guide pages and `llm/` against the workflow, two manifests, the starters, the lock file |
| US4.1, US4.2        | US3.5, US3.6               | `packages/devtools/` against `llm/`, the guide, the starters                                |

US0.2 and US1.1 may overlap in time but share files of 7.2. The tab stories of a release run one after another (each changes `src/panel/shell.ts`, `src/shared/messages.ts` or `src/shared/text.ts`). No story touches `packages/site/src/widgets/` or `content/widgetSet.ts` of the session of #240; `llm/` is shared with it.

### 7.2 Shared files and who changes them

Each story changes its own block; the second of two open pull requests takes `main` in.

| File                                                | Changed by                                      | Rule                                                           |
| --------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------- |
| `package.json` of the root                          | US0.2, US1.1, US1.2, US3.1, US3.3               | #174 changes its version                                       |
| `package-lock.json`                                 | US0.1, US0.2, US3.3, US3.4, US3.6, US4.3, US5.2 | never by hand: take `main` in, `npm install`; also #174, #175  |
| `scripts/check-tests.ts`                            | US0.2, US1.1                                    | separate blocks; #270 changes `templateTests`                  |
| `ci.yml`                                            | US0.2, US1.1                                    | steps of the job `check` only, so the ruleset stays            |
| `browsers.yml`                                      | nobody                                          | the workspace runs through the root scripts (PO8)              |
| `llm/`                                              | US3.1, US3.3, US3.5, US4.3, US5.2               | never by hand: take `main` in, build, `npm run llm`; also #240 |
| `.gitignore`, `.prettierignore`, `eslint.config.ts` | US0.2, US1.1                                    | one line each                                                  |
| `AGENTS.md`                                         | US0.2, US1.1, US3.1                             | separate sections                                              |
| `CONTRIBUTING.md`                                   | US0.1, US0.2, US1.1, US3.1, US3.4               | separate sections                                              |
| `content/api.ts` of the site                        | US3.1, US3.3                                    | after #173, because US3.1 waits for `v3.2.0`                   |
| `docs/decisions.md`                                 | any story with a deviation                      | the next free number of `main`                                 |

### 7.3 The order against #172, #173, #174, #175, #270 and #271

- **#172 the app starter** (`template/base/`, `template/tailwind/`, `template/widget/_remove`, the scaffolder's `src/cli/args.ts` and `src/index.ts`, a row of `scripts/size.mjs`). US3.6 changes `template/base/{vite.config.ts,package.json,AGENTS.md,README.md}` and `template/tailwind/vite.config.ts`. #172 is first by construction: it is in 3.2.0 and US3.6 needs 3.3.0 on npm. The hook stories compare the size rows with their merge base, whatever rows it has.
- **#173 the guides of 3.2** (nine guides, `content/api.ts`, the glossary). US3.1 and US3.5 add a page, API rows and one sentence in `tooling`. #173 is first by construction.
- **#174 prepare 3.2.0** (the root version, the lock file). US0.2, US1.1 and US1.2 change other lines of the root `package.json`: any order, the second takes `main` in. The tag `v3.2.0` is the line: US1.1 to US1.5 may be before it (Q-A), US3.1 only after.
- **#175 prepare `create-ecmact` 0.6.0** (its version, the lock file). #175 and the tag `create-ecmact-v0.6.0` come before US3.6, which sets 0.7.0; if 0.6.0 is not tagged when US3.6 is ready, US3.6 waits and reports.
- **#270 the welcome page** (`template/base/src/app.ts`, the counter files, `tests/template/pages.test.ts`, `scripts/check-tests.ts`). Only `scripts/check-tests.ts` is common, in another block: any order. The tests of the tools do not read the template (PO19).
- **#271 the widget template** (`template/widget/`, `scripts/check-template.mjs`, `scripts/size.mjs`, the guides `widgets`, `tooling`, `getting-started`). Common with US3.6: `scripts/check-template.mjs` and `template/widget/README.md`; with US3.5: one sentence in `tooling`. If #271 is in a session when they start, they follow it; otherwise #271 takes `main` in. `template/widget/vite.widget.config.ts` is not touched (T01).

## 8. Manual steps of the owner

1. Approve this plan with the closed list of PO8 and answer Q-A to Q-C; Q-A before US1.1 starts.
2. Say "create" for the issues, the milestone and the label of section 9.
3. Tag `v3.2.0` after #174 (the step of the 3.2 plan). US3.1 waits for it.
4. After US3.3: the tag `v3.3.0`, which publishes to npm, and the release notes. Then the sync of the reference in `eternalvision/ecmact-claude` (`CONTRIBUTING.md`, "Release"): approve the workflow run on `sync/reference` and merge.
5. Before the first release of the tools: try Alt + Shift + E in Chrome, Firefox and Safari or Edge on Windows, Linux and macOS, with a Russian layout and with the Windows input switch on Alt + Shift, on the page of US3.2 (R3). If the shortcut is taken somewhere, the default changes before 0.1.0, and that is his decision.
6. The npm name `ecmact-devtools`, after US3.4 and with 3.3.0 on npm. The first publication is by hand from the commit of US3.4, not from a later `main` (US4.1 may be merged by then), after `npm run build:all`: `npm publish -w ecmact-devtools --provenance=false` (provenance works only in CI, so the flag is needed once). Then the trusted publisher (repository `eternalvision/ecmact`, workflow `release-devtools.yml`) and the tag `ecmact-devtools-v0.1.0`: the workflow skips npm by its guard, publishes to GitHub Packages and writes the release.
7. After US3.6, with both packages on npm: the tag `create-ecmact-v0.7.0` (after `create-ecmact-v0.6.0` of #175).
8. After US4.3: the tag `ecmact-devtools-v0.2.0`, and once it is on npm `create-ecmact-v0.7.1`. After US5.2: `ecmact-devtools-v0.3.0`, then `create-ecmact-v0.7.2`. The order matters (R-P6).
9. The ruleset "Require CI on main": nothing to change, because no job is added. If R-P2 forces a job of its own, its name is added by him.
10. Look at the first captures beside the boards (US2.2, US2.3) and at the light theme; decide whenever an implementer stops and reports.

## 9. The issues (F3)

Created on 24 December 2026 after the owner's word "Approved, создавай и начинай": the milestone "Dev tools", the label `devtools` on every issue, the phase labels `P0` to `P5`. Parent: #289, now "Dev tools: the overlay". The descriptions name this plan; the estimate and the dependencies are those of the story in section 6.

| Issue | Story | Type  | Title                                                             | More labels                   | Branch                            |
| ----- | ----- | ----- | ----------------------------------------------------------------- | ----------------------------- | --------------------------------- |
| #361  | US0.1 | Story | Set up the dev tools workspace and its Vite plugin                | `P0`, `enhancement`           | `feature/361-devtools-workspace`  |
| #362  | US0.2 | Story | Test the dev tools in three browsers against a dev server         | `P0`, `browser-tests`         | `feature/362-devtools-browser`    |
| #363  | US0.3 | Story | Name signals and components in dev with a source transform        | `P0`, `enhancement`           | `feature/363-devtools-transform`  |
| #364  | US0.4 | Story | Map a stack frame to its source line on the dev server            | `P0`, `enhancement`           | `feature/364-devtools-frame`      |
| #365  | US1.1 | Story | Build a development copy of the library behind one flag           | `P1`, `enhancement`           | `feature/365-hook-build`          |
| #366  | US1.2 | Story | Attach to a dev tools hook and report signals                     | `P1`, `enhancement`           | `feature/366-hook-attach`         |
| #367  | US1.3 | Story | Report components, widgets and mounts and answer who reads what   | `P1`, `enhancement`           | `feature/367-hook-components`     |
| #368  | US1.4 | Story | Report errors, stores, resources and requests to the hook         | `P1`, `enhancement`           | `feature/368-hook-errors-stores`  |
| #369  | US1.5 | Story | Report routers and navigations to the hook                        | `P1`, `enhancement`           | `feature/369-hook-routers`        |
| #370  | US2.1 | Story | Collect records and errors in a page agent                        | `P2`, `enhancement`           | `feature/370-devtools-agent`      |
| #371  | US2.2 | Story | Show the dev indicator with its states                            | `P2`, `browser-tests`         | `feature/371-devtools-indicator`  |
| #372  | US2.3 | Story | Open the dev panel with its tabs and keep its state               | `P2`, `browser-tests`         | `feature/372-devtools-panel`      |
| #373  | US2.4 | Story | Fit the dev panel to small screens, themes and a strict policy    | `P2`, `browser-tests`         | `feature/373-devtools-panel-fit`  |
| #374  | US2.5 | Story | List errors with their place in the dev panel                     | `P2`, `browser-tests`         | `feature/374-devtools-errors`     |
| #375  | US2.6 | Story | Show why the app could not mount                                  | `P2`, `browser-tests`         | `feature/375-devtools-failure`    |
| #376  | US2.7 | Story | Show the component tree and the card of a component               | `P2`, `browser-tests`         | `feature/376-devtools-components` |
| #377  | US2.8 | Story | Pick a component by clicking it on the page                       | `P2`, `browser-tests`         | `feature/377-devtools-picker`     |
| #378  | US2.9 | Story | Show signals, their values and their readers                      | `P2`, `browser-tests`         | `feature/378-devtools-signals`    |
| #379  | US3.1 | Story | Ship the development build and the types of the hook              | `P3`, `documentation`         | `feature/379-hook-switch-on`      |
| #380  | US3.2 | Task  | Fix the size budgets and check access for the first tools release | `P3`, `browser-tests`         | `feature/380-devtools-closing-1`  |
| #381  | US3.3 | Task  | Prepare the release 3.3.0                                         | `P3`, `documentation`         | `feature/381-release-3-3-0`       |
| #382  | US3.4 | Task  | Add the release workflow of ecmact-devtools and prepare 0.1.0     | `P3`, `github_actions`        | `feature/382-devtools-release`    |
| #383  | US3.5 | Story | Document the dev tools                                            | `P3`, `site`, `documentation` | `feature/383-devtools-guide`      |
| #384  | US3.6 | Story | Register the dev tools in the starters                            | `P3`, `enhancement`           | `feature/384-devtools-starters`   |
| #385  | US4.1 | Story | Show stores and their last changes                                | `P4`, `browser-tests`         | `feature/385-devtools-store`      |
| #386  | US4.2 | Story | Show the route, its params and the history                        | `P4`, `browser-tests`         | `feature/386-devtools-router`     |
| #387  | US4.3 | Task  | Close the second tools release and prepare 0.2.0                  | `P4`, `documentation`         | `feature/387-devtools-closing-2`  |
| #388  | US5.1 | Story | Show the requests of createHttp                                   | `P5`, `browser-tests`         | `feature/388-devtools-network`    |
| #389  | US5.2 | Task  | Close the third tools release and prepare 0.3.0                   | `P5`, `documentation`         | `feature/389-devtools-closing-3`  |

Three S, twenty M, six L.

## 10. To decide

Answered by the owner on 24 December 2026 (D234): Q-A (a), Q-B (a), Q-C (a). The options stay as the record. Everything else is decided in section 4 and may be reversed by him.

- **Q-A. May the hook merge into `main` before `v3.2.0`, switched off?** The hook belongs to 3.3.0 (Q3), and 3.2.0 is not tagged yet (#172 to #174 are open). If the hook stories merge first, the package of 3.2.0 differs from one built without them in two places: its source maps `dist/index.js.map` and `dist/index.cjs.map` carry in `sourcesContent` the changed library files, with their guarded calls to the hook and the silent factories (not `hook.ts` itself, which the bundler drops), and `dist/` gains declaration files (`devtools/flag.d.ts`, `devtools/flagOn.d.ts`, `devtools/hook.d.ts`, `types/devtools.d.ts`) while existing ones such as `signals/signals.d.ts` change; none is reachable through `exports`. The two files that run, `dist/index.js` and `dist/index.cjs`, stay identical byte for byte: measured for the flag and a partial hook, and for the complete hook a gate that every hook story has to pass, not a fact yet. (a) Merge switched off, as PO1: track A starts now, and 3.2.0 ships those maps and declaration files. (b) The hook stories wait for the tag `v3.2.0`: 3.2.0 holds nothing of the hook; only US0.1 to US0.4 can run until then, and the agent and everything after it wait with the hook. (c) An integration branch for track A until the tag: nothing in 3.2.0, but the branch drifts from `main` under #240 and the work of 3.2, and the tools on `main` cannot be tested against it. Recommendation: (a), provided the owner accepts those lines in the maps and unreachable declaration files in 3.2.0; nothing that runs and nothing documented changes, and (b) costs the lead of the whole track. If 3.2.0 must hold nothing of 3.3, then (b).
- **Q-B. What AC-40, AC-45 and AC-55 are checked on, once the starter changes.** The three criteria name the starter of today: the tree "mount #app", `<em-app>`, `<em-logo>`, `<em-counter>` and one row `count`. #172 makes the starter a router app in the light DOM and merges before 3.2.0, so before AC-55 can be recorded; #270 redraws its page. A freshly scaffolded project will then show more components and a row "route". (a) AC-40 and AC-45 run on the fixture of PO19, which keeps the three components; AC-55 is recorded on the scaffolded `base` project of that day: the indicator, its own tree under "mount #app" and its `count` row, with a capture. This departs from the letter of AC-55, so the owner's yes is a decision of his; a session does not edit the specification. (b) The browser tests scaffold the live template: AC-40 and AC-45 follow the starter and are rewritten with #172, #270 and every later change of it, and the two epics block each other. (c) The criteria to the letter: the starter keeps the three components, which contradicts #172. Recommendation: (a).
- **Q-C. Who merges the story pull requests?** `AGENTS.md` gives sessions the merge for #240, #283 and #288, not for #289. (a) The same rule: a session merges each story once CI is green and the review the story requires is done with its "Agree" findings fixed. Tags and publications stay the owner's, so nothing reaches npm without him; what a merge does make public, because Cloudflare deploys from `main`: the guide page, its API rows and `llm/` on the site (US3.1, US3.3, US3.5, US4.3, US5.2), the starter preview (US3.6), and from US1.1 on the library's source map and declarations that the playground serves. (b) As (a), but the stories with public text or the starter (US3.1, US3.5, US3.6, US4.3, US5.2) wait for the owner to read them first; the chain to the releases then stops five times for him. (c) The owner merges every story: twenty-nine stops. Recommendation: (a); a line for #289 is then added to the autonomy section of `AGENTS.md`.

## 11. Risks of the plan

- R-P1. **A hook story changes the production files.** Then 3.2.0 would carry a change nobody planned. The `--base` check is a gate of every track A story and its output is in the record; a difference stops the story.
- R-P2. **The engine job runs out of its 15 minutes.** It already builds the playground; the workspace adds a pack, its build and about sixty cases in fourteen files, one after another (PO8). Not measured. US0.2 and every story with browser cases record the time per engine; above 12 minutes the story reports. Remedies in order: a cached build, a server and a fixture copy per file with parallel files, a job of its own (a new required check, the owner's).
- R-P3. **The circle of PO2 in WebKit** is not confirmed: the run hangs on the machine of the spike, with the flag off too. CI decides in US1.1; the fallback is two swapped modules, which goes to the owner because of DO19.
- R-P4. **3.2.0 is late.** US3.1 and everything after it wait for the tag `v3.2.0`; the tools up to US2.9 do not (PO9).
- R-P5. **The hook is frozen in 3.3.0 before Store, Router and Network are built.** Their records exist and are tested from US1.4 and US1.5 on, the registries from US2.1 (PO21), US3.2 walks the table of 7.3, and protocol 1 may still gain optional members (DO18); a missing member goes to the owner.
- R-P6. **The order of the publications, each the owner's** (R11): `v3.3.0`, then `ecmact-devtools` 0.1.0, then `create-ecmact-v0.7.0`; later each tools release before its `create-ecmact` release. A `create-ecmact` tagged first gives a starter that cannot install. Seven tags and one publication by hand in all; US3.6 cannot be verified end to end before the first two (AC-55).
- R-P7. **A second `ecmact` in `node_modules`.** With the peer written, npm installs the registry's copy there (verified, section 3). The aliases keep every build and test on `src`; the test of US3.4 guards it.
- R-P8. **The starter changes under the tools** (#172, #270, #271). PO19 keeps the tests off the template, Q-B settles AC-55, section 7.3 orders the files.
- R-P9. **`llm/` is changed by the session of #240 too.** A story that changes the guide takes `main` in right before its pull request.
- R-P10. **The shortcut is taken** (R3). The owner's trial is before 0.1.0; the option `shortcut` exists from US0.1.
- R-P11. **A 3.2.x patch after the switch-on.** Between US3.1 and `v3.3.0` a build of `main` has the `development` condition. PO22 keeps the window to US3.1, US3.2 and US3.3; a patch in it is cut from the commit before US3.1.
- The risks R1 to R17 of the specification stand. The spike closed the first half of R4 and R5 for the cases of section 3 and R9 for constructed stylesheets.

## 12. Coverage

Checked by a script against the specification, not by eye: its section 5 defines 96 requirement ids and 75 criteria; every requirement id stands in the "Requirements" line of at least one story of section 6, every criterion has a row below, and the rows and the "Criteria" lines of the stories agree in both directions. US3.3 and US3.4 prepare versions and close no criterion. "unit: a/b" is the test file `tests/a/b.test.ts` of `packages/devtools`, or of the root where the path is written out; "browser: x" is `packages/devtools/tests/browser/x.test.ts` in three engines; "script" is a check of the repository; "record" a check by hand written into the record.

| Criterion | Stories                           | Verified by                                      |
| --------- | --------------------------------- | ------------------------------------------------ |
| AC-01     | US1.2 to US1.5                    | unit: a recording tap at each call site          |
| AC-02     | US1.3                             | unit: `tests/signals/signals`                    |
| AC-03     | US1.2 to US1.5                    | unit: a tap whose every member throws            |
| AC-04     | US1.1, US1.2, US3.1               | script `test:hook` (CI)                          |
| AC-05     | US1.1 to US1.5, US3.1             | script `check-hook.ts --base`, recorded          |
| AC-06     | US1.4                             | unit: `tests/http/dispatch`                      |
| AC-07     | US1.1 to US1.5                    | unit: the project `dom-dev`                      |
| AC-08     | US3.1                             | unit: `tests/index`; `test:consumer`             |
| AC-09     | US1.2                             | library browser run: `copies`                    |
| AC-10     | US2.2, US2.7                      | browser: plugin                                  |
| AC-11     | US0.2                             | script `test:build` (CI)                         |
| AC-12     | US0.1, US0.2                      | unit: plugin/plugin; script `test:build`         |
| AC-13     | US2.2                             | browser: plugin                                  |
| AC-14     | US0.4                             | unit: plugin/frame                               |
| AC-15     | US0.3                             | unit: plugin/transform                           |
| AC-16     | US2.2, US2.7                      | browser: plugin                                  |
| AC-17     | US2.2, US2.6                      | browser: plugin, failure                         |
| AC-18     | US2.4, US3.2, US4.3, US5.2        | browser: plugin                                  |
| AC-19     | US2.2                             | browser: indicator                               |
| AC-20     | US2.2                             | browser: indicator                               |
| AC-21     | US2.2, US2.3                      | browser: indicator, panel                        |
| AC-22     | US2.2, US2.3                      | browser: indicator, panel                        |
| AC-23     | US2.2, US2.3                      | browser: indicator, panel                        |
| AC-24     | US2.5                             | browser: errors                                  |
| AC-25     | US2.5                             | browser: errors                                  |
| AC-26     | US2.5                             | browser: errors                                  |
| AC-27     | US2.1, US2.5                      | unit: agent/errors, panel/tabs/errors            |
| AC-28     | US2.1                             | unit: agent/install                              |
| AC-29     | US2.6                             | browser: failure                                 |
| AC-30     | US2.6                             | browser: failure                                 |
| AC-31     | US2.6                             | browser: failure                                 |
| AC-32     | US2.6                             | browser: failure                                 |
| AC-33     | US2.6                             | browser: failure                                 |
| AC-34     | US2.3                             | browser: panel                                   |
| AC-35     | US2.4                             | browser: panel                                   |
| AC-36     | US2.3                             | browser: panel                                   |
| AC-37     | US2.4                             | browser: panel                                   |
| AC-38     | US2.1, US2.9                      | unit: shared/messages, agent/signals             |
| AC-39     | US2.4                             | browser: panel                                   |
| AC-40     | US2.7                             | browser: components                              |
| AC-41     | US2.7                             | browser: components                              |
| AC-42     | US2.8                             | browser: components                              |
| AC-43     | US2.7, US2.8                      | browser: components                              |
| AC-44     | US2.7                             | unit: agent/components                           |
| AC-45     | US2.9                             | browser: signals                                 |
| AC-46     | US2.9                             | browser: signals                                 |
| AC-47     | US2.9                             | unit: agent/signals, shared/text                 |
| AC-48     | US2.9                             | browser: signals, Chromium only                  |
| AC-49     | US4.1                             | browser: store                                   |
| AC-50     | US4.2                             | browser: router                                  |
| AC-51     | US4.1, US4.2                      | unit: agent/stores, agent/routers                |
| AC-52     | US5.1                             | browser: network                                 |
| AC-53     | US5.1                             | unit: agent/requests, shared/mask                |
| AC-54     | US3.6                             | script `test:template`                           |
| AC-55     | US3.6                             | record, by hand (Q-B)                            |
| AC-56     | US3.1, US3.5, US3.6, US4.3, US5.2 | unit: scaffold, translation; `test:llm`          |
| AC-57     | US3.6                             | script `check-template.mjs`                      |
| AC-58     | US0.2, US3.2, US4.3, US5.2        | script `size` of the workspace (CI)              |
| AC-59     | US1.2, US2.2, US2.9, US3.2        | script `bench:hook`, recorded                    |
| AC-60     | US3.2, US4.3, US5.2               | browser: access                                  |
| AC-61     | US2.4                             | unit: ui/theme                                   |
| AC-62     | US1.1, US1.2                      | unit: `tests/devtools/hook`; `test:structure`    |
| AC-63     | US1.5                             | unit: `tests/router/router`                      |
| AC-64     | US1.3                             | unit: `tests/widget/widget`                      |
| AC-65     | US2.1, US2.2                      | unit: agent/install; browser: plugin             |
| AC-66     | US1.2, US1.4                      | unit: `tests/devtools/hook`, `tests/core/errors` |
| AC-67     | US1.4                             | unit: `tests/store/store`                        |
| AC-68     | US2.1, US2.5, US2.9               | unit: shared/mask, shared/text                   |
| AC-69     | US2.6                             | browser: failure                                 |
| AC-70     | US2.3, US2.5                      | browser: panel, errors                           |
| AC-71     | US2.9                             | browser: signals                                 |
| AC-72     | US2.6                             | browser: failure                                 |
| AC-73     | US1.3 to US1.5                    | unit: signals, store, resource, router           |
| AC-74     | US2.7                             | browser: components                              |
| AC-75     | US1.4, US1.5                      | unit: store, router                              |

## 13. Review and changes

Version 1.0 was reviewed by `sdd-reviewer` on Opus 5.6: nineteen findings, sorted by the coordinating session, none rejected. Where each went:

- Agree 1 (blocking). One swapped module is enough, DO19 holds: PO2 rewritten, the question about two modules removed, US1.1 no longer waits for it, PC-01 added, section 3.
- Agree 2. What reaches 3.2.0 was understated: PO1 and Q-A name the source maps and the declaration files, and the byte identity as a gate of each hook story.
- Agree 3. `^0.1.0` excludes 0.2.0: PO18, US4.3, US5.2, two more tags in section 8, R-P6.
- Agree 4. A clean 3.2.x patch: the switch-on is US3.1, right before the closing (PO22, R-P11).
- Agree 5. The fixture: packed and unpacked from US0.2 on (PO9).
- Agree 6. Coverage: AC-21 split with US2.3; US2.2 depends on US0.3 for AC-13; AC-03 in US1.3 to US1.5; `tabs/components.ts` in US2.9; P06 with a test in US2.7; G09 in US4.1, US4.2 and US5.1; a dev server in AC-57.
- Agree 7. The types: `src/types/devtools.ts` in US1.1, the agent depends on it, `@em/*` named, AC-65 on the real build in US2.2.
- Adjust 8. Tailwind: the real plugin as a development dependency of the workspace (PO19).
- Agree 9. `fileParallelism: false` (PO8), R-P2 restated.
- Agree 10. Three stories split, ids renumbered in delivery order: twenty-nine stories.
- Agree 11. The first publication by hand without provenance; the guard stays (section 8, US3.4, PO17).
- Agree 12. The version of a copy: PO2, PC-02, the footer in US2.3.
- Agree 13. The registries of release 1: PO21.
- Agree 14. AC-01 of US1.4 and US1.5 in the tests of their call sites.
- Agree 15. R-P7 is a verified fact with a test in US3.4.
- Agree 16. The guide depends on US3.3.
- Agree 17. The sync of `ecmact-claude` in section 8.
- Agree 18. One recommendation in Q-C.
- Adjust 19. Shorter: the requirement table is replaced by the script's check of the stories, the spike and section 5 are cut, the F3 table lost two columns.

Other changes in 1.1: the questions are Q-A to Q-C (the second, third and fourth question of 1.0, whose first one is gone); two findings of section 5 moved from "not verified" to section 3.

**The second look** (`sdd-reviewer`, Opus 5.6, on 1.1): the nineteen findings are fixed, fourteen new ones, all Agree, worked into the same version:

- N1 (blocking). Store and Router could slip into 0.1.0: US4.1 depends on US3.4, and 0.1.0 is published from the commit of US3.4.
- N2. A tab story raises the panel's budget itself (PO14).
- N3. The setup of the fixtures builds what it packs (PO9, US0.2).
- N4. `floor.test.ts` belongs to US2.5.
- N5. US3.3 is reviewed before the tag.
- N6, N10. Q-C names everything a merge makes public, Q-A what the maps carry.
- N7, N13. The library's tests were run again on the exact form of PO2, Firefox included (section 3).
- N8, N9, N11, N12, N14. The size record in US2.2, `src/index.ts` of the scaffolder in US3.6, the rule about `attach` in US3.1, the build part of AC-15 in US0.3, a changed default shortcut in US3.4.
