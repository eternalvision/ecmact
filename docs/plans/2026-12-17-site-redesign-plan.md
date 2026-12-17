# Plan: ECMact site redesign "Foundry"

- Version: 1.0 (2026-12-17)
- State: draft for comments. It stays a draft until the owner writes "approved"
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`), in the session that wrote the specification. The rule allows a specification and a plan in one session; the exception is recorded here and goes into the handoff. No code is written in this phase
- Specification: [2026-12-17-site-redesign-spec.md](2026-12-17-site-redesign-spec.md), version 1.5, approved by the owner on 2026-12-17 (D107)
- Tracker: GitHub Issues of `eternalvision/ecmact`. No milestone and no issue exists for this work. Section 7 proposes them; nothing is created before the owner's "create"
- Materials: `docs/sessions/17122026-SiteRedesign/`: `concepts.html` (concept A, W01 to W06), `screens-1.html`, `screens-2.html` (W07 to W17), `widgets/` (the twenty-two looks of W10), `cast.js` (the sketch of the light)
- Not reviewed: this version was not read by `sdd-reviewer`, and neither were the versions 1.2 to 1.5 of the specification

The specification says why, this plan says how, in which order and how each step is verified. Requirement ids (T01, H07, ...) and wireframe ids (W01 to W17) are the specification's. The decisions of this plan are PL1 to PL16 (section 3). The acceptance criteria are numbered inside each story and quoted as "US3.2 AC-03".

## 1. Order of delivery

Seven phases, twenty-three stories. A story is one issue, one branch from `main` and one pull request. A phase can ship without the next one: after every merge the public site is whole, in a mixed state that section 8 (Q3) describes.

| Phase | What ships                                                                                  | Stories        | Starts after                        |
| ----- | ------------------------------------------------------------------------------------------- | -------------- | ----------------------------------- |
| P0    | The baselines of size and frame time on `main`, and the probes of what could not be checked | US0.1          | the plan is approved, issues exist  |
| P1    | Tokens, the two themes, the fonts, the header and footer, the starter dialog                | US1.1 to US1.4 | US0.1                               |
| P2    | The calm pages: guides, code card, examples frame, the gallery page around the widgets      | US2.1 to US2.5 | P1                                  |
| P3    | The home page: the four blocks, the scroll motion, the light of the cast panel              | US3.1 to US3.3 | P1, US2.2, US2.4                    |
| P4    | The widget gallery: new looks of the eight, the fourteen new widgets, the host pages        | US4.1 to US4.7 | P1, US2.5, the owner's answer to Q1 |
| P5    | The mark, the README images, the starter                                                    | US5.1, US5.2   | US1.1                               |
| P6    | The closing pass over every page, the records, the handoff                                  | US6.1          | P1 to P5                            |

- The main line is sequential: P0, P1, P2, P3. P4 and P5 depend only on P1 (and US2.5) and may run beside P3, one story at a time per line.
- Inside P4 the order is US4.1, US4.2, then US4.3 to US4.6 in any order, then US4.7.
- The stops for the owner are in section 6: the limits of size and frame time before US3.3 and US4.7 merge, the answer to Q1 before US4.1 starts, and a look that cannot honour a documented custom property (V03).
- A review by `sdd-reviewer` closes each phase. The stories of area N (US4.1, US4.5, US4.6) are also reviewed one by one, because they handle other origins and data that is not trusted. One review of the whole feature closes P6.

## 2. Common rules for every story

- Branch `feature/<issue number>-<slug>` from `main`, one story per branch and pull request. The pull request has a title only.
- Commits: one-line Conventional Commits in English, lowercase, a hyphen instead of a dash, no body, no attribution.
- The gate before a commit is the one of `AGENTS.md`: `npm run lint && npm run format:check && npm run typecheck && npm test`, on Node 22. A story that changes a file under `packages/create-ecmact/template` also runs `npm run build:all && npm run test:template`.
- Autonomy follows `AGENTS.md`: a session decides what is not critical and reports it; a breaking change of the 3.x API, a tag, a publish, a new runtime dependency and a deletion of data are the owner's. This plan adds the stops of section 6.
- The library does not change. No story touches `src/` of the library, adds a runtime dependency to it or changes a documented behaviour of 3.x. A story that seems to need it stops and asks. `npm run size` shows the rows of the library equal to `main` (P05).
- No development dependency is added (P05). Playwright and `pngjs` are already there for the session scripts.
- Site code: imports through the aliases only (`@site/...`, `ecmact`), named arrow function exports, a JSDoc block on every function, interface and interface member in `src`.
- Tests: every `packages/site/src/**/x.ts` has `packages/site/tests/**/x.test.ts`, coverage stays at 100%. The site tests run in happy-dom only. What happy-dom cannot show (pixels, WebGL, real fonts, frames, the request list) is checked by a session script.
- Session scripts live in `docs/sessions/17122026-SiteRedesign/build/*.mjs` (linted by the existing block of `eslint.config`). They run against `vite build` served by `vite preview` under the base path, they answer the origins of area N from fixtures (N09), and their output is recorded in the pull request. They are outside the gate.
- Documentation and site strings exist in English and Russian, block for block (D84). A change in `packages/site/src/content/docs/x.ts` has the matching change in `ru/x.ts`; a new key of `content/messages.ts` has both languages. Russian is written from the meaning with the glossary of `CONTRIBUTING.md`.
- A measured number in a document or on the site comes from `npm run size`, `npm run bench` or the session script of section 7.7 of the specification, and says where it was measured. No number is estimated.
- The sheets are the reference for the look. A story that needs a state the approved sheets do not draw draws it first and shows the owner the capture (section 6 of the specification).
- The files of `docs/sessions/17122026-SiteRedesign/` are sketches. Nothing is copied from `cast.js`, `widgets/*.js` or the branch of 9 December as code; each is written anew in the conventions of the site.
- Sessions and models: implementation runs in new sessions through `sdd-implementer` (Sonnet), review through `sdd-reviewer` (Opus), searches through `sdd-scout`. After two failed attempts a task goes one tier up. Every report names its model.
- A gap found inside a story is closed in the story and reported. A defect outside it becomes an issue proposal, not a side fix.
- At the end of a phase: `docs/handoff.md` is updated, and the folder of the project in the Obsidian vault.

## 3. Decisions of this plan

These are choices inside the approved specification, made by this session with the alternatives it considered. The owner may reverse any of them; the questions that are his alone are in section 8.

| Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Alternatives considered                                                                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PL1  | The order of section 1: the shell first, the calm pages, the home page, then the gallery. The specification asks for it (section 8, "the size of the work").                                                                                                                                                                                                                                                                                                                                                                                                                     | The home page first: it needs the tokens, the fonts and the header anyway. One branch for everything: against the rule of one story per branch.                                                 |
| PL2  | US1.1 changes the tokens of the whole site in one story, in the layouts of today. Every later story changes a layout, not the colours.                                                                                                                                                                                                                                                                                                                                                                                                                                           | New tokens page by page: two colour systems live side by side for weeks.                                                                                                                        |
| PL3  | The home page ships in three steps: US3.1 with the still cast panel (the CSS lights, the final state of M04 and M08), US3.2 with the scroll motion and the pause control, US3.3 with the shader. Each step is a page that works.                                                                                                                                                                                                                                                                                                                                                 | One story for the whole home page: too large to review, and the fallback state would be tested last instead of first.                                                                           |
| PL4  | The motion module of M07 is `packages/site/src/lib/motion.ts`. It gets the drawing context through one function in a file of its own, `packages/site/src/lib/gl.ts`, which the tests replace with `vi.mock`. The two shader sources are string constants of the module. The names of the files are the implementer's to adjust.                                                                                                                                                                                                                                                  | The WebGL program in a second module: M07 says one module. A context passed as an argument from `pages/home.ts`: the page would hold the seam.                                                  |
| PL5  | The ceiling of the shader follows the text, not a fixed height. The lower edge of the lowest text that has no background of its own is measured when the panel changes its size (one layout read per resize) and given to the shader; above that line plus a margin the luminance is capped. The cap is set so that the computed worst case of the secondary text `#d8c9b4` is at least 5.0:1 by the sRGB curve: 4.5:1 is required, the rest is the margin for the grain (the sketch has 4.60:1 at a cap of 0.085; a cap of about 0.074 gives 5.0:1, to compute again in US3.3). | The fixed line of the sketch at 30% of the height: text in the bottom fifth has 3.68:1 and 3.27:1 (specification 2.1). A background behind every text: changes the approved look of W01.        |
| PL6  | The shader reads its colours from the cast tokens once, when the program starts (one `getComputedStyle`). The cast panel is dark in both themes (A07), so a theme change does not change them.                                                                                                                                                                                                                                                                                                                                                                                   | Colours in the script, as the sketch has them: against M01. Reading them every frame: a style read per frame, against P02.                                                                      |
| PL7  | The pointer handler of the cast panel reads no layout. The rectangle of the panel is cached on resize and once per scroll frame; the handler records `clientX`, `clientY` and the time; the frame converts them.                                                                                                                                                                                                                                                                                                                                                                 | `getBoundingClientRect` on every `pointermove`, as the sketch does: against P02.                                                                                                                |
| PL8  | A shader that does not compile or link leaves no line in the console and nothing thrown: the panel shows the CSS lights (M08). The sketch logs the error; that is not copied.                                                                                                                                                                                                                                                                                                                                                                                                    | Logging in production: noise on a visitor's page for a state the fallback already covers.                                                                                                       |
| PL9  | G11: the joined sample is a new section of `content/docs/routing.ts`, placed before "Next step", with a heading of its own; the fact about the tests is one sentence in the section "Testing" of `content/docs/tooling.ts`. Both in `ru/` as well.                                                                                                                                                                                                                                                                                                                               | The sample in `getting-started` (it would use three guides the reader has not met), in `state` or in `http` (the router is the frame of the sample). The fact in `limitations` (it is not one). |
| PL10 | The fourteen tags are the names of the sheet: `market-chart`, `rate-swap`, `project-card`, `pin-pad`, `weather-strip`, `code-sheet`, `mail-slip`, `sky-feed`, `blog-roll`, `news-wire`, `now-playing`, `film-strip`, `name-badge`, `link-tree`. Each is one file `packages/site/src/widgets/<camelName>.ts`, as the eight are.                                                                                                                                                                                                                                                   | One element with a `kind` attribute, as `8837c13` had: against V06.                                                                                                                             |
| PL11 | One widget bundle, as today, so that a host page keeps the two lines the sheet shows. Its size is measured (V05) and the owner fixes the limit. If the limit cannot be held, the second choice is to split the four network widgets into a bundle of their own.                                                                                                                                                                                                                                                                                                                  | One file per widget: twenty-two addresses to document. Two bundles from the start: decided before anything is measured.                                                                         |
| PL12 | Seven host pages, as W10 draws them: `cafe`, `terminal`, `zine` and `kids` keep their four widgets each; `newsroom`, `portfolio` and `travel` are new and carry the fourteen (five, five and four).                                                                                                                                                                                                                                                                                                                                                                              | The fourteen spread over the four pages of today: each would hold seven or more.                                                                                                                |
| PL13 | The code the network widgets share is one module, `packages/site/src/widgets/net.ts`: the list of origins (N01), the request with `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, a time limit and an abort, the three states (sample, live, unavailable), and the rule "only near the window, not in a hidden tab" (N06).                                                                                                                                                                                                                                               | The same code in each of the four widgets: four places to keep the rules of N04 and N05.                                                                                                        |
| PL14 | The frame of the player starts with `sandbox="allow-scripts"` alone. A further grant (`allow-same-origin`, `allow-popups`) is added only when the probe of US0.1 shows that the player does not work without it, and the reference names why. The set of the sketch (`allow-scripts allow-same-origin allow-popups`) is the upper bound.                                                                                                                                                                                                                                         | The set of the sketch as it is: N07 asks for the smallest set.                                                                                                                                  |
| PL15 | Text inside a widget follows what the eight do today: the three strings of the network states (section 7.4) are shown in the language of the page, numbers and dates follow the `lang` of the page as `widgets/kit.ts` does, and the sample content of a widget is not translated.                                                                                                                                                                                                                                                                                               | Every sample text in two languages: twenty-two sets of sample content doubled, for content that stands for the host's own.                                                                      |
| PL16 | The cards of the fan on the home page are set in Geist and the system stacks. The home page loads no font of a widget look (P01, P04, F06). Reversed only by the owner's answer to Q1.                                                                                                                                                                                                                                                                                                                                                                                           | The display face of each of the five looks on its card: up to six more font files on the home page.                                                                                             |

## 4. Facts this plan relies on

Checked in the working tree of `docs/site-redesign-concepts` at `c8b58cc` on 2026-12-17; the remote-tracking `origin/main` was `b29b37b` (not fetched again for this plan).

- The site is `packages/site`: `src/app` (`app.ts`, `router.ts`, `theme.ts`), `src/content` (`messages.ts`, `features.ts`, `widgets.ts`, `api.ts`, `docs/*.ts` and `docs/ru/*.ts`, twenty guides each), `src/demos` (twelve examples and `index.ts` with `styleAxes`), `src/lib` (`brand.ts`, `highlight.ts`, `title.ts`, `paths.ts`, `links.ts`, `anchors.ts`, `frame.ts`, `clipboard.ts`, ...), `src/pages` (`home.ts`, `docs.ts`, `examples.ts`, `widgets.ts`, `notFound.ts`), `src/ui` (`header.ts`, `footer.ts`, `logo.ts`, `themeToggle.ts`, `languageToggle.ts`, `copyButton.ts`, `codeBlock.ts`, `demoFrame.ts`, `sidebar.ts`, `toc.ts`, `blocks.ts`, `skipLinks.ts`), `src/widgets` (the eight, `kit.ts`, `api.ts`, `bundle.ts`, `index.ts`), `src/styles/site.css` (1318 lines), `index.html`, `vite.config.ts`, `vite.widgets.config.ts`, `public/` (`favicon.svg`, `favicon.png`, `ecmact-logo.png`, `hosts/` with four pages and `data/`).
- `packages/site/tests` mirrors `src`, with the helpers `helpers.ts`, `inventory.ts`, `looks.ts`, `content/translation.ts`, `content/validate.ts`, `pages/docAnchors.ts`, `widgets/helpers.ts`.
- `tests/looks.ts` holds the pairwise rule (`tooAlike`) and the caps (`overLimits`): two sharp, five dark, two monospace, two label sets today. `src/content/widgets.ts` holds the look row of a widget.
- The header of today links the starter as an outside link (`src/ui/header.ts`, `external.starter`). `content/features.ts` is read by `pages/home.ts` and by two tests, and by nothing else.
- `.github/workflows/pages.yml` deploys the site on every push to `main` that changes `packages/site/**`, `src/**` or the template, and copies `index.html` to `404.html`.
- The scripts of the root: `size`, `bench`, `brand:images`, `build:all`, `test:template`. The session scripts of the earlier redesign are in `docs/sessions/19112026-DocsRedesign/build/` (`measure.mjs`, `states.mjs`, `hosts.mjs`, `hosts-shots.mjs`, `pairs.mjs`, `gallery.mjs`, `widgets.mjs`, `starter.mjs`).
- The tracker has the milestones "Browser tests", "Documentation redesign", "ECMact 3.1", "PDF widgets 0.1" and "ECMact 3.2", and the labels `P0` to `P5`, `enhancement`, `documentation`, `bug`, `browser-tests`, `github_actions`, `pdf`. Issue #172 (the router starter) and #173 (the guides of 3.2) are open.
- The sheet: `widgets/` holds twenty-two pairs of files and `_base.css`. The looks ask Google Fonts for twenty-three families (`WIDGET_FONTS` in the scripts), linked into the document, because `@font-face` inside a Shadow DOM does not load a font. `widgets.js` asks Coinbase and Bluesky for the live column; `now-playing.js` frames `https://spotify-widget.eternalvision.cc/embed` with `sandbox="allow-scripts allow-same-origin allow-popups"` and shows a panel "Not playing" outside the live state.
- `cast.js` at `827b5a9`: the colour never exceeds its alpha, and the still state puts the light at rest. Still different from the specification: the colours are written in the script (M01), the handler reads `getBoundingClientRect` on every `pointermove` (P02), a compile error is logged, the ceiling is a fixed line (A01).

Not verified, and where it is checked:

| What                                                                                                                                                                                        | Checked in                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| The four services of area N: that they answer a browser of another origin, the shape of an answer, their limits and their terms for this use                                                | US0.1                         |
| The host of the pictures that a Bluesky answer names                                                                                                                                        | US0.1                         |
| That the `/embed` page of the player may be framed, what it shows when nothing plays, and which sandbox grants it needs                                                                     | US0.1                         |
| WebGL in the headless Chromium, Firefox and WebKit of the installed Playwright                                                                                                              | US0.1                         |
| The licence, the Cyrillic coverage and the subset size of each of the twenty-three families of the looks                                                                                    | US0.1, if Q1 is answered A, D |
| That `color-scheme` on a frame element reaches the page inside it in the three engines                                                                                                      | US1.4                         |
| That the tags of PL10 match the fourteen kinds of V01 one to one (read from the file names of the sheet)                                                                                    | US4.1                         |
| Whether the starter of #172 uses a store and the HTTP client                                                                                                                                | US5.2                         |
| The gates of the branches that are not merged (`feature/172-app-starter`, `design/session-2026-12-09`)                                                                                      | not needed by this plan       |
| The shader on a real device and in any engine, the frame time, every "derived" and "proposed" colour of the specification in a browser                                                      | US3.3, US6.1                  |
| That no link of the site or of the README points into a block that leaves the home page                                                                                                     | US3.1                         |
| What GitHub Pages sends as headers for a font file asked by a page of another origin (it matters only for a host outside the site that embeds the bundle, and only if Q1 brings font files) | US4.1                         |

## 5. Stories

Each story lists its changes, the requirements and screens it covers, its acceptance criteria, its tests, its estimate and what it depends on. "Browser script" means a session script (section 2). Every story also passes the gate and keeps the rules of section 2; that is not repeated as a criterion.

### P0. Measure and probe

### US0.1 Baselines and probes

As the owner I want the numbers of today and the answers to what could not be checked before any code, so that the limits and the requirements of area N rest on facts.

- Changes: new session scripts in `docs/sessions/17122026-SiteRedesign/build/` (the measuring script of section 7.7 of the specification; a probe script) and their records in `docs/sessions/17122026-SiteRedesign/measure/`. No file of `packages/` changes.
- Requirements: P01 and V05 (the baseline), section 7.7; the open points of section 4. Wireframes: no screen.
- AC-01 The record holds, for `main` at a named commit, the output of `npm run size` and the sizes and traces of the home page by section 7.7 (two profiles, with five runs each, the median and the worst run), with the machine, the system, the Node version and the Chromium version.
- AC-02 The record answers each row of "Not verified" of section 4 that names US0.1, or says "could not be checked" with the reason.
- AC-03 For the player the record lists, for each sandbox set tried from `allow-scripts` up, whether the player works, and what the page shows when nothing plays (Q2).
- AC-04 Error case: a probe that contradicts a requirement (the player refuses to be framed, a service refuses a browser of another origin, WebGL is missing in an engine) stops the story with a question to the owner, and no story that depends on that requirement starts.
- AC-05 Edge case: the probes send no cookie, no credential and no personal data, and the record holds none; a probe that gets no answer within its time limit is recorded as such and does not hang the script.
- Tests: none in the gate; the scripts are linted.
- Estimate M. Depends on: nothing.

### P1. Foundation

### US1.1 Tokens and the two themes

As a visitor I want the site in the bronze tokens, dark by default and light when my system or my choice says so, so that every page reads well in both.

- Changes: `packages/site/src/styles/site.css` (the token sets of section 7.1 and every colour of the chrome through them, the scope that gives the cast panel and the code cards the dark set), `packages/site/src/app/theme.ts`, `packages/site/src/ui/themeToggle.ts`, `packages/site/index.html` (the early script, `theme-color`), `packages/site/src/content/messages.ts` (the names of the control), the tests `tests/app/theme.test.ts` (rewritten by section 7.6), `tests/ui/themeToggle.test.ts`, a new test of the early script and of its agreement with `themeStore`.
- Requirements: T01 to T06, A01 (the pairs of section 7.1), A07 (the scope). Wireframes: W06, W17.
- AC-01 With nothing stored the site is dark, light when the system prefers light, and follows a change of the system while open.
- AC-02 The control has the three states of T03; a choice survives a reload and is applied before the first paint (the early script reads `{ state: { mode }, version }` under `ecmact-site-theme`).
- AC-03 `color-scheme` and `theme-color` follow the theme in use, in the mode "system" and after a choice.
- AC-04 A test computes the contrast of every pair of section 7.1 in both themes and fails under 4.5:1.
- AC-05 Error case: with a storage that throws the site follows the system and the control still works for the visit; an unknown or broken stored value counts as "system".
- AC-06 Edge case: no colour value outside the token blocks is left in `site.css` for the chrome (a test scans it), and the early script and `themeStore` agree on the key and the shape (a test reads both).
- Tests: unit (theme, toggle, early script, token and contrast test). Browser script: no dark frame for a visitor who chose light on a dark system.
- Estimate M. Depends on: US0.1.

### US1.2 Fonts

As a visitor I want Geist and Geist Mono from the site itself, in Latin and Cyrillic, so that no other origin is asked and Russian is not set in a fallback.

- Changes: new `packages/site/public/fonts/` (the woff2 subsets and `OFL.txt`), `packages/site/src/styles/site.css` (`@font-face` with `unicode-range`, the stacks without `IBM Plex Mono`), `packages/site/index.html` if a preload is needed, `CONTRIBUTING.md` (the fonts and their licence), a new test that scans `index.html` and `site.css` for addresses of another origin.
- Requirements: F01 to F06, P06. Wireframes: W01, W04, W16.
- AC-01 Geist (variable, 400 to 700) and Geist Mono (400, 500) are served as woff2 from the site, `latin` and `cyrillic`, with `font-display: swap`.
- AC-02 `OFL.txt` answers beside the font files in the built site, and `CONTRIBUTING.md` names the fonts and the licence.
- AC-03 Browser script: `document.fonts.check` passes for a Cyrillic string in Geist on the Russian home page, and the English home page requests no Cyrillic file.
- AC-04 Error case: with the font requests blocked, and with them delayed, the text of the first screen and its main action are readable in the fallback stack; the layout shift is recorded for the limit of P03.
- AC-05 Edge case: the scan fails on any `http` address of another origin in `index.html` or `site.css`.
- Tests: unit (the scan, the `@font-face` rules). Browser script (AC-03, AC-04).
- Estimate S. Depends on: US1.1.

### US1.3 Header, footer, controls, not-found

As a visitor I want the rounded bar, the pills and the footer of the sheets on every page, so that the chrome is one system.

- Changes: `packages/site/src/ui/header.ts`, `footer.ts`, `logo.ts`, `languageToggle.ts`, `copyButton.ts`, `skipLinks.ts`, `packages/site/src/pages/notFound.ts`, `packages/site/src/content/messages.ts`, `packages/site/src/styles/site.css`; the tests of these files (`tests/ui/header.test.ts` rewritten).
- Requirements: C01 (the bar; its "Starter" entry becomes the dialog link in US1.4), C02 to C05, A02 (the focus mark on the page and on both panels), A03. Wireframes: W05, W07, W08.
- AC-01 The bar shows the mark, the wordmark, the links Docs, Widgets, Examples, Starter and GitHub, the language control and the theme control on every page, in both languages.
- AC-02 Below 860 px the links open from a menu button with `aria-expanded` and `aria-controls`; every link and both controls are reachable by keyboard.
- AC-03 The install line copies its command, and reports success in text and to assistive technology.
- AC-04 The footer keeps its four groups and every link of today, npm among them, and loads nothing from another origin.
- AC-05 Error case: when the clipboard refuses, the copy button says so in text and to assistive technology, and nothing is thrown.
- AC-06 Edge case: an unknown address under `/docs/` and under the base path shows the not-found page with its two links; the focus mark has at least 3:1 on the page, on `--panel` and on `--panel-2` (the token test); every target is at least 24 px.
- Tests: unit (header, menu, footer, copy button, not-found, tokens of the focus mark). Browser script: captures against W07 and W08 at 1280 and 360 px in both themes.
- Estimate M. Depends on: US1.1, US1.2.

### US1.4 Starter dialog and the route `/starter-preview`

As a visitor I want to try the starter without leaving the page, and to open it by its own address, so that one click shows what `create-ecmact` gives.

- Changes: new `packages/site/src/ui/starterDialog.ts`, new `packages/site/src/pages/starterPreview.ts`, `packages/site/src/app/router.ts` (the route), `packages/site/src/lib/title.ts` and `paths.ts`, `packages/site/src/ui/header.ts` (the "Starter" link), `packages/site/src/content/messages.ts` (the strings of section 7.4 in both languages), `packages/site/src/styles/site.css`, `packages/site/vite.config.ts` (a plugin that applies to `serve` only and answers the address of the live starter with the template of the repository); tests for the two new files and the changed ones.
- Requirements: L01 to L08, C01 (the "Starter" entry), M06 (the dialog is calm). Wireframes: W14.
- AC-01 "Starter" is a link to `/starter-preview` with `aria-haspopup="dialog"`; a plain click or Enter opens a native `dialog` with `showModal()` and does not navigate; a click with a modifier key or the middle button follows the link.
- AC-02 The dialog has a visible title, a close button with a name, a link that opens the live starter in a new tab and a frame with a title of its own; the focus moves into it on open, and Esc and the close button return it to the control that opened it.
- AC-03 The frame gets its address on the first opening only: a page on which the dialog was never opened requests nothing of the starter, and a second opening does not load the frame again.
- AC-04 `/starter-preview` answers a direct load and a reload under the base path with the header, the footer, a heading, the frame and the link, and has its own title in both languages.
- AC-05 On the dev server the address of the live starter answers with the scaffold template; the plugin is not part of a build.
- AC-06 Error case: where `showModal` is missing the click follows the link and nothing is thrown; when the frame cannot load, the dialog still opens and closes and its link works.
- AC-07 Edge case: when the control that opened the dialog is not visible any more (the menu of a narrow screen closed), the focus goes to the menu button; at 360 px the dialog fits the window; with reduced motion it opens without a transition; the frame element carries the `color-scheme` of the theme in use.
- Tests: unit (dialog, page, router, title, header). Browser script: captures against W14, the request list before and after the first opening, and the `color-scheme` of the frame in the three engines (not verified until then).
- Estimate M. Depends on: US1.3.

### P2. Calm pages

### US2.1 Guide page

As a reader I want the three columns of W04 with the bronze marks, so that I know where I am in a guide.

- Changes: `packages/site/src/pages/docs.ts`, `packages/site/src/ui/sidebar.ts`, `toc.ts`, `blocks.ts`, `packages/site/src/styles/site.css`; their tests (`tests/ui/toc.test.ts` rewritten).
- Requirements: G01 to G05, G09, M06 (guides), A05 (guides). Wireframes: W04.
- AC-01 From 1100 px the page has the columns of G01; the current topic has the mark of G02 and `aria-current="page"`.
- AC-02 The list of sections marks the section in view and updates on scroll; the sizes of G04 hold.
- AC-03 Callouts, tables, the pager and the edit link use the tokens: patina for `note` and `tip`, bronze for `warning`.
- AC-04 Error case: where `IntersectionObserver` is missing the list of sections is shown without a mark and nothing is thrown.
- AC-05 Edge case: with reduced motion the mark still updates; below 1100 px the sections move to a disclosure and below 860 px the topics fold into the closed `details` of D44; the skip links and the focus move still work; no guide scrolls sideways at 360 px in either language.
- Tests: unit (docs page, sidebar, toc, blocks). Browser script: captures against W04 at 1280, 1000 and 360 px.
- Estimate M. Depends on: US1.3.

### US2.2 Code card with linked names

As a reader I want the name of a documented export in a code block to lead to its guide, so that I can follow the API from an example.

- Changes: `packages/site/src/ui/codeBlock.ts`, `packages/site/src/lib/highlight.ts`, `packages/site/src/content/api.ts` (the targets of the names), `packages/site/src/lib/links.ts` or `anchors.ts` where a target is resolved, `packages/site/src/styles/site.css`; their tests (`tests/ui/codeBlock.test.ts` rewritten).
- Requirements: G06, G07, G08, A07 (the code card). Wireframes: W05.
- AC-01 A code card has its file name, a copy button and the token colours; a long line scrolls inside the card and the `pre` takes the focus.
- AC-02 In a TypeScript block the name of a documented export is a link with a dotted underline to its guide or section.
- AC-03 Copy returns the original source, with no link text added.
- AC-04 Error case: a name inside a string or a comment is not linked, and a name with no guide is plain text.
- AC-05 Edge case: a test walks every link that the code blocks of the twenty guides produce, in both languages, and each target exists; a control or a scrollbar inside a card keeps the dark set in the light theme.
- Tests: unit (highlight, code block, the walk of AC-05).
- Estimate M. Depends on: US1.1.

### US2.3 Examples gallery and the frame of an example

As a visitor I want the examples in the new frame and the stages untouched, so that the twelve keep the looks the owner approved.

- Changes: `packages/site/src/ui/demoFrame.ts`, `packages/site/src/pages/examples.ts`, `packages/site/src/styles/site.css`; `tests/ui/demoFrame.test.ts`, `tests/pages/examples.test.ts`. No file under `packages/site/src/demos` changes.
- Requirements: X01 to X06, M06 (examples). Wireframes: W09.
- AC-01 `/examples` and `/examples/atlas` keep the twelve examples with their ids, groups, tabs, guide links and behaviour: the registry and the example tests pass without a change.
- AC-02 The frame (title, tabs, notes, stage bar) takes the tokens and the shapes of W09, and the source tab uses the code card of US2.2.
- AC-03 `git diff --stat main -- packages/site/src/demos` lists nothing.
- AC-04 Error case: at 360 px every example works by keyboard and no frame scrolls the page sideways; `measure.mjs` and `states.mjs` of the earlier session, run against the new build, report no problem row.
- AC-05 Edge case: the pixels of each stage are equal in the light and the dark theme of the site (browser script).
- Tests: unit (frame, page). Browser script (AC-04, AC-05, captures against W09).
- Estimate S. Depends on: US2.2.

### US2.4 The two additions to the guides

As a reader I want the whole-app sample and the fact about the tests in the guides, so that nothing is lost when the home page drops their blocks.

- Changes: `packages/site/src/content/docs/routing.ts` and `ru/routing.ts` (a new section before "Next step", PL9), `packages/site/src/content/docs/tooling.ts` and `ru/tooling.ts` (one sentence in "Testing"); the guards where they count blocks.
- Requirements: G10, G11, H12 (the two things that live nowhere else). Wireframes: no screen.
- AC-01 The sample that joins the router, a store and the HTTP client is a block of the routing guide, in English and in Russian, block for block.
- AC-02 The guide of tooling says in one sentence that the tests cover 100% of the library and of the site and that the gate fails below it, in both languages.
- AC-03 `git diff --stat main -- packages/site/src/content/docs` lists the four files and no other, and they differ only by the added blocks.
- AC-04 Error case: every name that the sample imports is an export listed in `content/api.ts` (a test), so a sample that names something the library does not have fails the gate.
- AC-05 Edge case: no heading id of today changes (`tests/pages/docAnchors.ts` and `tests/content/translation.ts` pass without a change to their expectations for the old headings); if #173 has changed `routing.ts` on `main` in the meantime, the section is added to what `main` has.
- Tests: unit (the guards, the import check). Review by a Russian reader.
- Estimate S. Depends on: US1.1.

### US2.5 The gallery page around the widgets

As a visitor I want the page of `/widgets` in the new tokens before the widgets themselves change, so that the gallery is never half in the old chrome.

- Changes: `packages/site/src/pages/widgets.ts`, `packages/site/src/content/widgets.ts` and `messages.ts` (strings), `packages/site/src/styles/site.css`; `tests/pages/widgets.test.ts`, `tests/content/widgets.test.ts`.
- Requirements: V02 (the page; the note of N08 comes in US4.7), V04, M06 (widgets page). Wireframes: W10 (the page).
- AC-01 The headings, the host frames with their "open" pill, the embed snippet and the reference tables take the tokens, in both languages.
- AC-02 The eight widgets and the four host pages of today work as before the story.
- AC-03 Error case: an address with a hash (`/widgets#price-calculator`) still lands on its section and stays there while the frames grow.
- AC-04 Edge case: a hash that names no section leaves the page at its top and throws nothing; the page does not scroll sideways at 360 px.
- Tests: unit (page, content). Browser script: the hash while the frames grow, captures against W10.
- Estimate S. Depends on: US1.3.

### P3. Home page

### US3.1 The four blocks on the still cast panel

As a visitor I want the home page of concept A in its still state, so that the page is right before anything moves.

- Changes: `packages/site/src/pages/home.ts` (rewritten: the cast panel with the CSS lights, the code card that runs `demos/estimate.ts`, the word reveal with every word lit, the fan open, the closing call with the badges), `packages/site/src/content/messages.ts` (the strings of section 7.4 in both languages; the keys of the dropped blocks removed in both), `packages/site/src/content/features.ts` and its test removed (it has no other reader, section 4), `packages/site/src/styles/site.css`; `tests/pages/home.test.ts` and the home part of `tests/content/messages.test.ts` rewritten.
- Requirements: H01, H02, H03, H07, H08, H09 (the page, the install line, the flat card), H10, H12, H13, P04, P06, A02 (the two-tone ring on the cast panel), A04, A05 (the home page), A07 (the cast panel), M08 (the CSS lights), A01 (the CSS lights keep the contrast). Wireframes: W01, W02, W03, W13, W15, W16.
- AC-01 The page has the four blocks of H07 and no other, one `h1`, and its sections headed in order, in both languages.
- AC-02 The code card shows the source of `demos/estimate.ts` as `main.ts` and runs it: "Add an hour" changes the output, and the result is labelled as sample data.
- AC-03 The closing call has "Start a project", the install line with its copy button, "Read the guide" to `/docs/getting-started`, "Try the starter" that opens the dialog of US1.4, and the four badges.
- AC-04 For each block that left the page, the content named in section 7.8 of the specification is reachable in the built site, the message keys of those blocks are gone in both languages, no module is left without a reader, and the link check of `tests/content/validate.ts` passes.
- AC-05 The home page requests neither the widget bundle nor a host frame nor an origin of area N (browser script: the request list).
- AC-06 Error case: with `img.shields.io` blocked each badge shows its text, the layout does not move (fixed width and height) and nothing is thrown.
- AC-07 Edge case: at 360 px in both languages the page does not scroll sideways, the install line is visible and copyable, and the code card is flat with its long lines scrolling inside; over each of the CSS lights the text keeps 4.5:1 and the focus ring 3:1 (the worst-case method of section 7.7); the lights and the drawings are hidden from assistive technology.
- Tests: unit (home, messages). Browser script: captures against W01, W13, W15, W16, the request list, the contrast over the CSS lights.
- Estimate L. Depends on: US1.4, US2.2, US2.4.

### US3.2 Scroll motion: the word reveal, the fan, the closing call, the pause control

As a visitor I want the words to light and the fan to open as I scroll, and a way to stop what moves by itself, so that the page is alive and still mine to control.

- Changes: new `packages/site/src/lib/motion.ts` (the progress rule of section 7.5, a passive scroll listener behind `requestAnimationFrame`, an `IntersectionObserver`, the state of the pause control under `ecmact-site-motion`), `packages/site/src/pages/home.ts` (the word reveal, the fan with its five cards as CSS drawings in the looks of `widgets/`, the rise of the closing call, the pause control), `packages/site/src/content/messages.ts`, `packages/site/src/styles/site.css`; a test for the new file and the changed ones.
- Requirements: H04, H05, H06, H08 (the marked words per language), H09 (the fan below 860 px), H11, M03, M04 (words, fan, scrolling), M07 (the module without the program), M08 (a missing observer or CSS feature), M09 (the control), M10, P02, A01 (a word that is not lit keeps 3:1), A04. Wireframes: W02, W03, W13, W15, W17.
- AC-01 Words light in reading order by the rule of section 7.5, forward and back; the marked words take `--hot-text`; the sentence is read as one sentence by assistive technology whatever is lit.
- AC-02 The fan opens by the same progress; its five cards (`moon-dial`, `print-quote`, `feed-lamp`, `row-counter`, `clue-box`) link to `/widgets#<tag>`; a card shows only what its widget shows by default or is marked as sample.
- AC-03 The closing call rises once when it enters the window, and is fully visible and usable when the motion has not run.
- AC-04 The pause control is a button reachable by keyboard, named in both languages, with its state exposed; it stops everything on the page that moves by itself, and the choice survives a reload.
- AC-05 A scroll handler reads layout at most once per frame and writes only custom properties or classes (a test counts the reads in a frame with several scroll events).
- AC-06 Error case: where `IntersectionObserver` or a CSS feature of the motion is missing, and with `prefers-reduced-motion: reduce`, every word is lit, the fan is open and the closing call is in place; nothing is thrown.
- AC-07 Edge case: while the cards are stacked a covered card is not a target of its own; focus that enters the fan opens it at once with the focused card on top and wholly visible; below 860 px the fan is a flat snap row; a word that is not lit keeps at least 3:1 in both themes (the token test).
- Tests: unit (motion with fake observers and frames, home). Browser script: captures of the states of W02 and W03, the keyboard walk of the fan.
- Estimate M. Depends on: US3.1.

### US3.3 The light of the cast panel

As a visitor I want the molten band and the soft light behind the hero, reacting a little to my pointer, so that the first screen has the light the owner chose.

- Changes: `packages/site/src/lib/motion.ts` (the WebGL program with its two shader sources, the pointer handler, the still state), new `packages/site/src/lib/gl.ts` (the seam, PL4), `packages/site/src/pages/home.ts` (the canvas, the CSS lights as the fallback), `packages/site/src/styles/site.css` (the cast tokens the shader reads); tests with a fake drawing context; the session script that reads pixels back and measures frames.
- Requirements: M01, M02, M04 (the band), M05, M07, M08, M09 (the band and its reaction), A01 (the cast panel, worst case), A04, A06, P01, P02, P03, F05 (the layout shift against its limit). Wireframes: W01, W13, W17.
- AC-01 A shader draws the band on a canvas behind the content, with colours read from the cast tokens (PL6); the canvas takes no pointer events and is hidden from assistive technology.
- AC-02 Near a fine pointer the edge lifts and leans a little and settles within about a second; no constant of the reaction is above the one of `cast.js` at `827b5a9`; without a fine pointer nothing is followed.
- AC-03 With reduced motion and when paused the band is one still frame that does not react, and the light is at its rest point; one frame is drawn, and again only when the panel changes its size.
- AC-04 While the panel is outside the window or the tab is hidden no frame is asked for, and a pointer event does not change that (a test counts the frame requests).
- AC-05 The pointer handler reads no layout (PL7), and the shader gets its values once per frame.
- AC-06 Worst case by section 7.7: every text of the panel keeps 4.5:1 with the pointer over it, the band lifted and the light at full strength, wherever it stands, the bottom fifth included, in both languages at 1280 and 360 px; the cap is computed by the sRGB curve and has the margin of PL5; the output colour never exceeds its alpha.
- AC-07 Error case: where WebGL is missing, the context is refused, the program does not compile or link, or the context is lost, the panel shows the CSS lights; a restored context rebuilds the program; nothing is thrown and nothing is logged (PL8). Every one of these branches runs in the unit tests through the fake context.
- AC-08 Edge case: the canvas is drawn at `min(devicePixelRatio, 1.5)`; nothing flashes more than three times a second; the program links and a drawn frame reads back pixels that are not empty in Chromium, Firefox and WebKit (browser script).
- AC-09 The sizes and the traces of section 7.7 are recorded for this branch beside the baseline of US0.1, with the shader and with WebGL disabled. The owner fixes the limits of P01 and P03 from them, the decision is recorded in `docs/decisions.md`, and the story merges only after that (section 6).
- Tests: unit with the fake context (compile, link, uniforms, draw, a link that fails, no context, a lost context, the still state, the frame count). Browser script (AC-06, AC-08, AC-09).
- Estimate L. Depends on: US3.2, US0.1.

### P4. Widget gallery

### US4.1 Widget foundation: the looks rule, the fonts, the network kit

As a maintainer I want the rules that twenty-two widgets share in place first, so that each widget story only adds a widget.

- Changes: `packages/site/tests/looks.ts` (the four caps of D104) and `tests/demos/index.test.ts` (the assertion about uppercase monospace labels), `packages/site/src/demos/index.ts` (values added to `styleAxes`, each named in the pull request; nothing else in `demos`), `packages/site/src/widgets/kit.ts`, new `packages/site/src/widgets/net.ts` (PL13), the fonts of the looks as Q1 is answered, new fixtures for the four origins under `packages/site/tests/widgets/`; tests for the new and changed files.
- Requirements: V07 (the caps and the test), N01, N03, N04, N06, N09, N02 (the three states), X06 (`demos/index.ts` alone), F02 (if Q1 brings fonts). Wireframes: W10 (the states of a network widget).
- AC-01 The rule test runs over every registered piece with the caps three, eight, three and three, and reports a piece over each cap, as it does today for the old caps.
- AC-02 `net.ts` lists the origins of N01 and refuses any other; a request goes out with `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`, only when the widget is near the window and the tab is visible, and is aborted when the widget leaves the page.
- AC-03 The three states exist once: the sample state from the first frame with the words "Sample data", the live state, and the unavailable state with its line and "Try again", in the language of the page (PL15).
- AC-04 Error case: an answer with an error status (429 included), an answer in another shape, a request over the time limit and a request the policy of the host forbids each leave the sample state with the unavailable line; nothing is thrown and nothing is logged.
- AC-05 Edge case: the gate passes with the network off (no test contacts a service); `git diff --stat main -- packages/site/src/demos` lists `index.ts` alone; a widget removed while its request is in flight sets no state afterwards.
- AC-06 The fonts of the looks are loaded as the owner answered Q1. If the answer brings font files: they come from the site's own origin, they are registered at the level of the document (a rule inside a Shadow DOM does not load a font), each look falls back to a system stack while a font loads or when it fails, and the licence of each family is in the repository.
- Tests: unit (looks rule, `net.ts` with a replaced `fetch` and fake timers, kit).
- Estimate M. Depends on: US1.1, US2.5, the answer to Q1. Reviewed on its own.

### US4.2 New looks of the eight widgets

As a visitor I want the eight widgets in the looks of the sheet, with everything they do unchanged, so that a host that embeds one today loses nothing.

- Changes: `packages/site/src/widgets/printQuote.ts`, `moonDial.ts`, `proofClock.ts`, `rowCounter.ts`, `feedLamp.ts`, `morseKey.ts`, `fretMap.ts`, `clueBox.ts` (the stylesheet and the markup of each look), `packages/site/src/content/widgets.ts` (the eight look rows), `packages/site/src/widgets/api.ts` where a description names the look; the look assertions of the eight widget tests.
- Requirements: V03, V07 (eight rows), V08 (the four hosts of today), V09, V01 (the eight). Wireframes: W10 (the eight looks, `widgets/<tag>.css`).
- AC-01 Each of the eight has the look of its file in `widgets/`, and a look row of the six axes.
- AC-02 Every assertion of the eight widget tests about tags, attributes, events, custom properties and behaviour passes without a change.
- AC-03 The four host pages of today show their widgets in the new looks, and each widget keeps its look on a page with other fonts and colours.
- AC-04 Error case: a look that cannot honour a documented custom property stops the story with a question to the owner; nothing documented is dropped silently.
- AC-05 Edge case: at 360 px each of the eight fits its host without scrolling it sideways and works by keyboard; text keeps 4.5:1 inside its look and the focus is visible; with reduced motion none moves by itself.
- Tests: unit (the eight). Browser script: `hosts.mjs` and `hosts-shots.mjs` of the earlier session run over the pages, captures against W10, the contrast inside each look.
- Estimate L. Depends on: US4.1.

### US4.3 Six new widgets without a network

As a visitor I want `rate-swap`, `project-card`, `pin-pad`, `weather-strip`, `code-sheet` and `mail-slip`, so that the gallery shows what a small widget can be.

- Changes: six new files `packages/site/src/widgets/<camelName>.ts` with their tests, `packages/site/src/widgets/index.ts`, `bundle.ts` and `api.ts` (registration and reference), `packages/site/src/content/widgets.ts` (look rows, hosts) and `messages.ts` (gallery strings in both languages), new host pages under `packages/site/public/hosts/` as PL12 places these six (`newsroom`, `portfolio`, `travel`; a page is created by the first story that needs it).
- Requirements: V06, V07 (six rows), V08, V09, V01. Wireframes: W10 (the six looks, the host pages).
- AC-01 Each of the six is a custom element of its own with typed attributes, a stylesheet in its Shadow DOM and a JSDoc block on every function and interface; it has the look of its file in `widgets/` and a look row.
- AC-02 Each is on the host page that W10 names, has a section and a reference on `/widgets` in both languages, and is in the bundle.
- AC-03 None of the six contacts another origin: `weather-strip` shows a sample forecast and says so (a test fails on any `fetch`, frame or media address).
- AC-04 Error case: a missing, empty or malformed attribute value gives the default of the widget, and nothing is thrown (for `pin-pad` a wrong code is answered in text and to assistive technology; for `mail-slip` an address that is not valid is refused in text, and nothing is sent anywhere).
- AC-05 Edge case: at 360 px each fits its host and works by keyboard; text keeps 4.5:1 inside its look; with reduced motion none moves by itself; the rule of V07 holds with the six added.
- Tests: unit (six files at 100%). Browser script: captures against W10.
- Estimate L. Depends on: US4.1.

### US4.4 Four more widgets without a network

As a visitor I want `blog-roll`, `news-wire`, `name-badge` and `link-tree`, so that the content widgets of the sheet are in the gallery.

- Changes: four new files `packages/site/src/widgets/<camelName>.ts` with their tests, and the same registration, content, strings and host pages as US4.3.
- Requirements: V06, V07 (four rows), V08, V09, V01. Wireframes: W10.
- AC-01 Each of the four is a custom element of its own, as US4.3 AC-01 says.
- AC-02 Each is on its host page, on `/widgets` with its reference in both languages, and in the bundle.
- AC-03 None contacts another origin; the content of each comes from its attributes or its sample, and is marked as sample where it is.
- AC-04 Error case: a link given by an attribute is used only when it is `https:` (or a path of the host), is opened with `rel="noopener noreferrer"`, and a `javascript:` or malformed address is dropped without an error; text from an attribute is set as text, never as markup.
- AC-05 Edge case: an empty list shows the empty state of the look, not a broken frame; at 360 px each fits its host and works by keyboard; text keeps 4.5:1; the rule of V07 holds with the four added.
- Tests: unit (four files at 100%). Browser script: captures against W10.
- Estimate M. Depends on: US4.1.

### US4.5 The two widgets that read a service: `market-chart` and `sky-feed`

As a visitor I want a live chart and a live post where the service allows it, and honest sample data where it does not, so that the widgets never show a broken state.

- Changes: new `packages/site/src/widgets/marketChart.ts` and `skyFeed.ts` with their tests and fixtures, the registration, content, strings and host page as US4.3; `packages/site/src/widgets/net.ts` only if a rule is missing.
- Requirements: N02, N03, N04, N05, N09, V06, V07 (two rows), V08, V09, V01. Wireframes: W10 (sample, live, unavailable).
- AC-01 Each shows its sample state from the first frame with "Sample data", asks its service only when near the window, and replaces the sample when a valid answer arrives.
- AC-02 `market-chart` asks only `api.exchange.coinbase.com`; `sky-feed` asks only `public.api.bsky.app` and shows a picture only from the picture host that US0.1 recorded and `net.ts` lists.
- AC-03 Text of an answer is set as text; an address from an answer is used only when it is `https:` and, for a picture, on the list; a link from an answer opens with `rel="noopener noreferrer"`.
- AC-04 No cookie, referrer, token, key or account id is sent or kept, and nothing of an answer is stored (a test reads the request options and the storages).
- AC-05 Error case: the fixtures of an error status, of 429, of another shape, of a post with markup in its text, of a picture address on another host and of a timeout each give the sample state with the unavailable line; "Try again" asks once more; nothing is thrown.
- AC-06 Edge case: a widget removed or a tab hidden during a request aborts it; a second request does not start while one is in flight; at 360 px each fits its host; the gate passes with the network off.
- Tests: unit with a replaced `fetch` and the fixtures. Browser script: the three states against W10, the request list of the host page.
- Estimate L. Depends on: US4.1, US0.1 (the probes). Reviewed on its own.

### US4.6 The player and the video: `now-playing` and `film-strip`

As a visitor I want the owner's player and a short film in the gallery, inside a frame and a media element that can do nothing to the page.

- Changes: new `packages/site/src/widgets/nowPlaying.ts` and `filmStrip.ts` with their tests, the registration, content, strings and host page as US4.3.
- Requirements: N07, N02, N03, N06, N09, V06, V07 (two rows), V08, V09, V01. Wireframes: W10 (sample, live, unavailable).
- AC-01 `now-playing` shows its sample state, a still picture drawn without the network, and puts the `/embed` page of `spotify-widget.eternalvision.cc` into a frame only when the widget is near the window; the frame has a `sandbox` attribute with the set of PL14, and no `script` element with an address is created.
- AC-02 The sample stays visible until the frame has loaded; the widget treats a state in which nothing plays as the owner answered Q2.
- AC-03 `film-strip` shows a still picture drawn without the network and asks `interactive-examples.mdn.mozilla.net` for the film only when near the window; it does not play by itself with reduced motion, and it has controls that work by keyboard.
- AC-04 Error case: with the origin of the player or of the film refused (offline, the policy of the host, an error), the sample state stays, the unavailable line shows after the time limit, "Try again" works, and nothing is thrown.
- AC-05 Edge case: a widget removed from the page removes its frame or stops its film; a hidden tab pauses the film; at 360 px each fits its host; the request list of `/widgets` and of every host page holds no script of another origin (browser script).
- Tests: unit with a replaced frame and media element. Browser script: the three states against W10, the request lists.
- Estimate M. Depends on: US4.1, US0.1 (the probes), the answer to Q2. Reviewed on its own.

### US4.7 Close the gallery: the count, the hosts, the note, the size

As the owner I want the gallery complete and measured, so that I can fix the limit of the bundle and the page says what four widgets contact.

- Changes: `packages/site/src/pages/widgets.ts` and `content/widgets.ts` (the note of N08, the order of the twenty-two), `packages/site/src/widgets/api.ts` (the origins and the directives of a host policy in each reference), `packages/site/src/content/docs/widgets.ts` and `ru/widgets.ts` only if the note belongs in the guide (the story decides and keeps D84), `packages/site/src/content/messages.ts`, `scripts/size.mjs` (the name of the row), `packages/site/vite.widgets.config.ts` if the bundle is split (PL11).
- Requirements: V01, V05, V08, V09, V02 (the note), N08. Wireframes: W10.
- AC-01 `/widgets` shows twenty-two widgets (a test counts the tags), and no widget is without a host page (a test on `content/widgets.ts`).
- AC-02 Beside the four network widgets the page says in both languages which service each contacts and that the browser of the visitor sends that service its address; the reference of each lists its origins and the directives a host page needs.
- AC-03 `npm run size` is run on `main` and on the branch in one session and both runs are in the record, with their context; the row of `scripts/size.mjs` names what it measures. The owner fixes the limit, the decision is recorded, and the story merges only after that (section 6).
- AC-04 Error case: on a host page whose policy forbids the four origins, each network widget shows its sample state and the unavailable line, and the other widgets of the page work (browser script with a policy header).
- AC-05 Edge case: the four host addresses of today answer as before; every one of the seven host pages passes `hosts.mjs` at 360 px without a sideways scroll; the rule of V07 holds across the thirty-four pieces.
- Tests: unit (page, content, reference). Browser script: `hosts.mjs`, `hosts-shots.mjs`, captures against W10.
- Estimate M. Depends on: US4.2 to US4.6.

### P5. Mark and starter

### US5.1 The mark, the lockups, the favicon, the README

As a reader of the README I want the logo in bronze on the light and the dark page, so that the project looks the same on GitHub, on npm and on the site.

- Changes: `packages/site/src/lib/brand.ts`, `packages/site/src/ui/logo.ts`, `scripts/brand-images.mjs`, the rendered images (`packages/site/public/favicon.svg`, `favicon.png`, `ecmact-logo.png`, the new lockups, the favicon of the starter under `packages/create-ecmact/template`), `README.md`; `tests/lib/brand.test.ts`, `tests/ui/logo.test.ts`.
- Requirements: R01 to R05, S04. Wireframes: W12.
- AC-01 The mark is drawn from the geometry of `brand.ts` in `--bronze` and the wordmark in the text colour; the README has a `picture` with a light and a dark lockup, and the one-colour lockup in `#876f4f` is served at the old address.
- AC-02 `npm run brand:images` renders every image, and a second run changes no file.
- AC-03 The README keeps its structure and its 55 anchors; only the image, the colour of the website badge and the sentences about the look change.
- AC-04 Error case: every public image address that the README, npm and the site use today still serves an image (a script asks each after the build; npm shows the one-colour image, which has at least 3:1 on white).
- AC-05 Edge case: every colour of the README image has at least 3:1 on `#ffffff` and on `#0d1117` (a test); the mark is recognisable at 16 px and the favicon is visible on a light and a dark tab (captures against W12).
- Tests: unit (brand, logo). Because the template changes: `npm run build:all && npm run test:template`.
- Estimate M. Depends on: US1.1.

### US5.2 The starter in the bronze tokens

As a developer who runs `create-ecmact` I want a starter that looks like the site, so that my first screen is the one the site shows.

- Changes: `packages/create-ecmact/template/base`, `template/tailwind` and `template/widget` (the styles, the dev page of the widget, the READMEs where they describe files), `packages/create-ecmact/tests/project/scaffold.test.ts` and `scripts/check-template.mjs` where the file list changes.
- Requirements: S01, S02, S03, S05, S06. Wireframes: W11.
- AC-01 The app template, plain and Tailwind, and the dev page of the widget template use the bronze tokens by the names of the site, dark as the base and light by the system, with no toggle.
- AC-02 A generated project asks no other origin and ships no font file; its stacks name Geist first and fall back to the system.
- AC-03 Each variant passes its own `npm run check` and `npm run build`; `npm run build:all && npm run test:template` passes; the scaffolder tests and the READMEs describe the files generated.
- AC-04 The pull request names the commit of `main` the restyle was made on, and whether it holds the router app of #172.
- AC-05 Error case: `<price-widget>` keeps its name, attributes, event and six custom properties (its tests pass without a change), and the four Pages addresses answer after the build.
- AC-06 Edge case: text keeps 4.5:1 and the focus is visible in both schemes; if #172 is not merged when the story starts, a follow-up issue is proposed to restyle the files #172 adds.
- Tests: the scaffolder tests, `test:template`. Browser script: captures against W11, the request list of a generated project.
- Estimate M. Depends on: US1.1, US5.1. The restyle reaches users only with a release of `create-ecmact`, which is the owner's (section 6).

### P6. Closing

### US6.1 The closing pass

As the owner I want one pass over every page against the requirements that cross pages, so that the redesign is finished as a whole and not story by story.

- Changes: fixes that the pass finds, in the files of the earlier stories; the session scripts and their records; `CONTRIBUTING.md` (the tokens, the motion module, the widget rules); `docs/handoff.md`.
- Requirements: A01, A02, A03, A05 and A06 across the site, M06, F02, G10, X06, P05, V09. Wireframes: W01 to W17.
- AC-01 `measure.mjs` over every route in both languages and both themes reports no text under 4.5:1 (a word of the reveal that is not lit: 3:1) and no focus mark under 3:1.
- AC-02 The guides, the examples, the widgets page, the starter preview, the not-found page and the starter dialog are calm: no motion besides that of the examples and widgets themselves and the short transitions of M06.
- AC-03 No page asks another origin for a font or a stylesheet; the only other origins of the site are those of section 7.3 of the specification (browser script: the request list of every route).
- AC-04 `git diff --stat main -- packages/site/src/content/docs` and `-- packages/site/src/demos` list only what G10 and X06 allow; `git diff main -- package.json packages/site/package.json` adds no dependency; the rows of the library in `npm run size` equal `main`.
- AC-05 Error case: with scripts of the motion failing to start (WebGL off, no observers, reduced motion) every page is complete and usable; nothing flashes more than three times a second; no content depends on colour alone.
- AC-06 Edge case: no route scrolls sideways at 360 px in either language, and the reading order is usable at 200% zoom; everything works by keyboard.
- AC-07 A capture of every screen W01 to W17 from the built site is in the record beside the sheet.
- Tests: the gate. Browser scripts as named. `sdd-reviewer` reviews the whole feature after this story.
- Estimate M. Depends on: all the stories before it.

## 6. Manual steps of the owner

| Step                                                                                                                                                    | When                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Approve this plan ("approved"), after the answers of section 8 or with them                                                                             | before F3                               |
| Say "create" for the milestone, the two labels and the issues of section 7                                                                              | F3                                      |
| Answer Q1 (the fonts of the widget looks)                                                                                                               | before US4.1 starts                     |
| Answer Q2 (the player when nothing plays), after the probe of US0.1                                                                                     | before US4.6 starts                     |
| Answer Q3 (the mixed states of the public site), or let the recommendation stand                                                                        | before US1.1 merges                     |
| Answer a probe of US0.1 that contradicts a requirement, if one does                                                                                     | after US0.1                             |
| Fix the limits of the home page (JavaScript, CSS, fonts, frame time, layout shift) from the measured numbers; the decision is recorded (P01, P03, D103) | before US3.3 merges                     |
| Fix the limit of the widget bundle from the measured numbers (V05)                                                                                      | before US4.7 merges                     |
| Decide when a look cannot honour a documented custom property of one of the eight (V03)                                                                 | only if US4.2 finds one                 |
| Look at a state that the approved sheets do not draw, when a story has to draw one                                                                      | only if a story needs it                |
| Read the Russian strings as a Russian reader (the home page, the dialog, the gallery, G11)                                                              | with US2.4, US3.1, US4.7                |
| Release `create-ecmact` with the restyled starter (a tag `create-ecmact-v*`); no story creates a tag                                                    | after US5.2, when the owner chooses     |
| Change something in the player service, if the answer to Q2 needs it                                                                                    | before US4.6, only if the answer is (b) |
| Merge order with #172 and #173: say if either should land before US5.2 or US2.4                                                                         | before those stories start              |

## 7. F3 proposal: the issues

Nothing below exists. It is created only after the owner's "create": the milestone, the two labels, then the issues in this order, with "is blocked by" links for the dependencies. The numbers are then written back into this plan and into the branch names.

- Milestone (new): "Site redesign".
- Labels: the phase labels `P0` to `P5` exist; `P6` is new. The topic label `site` is new. `enhancement` and `documentation` exist.
- Each description follows the template of the skill (Story: scope, description with paths and requirement ids, wireframes, acceptance criteria as a checklist, tests, estimate and dependencies, materials: the specification and this plan with the story number). US0.1 and US6.1 use the Task template.

| Story | Type  | Title                                                             | Parent                    | Labels                        | Estimate | Depends on                 |
| ----- | ----- | ----------------------------------------------------------------- | ------------------------- | ----------------------------- | -------- | -------------------------- |
| US0.1 | Task  | Measure the site of today and probe the four services             | milestone "Site redesign" | `P0`, `site`                  | M        | -                          |
| US1.1 | Story | Move the site to the bronze tokens with a dark and a light theme  | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US0.1                      |
| US1.2 | Story | Serve Geist and Geist Mono from the site                          | milestone "Site redesign" | `P1`, `site`, `enhancement`   | S        | US1.1                      |
| US1.3 | Story | Rebuild the header, the footer and the shared controls            | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US1.1, US1.2               |
| US1.4 | Story | Open the starter in a dialog and at `/starter-preview`            | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US1.3                      |
| US2.1 | Story | Lay out a guide in three columns with the bronze marks            | milestone "Site redesign" | `P2`, `site`, `enhancement`   | M        | US1.3                      |
| US2.2 | Story | Link documented names inside code cards                           | milestone "Site redesign" | `P2`, `site`, `enhancement`   | M        | US1.1                      |
| US2.3 | Story | Restyle the frame of the examples and keep their stages           | milestone "Site redesign" | `P2`, `site`, `enhancement`   | S        | US2.2                      |
| US2.4 | Story | Add the whole-app sample and the coverage fact to the guides      | milestone "Site redesign" | `P2`, `site`, `documentation` | S        | US1.1                      |
| US2.5 | Story | Restyle the widget gallery page around the widgets                | milestone "Site redesign" | `P2`, `site`, `enhancement`   | S        | US1.3                      |
| US3.1 | Story | Rebuild the home page as four blocks on a still cast panel        | milestone "Site redesign" | `P3`, `site`, `enhancement`   | L        | US1.4, US2.2, US2.4        |
| US3.2 | Story | Light the words and open the fan on scroll, with a pause control  | milestone "Site redesign" | `P3`, `site`, `enhancement`   | M        | US3.1                      |
| US3.3 | Story | Draw the light of the cast panel with a shader                    | milestone "Site redesign" | `P3`, `site`, `enhancement`   | L        | US3.2, US0.1               |
| US4.1 | Story | Prepare the looks rule, the fonts and the network kit for widgets | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US1.1, US2.5, answer to Q1 |
| US4.2 | Story | Give the eight widgets their new looks                            | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1                      |
| US4.3 | Story | Add six widgets that need no network                              | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1                      |
| US4.4 | Story | Add the blog, news, badge and links widgets                       | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.1                      |
| US4.5 | Story | Add the market chart and the social feed with live data           | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1, US0.1               |
| US4.6 | Story | Add the player and the video widgets                              | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.1, US0.1, answer to Q2 |
| US4.7 | Story | Complete the widget gallery and measure its bundle                | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.2 to US4.6             |
| US5.1 | Story | Redraw the mark and the README images in bronze                   | milestone "Site redesign" | `P5`, `site`, `enhancement`   | M        | US1.1                      |
| US5.2 | Story | Restyle the starter templates in the bronze tokens                | milestone "Site redesign" | `P5`, `site`, `enhancement`   | M        | US1.1, US5.1               |
| US6.1 | Task  | Check every page against the cross-page requirements              | milestone "Site redesign" | `P6`, `site`                  | M        | all before it              |

## 8. To decide

Three questions are the owner's. The plan goes on by the recommendation where a story does not depend on the answer; the stories that do are named.

### Q1. The fonts of the widget looks

The approved text says that a new widget uses system fonts (V06, from D62) and that no page of the site asks another origin for a font (F02). The approved looks of W10 set twenty-three web font families and load them from Google Fonts; the type is a large part of what makes each look its own. The approval of D107 covers both and does not say which holds. The brief for this plan lists "fonts must be loaded at document level" among its open items, which reads the looks as keeping their fonts; that reading is the main session's, not a word of the owner.

| Option                                                                                                                                                                                                          | For                                                               | Against                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. The fonts of the looks are committed as woff2 subsets and served by the site; a widget registers its fonts at the level of the document and falls back to a system stack. V06 is amended (specification 1.6) | The looks are built as approved. No other origin (F02, N01 hold)  | Up to twenty-three families in the repository, each with a licence to check; their bytes count for the gallery (V05); a host outside the site must allow the font origin; most of the families have no Cyrillic (not verified) |
| B. System stacks only, as V06 says today; each look names the closest system faces                                                                                                                              | Nothing to load, no licence, no amendment                         | The looks lose the type they were approved with; several would look alike                                                                                                                                                      |
| C. Google Fonts, as the sketches do                                                                                                                                                                             | Nothing to commit                                                 | Another origin on the gallery and on every host page: against F02 and N01, and the note of N08 would have to name it                                                                                                           |
| D. One committed display face per look at most, the rest of its text in system stacks; V06 amended                                                                                                              | About half the files of A; the face that carries the look is kept | Each look is adjusted away from its sheet, and the owner sees the difference only in the build                                                                                                                                 |

Recommendation: A, with the font bytes of each widget reported with the bundle size, so that the owner fixes one limit for both in US4.7. The fan cards of the home page stay without widget fonts (PL16) unless the owner says otherwise. Blocks: US4.1 and everything after it in P4. Does not block P0 to P3 and P5.

### Q2. The player when nothing plays

The widget frames the owner's player page. A page cannot read what a frame of another origin shows, so the widget cannot know by itself that the player is empty; the sketch shows a panel "Not playing" only before the frame is live.

| Option                                                                                                                                                          | For                                         | Against                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| a. The widget keeps its own "Not playing" panel under the frame, and the frame lies over it; an empty player lets the panel show                                | No change to the player service             | Works only if the player page is transparent or empty when nothing plays (not verified; US0.1 checks it) |
| b. The player page tells its parent its state with `postMessage`; the widget listens to messages of that origin only and shows its own panel when nothing plays | Exact, and the widget controls its own look | A change in the owner's player service; a message contract to keep                                       |
| c. Leave the frame as the player draws it, whatever it shows                                                                                                    | Nothing to build                            | An empty box in the gallery whenever nothing plays                                                       |

Recommendation: a if the probe shows the player page is empty or transparent when nothing plays, otherwise b. Blocks: US4.6 only.

### Q3. The public site between the stories

The site deploys on every push to `main`. With one pull request per story the public site passes through mixed states: the new tokens and header on the layouts of today after P1, the new home page beside a gallery in old looks after P3, fan cards that show looks the gallery gets only in US4.2.

| Option                                                                                                  | For                                                                           | Against                                                                                                                 |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| a. Story by story into `main`, in the order of section 1; every state is a whole site                   | The rule of the project; small reviews; no long branch beside the work on 3.2 | Visitors see the redesign arrive in steps over the weeks of the work                                                    |
| b. A long branch `redesign` that the stories merge into, and one pull request to `main` at the end      | The public site changes once                                                  | Against "branches from `main`"; it drifts from `main` while #172, #173 and the PDF work land; one very large last merge |
| c. As a, but the Pages deploy is held (the workflow run by hand) until the owner says the state is good | The rule holds and the public site changes when the owner chooses             | Guides and fixes of other work do not reach the public site either while the deploy is held                             |

Recommendation: a. Blocks nothing; it must be settled before US1.1 merges.

## 9. Risks of the plan

- The size of P4. Fourteen new widgets, eight new looks and three host pages are more work than the rest together. The phase is cut so that it can stop after any story with a gallery that works.
- The four services are not verified. US0.1 comes first for that reason; a refusal changes area N before a widget is written, not after.
- The shader in real engines. Headless Firefox and WebKit may give no WebGL context; then the browser script of US3.3 cannot prove the program there, and the owner is asked whether a manual check on his machine is enough.
- The limits are fixed late. P01 and P03 get their numbers in US3.3 and V05 in US4.7, by the specification. A story that turns out too heavy is found at its own end. Each story of P3 and P4 reports its sizes against the baseline to make that visible earlier.
- Contrast on the cast panel rests on a computed cap (PL5). The grain and the compositing of a real engine are measured only in US3.3 and US6.1.
- Other work touches the same files: #173 the routing guide (US2.4), #172 the starter (US5.2), the PDF stories the site content. The stories that meet them say what they do (US2.4 AC-05, US5.2 AC-04).
- The fonts of the looks (Q1) may add many files and licences; until the answer P4 does not start.
- The mixed states of the public site (Q3).
- The local `main` of the checkout was behind `origin/main` when this plan was written; the paths were read on the branch of the session, which holds no change under `packages/`.

## 10. Coverage of the requirements

Every requirement of the specification 1.5 (107) with the stories that cover it. The first story named carries the requirement; the others complete or re-check it.

| Requirement | Stories                                         |
| ----------- | ----------------------------------------------- |
| T01         | US1.1                                           |
| T02         | US1.1                                           |
| T03         | US1.1                                           |
| T04         | US1.1                                           |
| T05         | US1.1                                           |
| T06         | US1.1                                           |
| F01         | US1.2                                           |
| F02         | US1.2, US4.1, US6.1                             |
| F03         | US1.2                                           |
| F04         | US1.2                                           |
| F05         | US1.2, US3.3                                    |
| F06         | US1.2                                           |
| C01         | US1.3, US1.4                                    |
| C02         | US1.3                                           |
| C03         | US1.3                                           |
| C04         | US1.3                                           |
| C05         | US1.3                                           |
| H01         | US3.1                                           |
| H02         | US3.1                                           |
| H03         | US3.1                                           |
| H04         | US3.2                                           |
| H05         | US3.2                                           |
| H06         | US3.2                                           |
| H07         | US3.1                                           |
| H08         | US3.1, US3.2                                    |
| H09         | US3.1, US3.2                                    |
| H10         | US3.1                                           |
| H11         | US3.2                                           |
| H12         | US3.1, US2.4                                    |
| H13         | US3.1                                           |
| G01         | US2.1                                           |
| G02         | US2.1                                           |
| G03         | US2.1                                           |
| G04         | US2.1                                           |
| G05         | US2.1                                           |
| G06         | US2.2                                           |
| G07         | US2.2                                           |
| G08         | US2.2                                           |
| G09         | US2.1                                           |
| G10         | US2.4, US6.1                                    |
| G11         | US2.4                                           |
| X01         | US2.3                                           |
| X02         | US2.3                                           |
| X03         | US2.3                                           |
| X04         | US2.3                                           |
| X05         | US2.3                                           |
| X06         | US2.3, US4.1, US6.1                             |
| V01         | US4.7, US4.2, US4.3, US4.4, US4.5, US4.6        |
| V02         | US2.5, US4.7                                    |
| V03         | US4.2                                           |
| V04         | US2.5                                           |
| V05         | US4.7, US0.1                                    |
| V06         | US4.3, US4.4, US4.5, US4.6                      |
| V07         | US4.1, US4.2, US4.3, US4.4, US4.5, US4.6        |
| V08         | US4.7, US4.2, US4.3, US4.4, US4.5, US4.6        |
| V09         | US4.2, US4.3, US4.4, US4.5, US4.6, US4.7, US6.1 |
| L01         | US1.4                                           |
| L02         | US1.4                                           |
| L03         | US1.4                                           |
| L04         | US1.4                                           |
| L05         | US1.4                                           |
| L06         | US1.4                                           |
| L07         | US1.4                                           |
| L08         | US1.4                                           |
| N01         | US4.1                                           |
| N02         | US4.1, US4.5, US4.6                             |
| N03         | US4.1, US4.5, US4.6                             |
| N04         | US4.1, US4.5                                    |
| N05         | US4.5                                           |
| N06         | US4.1, US4.6                                    |
| N07         | US4.6                                           |
| N08         | US4.7                                           |
| N09         | US4.1, US4.5, US4.6                             |
| S01         | US5.2                                           |
| S02         | US5.2                                           |
| S03         | US5.2                                           |
| S04         | US5.1                                           |
| S05         | US5.2                                           |
| S06         | US5.2                                           |
| R01         | US5.1                                           |
| R02         | US5.1                                           |
| R03         | US5.1                                           |
| R04         | US5.1                                           |
| R05         | US5.1                                           |
| M01         | US3.3                                           |
| M02         | US3.3                                           |
| M03         | US3.2                                           |
| M04         | US3.2, US3.3                                    |
| M05         | US3.3                                           |
| M06         | US2.1, US2.3, US2.5, US1.4, US6.1               |
| M07         | US3.2, US3.3                                    |
| M08         | US3.1, US3.2, US3.3                             |
| M09         | US3.2, US3.3                                    |
| M10         | US3.2                                           |
| A01         | US1.1, US3.1, US3.2, US3.3, US6.1               |
| A02         | US1.3, US3.1, US6.1                             |
| A03         | US1.3, US6.1                                    |
| A04         | US3.1, US3.2, US3.3                             |
| A05         | US6.1, US2.1, US3.1                             |
| A06         | US3.3, US6.1                                    |
| A07         | US1.1, US2.2, US3.1                             |
| P01         | US0.1, US3.3                                    |
| P02         | US3.2, US3.3                                    |
| P03         | US3.3                                           |
| P04         | US3.1                                           |
| P05         | US6.1                                           |
| P06         | US1.2, US3.1                                    |

Wireframes: W01 (US3.1, US3.3), W02 and W03 (US3.1, US3.2), W04 (US2.1), W05 (US1.3, US2.2), W06 (US1.1), W07 and W08 (US1.3), W09 (US2.3), W10 (US2.5, US4.1 to US4.7), W11 (US5.2), W12 (US5.1), W13 (US3.1 to US3.3), W14 (US1.4), W15 (US3.1, US3.2), W16 (US3.1), W17 (US1.1, US3.2, US3.3).

## 11. Changes

- 1.0 (2026-12-17): the first version, written after the owner approved the specification 1.5 (D107).
