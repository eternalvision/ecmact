# Plan: ECMact site redesign "Foundry"

- Version: 1.2 (2026-12-17). Version 1.0 (`922390d`) was reviewed by `sdd-reviewer` on Opus 5.5 on 2026-12-17: twenty findings, and notes on Q1, Q2, Q3 and PL4, all taken in; the table is in section 11
- State: approved by the owner on 2026-12-17 (D108). He approved version 1.1 and answered Q1, Q2 and Q3; version 1.2 writes his answers in. Only the answer to Q3 changes the plan: the work runs on a long branch `redesign`
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`), in the session that wrote the specification. The rule allows a specification and a plan in one session; the exception is recorded here and goes into the handoff. No code is written in this phase
- Specification: [2026-12-17-site-redesign-spec.md](2026-12-17-site-redesign-spec.md), version 1.6 (1.5 approved by D107; V06 changed by D108)
- Tracker: GitHub Issues of `eternalvision/ecmact`. No milestone and no issue exists for this work. Section 7 proposes them; nothing is created before the owner's "create"
- Materials: `docs/sessions/17122026-SiteRedesign/`: `concepts.html` (concept A, W01 to W06), `screens-1.html`, `screens-2.html` (W07 to W17), `widgets/` (the twenty-two looks of W10), `cast.js` (the sketch of the light)
- Not reviewed: the versions 1.1 and 1.2 were not read again by `sdd-reviewer`, and the versions 1.2 to 1.5 of the specification were not read by a reviewer

The specification says why, this plan says how, in which order and how each step is verified. Requirement ids (T01, H07, ...) and wireframe ids (W01 to W17) are the specification's. The decisions of this plan are PL1 to PL25 (section 3). The acceptance criteria are numbered inside each story and quoted as "US3.2 AC-03".

## 1. Order of delivery

Seven phases, twenty-four stories, and one merge at the end. The work runs on a long branch `redesign`, cut from `main` (D108). A story is one issue, one branch from `redesign` and one pull request into `redesign`. `main` and the public site do not change until the end: after US6.1 and the review of the whole feature, `redesign` merges into `main` in one pull request, on the owner's word. After every story `redesign` holds a whole site, so the work can stop after any of them.

| Phase | What ships                                                                                  | Stories              | Starts after                                       |
| ----- | ------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------- |
| P0    | The baselines of size and frame time on `main`, and the probes of what could not be checked | US0.1                | the issues exist, the branch `redesign` exists     |
| P1    | Tokens, the two themes, the fonts, the header and footer, the starter dialog                | US1.1 to US1.4       | US0.1                                              |
| P2    | The calm pages: guides, code card, examples frame, the gallery page around the widgets      | US2.1 to US2.5       | P1                                                 |
| P3    | The home page: the four blocks, the scroll motion, the light of the cast panel              | US3.1 to US3.3       | P1, US2.2, US2.4                                   |
| P4    | The widget gallery: new looks of the eight, the fourteen new widgets, the host pages        | US4.1 to US4.8       | P1, US2.5                                          |
| P5    | The mark, the README images, the starter                                                    | US5.1, US5.2         | US1.1                                              |
| P6    | The closing pass over every page, the records, the handoff                                  | US6.1                | P1 to P5                                           |
| -     | The merge of `redesign` into `main`: the public site changes once                           | the task after US6.1 | US6.1, the review of the feature, the owner's word |

- Before the first story: the branch of these documents (`docs/site-redesign-concepts`) merges into `main` (documents only; the paths that start a Pages run are not touched), then `redesign` is cut from `main` and pushed.
- The main line is sequential: P0, P1, P2, P3. P4 and P5 depend only on P1 (and US2.5) and may run beside P3, one story at a time per line.
- Inside P4 the order is US4.1, US4.2, then US4.3 to US4.7 in any order, then US4.8.
- The stops for the owner are in section 6: the limits of size and frame time before US3.3 and US4.8 merge, his look at the recording of the light before US3.3 merges, a look that cannot honour a documented custom property (V03), and his word for the merge into `main`.
- A review by `sdd-reviewer` closes each phase. The stories of area N (US4.1, US4.6, US4.7) are also reviewed one by one, because they handle other origins and data that is not trusted. One review of the whole feature closes P6.

## 2. Common rules for every story

- Branch `feature/<issue number>-<slug>` from `redesign`, one story per branch, and its pull request targets `redesign` (D108). This is an exception to "branches from `main`" of `AGENTS.md` for this work alone; the first story adds one line to `AGENTS.md` that says so. The pull request has a title only.
- `redesign` is a shared branch: it is never rebased and never force-pushed. It is kept current with `main` by a pull request from `main` into `redesign`, merged with a merge commit (PL24): at the start of every phase, before the final merge, and whenever a story needs something that landed on `main`. The work on 3.2 and on the PDF widgets keeps merging into `main`; its changes to the site, the guides and the starter reach `redesign` with these merges, and the conflicts are solved in that pull request, not in a story.
- CI: `.github/workflows/ci.yml` runs on every pull request whatever its base, so a pull request into `redesign` is checked as one into `main` is. It does not run on a push to `redesign`, and the rule that requires CI is written for `main`: a session merges into `redesign` only after the run of the pull request is green, and runs the gate locally on `redesign` after a merge of `main`.
- Pages deploys from `main` only. Nothing of the redesign is public before the final merge; the owner sees it in the captures of the pull requests and by running `redesign` on his machine.
- Where the specification compares with `main` (`git diff --stat main -- ...` of G10 and X06, the sizes of V05 and P01), the comparison is made right after a merge of `main` into `redesign`, so that it shows the redesign alone.
- Commits: one-line Conventional Commits in English, lowercase, a hyphen instead of a dash, no body, no attribution.
- The gate before a commit is the one of `AGENTS.md`: `npm run lint && npm run format:check && npm run typecheck && npm test`, on Node 22. A story that changes a file under `packages/create-ecmact/template` also runs `npm run build:all && npm run test:template`.
- Autonomy follows `AGENTS.md` for the pull requests into `redesign`: a session decides what is not critical and reports it, pushes and merges without asking; the merge of `redesign` into `main` is the owner's. In the same way a breaking change of the 3.x API, a tag, a publish, a new runtime dependency and a deletion of data are the owner's. This plan adds the stops of section 6.
- The library does not change. No story touches `src/` of the library, adds a runtime dependency to it or changes a documented behaviour of 3.x. A story that seems to need it stops and asks. `npm run size` shows the rows of the library equal to `main` (P05).
- No development dependency is added (P05). Playwright and `pngjs` are already there for the session scripts.
- Site code: imports through the aliases only (`@site/...`, `ecmact`), named arrow function exports, a JSDoc block on every function, interface and interface member in `src`.
- Tests: every `packages/site/src/**/x.ts` has `packages/site/tests/**/x.test.ts`, coverage stays at 100%. The site tests run in happy-dom only. What happy-dom cannot show (pixels, WebGL, real fonts, frames, the request list) is checked by a session script.
- Session scripts live in `docs/sessions/17122026-SiteRedesign/build/*.mjs` (linted by the existing block of `eslint.config`). They run against `vite build` served by `vite preview` under the base path, they answer the origins of area N from fixtures (N09), and their output is recorded in the pull request. They are outside the gate.
- The scripts of the earlier redesign are not run from their own folder. `measure.mjs`, `states.mjs`, `hosts.mjs` and `hosts-shots.mjs` are copied into the build folder of this session and adapted: they take the hosts and the widgets from `content/widgets.ts`, not from a list of their own, and their list of routes holds `/starter-preview`. The folder `docs/sessions/19112026-DocsRedesign/` and its records are not touched.
- Every pull request of a story that has a wireframe carries captures of its screens beside the wireframe, at 1280 and 360 px and in both themes where the screen has both, for the owner to look at. The autonomy of `AGENTS.md` lets a session merge without asking; it does not remove the captures. Where section 6 names a look of the owner before a merge, the session waits for it.
- Documentation and site strings exist in English and Russian, block for block (D84). A change in `packages/site/src/content/docs/x.ts` has the matching change in `ru/x.ts`; a new key of `content/messages.ts` has both languages. Russian is written from the meaning with the glossary of `CONTRIBUTING.md`.
- A measured number on the site or in its documentation comes from `npm run size` or `npm run bench` and says where it was measured, as `AGENTS.md` asks. The numbers of the session scripts (section 7.7 of the specification) go into the records of the session and into `docs/decisions.md` only, never onto the site or into its documentation. No number is estimated.
- The sheets are the reference for the look. A story that needs a state the approved sheets do not draw draws it first and shows the owner the capture (section 6 of the specification).
- The files of `docs/sessions/17122026-SiteRedesign/` are sketches. Nothing is copied from `cast.js`, `widgets/*.js` or the branch of 9 December as code; each is written anew in the conventions of the site.
- Sessions and models: implementation runs in new sessions through `sdd-implementer` (Sonnet), review through `sdd-reviewer` (Opus), searches through `sdd-scout`. After two failed attempts a task goes one tier up. Every report names its model.
- A gap found inside a story is closed in the story and reported. A defect outside it becomes an issue proposal, not a side fix.
- At the end of a phase: `docs/handoff.md` is updated, and the folder of the project in the Obsidian vault.

## 3. Decisions of this plan

These are choices inside the approved specification, made by this session with the alternatives it considered. The owner may reverse any of them; the questions that are his alone are in section 8.

| Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Alternatives considered                                                                                                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PL1  | The order of section 1: the shell first, the calm pages, the home page, then the gallery. The specification asks for it (section 8, "the size of the work").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The home page first: it needs the tokens, the fonts and the header anyway. One branch for everything: against the rule of one story per branch.                                                                                                                   |
| PL2  | US1.1 changes the tokens of the whole site in one story, in the layouts of today. Every later story changes a layout, not the colours.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | New tokens page by page: two colour systems live side by side for weeks.                                                                                                                                                                                          |
| PL3  | The home page ships in three steps: US3.1 with the still cast panel (the CSS lights, the final state of M04 and M08), US3.2 with the scroll motion and the pause control, US3.3 with the shader. Each step is a page that works.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | One story for the whole home page: too large to review, and the fallback state would be tested last instead of first.                                                                                                                                             |
| PL4  | The motion module of M07 is `packages/site/src/lib/motion.ts`. It gets the drawing context through one function in a file of its own, `packages/site/src/lib/gl.ts`, which the tests replace with `vi.mock`. The two shader sources are string constants of the module. The names of the files are the implementer's to adjust. The file of the seam has its own test, `gl.test.ts`, which stubs `HTMLCanvasElement.prototype.getContext`: happy-dom returns no context by itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The WebGL program in a second module: M07 says one module. A context passed as an argument from `pages/home.ts`: the page would hold the seam.                                                                                                                    |
| PL5  | The ceiling of the shader follows the text, not a fixed height. The lower edge of the lowest text that has no background of its own is measured by a `ResizeObserver` on the text block and once more after `document.fonts.ready` (a late font moves the text), never per frame, and given to the shader; above that line plus a margin the luminance is capped. The cap is a relative luminance by the sRGB curve of at most 0.0793: that gives the secondary text `#d8c9b4` (luminance 0.5967) exactly 5.0:1, where 4.5:1 is required and the rest is the margin for the grain; a cap of 0.074 gives 5.22:1. The sketch lets a colour through that has 4.60:1 (specification 2.1), so its cap is not this measure. Computed with the WCAG formula, not rendered; US3.3 measures it.                                                                                                                                                                                                                                                                                                                                                                       | The fixed line of the sketch at 30% of the height: text in the bottom fifth has 3.68:1 and 3.27:1 (specification 2.1). A background behind every text: changes the approved look of W01.                                                                          |
| PL6  | The shader reads its colours from the cast tokens once, when the program starts (one `getComputedStyle`). The cast panel is dark in both themes (A07), so a theme change does not change them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Colours in the script, as the sketch has them: against M01. Reading them every frame: a style read per frame, against P02.                                                                                                                                        |
| PL7  | The pointer handler of the cast panel reads no layout. The rectangle of the panel is cached on resize and once per scroll frame; the handler records `clientX`, `clientY` and the time; the frame converts them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `getBoundingClientRect` on every `pointermove`, as the sketch does: against P02.                                                                                                                                                                                  |
| PL8  | A shader that does not compile or link leaves no line in the console and nothing thrown: the panel shows the CSS lights (M08). The sketch logs the error; that is not copied.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Logging in production: noise on a visitor's page for a state the fallback already covers.                                                                                                                                                                         |
| PL9  | G11: the joined sample is a new section of `content/docs/routing.ts`, placed before "Next step", with a heading of its own; the fact about the tests is one sentence in the section "Testing" of `content/docs/tooling.ts`. Both in `ru/` as well.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The sample in `getting-started` (it would use three guides the reader has not met), in `state` or in `http` (the router is the frame of the sample). The fact in `limitations` (it is not one).                                                                   |
| PL10 | The fourteen tags are the names of the sheet: `market-chart`, `rate-swap`, `project-card`, `pin-pad`, `weather-strip`, `code-sheet`, `mail-slip`, `sky-feed`, `blog-roll`, `news-wire`, `now-playing`, `film-strip`, `name-badge`, `link-tree`. Each is one file `packages/site/src/widgets/<camelName>.ts`, as the eight are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | One element with a `kind` attribute, as `8837c13` had: against V06.                                                                                                                                                                                               |
| PL11 | One widget bundle, as today, so that a host page keeps the two lines the sheet shows. Its size is measured (V05) and the owner fixes the limit. If the limit cannot be held, the second choice is to split the four network widgets into a bundle of their own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | One file per widget: twenty-two addresses to document. Two bundles from the start: decided before anything is measured.                                                                                                                                           |
| PL12 | Seven host pages, as W10 draws them: `cafe`, `terminal`, `zine` and `kids` keep their four widgets each; `newsroom`, `portfolio` and `travel` are new and carry the fourteen (five, five and four).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | The fourteen spread over the four pages of today: each would hold seven or more.                                                                                                                                                                                  |
| PL13 | The code the network widgets share is one module, `packages/site/src/widgets/net.ts`: the list of origins (N01), the request with `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, a time limit and an abort, the three states (sample, live, unavailable), and the rule "only near the window, not in a hidden tab" (N06).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | The same code in each of the four widgets: four places to keep the rules of N04 and N05.                                                                                                                                                                          |
| PL14 | The frame of the player starts with `sandbox="allow-scripts"` alone. A further grant (`allow-same-origin`, `allow-popups`) is added only when the probe of US0.1 shows that the player does not work without it, and the reference names why. The set of the sketch (`allow-scripts allow-same-origin allow-popups`) is the upper bound.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | The set of the sketch as it is: N07 asks for the smallest set.                                                                                                                                                                                                    |
| PL15 | Text inside a widget follows what the eight do today: the three strings of the network states (section 7.4) are shown in the language of the page, numbers and dates follow the `lang` of the page as `widgets/kit.ts` does, and the sample content of a widget is not translated.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Every sample text in two languages: twenty-two sets of sample content doubled, for content that stands for the host's own.                                                                                                                                        |
| PL16 | The cards of the fan on the home page are set in Geist and the system stacks, as section 7.2 of the specification says. The home page loads no font of a widget look (P01, P04, F06). Confirmed by the owner with his answer to Q1 (D108, the fourth condition).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The display face of each of the five looks on its card: up to six more font files on the home page.                                                                                                                                                               |
| PL17 | The font files: Geist and Geist Mono are taken once from Google Fonts as the woff2 files of its `latin` and `cyrillic` subsets, with the `unicode-range` of each copied into `site.css`, and committed. Nothing is fetched at build time or at run time. The pager arrows `←` and `→` are outside the `latin` range (specification 7.2); the fallback is accepted, the system stack draws them, and US1.2 checks that they show in the three engines. Not verified: that Google Fonts serves a Cyrillic subset of both families.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | The release files of the Geist repository cut into subsets by a tool: a tool or a hand step more. A range widened for two arrows: a custom subset to keep.                                                                                                        |
| PL18 | Token names: the site and the starter take the names of the concept (`--ink`, `--panel`, `--panel-2`, `--line`, `--text`, `--muted`, `--bronze`, `--bronze-hot`, `--hot-text`, `--focus`, `--on-bronze`, `--patina`, `--code`); the names of today (`--bg`, `--bg-soft`, `--surface`, `--surface-hover`, `--border`, `--primary`, `--primary-bright`, `--on-primary`, `--primary-hover`, `--code-bg`, `--danger`) leave both. The nine names of the highlighter stay and take the five code colours: `--tok-keyword` and `--tok-tag` `#f2b66b`, `--tok-string` `#9fc7bb`, `--tok-function` and `--tok-type` `#e9d3b4`, `--tok-number` and `--tok-attribute` `#e8a76d`, `--tok-comment` and `--tok-punctuation` `#8c8072`. On `--code` `#15110d` they have 10.45:1, 10.16:1, 12.92:1, 9.11:1 and 4.87:1 (WCAG formula, not rendered).                                                                                                                                                                                                                                                                                                                         | The names of today with the new values: a smaller diff, and two vocabularies for good, because the specification, the sheets and the tests speak of `--panel` and `--bronze`. The four-letter names of the concept (`--tok-k`): nine kinds do not fit five names. |
| PL19 | `--bronze-deep` is not declared. The concept declares it and no rule of the concept or of the two sheets reads it, and W17 gives it no value. This is a reading of T01 and of section 7.1 that the owner may reverse.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | A value derived in US1.1 for a token nothing reads: no pair to test it against.                                                                                                                                                                                   |
| PL20 | N06: a network widget does not refresh by itself. It contacts its service once when it comes near the window, and again only on "Try again". A live state shows the time of its data. An interval is added only if the probe of US0.1 finds a published limit that allows one and the owner asks for it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | An interval fixed from the published limits: the limits are not verified, and a widget that asks again and again on a page left open is the larger risk.                                                                                                          |
| PL21 | N04 on elements, which take no request options: a picture of `sky-feed` is an `img` with `referrerpolicy="no-referrer"`, and with `crossorigin="anonymous"` if the picture host answers with CORS headers; the frame of the player has `referrerpolicy="no-referrer"`; the film of `film-strip` is fetched through `net.ts` (no credentials, no referrer) and played from a blob address, if its host allows CORS. A media element has no attribute that drops the referrer, so without CORS the film cannot meet N04 as written: that case is Q4. US0.1 probes both hosts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | The address of the film on the `video` element: the request goes out under the policy of the host page, with its origin as the referrer.                                                                                                                          |
| PL22 | Where the other origins are listed: `widgets/net.ts` holds the origins of the four network widgets and nothing else (N01), and a test lets no other file under `src/widgets` name an address. `img.shields.io` is not in that list: the badges belong to `pages/home.ts` (H13), and a test of the home page lets it name that origin alone. An ordinary link (GitHub, npm) is not a request and is in neither list.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | One list for the whole site in `net.ts`: the home page would import a module of the widgets, against P04.                                                                                                                                                         |
| PL23 | The twenty-two look rows are the rows of the sheet (`screens-2.html`, the list `rows`), taken as data into `content/widgets.ts`; the rows of the eight change where the sheet differs from today. `styleAxes` gains fourteen values of `control` (range tabs, amount field, card link, pin pad, day strip, file tabs, inline form, carousel arrows, list rows, timeline, framed player, scrubber, flip card, icon row) and fourteen of `motion` (line draw, digit roll, tilt hover, dot fill, cloud drift, type on, envelope fold, slide over, underline grow, pin drop, equalizer bars, progress fill, card flip, hop), and no value on another axis. Checked by a script for this plan: across the thirty-four rows no two pieces share more than two values; three caps are reached exactly, so no later piece may add to them: sharp corners three (`typecase`, `print-quote`, `code-sheet`), monospace three (`morse-key`, `pin-pad`, `code-sheet`), a dark stage eight (`darkroom`, `gels`, `moon-dial`, `feed-lamp`, `morse-key`, `market-chart`, `code-sheet`, `now-playing`). The count of uppercase monospace labels is made by the scan of US4.1. | Rows drawn again in the stories: the sheet is approved, and its rows already meet the rule.                                                                                                                                                                       |
| PL24 | The long branch (D108). `redesign` takes `main` in by a pull request from `main` into `redesign`, merged with a merge commit, so that CI runs on it and the history of both stays. The final step is one pull request from `redesign` into `main`, merged with a merge commit and not squashed, so that the commits of the stories stay readable; `redesign` is deleted after it. No tag is created by this work.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A rebase of `redesign` on `main`: it rewrites a shared, pushed branch. A direct push of the merge: no CI run. A squash at the end: twenty-four stories in one commit.                                                                                             |
| PL25 | Issues. GitHub closes an issue by a keyword only when the pull request merges into the default branch, so a story merged into `redesign` leaves its issue open. The session closes the issue by hand when the pull request has merged into `redesign`; the final pull request lists all of them. Taken by this session; the owner may reverse it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | The issues stay open until the final merge: the milestone shows no progress for the whole work.                                                                                                                                                                   |

## 4. Facts this plan relies on

Checked in the working tree of `docs/site-redesign-concepts` at `c8b58cc` on 2026-12-17; the remote-tracking `origin/main` was `b29b37b` (not fetched again for this plan).

- The site is `packages/site`: `src/app` (`app.ts`, `router.ts`, `theme.ts`), `src/content` (`messages.ts`, `features.ts`, `widgets.ts`, `api.ts`, `docs/*.ts` and `docs/ru/*.ts`, nineteen guides and `index.ts` each), `src/demos` (twelve examples and `index.ts` with `styleAxes`), `src/lib` (`brand.ts`, `highlight.ts`, `title.ts`, `paths.ts`, `links.ts`, `anchors.ts`, `frame.ts`, `clipboard.ts`, ...), `src/pages` (`home.ts`, `docs.ts`, `examples.ts`, `widgets.ts`, `notFound.ts`), `src/ui` (`header.ts`, `footer.ts`, `logo.ts`, `themeToggle.ts`, `languageToggle.ts`, `copyButton.ts`, `codeBlock.ts`, `demoFrame.ts`, `sidebar.ts`, `toc.ts`, `blocks.ts`, `skipLinks.ts`), `src/widgets` (the eight, `kit.ts`, `api.ts`, `bundle.ts`, `index.ts`), `src/styles/site.css` (1318 lines), `index.html`, `vite.config.ts`, `vite.widgets.config.ts`, `public/` (`favicon.svg`, `favicon.png`, `ecmact-logo.png`, `hosts/` with four pages and `data/`).
- `packages/site/tests` mirrors `src`, with the helpers `helpers.ts`, `inventory.ts`, `looks.ts`, `content/translation.ts`, `content/validate.ts`, `pages/docAnchors.ts`, `widgets/helpers.ts`.
- `tests/looks.ts` holds the pairwise rule (`tooAlike`) and the caps (`overLimits`): two sharp, five dark, two monospace, two label sets today. `src/content/widgets.ts` holds the look row of a widget.
- `src/app/app.ts` mounts the header, the outlet and the footer side by side: the header is outside every page today. The header links the starter as an outside link (`src/ui/header.ts`, `external.starter`). `content/features.ts` is read by `pages/home.ts` and by two tests, and by nothing else.
- `.github/workflows/pages.yml` deploys the site on every push to `main` that changes `packages/site/**`, `src/**` or the template, and copies `index.html` to `404.html`. The same run scaffolds the starter and the widget template and publishes them at `/ecmact/starter/` and `/ecmact/widget/`.
- The tokens of today are `--bg`, `--bg-soft`, `--surface`, `--surface-hover`, `--border`, `--text`, `--muted`, `--primary`, `--primary-bright`, `--on-primary`, `--primary-hover`, `--focus`, `--danger`, `--code-bg`, `--code-text` and nine `--tok-*` names, in `site.css`; the starter (`packages/create-ecmact/template/base/src/styles.css`) uses the same family of names.
- `packages/site/tests/content/widgets.test.ts` guards the widgets of today: every widget in at least two hosts, eight widgets, no sharp corner, no capitals, no 1px rule, no `@font-face` or `url(` in a source, a monospace stack in `feed-lamp` and `morse-key` alone, no address and no `fetch(` in a source.
- The widget bundle is one `iife` file, `ecmact-widgets.js`, loaded by a classic `script` element (`vite.widgets.config.ts`, `public/hosts/cafe.html`).
- `.github/workflows/ci.yml` runs on `pull_request` with no filter on the base branch and on a push to `main` only; `pages.yml` runs on a push to `main` only (and by hand). The repository has two rulesets, "Protect main history" and "Require CI on main"; what exactly they cover was not read.
- The scripts of the root: `size`, `bench`, `brand:images`, `build:all`, `test:template`. The session scripts of the earlier redesign are in `docs/sessions/19112026-DocsRedesign/build/` (`measure.mjs`, `states.mjs`, `hosts.mjs`, `hosts-shots.mjs`, `pairs.mjs`, `gallery.mjs`, `widgets.mjs`, `starter.mjs`).
- The tracker has the milestones "Browser tests", "Documentation redesign", "ECMact 3.1", "PDF widgets 0.1" and "ECMact 3.2", and the labels `P0` to `P5`, `enhancement`, `documentation`, `bug`, `browser-tests`, `github_actions`, `pdf`. Issue #172 (the router starter) and #173 (the guides of 3.2) are open.
- The sheet: `widgets/` holds twenty-two pairs of files and `_base.css`. The looks ask Google Fonts for twenty-three families (`WIDGET_FONTS` in the scripts), linked into the document, because `@font-face` inside a Shadow DOM does not load a font. `widgets.js` asks Coinbase and Bluesky for the live column; `now-playing.js` frames `https://spotify-widget.eternalvision.cc/embed` with `sandbox="allow-scripts allow-same-origin allow-popups"` and shows a panel "Not playing" outside the live state. `film-strip.js` says under its sample "The clip loads when you press Play".
- The fourteen tags match the fourteen kinds of V01 one to one, by the first comment of each file of `widgets/`: `market-chart` the market chart, `rate-swap` the currency converter, `project-card` the featured project, `pin-pad` the four-digit code, `weather-strip` the weather, `code-sheet` the code panel, `mail-slip` the newsletter, `sky-feed` the social feed, `blog-roll` the blog, `news-wire` the project news, `now-playing` the player, `film-strip` the video, `name-badge` the personal badge, `link-tree` the social links.
- `--bronze-deep` is declared three times in `concepts.html` and read by no rule there; the two sheets do not name it.
- `cast.js` at `827b5a9`: the colour never exceeds its alpha, and the still state puts the light at rest. Still different from the specification: the colours are written in the script (M01), the handler reads `getBoundingClientRect` on every `pointermove` (P02), a compile error is logged, the ceiling is a fixed line (A01).

Not verified, and where it is checked:

| What                                                                                                                                                  | Checked in              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| The four services of area N: that they answer a browser of another origin, the shape of an answer, their limits and their terms for this use          | US0.1                   |
| The host of the pictures that a Bluesky answer names                                                                                                  | US0.1                   |
| That the `/embed` page of the player may be framed, what it shows when nothing plays, and which sandbox grants it needs                               | US0.1                   |
| WebGL in the headless Chromium, Firefox and WebKit of the installed Playwright                                                                        | US0.1                   |
| The licence, the Cyrillic coverage and the file size of each of the twenty-three families of the looks, and which of them have a variable file (D108) | US0.1                   |
| That `color-scheme` on a frame element reaches the page inside it in the three engines                                                                | US1.4                   |
| That the picture host of Bluesky and the host of the film answer with CORS headers (PL21), and the size of the film                                   | US0.1                   |
| Whether a browser sends cookies of the player's origin with the request of a sandboxed frame                                                          | US0.1                   |
| That Google Fonts serves a Cyrillic subset of Geist and of Geist Mono (PL17)                                                                          | US1.2                   |
| Whether a look of the sheet needs a 1px rule or small uppercase monospace labels, and how many (the guards of US4.1)                                  | US4.1                   |
| Whether the starter of #172 uses a store and the HTTP client                                                                                          | US5.2                   |
| The gates of the branches that are not merged (`feature/172-app-starter`, `design/session-2026-12-09`)                                                | not needed by this plan |
| The shader on a real device and in any engine, the frame time, every "derived" and "proposed" colour of the specification in a browser                | US3.3, US6.1            |
| That no link of the site or of the README points into a block that leaves the home page                                                               | US3.1                   |
| What GitHub Pages sends as headers for a font file asked by a page of another origin (it matters for a host outside the site that embeds the bundle)  | US4.1                   |

## 5. Stories

Each story lists its changes, the requirements and screens it covers, its acceptance criteria, its tests, its estimate and what it depends on. "Browser script" means a session script (section 2). Every story also passes the gate and keeps the rules of section 2; that is not repeated as a criterion.

### P0. Measure and probe

### US0.1 Baselines and probes (#191)

As the owner I want the numbers of today and the answers to what could not be checked before any code, so that the limits and the requirements of area N rest on facts.

- Changes: new session scripts in `docs/sessions/17122026-SiteRedesign/build/` (the measuring script of section 7.7 of the specification; a probe script) and their records in `docs/sessions/17122026-SiteRedesign/measure/`. No file of `packages/` changes.
- Requirements: P01 and V05 (the baseline), section 7.7; the open points of section 4. Wireframes: no screen.
- AC-01 The record holds, for `main` at a named commit, the output of `npm run size` and the sizes and traces of the home page by section 7.7 (two profiles, with five runs each, the median and the worst run), with the machine, the system, the Node version and the Chromium version.
- AC-02 The record answers each row of "Not verified" of section 4 that names US0.1, or says "could not be checked" with the reason.
- AC-03 For the player the record lists, for each sandbox set tried from `allow-scripts` up, whether the player works, and what the page shows when nothing plays, with the `color-scheme` of the frame element matching that of the player page (a mismatch makes a browser paint the frame opaque) (Q2). For the picture host of Bluesky and for the host of the film it lists whether a request without credentials gets CORS headers, and the size of the film (PL21).
- AC-04 Error case: a probe that contradicts a requirement (the player refuses to be framed, a service refuses a browser of another origin, WebGL is missing in an engine) stops the story with a question to the owner, and no story that depends on that requirement starts.
- AC-05 Edge case: the probes send no cookie, no credential and no personal data, and the record holds none; a probe that gets no answer within its time limit is recorded as such and does not hang the script.
- Tests: none in the gate; the scripts are linted.
- Estimate M. Depends on: nothing.

### P1. Foundation

### US1.1 Tokens and the two themes (#192)

As a visitor I want the site in the bronze tokens, dark by default and light when my system or my choice says so, so that every page reads well in both.

- Changes: `packages/site/src/styles/site.css` (the token sets of section 7.1 and every colour of the chrome through them, the scope that gives the cast panel and the code cards the dark set), `packages/site/src/app/theme.ts`, `packages/site/src/ui/themeToggle.ts`, `packages/site/index.html` (the early script as a classic inline script, since a module runs too late; `theme-color`), `packages/site/src/content/messages.ts` (the names of the control), the token names of PL18 in every rule of `site.css`, the tests `tests/app/theme.test.ts` (rewritten by section 7.6), `tests/ui/themeToggle.test.ts`, a new test of the early script and of its agreement with `themeStore`.
- Requirements: T01 to T06, A01 (the pairs of section 7.1), A07 (the scope). Wireframes: W06, W17.
- AC-01 With nothing stored the site is dark, light when the system prefers light, and follows a change of the system while open.
- AC-02 The control has the three states of T03; a choice survives a reload and is applied before the first paint (the early script reads `{ state: { mode }, version }` under `ecmact-site-theme`).
- AC-03 `color-scheme` and `theme-color` follow the theme in use, in the mode "system" and after a choice.
- AC-04 A test computes the contrast of every pair of section 7.1 in both themes and fails under 4.5:1.
- AC-05 Error case: with a storage that throws the site follows the system and the control still works for the visit; an unknown or broken stored value counts as "system".
- AC-06 Edge case: no colour value outside the token blocks is left in `site.css` for the chrome (a test scans it); the test of the early script takes its text out of `index.html` and runs it against a fake storage and a fake `matchMedia`, and the script and `themeStore` agree on the key and the shape.
- AC-07 Both dark scopes, the cast panel and the code card, declare every token again and `color-scheme: dark` (a test on the stylesheet), so that nothing inside them takes a colour of the light theme. The names are those of PL18; `--danger` and `--bronze-deep` are not declared (PL19).
- Tests: unit (theme, toggle, early script, token and contrast test). Browser script: no dark frame for a visitor who chose light on a dark system.
- Estimate M. Depends on: US0.1.

### US1.2 Fonts (#193)

As a visitor I want Geist and Geist Mono from the site itself, in Latin and Cyrillic, so that no other origin is asked and Russian is not set in a fallback.

- Changes: new `packages/site/public/fonts/` (the woff2 subsets from the source of PL17 and `OFL.txt`), `packages/site/src/styles/site.css` (`@font-face` with `unicode-range`, the stacks without `IBM Plex Mono`), `packages/site/index.html` if a preload is needed, `CONTRIBUTING.md` (the fonts and their licence), a new test that scans `index.html` and `site.css` for addresses of another origin.
- Requirements: F01 to F06, P06. Wireframes: W01, W04, W16.
- AC-01 Geist (variable, 400 to 700) and Geist Mono (400, 500) are served as woff2 from the site, `latin` and `cyrillic`, with `font-display: swap`.
- AC-02 `OFL.txt` answers beside the font files in the built site, and `CONTRIBUTING.md` names the fonts and the licence.
- AC-03 Browser script in Chromium, Firefox and WebKit: `document.fonts.check` passes for a Cyrillic string in Geist on the Russian home page; the English home page requests no Cyrillic file; with every other origin refused the fonts still load.
- AC-04 Error case: with the font requests blocked, and with them delayed, the text of the first screen and its main action are readable in the fallback stack; the layout shift is recorded for the limit of P03.
- AC-05 Edge case: the scan fails on any `http` address of another origin in `index.html` or `site.css`; the pager arrows `←` and `→` show in the three engines, drawn by the fallback stack (PL17), and the pull request says so.
- Tests: unit (the scan, the `@font-face` rules). Browser script (AC-03, AC-04).
- Estimate S. Depends on: US1.1.

### US1.3 Header, footer, controls, not-found (#194)

As a visitor I want the rounded bar, the pills and the footer of the sheets on every page, so that the chrome is one system.

- Changes: `packages/site/src/ui/header.ts`, `footer.ts`, `logo.ts`, `languageToggle.ts`, `copyButton.ts`, `skipLinks.ts`, `packages/site/src/pages/notFound.ts`, `packages/site/src/content/messages.ts`, `packages/site/src/styles/site.css`; the tests of these files (`tests/ui/header.test.ts` rewritten).
- Requirements: C01 (the bar; its "Starter" entry becomes the dialog link in US1.4, and the bar moves into the cast panel of the home page in US3.1), C02 to C05, A02 (the focus mark on the page and on both panels), A03, M06 (the not-found page). Wireframes: W05, W07, W08.
- AC-01 The bar shows the mark, the wordmark, the links Docs, Widgets, Examples, Starter and GitHub, the language control and the theme control on every page, in both languages.
- AC-02 Below 860 px the links open from a menu button with `aria-expanded` and `aria-controls`; every link and both controls are reachable by keyboard.
- AC-03 The install line copies its command, and reports success in text and to assistive technology.
- AC-04 The footer keeps its four groups and every link of today, npm among them, and loads nothing from another origin.
- AC-05 Error case: when the clipboard refuses, the copy button says so in text and to assistive technology, and nothing is thrown.
- AC-06 Edge case: an unknown address under `/docs/` and under the base path shows the not-found page with its two links; the focus mark has at least 3:1 on the page, on `--panel` and on `--panel-2` (the token test); every target is at least 24 px.
- AC-07 A unit scan of the calm views starts here with the not-found page: it finds no `animation` and no scroll listener in a view of its list (M06). Each later story of a calm view adds its view to the list.
- Tests: unit (header, menu, footer, copy button, not-found, tokens of the focus mark). Browser script: captures against W07 and W08 at 1280 and 360 px in both themes.
- Estimate M. Depends on: US1.1, US1.2.

### US1.4 Starter dialog and the route `/starter-preview` (#195)

As a visitor I want to try the starter without leaving the page, and to open it by its own address, so that one click shows what `create-ecmact` gives.

- Changes: new `packages/site/src/ui/starterDialog.ts`, new `packages/site/src/pages/starterPreview.ts`, `packages/site/src/app/router.ts` (the route), `packages/site/src/lib/title.ts` and `paths.ts`, `packages/site/src/ui/header.ts` (the "Starter" link), `packages/site/src/content/messages.ts` (the strings of section 7.4 in both languages), `packages/site/src/styles/site.css`, `packages/site/vite.config.ts` (a plugin that applies to `serve` only and answers the address of the live starter with the template of the repository); tests for the two new files and the changed ones.
- Requirements: L01 to L08, C01 (the "Starter" entry), M06 (the dialog is calm). Wireframes: W14.
- AC-01 "Starter" is a link to `/starter-preview` with `aria-haspopup="dialog"`; a plain click or Enter opens a native `dialog` with `showModal()` and does not navigate; a click with a modifier key or the middle button follows the link.
- AC-02 The dialog has a visible title, a close button with a name, a link that opens the live starter in a new tab and a frame with a title of its own; the focus moves into it on open and Tab stays inside it; the page behind cannot be reached and does not scroll; Esc and the close button return the focus to the control that opened it (browser script with real keys in the three engines).
- AC-03 The frame gets its address on the first opening only: a page on which the dialog was never opened requests nothing of the starter, and a second opening does not load the frame again.
- AC-04 `/starter-preview` answers a direct load and a reload under the base path with the header, the footer, a heading, the frame and the link, and has a title and a description of its own in both languages. On this route the header link "Starter" has `aria-current="page"` and a click on it does not open the dialog.
- AC-05 On the dev server the address of the live starter answers with the scaffold template; the plugin is not part of a build.
- AC-06 Error case: where `showModal` is missing the click follows the link and nothing is thrown; when the frame cannot load, the dialog still opens and closes and its link works.
- AC-07 Edge case: when the control that opened the dialog is not visible any more (the menu of a narrow screen closed), the focus goes to the menu button; at 360 px the dialog fits the window; with reduced motion it opens without a transition; the frame element carries the `color-scheme` of the theme in use; the dialog and the page of the route are in the list of the calm scan (M06).
- Tests: unit (dialog, page, router, title, header). Browser script: captures against W14, the request list before and after the first opening, and the `color-scheme` of the frame in the three engines (not verified until then).
- Estimate M. Depends on: US1.3.

### P2. Calm pages

### US2.1 Guide page (#196)

As a reader I want the three columns of W04 with the bronze marks, so that I know where I am in a guide.

- Changes: `packages/site/src/pages/docs.ts`, `packages/site/src/ui/sidebar.ts`, `toc.ts`, `blocks.ts`, `packages/site/src/styles/site.css`; their tests (`tests/ui/toc.test.ts` rewritten).
- Requirements: G01 to G05, G09, M06 (guides), A05 (guides). Wireframes: W04.
- AC-01 From 1100 px the page has the columns of G01; the current topic has the mark of G02 and `aria-current="page"`.
- AC-02 The list of sections marks the section in view and updates on scroll; the sizes of G04 hold.
- AC-03 Callouts, tables, the pager and the edit link use the tokens: patina for `note` and `tip`, bronze for `warning`.
- AC-04 Error case: where `IntersectionObserver` is missing the list of sections is shown without a mark and nothing is thrown.
- AC-05 Edge case: with reduced motion the mark still updates; below 1100 px the sections move to a disclosure and below 860 px the topics fold into the closed `details` of D44; the skip links and the focus move still work; no guide scrolls sideways at 360 px in either language; the view of a guide is in the list of the calm scan, with the mark of G03 as its one named exception (M06).
- Tests: unit (docs page, sidebar, toc, blocks). Browser script: captures against W04 at 1280, 1000 and 360 px.
- Estimate M. Depends on: US1.3.

### US2.2 Code card with linked names (#197)

As a reader I want the name of a documented export in a code block to lead to its guide, so that I can follow the API from an example.

- Changes: `packages/site/src/ui/codeBlock.ts`, `packages/site/src/lib/highlight.ts`, `packages/site/src/content/api.ts` (the targets of the names), `packages/site/src/lib/links.ts` or `anchors.ts` where a target is resolved, `packages/site/src/styles/site.css`; their tests (`tests/ui/codeBlock.test.ts` rewritten).
- Requirements: G06, G07, G08, A07 (the code card). Wireframes: W05.
- AC-01 A code card has its file name, a copy button and the token colours; a long line scrolls inside the card and the `pre` takes the focus.
- AC-02 In a TypeScript block the name of a documented export is a link with a dotted underline to its guide or section.
- AC-03 Copy returns the original source, with no link text added.
- AC-04 Error case: a name inside a string or a comment is not linked, and a name with no guide is plain text.
- AC-05 Edge case: a test walks every link that the code blocks of the nineteen guides produce, in both languages, and each target exists; a control, a link, a focus ring or a scrollbar inside a card keeps the dark set in the light theme (the measuring script, run inside the card in the light theme).
- Tests: unit (highlight, code block, the walk of AC-05).
- Estimate M. Depends on: US1.1.

### US2.3 Examples gallery and the frame of an example (#198)

As a visitor I want the examples in the new frame and the stages untouched, so that the twelve keep the looks the owner approved.

- Changes: `packages/site/src/ui/demoFrame.ts`, `packages/site/src/pages/examples.ts`, `packages/site/src/styles/site.css`; `tests/ui/demoFrame.test.ts`, `tests/pages/examples.test.ts`. No file under `packages/site/src/demos` changes.
- Requirements: X01 to X06, M06 (examples). Wireframes: W09.
- AC-01 `/examples` and `/examples/atlas` keep the twelve examples with their ids, groups, tabs, guide links and behaviour: the registry and the example tests pass without a change.
- AC-02 The frame (title, tabs, notes, stage bar) takes the tokens and the shapes of W09, and the source tab uses the code card of US2.2.
- AC-03 `git diff --stat main -- packages/site/src/demos` lists nothing.
- AC-04 Error case: at 360 px every example works by keyboard and no frame scrolls the page sideways; `measure.mjs` and `states.mjs` of the earlier session, run against the new build, report no problem row.
- AC-05 Edge case: the pixels of each stage are equal in the light and the dark theme of the site (browser script); the views of the examples are in the list of the calm scan (M06).
- Tests: unit (frame, page). Browser script (AC-04, AC-05, captures against W09).
- Estimate S. Depends on: US2.2, US1.3.

### US2.4 The two additions to the guides (#199)

As a reader I want the whole-app sample and the fact about the tests in the guides, so that nothing is lost when the home page drops their blocks.

- Changes: `packages/site/src/content/docs/routing.ts` and `ru/routing.ts` (a new section before "Next step", PL9), `packages/site/src/content/docs/tooling.ts` and `ru/tooling.ts` (one sentence in "Testing"); the guards where they count blocks.
- Requirements: G10, G11, H12 (the two things that live nowhere else). Wireframes: no screen.
- AC-01 The sample that joins the router, a store and the HTTP client is a block of the routing guide, in English and in Russian, block for block.
- AC-02 The guide of tooling says in one sentence that the tests cover 100% of the library and of the site and that the gate fails below it, in both languages.
- AC-03 `git diff --stat main -- packages/site/src/content/docs` lists the four files and no other, and they differ only by the added blocks.
- AC-04 Error case: every name that the sample imports is an export listed in `content/api.ts` (a test), so a sample that names something the library does not have fails the gate.
- AC-05 Edge case: no heading id of today changes (`tests/pages/docAnchors.ts` and `tests/content/translation.ts` pass without a change to their expectations for the old headings); if #173 has changed `routing.ts` on `main` in the meantime, `main` is merged into `redesign` first and the section is added to what it brings.
- Tests: unit (the guards, the import check). Review by a Russian reader.
- Estimate S. Depends on: US1.1.

### US2.5 The gallery page around the widgets (#200)

As a visitor I want the page of `/widgets` in the new tokens before the widgets themselves change, so that the gallery is never half in the old chrome.

- Changes: `packages/site/src/pages/widgets.ts`, `packages/site/src/content/widgets.ts` and `messages.ts` (strings), `packages/site/src/styles/site.css`; `tests/pages/widgets.test.ts`, `tests/content/widgets.test.ts`.
- Requirements: V02 (the page; the note of N08 comes in US4.8), V04, M06 (widgets page). Wireframes: W10 (the page).
- AC-01 The headings, the host frames with their "open" pill, the embed snippet and the reference tables take the tokens, in both languages.
- AC-02 The eight widgets and the four host pages of today work as before the story.
- AC-03 Error case: an address with a hash (`/widgets#price-calculator`) still lands on its section and stays there while the frames grow.
- AC-04 Edge case: a hash that names no section leaves the page at its top and throws nothing; the page does not scroll sideways at 360 px; the view of the page is in the list of the calm scan (M06).
- Tests: unit (page, content). Browser script: the hash while the frames grow, captures against W10.
- Estimate S. Depends on: US1.3.

### P3. Home page

### US3.1 The four blocks on the still cast panel (#201)

As a visitor I want the home page of concept A in its still state, so that the page is right before anything moves.

- Changes: `packages/site/src/app/app.ts` (and `app/router.ts` if the place of the header depends on the route: on the home page the bar sits inside the cast panel, C01), `packages/site/src/ui/header.ts`, `packages/site/src/pages/home.ts` (rewritten: the cast panel with the CSS lights, the code card that runs `demos/estimate.ts`, the word reveal with every word lit, the fan open, the closing call with the badges), `packages/site/src/content/messages.ts` (the strings of section 7.4 in both languages; the keys of the dropped blocks removed in both), `packages/site/src/content/features.ts` and its test removed (it has no other reader, section 4), `packages/site/src/styles/site.css`; `tests/pages/home.test.ts` and the home part of `tests/content/messages.test.ts` rewritten.
- Requirements: C01 (the bar inside the cast panel), H01, H02, H03, H07, H08, H09 (the page, the install line, the flat card), H10, H12, H13, P04, P06, A02 (the two-tone ring on the cast panel), A04, A05 (the home page), A07 (the cast panel), M08 (the CSS lights), A01 (the CSS lights keep the contrast). Wireframes: W01, W02, W03, W13, W15, W16.
- AC-01 The page has the four blocks of H07 and no other, one `h1`, and its sections headed in order, in both languages.
- AC-02 The code card shows the source of `demos/estimate.ts` as `main.ts` and runs it: "Add an hour" changes the output, and the result is labelled as sample data.
- AC-03 The closing call has "Start a project", the install line with its copy button, "Read the guide" to `/docs/getting-started`, "Try the starter" that opens the dialog of US1.4, and the four badges.
- AC-04 For each block that left the page, the content named in section 7.8 of the specification is reachable in the built site, the message keys of those blocks are gone in both languages, no module is left without a reader, and the link check of `tests/content/validate.ts` passes.
- AC-05 The home page requests neither the widget bundle nor a host frame nor an origin of area N (browser script: the request list).
- AC-06 Error case: each badge has its text as `alt`, a fixed width and height and `loading="lazy"` (unit); with `img.shields.io` refused each shows its text, the layout does not move and no page error is raised (browser script). `pages/home.ts` names no other origin (PL22).
- AC-07 Edge case: at 360 and 375 px in both languages `scrollWidth` equals `clientWidth`, the install line is visible and copyable, and the code card is flat with its long lines scrolling inside; over each of the CSS lights the text keeps 4.5:1 and the focus ring 3:1 (the worst-case method of section 7.7); the lights and the drawings are hidden from assistive technology.
- AC-08 On the home page the header bar sits inside the cast panel, at 1280 and 360 px. In the light theme the bar and its menu take the dark set of the panel (A07; the measuring script is run inside the panel in the light theme), the focus ring on the panel has its two tones (A02), and the order of the document and the skip links are the same as on every other page: skip links, header, content, footer.
- Tests: unit (home, messages). Browser script: captures against W01, W13, W15, W16, the request list, the contrast over the CSS lights.
- Estimate L. Depends on: US1.4, US2.2, US2.4.

### US3.2 Scroll motion: the word reveal, the fan, the closing call, the pause control (#202)

As a visitor I want the words to light and the fan to open as I scroll, and a way to stop what moves by itself, so that the page is alive and still mine to control.

- Changes: new `packages/site/src/lib/motion.ts` (the progress rule of section 7.5, a passive scroll listener behind `requestAnimationFrame`, an `IntersectionObserver`, the state of the pause control under `ecmact-site-motion`), `packages/site/src/pages/home.ts` (the word reveal, the fan with its five cards as CSS drawings in the looks of `widgets/`, the rise of the closing call, the pause control), `packages/site/src/content/messages.ts`, `packages/site/src/styles/site.css`; a test for the new file and the changed ones.
- Requirements: H04, H05, H06, H08 (the marked words per language), H09 (the fan below 860 px), H11, M03, M04 (words, fan, scrolling), M07 (the module without the program), M08 (a missing observer or CSS feature), M09 (the control), M10, P02, A01 (a word that is not lit keeps 3:1), A04. Wireframes: W02, W03, W13, W15, W17.
- AC-01 Words light in reading order by the rule of section 7.5, forward and back; the marked words take `--hot-text`; the sentence is read as one sentence by assistive technology whatever is lit. A unit test of the progress function stands at the exact end point of each language (progress 0.863 for the 14 English words, 0.858 for the 13 Russian ones: the last word is lit) and one step before it (it is not).
- AC-02 The fan opens by the same progress; its five cards (`moon-dial`, `print-quote`, `feed-lamp`, `row-counter`, `clue-box`) link to `/widgets#<tag>`; a card shows only what its widget shows by default or is marked as sample.
- AC-03 The closing call rises once when it enters the window, and is fully visible and usable when the motion has not run.
- AC-04 The pause control is a button reachable by keyboard, named in both languages, with its state in `aria-pressed`; it stops everything in the panel and the fan that moves by itself, and the choice is kept under `ecmact-site-motion` and survives a reload.
- AC-05 A scroll handler reads layout at most once per frame and writes only custom properties or classes (a test counts the reads in a frame with several scroll events).
- AC-06 Error case: where `IntersectionObserver` or a CSS feature of the motion is missing, and with `prefers-reduced-motion: reduce`, every word is lit, the fan is open and the closing call is in place; with reduced motion no scrolling is smooth (`scroll-behavior` is `auto`); with a storage that throws the pause control works for the visit; nothing is thrown.
- AC-07 Edge case: while the cards are stacked a covered card is not a target of its own; focus that enters the fan opens it at once with the focused card on top and wholly visible; below 860 px the fan is a flat snap row; a word that is not lit keeps at least 3:1 in both themes (the token test); at the end of the page's scroll every word is lit, wherever the paragraph stands (a short page or a tall window never leaves a word unlit).
- Tests: unit (motion with fake observers and frames, home). Browser script: captures of the states of W02 and W03, the keyboard walk of the fan.
- Estimate M. Depends on: US3.1.

### US3.3 The light of the cast panel (#203)

As a visitor I want the molten band and the soft light behind the hero, reacting a little to my pointer, so that the first screen has the light the owner chose.

- Changes: `packages/site/src/lib/motion.ts` (the WebGL program with its two shader sources, the pointer handler, the still state), new `packages/site/src/lib/gl.ts` (the seam, PL4), `packages/site/src/pages/home.ts` (the canvas, the CSS lights as the fallback), `packages/site/src/styles/site.css` (the cast tokens the shader reads); tests with a fake drawing context; the session script that reads pixels back and measures frames.
- Requirements: M01, M02, M04 (the band), M05, M07, M08, M09 (the band and its reaction), A01 (the cast panel, worst case), A04, A06, P01, P02, P03, F05 (the layout shift against its limit). Wireframes: W01, W13, W17.
- AC-01 A shader draws the band on a canvas behind the content, with colours read from the cast tokens (PL6); the canvas takes no pointer events and is hidden from assistive technology.
- AC-02 Near a fine pointer the edge lifts and leans a little and settles within about a second; no constant of the reaction is above the one of `cast.js` at `827b5a9`; without a fine pointer nothing is followed (unit, and a browser script with a touch profile: taps and drags on the panel change nothing in the band).
- AC-03 With reduced motion and when paused the band is one still frame that does not react, and the light is at its rest point; one frame is drawn, and again only when the panel changes its size.
- AC-04 While the panel is outside the window or the tab is hidden no frame is asked for, and a pointer event does not change that (a test counts the frame requests).
- AC-05 The pointer handler reads no layout (PL7), and the shader gets its values once per frame.
- AC-06 Worst case by section 7.7: every text of the panel keeps 4.5:1 with the pointer over it, the band lifted and the light at full strength, wherever it stands, the bottom fifth included, in both languages at 1280 and 360 px; the cap is a relative luminance by the sRGB curve of at most 0.0793 (PL5), and the line it starts from is measured again after `document.fonts.ready`; the output colour never exceeds its alpha.
- AC-07 Error case: where WebGL is missing, the context is refused, the program does not compile or link, or the context is lost, the panel shows the CSS lights; a restored context rebuilds the program; nothing is thrown and nothing is logged (PL8). Every one of these branches runs in the unit tests through the fake context.
- AC-08 Edge case: the canvas is drawn at `min(devicePixelRatio, 1.5)`; nothing flashes more than three times a second; the program links and a drawn frame reads back pixels that are not empty in Chromium, Firefox and WebKit (browser script).
- AC-09 The sizes and the traces of section 7.7 are recorded for this branch beside the baseline of US0.1, with the shader and with WebGL disabled. The owner fixes the limits of P01 and P03 from them, the decision is recorded in `docs/decisions.md`, and the story merges only after that (section 6).
- AC-10 The pull request carries a recording of the pointer crossing the band and resting on it, beside the same moves on `cast.js` at `827b5a9`, at 1280 px, and a capture of the still state. The story merges only after the owner has seen it and said yes (section 6): the reaction is a matter of his eye, which no test holds.
- Tests: unit with the fake context (compile, link, uniforms, draw, a link that fails, no context, a lost context, the still state, the frame count). Browser script (AC-06, AC-08, AC-09).
- Estimate L. Depends on: US3.2, US0.1.

### P4. Widget gallery

### US4.1 Widget foundation: the looks rule, the fonts, the network kit (#204)

As a maintainer I want the rules that twenty-two widgets share in place first, so that each widget story only adds a widget.

- Changes: `packages/site/tests/looks.ts` (the four caps of D104) and `tests/demos/index.test.ts` (the assertion about uppercase monospace labels), `packages/site/tests/content/widgets.test.ts` (its guards, AC-07), `packages/site/src/demos/index.ts` (the twenty-eight values of PL23 added to `styleAxes`; nothing else in `demos`), `packages/site/src/widgets/kit.ts`, new `packages/site/src/widgets/net.ts` (PL13), the fonts of the looks (D108: the committed woff2 files beside the bundle in the built site, and the code in `kit.ts` that registers them; `vite.widgets.config.ts` if the build has to copy them), new fixtures for the four origins under `packages/site/tests/widgets/`; tests for the new and changed files.
- Requirements: V07 (the caps and the test), N01, N03, N04, N06, N09, N02 (the three states), X06 (`demos/index.ts` alone), F02 and V06 (the fonts of the looks). Wireframes: W10 (the states of a network widget).
- AC-01 The rule test runs over every registered piece with the caps three, eight, three and three, and reports a piece over each cap, as it does today for the old caps.
- AC-02 `net.ts` lists the origins of N01 and refuses any other; a request goes out with `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`, only when the widget is near the window and the tab is visible, and is aborted when the widget leaves the page.
- AC-03 The three states exist once: the sample state from the first frame with the words "Sample data", the live state, and the unavailable state with its line and "Try again", in the language of the page (PL15).
- AC-04 Error case: an answer with an error status (429 included), an answer in another shape, a request over the time limit and a request the policy of the host forbids each leave the sample state with the unavailable line; nothing is thrown and nothing is logged.
- AC-05 Edge case: the gate passes with the network off (no test contacts a service); `git diff --stat main -- packages/site/src/demos` lists `index.ts` alone; a widget removed while its request is in flight sets no state afterwards.
- AC-06 The fonts of the looks are loaded as D108 and V06 say. The woff2 files are committed and served beside the bundle, a variable file where the family has one, with the licence of each family in the repository. `kit.ts` registers a font at the level of the document (a rule inside a Shadow DOM loads none), under a family name with a prefix of the project, and makes its address from the address of the bundle (`document.currentScript.src`, read when the bundle starts). No other origin is asked. While a font loads, when it fails and when the policy of a host forbids it, each look is readable in its system stack and nothing is thrown. A font is asked for only when a widget that uses it is on the page. The pull request reports the font bytes of each widget beside the bundle size.
- AC-07 The guards of `packages/site/tests/content/widgets.test.ts` change in this story, and each change is named in the pull request as a deliberate relaxation with its requirement: "every widget in at least two hosts" becomes at least one (V08); the count of eight becomes a list of tags that each widget story extends, twenty-two in US4.8 (V01); the labels are passed to `overLimits` where the caps are checked, counted over the widget sources (V07); "no sharp corner, no capitals" leaves the sources, because the caps of V07 count them now; the 1px rule is dropped, or kept for what the looks of the sheet allow, and the pull request says which; the rule on `@font-face` and `url(` stays for the widget sources, because a font is registered by `kit.ts` alone, which is the one file that builds a font address (D108); the list of pieces with a monospace stack is derived from the rows whose type is `mono`, not written out; "no address and no `fetch(`" holds for every widget source, the addresses live in `widgets/net.ts` alone, and only the four network widgets import it (N01, PL22).
- AC-08 Edge case of the looks: the rows of PL23 are in `content/widgets.ts` for the widgets that exist, a row is added with its widget, and a test fails when a piece goes over a cap that PL23 shows as reached.
- Tests: unit (looks rule, `net.ts` with a replaced `fetch` and fake timers, kit).
- Estimate M. Depends on: US1.1, US2.5, US0.1 (the licences and the files of the fonts). Reviewed on its own.

### US4.2 New looks of the eight widgets (#205)

As a visitor I want the eight widgets in the looks of the sheet, with everything they do unchanged, so that a host that embeds one today loses nothing.

- Changes: `packages/site/src/widgets/printQuote.ts`, `moonDial.ts`, `proofClock.ts`, `rowCounter.ts`, `feedLamp.ts`, `morseKey.ts`, `fretMap.ts`, `clueBox.ts` (the stylesheet and the markup of each look), `packages/site/src/content/widgets.ts` (the eight look rows), `packages/site/src/widgets/api.ts` where a description names the look; the look assertions of the eight widget tests.
- Requirements: V03, V07 (eight rows), V08 (the four hosts of today), V09, V01 (the eight), V06 (the fonts of the eight looks, loaded as US4.1 AC-06 says). Wireframes: W10 (the eight looks, `widgets/<tag>.css`).
- AC-01 Each of the eight has the look of its file in `widgets/`, and a look row of the six axes.
- AC-02 Every assertion of the eight widget tests about tags, attributes, events, custom properties and behaviour passes without a change.
- AC-03 The four host pages of today show their widgets in the new looks, and each widget keeps its look on a page with other fonts and colours.
- AC-04 Error case: a look that cannot honour a documented custom property stops the story with a question to the owner; nothing documented is dropped silently.
- AC-05 Edge case: at 360 px each of the eight fits its host without scrolling it sideways and works by keyboard; text keeps 4.5:1 inside its look and the focus is visible; with reduced motion none moves by itself.
- Tests: unit (the eight). Browser script: `hosts.mjs` and `hosts-shots.mjs` of the earlier session run over the pages, captures against W10, the contrast inside each look.
- Estimate L. Depends on: US4.1.

### US4.3 Three new widgets: `rate-swap`, `project-card`, `pin-pad` (#206)

As a visitor I want a converter, a project card and a code pad in the gallery, so that it shows what a small widget with a control can be.

- Changes: three new files `packages/site/src/widgets/<camelName>.ts` with their tests, `packages/site/src/widgets/index.ts`, `bundle.ts` and `api.ts` (registration and reference), `packages/site/src/content/widgets.ts` (look rows, hosts) and `messages.ts` (gallery strings in both languages), the host pages `packages/site/public/hosts/portfolio.html` and `travel.html` as PL12 places these three (a page is created by the first story that needs it).
- Requirements: V06, V07 (three rows), V08, V09, V01. Wireframes: W10 (the three looks, the host pages).
- AC-01 Each of the three is a custom element of its own with typed attributes, a stylesheet in its Shadow DOM and a JSDoc block on every function and interface; it has the look of its file in `widgets/` and its row of PL23.
- AC-02 Each is on the host page that W10 names, has a section and a reference on `/widgets` in both languages, and is in the bundle.
- AC-03 None of the three contacts another origin: the rates of `rate-swap` are sample data and say so (the guard of US4.1 AC-07 holds).
- AC-04 Error case: a missing, empty or malformed attribute value gives the default of the widget and nothing is thrown; `rate-swap` answers an amount that is not a number in text; `pin-pad` answers a wrong code in text and to assistive technology; a link of `project-card` is used only when it is `https:` or a path of the host.
- AC-05 Edge case: at 360 px each fits its host and works by keyboard; text keeps 4.5:1 inside its look; with reduced motion none moves by itself; the rule of V07 holds with the three added.
- Tests: unit (three files at 100%). Browser script: captures against W10.
- Estimate M. Depends on: US4.1.

### US4.4 Three more: `weather-strip`, `code-sheet`, `mail-slip` (#207)

As a visitor I want a weather strip, a code sheet and a newsletter slip in the gallery, so that it shows widgets that present content.

- Changes: three new files `packages/site/src/widgets/<camelName>.ts` with their tests, and the same registration, content, strings and host pages as US4.3 (`travel.html`, `portfolio.html`, and `newsroom.html` for `mail-slip`).
- Requirements: V06, V07 (three rows), V08, V09, V01. Wireframes: W10.
- AC-01 Each of the three is a custom element of its own, as US4.3 AC-01 says.
- AC-02 Each is on its host page, on `/widgets` with its reference in both languages, and in the bundle.
- AC-03 None contacts another origin: `weather-strip` shows a sample forecast and says so; `mail-slip` sends nothing anywhere and says that it is a demo.
- AC-04 Error case: a missing, empty or malformed attribute value gives the default of the widget and nothing is thrown; `mail-slip` refuses an address that is not valid in text and to assistive technology; `code-sheet` sets the code it is given as text, never as markup.
- AC-05 Edge case: at 360 px each fits its host and works by keyboard (the tabs of `code-sheet` by the arrow keys); a long line of `code-sheet` scrolls inside the widget; text keeps 4.5:1; with reduced motion none moves by itself; the rule of V07 holds with the three added, and `code-sheet` is the last piece the caps of sharp corners, monospace and dark stages allow (PL23).
- Tests: unit (three files at 100%). Browser script: captures against W10.
- Estimate M. Depends on: US4.1.

### US4.5 Four content widgets: `blog-roll`, `news-wire`, `name-badge`, `link-tree` (#208)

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

### US4.6 The two widgets that read a service: `market-chart` and `sky-feed` (#209)

As a visitor I want a live chart and a live post where the service allows it, and honest sample data where it does not, so that the widgets never show a broken state.

- Changes: new `packages/site/src/widgets/marketChart.ts` and `skyFeed.ts` with their tests and fixtures, the registration, content, strings and host page as US4.3; `packages/site/src/widgets/net.ts` only if a rule is missing.
- Requirements: N02, N03, N04, N05, N09, V06, V07 (two rows), V08, V09, V01. Wireframes: W10 (sample, live, unavailable).
- AC-01 Each shows its sample state from the first frame with "Sample data", asks its service only when near the window, and replaces the sample when a valid answer arrives.
- AC-02 `market-chart` asks only `api.exchange.coinbase.com`; `sky-feed` asks only `public.api.bsky.app` and shows a picture only from the picture host that US0.1 recorded and `net.ts` lists.
- AC-03 Text of an answer is set as text; an address from an answer is used only when it is `https:` and, for a picture, on the list; a link from an answer opens with `rel="noopener noreferrer"`.
- AC-04 No cookie, referrer, token, key or account id is sent or kept, and nothing of an answer is stored (a test reads the request options and the storages). A picture of `sky-feed` is an `img` with `referrerpolicy="no-referrer"`, and with `crossorigin="anonymous"` if the probe of US0.1 found CORS headers on the picture host (PL21). Neither widget asks again by itself (PL20).
- AC-05 Error case: the fixtures of an error status, of 429, of another shape, of a post with markup in its text, of a picture address on another host and of a timeout each give the sample state with the unavailable line; "Try again" asks once more; nothing is thrown.
- AC-06 Edge case: a widget removed or a tab hidden during a request aborts it; a second request does not start while one is in flight; at 360 px each fits its host; the gate passes with the network off.
- Tests: unit with a replaced `fetch` and the fixtures. Browser script: the three states against W10, the request list of the host page.
- Estimate L. Depends on: US4.1, US0.1 (the probes). Reviewed on its own.

### US4.7 The player and the video: `now-playing` and `film-strip` (#210)

As a visitor I want the owner's player and a short film in the gallery, inside a frame and a media element that can do nothing to the page.

- Changes: new `packages/site/src/widgets/nowPlaying.ts` and `filmStrip.ts` with their tests, the registration, content, strings and host page as US4.3.
- Requirements: N07, N02, N03, N04, N06, N09, V06, V07 (two rows), V08, V09, V01. Wireframes: W10 (sample, live, unavailable).
- AC-01 `now-playing` shows its sample state, a still picture drawn without the network, and puts the `/embed` page of `spotify-widget.eternalvision.cc` into a frame only when the widget is near the window; the frame has a `sandbox` attribute with the set of PL14 and `referrerpolicy="no-referrer"`, and no `script` element with an address is created.
- AC-02 The sample stays visible until the frame has loaded. A state in which nothing plays is handled as D108 says: if the probe of US0.1 found the player page empty or transparent when idle, the widget keeps its own "Not playing" panel under the frame; otherwise the player page reports its state by `postMessage` (the notes of Q2), and the story starts only after the owner's word on that change in his player service. Decided in D110: the widget keeps its own "Not playing" panel exactly under the player's idle bar of 320×60 and no larger than it, so that only one panel shows.
- AC-03 `film-strip` shows a still picture drawn without the network, with the line of the sheet that the clip loads on Play. The film never starts by itself, and nothing is asked of `interactive-examples.mdn.mozilla.net` before the visitor presses Play. Play, the scrubber and mute work by keyboard.
- AC-04 N04 for the film: it is fetched through `net.ts` without credentials and without a referrer and played from a blob address, which is released when the widget leaves the page (PL21). If the probe of US0.1 found no CORS headers on the host of the film, the story does not choose another way: Q4 goes to the owner first.
- AC-05 Neither widget holds a token, a key or an account id, and neither keeps anything in a storage (the scan of N04).
- AC-06 Error case: with the origin of the player or of the film refused (offline, the policy of the host, an error), the sample state stays, the unavailable line shows after the time limit, "Try again" works, and nothing is thrown.
- AC-07 Edge case: a widget removed from the page removes its frame or stops its film; a hidden tab pauses the film; at 360 px each fits its host; the request list of `/widgets` and of every host page holds no script of another origin (browser script).
- Tests: unit with a replaced frame and media element. Browser script: the three states against W10, the request lists.
- Estimate L. Depends on: US4.1, US0.1 (the probes; the owner's word if the probe gives b for Q2). Reviewed on its own.

### US4.8 Close the gallery: the count, the hosts, the note, the size (#211)

As the owner I want the gallery complete and measured, so that I can fix the limit of the bundle and the page says what four widgets contact.

- Changes: `packages/site/src/pages/widgets.ts` and `content/widgets.ts` (the note of N08, the order of the twenty-two), `packages/site/src/widgets/api.ts` (the origins and the directives of a host policy in each reference), `packages/site/src/content/messages.ts`, `scripts/size.mjs` (the name of the row), `packages/site/vite.widgets.config.ts` if the bundle is split (PL11).
- Requirements: V01, V05, V08, V09, V02 (the note), N08. Wireframes: W10.
- AC-01 `/widgets` shows twenty-two widgets (a test counts the tags), and no widget is without a host page (a test on `content/widgets.ts`).
- AC-02 Beside the four network widgets the page says in both languages which service each contacts and that the browser of the visitor sends that service its address; the reference of each lists its origins and the directives a host page needs. The note lives on the gallery page and in `widgets/api.ts`; no file under `content/docs/` changes (G10).
- AC-03 `npm run size` is run on `main` and on the branch in one session and both runs are in the record, with their context; the row of `scripts/size.mjs` names what it measures. The owner fixes the limit, the decision is recorded, and the story merges only after that (section 6).
- AC-04 Error case: on a host page whose policy forbids the four origins, each network widget shows its sample state and the unavailable line, and the other widgets of the page work (browser script with a policy header).
- AC-05 Edge case: the four host addresses of today answer as before; every one of the seven host pages passes `hosts.mjs` at 360 px without a sideways scroll; the rule of V07 holds across the thirty-four pieces.
- Tests: unit (page, content, reference). Browser script: `hosts.mjs`, `hosts-shots.mjs`, captures against W10.
- Estimate M. Depends on: US4.2 to US4.7.

### P5. Mark and starter

### US5.1 The mark, the lockups, the favicon, the README (#212)

As a reader of the README I want the logo in bronze on the light and the dark page, so that the project looks the same on GitHub, on npm and on the site.

- Changes: `packages/site/src/lib/brand.ts`, `packages/site/src/ui/logo.ts`, `scripts/brand-images.mjs`, the rendered images (`packages/site/public/favicon.svg`, `favicon.png`, `ecmact-logo.png`, the new lockups, the favicon of the starter under `packages/create-ecmact/template`), `README.md`; `tests/lib/brand.test.ts`, `tests/ui/logo.test.ts`.
- Requirements: R01 to R05, S04. Wireframes: W12.
- AC-01 The mark is drawn from the geometry of `brand.ts` in `--bronze` and the wordmark in the text colour; the README has a `picture` with a light and a dark lockup, and the one-colour lockup in `#876f4f` is served at the old address.
- AC-02 `npm run brand:images` renders every image, and a second run changes no file.
- AC-03 The README keeps its structure and its 55 anchors; only the image, the colour of the website badge and the sentences about the look change.
- AC-04 Error case: every public image address that the README, npm and the site use today still serves an image (a script asks each after the build; npm shows the one-colour image, which has at least 3:1 on white).
- AC-05 Edge case: every colour of the README image has at least 3:1 on `#ffffff` and on `#0d1117` (a test); the mark is recognisable at 16 px and the favicon is visible on a light and a dark tab (captures against W12).
- Tests: unit (brand, logo). Because the template changes: `npm run build:all && npm run test:template`.
- Estimate M. Depends on: US1.1, US1.3.

### US5.2 The starter in the bronze tokens (#213)

As a developer who runs `create-ecmact` I want a starter that looks like the site, so that my first screen is the one the site shows.

- Changes: `packages/create-ecmact/template/base`, `template/tailwind` and `template/widget` (the styles, the dev page of the widget, the READMEs where they describe files), `packages/create-ecmact/tests/project/scaffold.test.ts` and `scripts/check-template.mjs` where the file list changes.
- Requirements: S01, S02, S03, S05, S06. Wireframes: W11.
- AC-01 The app template, plain and Tailwind, and the dev page of the widget template use the bronze tokens by the names of the site, dark as the base and light by the system, with no toggle.
- AC-02 A generated project asks no other origin and ships no font file; its stacks name Geist first and fall back to the system.
- AC-03 Each variant passes its own `npm run check` and `npm run build`; `npm run build:all && npm run test:template` passes; the scaffolder tests and the READMEs describe the files generated.
- AC-04 `main` is merged into `redesign` before the story starts; the pull request names that commit of `main`, and whether it holds the router app of #172.
- AC-05 Error case: `<price-widget>` keeps its name, attributes, event and six custom properties (its tests pass without a change), and the four Pages addresses answer after the build.
- AC-06 Edge case: text keeps 4.5:1 and the focus is visible in both schemes; if #172 is not merged when the story starts, a follow-up issue is proposed to restyle the files #172 adds; the public `/ecmact/starter/` and `/ecmact/widget/` change with the merge of `redesign` into `main`, not with this story: the Pages run scaffolds them from `main` alone. They are then public before any release of `create-ecmact`.
- Tests: the scaffolder tests, `test:template`. Browser script: captures against W11, the request list of a generated project.
- Estimate M. Depends on: US1.1, US5.1. The restyle reaches the users of `create-ecmact` only with a release, which is the owner's and comes after the merge into `main` (section 6).

### P6. Closing

### US6.1 The closing pass (#214)

As the owner I want one pass over every page against the requirements that cross pages, so that the redesign is finished as a whole and not story by story.

- Changes: fixes that the pass finds, in the files of the earlier stories; the session scripts and their records; `CONTRIBUTING.md` (the tokens, the motion module, the widget rules); `docs/handoff.md`.
- Requirements: A01, A02, A03, A05 and A06 across the site, M06, F02, G10, X06, P05, V09. Wireframes: W01 to W17.
- AC-01 `measure.mjs` over every route in both languages and both themes reports no text under 4.5:1 (a word of the reveal that is not lit: 3:1) and no focus mark under 3:1.
- AC-02 The guides, the examples, the widgets page, the starter preview, the not-found page and the starter dialog are calm: no motion besides that of the examples and widgets themselves and the short transitions of M06; the list of the calm scan holds all six.
- AC-03 No page asks another origin for a font or a stylesheet; the only other origins of the site are those of section 7.3 of the specification (browser script: the request list of every route).
- AC-04 `git diff --stat main -- packages/site/src/content/docs` and `-- packages/site/src/demos` list only what G10 and X06 allow; `git diff main -- package.json packages/site/package.json` adds no dependency; the rows of the library in `npm run size` equal `main`.
- AC-05 Error case: with scripts of the motion failing to start (WebGL off, no observers, reduced motion) every page is complete and usable; nothing flashes more than three times a second; no content depends on colour alone.
- AC-06 Edge case: no route scrolls sideways at 360 px in either language, and the reading order is usable at 200% zoom; everything works by keyboard.
- AC-07 A capture of every screen W01 to W17 from the built site is in the record beside the sheet.
- Tests: the gate. Browser scripts as named. `sdd-reviewer` reviews the whole feature after this story.
- Estimate M. Depends on: all the stories before it.

### The merge of `redesign` into `main` (a task, not a story)

After US6.1 and the review of the whole feature. It is the one step of this plan that changes the public site.

- `main` is merged into `redesign` one last time, the gate is green on the result, and the comparisons with `main` of US6.1 AC-04 are run again on it.
- The "Agree" findings of the feature review are fixed.
- One pull request from `redesign` into `main`, with a title only, lists the issues of the stories. Its CI run is green, the three engines included.
- The owner says the word for this merge. Without it nothing merges; the autonomy of `AGENTS.md` does not cover it.
- It is merged with a merge commit (PL24). Error case: if the Pages run that follows fails, or a public address of section 7.3 of the specification does not answer after it (the routes, the seven host pages, `/ecmact/starter/`, `/ecmact/widget/` and its two files), the owner is told at once with the failing address; the merge is not reverted without his word.
- After it: the branch `redesign` is deleted, the line about it leaves `AGENTS.md`, `docs/handoff.md` is updated. No tag is created.
- Estimate S. Depends on: US6.1, the review of the feature, the owner's word.

## 6. Manual steps of the owner

| Step                                                                                                                                                                                       | When                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Say "create" for the milestone, the two labels and the twenty-five issues of section 7                                                                                                     | F3                                                  |
| Say the word on the change in the player service, only if the probe of US0.1 gives b for Q2 (D108)                                                                                         | before US4.7 starts                                 |
| Answer a probe of US0.1 that contradicts a requirement, if one does                                                                                                                        | after US0.1                                         |
| Fix the limits of the home page (JavaScript, CSS, fonts, frame time, layout shift) from the measured numbers; the decision is recorded (P01, P03, D103)                                    | before US3.3 merges                                 |
| Look at the recording of the light beside the sketch and say yes (US3.3 AC-10)                                                                                                             | before US3.3 merges                                 |
| Say yes to fetching the font files once, after the story has named the files, their source and their sizes; or put them in place himself (PL17 for Geist; D108 for the fonts of the looks) | with US1.2, and with US4.1                          |
| Answer Q4, only if the probe finds that the film cannot be fetched without a referrer                                                                                                      | before US4.7 starts                                 |
| Fix the limit of the widget bundle from the measured numbers (V05)                                                                                                                         | before US4.8 merges                                 |
| Decide when a look cannot honour a documented custom property of one of the eight (V03)                                                                                                    | only if US4.2 finds one                             |
| Look at a state that the approved sheets do not draw, when a story has to draw one                                                                                                         | only if a story needs it                            |
| Read the Russian strings as a Russian reader (the home page, the dialog, the gallery, G11)                                                                                                 | with US2.4, US3.1, US4.8                            |
| Say the word for the merge of `redesign` into `main`                                                                                                                                       | after US6.1 and the review of the feature           |
| Release `create-ecmact` with the restyled starter (a tag `create-ecmact-v*`); no story creates a tag                                                                                       | after the merge into `main`, when the owner chooses |
| Change the player service so that it reports its state, if the probe gives b for Q2                                                                                                        | before US4.7, only in that case                     |

## 7. F3 proposal: the issues

Created on 2026-12-17 after the owner's "да" to "create" (D109): the issues #191-#215 in the milestone "Site redesign", with "is blocked by" links. As proposed: the milestone, the two labels, then the issues in this order, with "is blocked by" links for the dependencies. The numbers are then written back into this plan and into the branch names. The branch of a story is cut from `redesign` and its pull request targets `redesign` (D108); the description of each issue says so, and that the issue is closed by hand when that pull request merges (PL25). The milestone and the labels are as proposed in version 1.1; the last row, the task of the merge, is new.

- Milestone (new): "Site redesign".
- Labels: the phase labels `P0` to `P5` exist; `P6` is new. The topic label `site` is new. `enhancement` and `documentation` exist.
- Each description follows the template of the skill (Story: scope, description with paths and requirement ids, wireframes, acceptance criteria as a checklist, tests, estimate and dependencies, materials: the specification and this plan with the story number). US0.1 and US6.1 use the Task template.

| Story          | Type  | Title                                                             | Parent                    | Labels                        | Estimate | Depends on              |
| -------------- | ----- | ----------------------------------------------------------------- | ------------------------- | ----------------------------- | -------- | ----------------------- |
| US0.1 #191     | Task  | Measure the site of today and probe the four services             | milestone "Site redesign" | `P0`, `site`                  | M        | -                       |
| US1.1 #192     | Story | Move the site to the bronze tokens with a dark and a light theme  | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US0.1                   |
| US1.2 #193     | Story | Serve Geist and Geist Mono from the site                          | milestone "Site redesign" | `P1`, `site`, `enhancement`   | S        | US1.1                   |
| US1.3 #194     | Story | Rebuild the header, the footer and the shared controls            | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US1.1, US1.2            |
| US1.4 #195     | Story | Open the starter in a dialog and at `/starter-preview`            | milestone "Site redesign" | `P1`, `site`, `enhancement`   | M        | US1.3                   |
| US2.1 #196     | Story | Lay out a guide in three columns with the bronze marks            | milestone "Site redesign" | `P2`, `site`, `enhancement`   | M        | US1.3                   |
| US2.2 #197     | Story | Link documented names inside code cards                           | milestone "Site redesign" | `P2`, `site`, `enhancement`   | M        | US1.1                   |
| US2.3 #198     | Story | Restyle the frame of the examples and keep their stages           | milestone "Site redesign" | `P2`, `site`, `enhancement`   | S        | US2.2, US1.3            |
| US2.4 #199     | Story | Add the whole-app sample and the coverage fact to the guides      | milestone "Site redesign" | `P2`, `site`, `documentation` | S        | US1.1                   |
| US2.5 #200     | Story | Restyle the widget gallery page around the widgets                | milestone "Site redesign" | `P2`, `site`, `enhancement`   | S        | US1.3                   |
| US3.1 #201     | Story | Rebuild the home page as four blocks on a still cast panel        | milestone "Site redesign" | `P3`, `site`, `enhancement`   | L        | US1.4, US2.2, US2.4     |
| US3.2 #202     | Story | Light the words and open the fan on scroll, with a pause control  | milestone "Site redesign" | `P3`, `site`, `enhancement`   | M        | US3.1                   |
| US3.3 #203     | Story | Draw the light of the cast panel with a shader                    | milestone "Site redesign" | `P3`, `site`, `enhancement`   | L        | US3.2, US0.1            |
| US4.1 #204     | Story | Prepare the looks rule, the fonts and the network kit for widgets | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US1.1, US2.5, US0.1     |
| US4.2 #205     | Story | Give the eight widgets their new looks                            | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1                   |
| US4.3 #206     | Story | Add the converter, project card and code pad widgets              | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.1                   |
| US4.4 #207     | Story | Add the weather, code sheet and newsletter widgets                | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.1                   |
| US4.5 #208     | Story | Add the blog, news, badge and links widgets                       | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.1                   |
| US4.6 #209     | Story | Add the market chart and the social feed with live data           | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1, US0.1            |
| US4.7 #210     | Story | Add the player and the video widgets                              | milestone "Site redesign" | `P4`, `site`, `enhancement`   | L        | US4.1, US0.1            |
| US4.8 #211     | Story | Complete the widget gallery and measure its bundle                | milestone "Site redesign" | `P4`, `site`, `enhancement`   | M        | US4.2 to US4.7          |
| US5.1 #212     | Story | Redraw the mark and the README images in bronze                   | milestone "Site redesign" | `P5`, `site`, `enhancement`   | M        | US1.1, US1.3            |
| US5.2 #213     | Story | Restyle the starter templates in the bronze tokens                | milestone "Site redesign" | `P5`, `site`, `enhancement`   | M        | US1.1, US5.1            |
| US6.1 #214     | Task  | Check every page against the cross-page requirements              | milestone "Site redesign" | `P6`, `site`                  | M        | all before it           |
| the merge #215 | Task  | Merge the redesign into `main`                                    | milestone "Site redesign" | `P6`, `site`                  | S        | US6.1, the owner's word |

## 8. To decide

Q1, Q2 and Q3 are answered by the owner (D108); each keeps its options here for the record, with his answer under it. One question is still open, and only if a probe of US0.1 fails: Q4.

### Q1. The fonts of the widget looks

The approved text says that a new widget uses system fonts (V06, from D62) and that no page of the site asks another origin for a font (F02). The approved looks of W10 set twenty-three web font families and load them from Google Fonts; the type is a large part of what makes each look its own. The approval of D107 covers both and does not say which holds. The brief for this plan lists "fonts must be loaded at document level" among its open items, which reads the looks as keeping their fonts; that reading is the main session's, not a word of the owner.

| Option                                                                                                                                                                                                          | For                                                               | Against                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. The fonts of the looks are committed as woff2 subsets and served by the site; a widget registers its fonts at the level of the document and falls back to a system stack. V06 is amended (specification 1.6) | The looks are built as approved. No other origin (F02, N01 hold)  | Up to twenty-three families in the repository, each with a licence to check; their bytes count for the gallery (V05); a host outside the site must allow the font origin; most of the families have no Cyrillic (not verified) |
| B. System stacks only, as V06 says today; each look names the closest system faces                                                                                                                              | Nothing to load, no licence, no amendment                         | The looks lose the type they were approved with; several would look alike                                                                                                                                                      |
| C. Google Fonts, as the sketches do                                                                                                                                                                             | Nothing to commit                                                 | Another origin on the gallery and on every host page: against F02 and N01, and the note of N08 would have to name it                                                                                                           |
| D. One committed display face per look at most, the rest of its text in system stacks; V06 amended                                                                                                              | About half the files of A; the face that carries the look is kept | Each look is adjusted away from its sheet, and the owner sees the difference only in the build                                                                                                                                 |

Recommendation: A, with the font bytes of each widget reported with the bundle size, so that the owner fixes one limit for both in US4.8, and under four conditions that the review of version 1.0 added. One: a font is registered under a family name with a prefix of the project, so that it never meets a font of the host page with the same name. Two: the address of a font file is made from the address of the bundle itself (`document.currentScript.src`, read when the bundle starts; the bundle is a classic script), so that a host outside the site gets the files from where it got the bundle. Three: a family that has a variable file is committed as that one file, not one file per weight. Four: the fonts of the fan cards on the home page (PL16) are decided in the same answer; the recommendation there is none.

Answer (D108): "Свои woff2 (Recommended)" - option A with the four conditions. V06 of the specification is changed (version 1.6), and US4.1 AC-06 carries the conditions. Blocks: US4.1 and everything after it in P4. Does not block P0 to P3 and P5.

### Q2. The player when nothing plays

The widget frames the owner's player page. A page cannot read what a frame of another origin shows, so the widget cannot know by itself that the player is empty; the sketch shows a panel "Not playing" only before the frame is live.

| Option                                                                                                                                                          | For                                         | Against                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| a. The widget keeps its own "Not playing" panel under the frame, and the frame lies over it; an empty player lets the panel show                                | No change to the player service             | Works only if the player page is transparent or empty when nothing plays (not verified; US0.1 checks it) |
| b. The player page tells its parent its state with `postMessage`; the widget listens to messages of that origin only and shows its own panel when nothing plays | Exact, and the widget controls its own look | A change in the owner's player service; a message contract to keep                                       |
| c. Leave the frame as the player draws it, whatever it shows                                                                                                    | Nothing to build                            | An empty box in the gallery whenever nothing plays                                                       |

Recommendation: a if the probe shows the player page is empty or transparent when nothing plays, otherwise b. Blocks: US4.7 only.

Notes for whichever is chosen. For a: a frame is transparent only when its `color-scheme` matches that of the page inside it, so the probe tries it with the two matched. For b: a frame without `allow-same-origin` has an opaque origin, and its messages arrive with the origin `"null"`; the widget then accepts a message only when `event.source` is the window of its own frame and the data has the agreed shape, and it treats the content as untrusted. If the player opens Spotify in a new tab, `allow-popups` alone opens a tab that is still sandboxed; `allow-popups-to-escape-sandbox` is the grant that fixes it, and PL14 adds it only then.

Answer (D108): "Решит проба (Recommended)" - a if the probe finds the player page empty or transparent when idle, otherwise b, which needs the owner's word on the change in his player service (US4.7 AC-02).

### Q3. The public site between the stories

The site deploys on every push to `main`. With one pull request per story the public site passes through mixed states: the new tokens and header on the layouts of today after P1, the new home page beside a gallery in old looks after P3, fan cards that show looks the gallery gets only in US4.2.

| Option                                                                                                  | For                                                                           | Against                                                                                                                 |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| a. Story by story into `main`, in the order of section 1; every state is a whole site                   | The rule of the project; small reviews; no long branch beside the work on 3.2 | Visitors see the redesign arrive in steps over the weeks of the work                                                    |
| b. A long branch `redesign` that the stories merge into, and one pull request to `main` at the end      | The public site changes once                                                  | Against "branches from `main`"; it drifts from `main` while #172, #173 and the PDF work land; one very large last merge |
| c. As a, but the Pages deploy is held (the workflow run by hand) until the owner says the state is good | The rule holds and the public site changes when the owner chooses             | Guides and fixes of other work do not reach the public site either while the deploy is held                             |

Recommendation: a. Blocks nothing; it must be settled before US1.1 merges.

Answer (D108): "Длинная ветка" - option b, not the recommendation. The stories merge into a long branch `redesign`, and `main` gets the redesign in one merge at the end, on the owner's word. Sections 1 and 2, PL24 and PL25, and the task after US6.1 write it in. What it changes beside the branches: the owner sees a screen before it is public only through the captures of each pull request and by running `redesign` himself, and for the light of the hero he still says yes before US3.3 merges into `redesign`; the restyled starter is public at `/ecmact/starter/` only from the final merge, because the Pages run scaffolds it from `main` alone.

### Q4. The film without CORS (only if the probe says so)

PL21 fetches the film without credentials and without a referrer and plays it from a blob address. That needs CORS headers from the host of the film. If US0.1 finds none, N04 cannot hold for the film as written, because a media element sends the referrer that the policy of the host page gives it.

| Option                                                                                                                                                                                 | For                                  | Against                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| a. The film is asked by the `video` element, and N04 gets a note that a media request carries the referrer of the host's policy (by default its origin only); the note of N08 names it | The widget stays as approved         | A change to an approved requirement (specification 1.6)                                                                                 |
| b. The clip is committed and served by the site; `film-strip` is no network widget any more, and N01 lists three                                                                       | No other origin for the film at all  | The licence of the clip must allow it (the sketch calls it CC0; not verified); its bytes are in the repository; N01, N08 and W10 change |
| c. `film-strip` shows its sample state only                                                                                                                                            | Nothing to decide about the referrer | The widget never plays a film                                                                                                           |

Recommendation: a. Blocks: US4.7 only, and only in that case.

## 9. Risks of the plan

- The size of P4. Fourteen new widgets, eight new looks and three host pages are more work than the rest together. The phase is cut so that it can stop after any story with a gallery that works.
- The four services are not verified. US0.1 comes first for that reason; a refusal changes area N before a widget is written, not after.
- The shader in real engines. Headless Firefox and WebKit may give no WebGL context; then the browser script of US3.3 cannot prove the program there, and the owner is asked whether a manual check on his machine is enough.
- The limits are fixed late. P01 and P03 get their numbers in US3.3 and V05 in US4.8, by the specification. A story that turns out too heavy is found at its own end. Each story of P3 and P4 reports its sizes against the baseline to make that visible earlier.
- Contrast on the cast panel rests on a computed cap (PL5). The grain and the compositing of a real engine are measured only in US3.3 and US6.1.
- Other work touches the same files: #173 the routing guide (US2.4), #172 the starter (US5.2), the PDF stories the site content. The stories that meet them say what they do (US2.4 AC-05, US5.2 AC-04).
- The fonts of the looks (D108) add up to twenty-three families to the repository. US0.1 checks the licence of each before a file is fetched; a family that may not be redistributed returns to the owner with the look it belongs to.
- Almost every story changes `packages/site/src/styles/site.css` and `packages/site/src/content/messages.ts`. With P3, P4 and P5 running side by side, two open pull requests will meet in those two files. Each story keeps its rules and its keys in a block of its own, and a story branch takes `redesign` in before its review, not after.
- Three caps of V07 are reached exactly by the rows of the sheet (PL23). A look that has to change in a story has no room on those axes.
- The long branch (D108). `redesign` lives for the whole work beside a `main` that keeps moving with 3.2 and the PDF widgets; both lines change the site content, the guides and the starter. The merges of `main` into `redesign` at every phase keep the distance small; the longer one is put off, the larger its conflicts. The last merge into `main` is large by nature and is reviewed as a whole feature, not as a diff.
- Nothing of the redesign is public until the end, so a fault that only the deployed site shows (the base path, `404.html`, the scaffolded starter, a header of GitHub Pages) is found at the final merge. The session scripts run against `vite preview` under the base path to catch what they can before it.
- `redesign` has no rule that requires CI. A merge without a green run is possible by mistake; section 2 names the discipline, and the owner may add a ruleset for the branch.
- The local `main` of the checkout was behind `origin/main` when this plan was written; the paths were read on the branch of the session, which holds no change under `packages/`.

## 10. Coverage of the requirements

Every requirement of the specification 1.5 (107) with the stories that cover it. The first story named carries the requirement; the others complete or re-check it.

| Requirement | Stories                                                |
| ----------- | ------------------------------------------------------ |
| T01         | US1.1                                                  |
| T02         | US1.1                                                  |
| T03         | US1.1                                                  |
| T04         | US1.1                                                  |
| T05         | US1.1                                                  |
| T06         | US1.1                                                  |
| F01         | US1.2                                                  |
| F02         | US1.2, US4.1, US6.1                                    |
| F03         | US1.2                                                  |
| F04         | US1.2                                                  |
| F05         | US1.2, US3.3                                           |
| F06         | US1.2                                                  |
| C01         | US1.3, US1.4, US3.1                                    |
| C02         | US1.3                                                  |
| C03         | US1.3                                                  |
| C04         | US1.3                                                  |
| C05         | US1.3                                                  |
| H01         | US3.1                                                  |
| H02         | US3.1                                                  |
| H03         | US3.1                                                  |
| H04         | US3.2                                                  |
| H05         | US3.2                                                  |
| H06         | US3.2                                                  |
| H07         | US3.1                                                  |
| H08         | US3.1, US3.2                                           |
| H09         | US3.1, US3.2                                           |
| H10         | US3.1                                                  |
| H11         | US3.2                                                  |
| H12         | US3.1, US2.4                                           |
| H13         | US3.1                                                  |
| G01         | US2.1                                                  |
| G02         | US2.1                                                  |
| G03         | US2.1                                                  |
| G04         | US2.1                                                  |
| G05         | US2.1                                                  |
| G06         | US2.2                                                  |
| G07         | US2.2                                                  |
| G08         | US2.2                                                  |
| G09         | US2.1                                                  |
| G10         | US2.4, US6.1                                           |
| G11         | US2.4                                                  |
| X01         | US2.3                                                  |
| X02         | US2.3                                                  |
| X03         | US2.3                                                  |
| X04         | US2.3                                                  |
| X05         | US2.3                                                  |
| X06         | US2.3, US4.1, US6.1                                    |
| V01         | US4.8, US4.2, US4.3, US4.4, US4.5, US4.6, US4.7        |
| V02         | US2.5, US4.8                                           |
| V03         | US4.2                                                  |
| V04         | US2.5                                                  |
| V05         | US4.8, US0.1                                           |
| V06         | US4.3, US4.4, US4.5, US4.6, US4.7, US4.1, US4.2        |
| V07         | US4.1, US4.2, US4.3, US4.4, US4.5, US4.6, US4.7        |
| V08         | US4.8, US4.2, US4.3, US4.4, US4.5, US4.6, US4.7        |
| V09         | US4.2, US4.3, US4.4, US4.5, US4.6, US4.7, US4.8, US6.1 |
| L01         | US1.4                                                  |
| L02         | US1.4                                                  |
| L03         | US1.4                                                  |
| L04         | US1.4                                                  |
| L05         | US1.4                                                  |
| L06         | US1.4                                                  |
| L07         | US1.4                                                  |
| L08         | US1.4                                                  |
| N01         | US4.1                                                  |
| N02         | US4.1, US4.6, US4.7                                    |
| N03         | US4.1, US4.6, US4.7                                    |
| N04         | US4.1, US4.6, US4.7                                    |
| N05         | US4.6                                                  |
| N06         | US4.1, US4.7                                           |
| N07         | US4.7                                                  |
| N08         | US4.8                                                  |
| N09         | US4.1, US4.6, US4.7                                    |
| S01         | US5.2                                                  |
| S02         | US5.2                                                  |
| S03         | US5.2                                                  |
| S04         | US5.1                                                  |
| S05         | US5.2                                                  |
| S06         | US5.2                                                  |
| R01         | US5.1                                                  |
| R02         | US5.1                                                  |
| R03         | US5.1                                                  |
| R04         | US5.1                                                  |
| R05         | US5.1                                                  |
| M01         | US3.3                                                  |
| M02         | US3.3                                                  |
| M03         | US3.2                                                  |
| M04         | US3.2, US3.3                                           |
| M05         | US3.3                                                  |
| M06         | US1.3, US1.4, US2.1, US2.3, US2.5, US6.1               |
| M07         | US3.2, US3.3                                           |
| M08         | US3.1, US3.2, US3.3                                    |
| M09         | US3.2, US3.3                                           |
| M10         | US3.2                                                  |
| A01         | US1.1, US3.1, US3.2, US3.3, US6.1                      |
| A02         | US1.3, US3.1, US6.1                                    |
| A03         | US1.3, US6.1                                           |
| A04         | US3.1, US3.2, US3.3                                    |
| A05         | US6.1, US2.1, US3.1                                    |
| A06         | US3.3, US6.1                                           |
| A07         | US1.1, US2.2, US3.1                                    |
| P01         | US0.1, US3.3                                           |
| P02         | US3.2, US3.3                                           |
| P03         | US3.3                                                  |
| P04         | US3.1                                                  |
| P05         | US6.1                                                  |
| P06         | US1.2, US3.1                                           |

Wireframes: W01 (US3.1, US3.3), W02 and W03 (US3.1, US3.2), W04 (US2.1), W05 (US1.3, US2.2), W06 (US1.1), W07 and W08 (US1.3), W09 (US2.3), W10 (US2.5, US4.1 to US4.8), W11 (US5.2), W12 (US5.1), W13 (US3.1 to US3.3), W14 (US1.4), W15 (US3.1, US3.2), W16 (US3.1), W17 (US1.1, US3.2, US3.3).

## 11. Changes

- 1.0 (2026-12-17, `922390d`): the first version, written after the owner approved the specification 1.5 (D107).
- 1.1 (2026-12-17): the review of version 1.0 is taken in. Reviewer: `sdd-reviewer` on Opus 5.5, 2026-12-17. Twenty findings and notes on three questions and one decision; the main session sorted all of them as "Agree". None was rejected; three were taken in with an adjustment, named in the table. The stories are twenty-four (US4.3 is split, the stories after it are renumbered), the decisions PL1 to PL23, the questions Q1 to Q3 and a conditional Q4.

| Finding | What it said                                                                                          | What was done                                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1       | The guards of `tests/content/widgets.test.ts` forbid what the new looks and the network widgets need  | US4.1 AC-07 lists each guard and its relaxation by V07, V08, N01                                                                                       |
| 2       | US4.8 may not edit `content/docs/widgets.ts` (G10)                                                    | Removed; the note of N08 lives on the gallery page and in `widgets/api.ts`                                                                             |
| 3       | N04 has no answer for `img`, `iframe` and `video`                                                     | PL21, US0.1 AC-03, US4.6 AC-04, US4.7 AC-01, AC-04, AC-05. Adjusted: the case without CORS is the conditional Q4, not a note in the specification now  |
| 4       | The film must never start by itself and must load only on Play                                        | US4.7 AC-03                                                                                                                                            |
| 5       | The owner must see the light before it merges; captures for every visual story; a touch check for M02 | US3.3 AC-02 and AC-10, section 2, section 6                                                                                                            |
| 6       | H04 at the end of the scroll and M09 with a storage that throws were missing                          | US3.2 AC-01, AC-04, AC-06, AC-07                                                                                                                       |
| 7       | C01: the header inside the cast panel had no story and no file                                        | US3.1: `app/app.ts` in its changes, AC-08                                                                                                              |
| 8       | The new values of `styleAxes` and the source of the look rows were not named                          | PL23, checked by a script: 14 and 14 values, the rule holds over 34 rows, three caps reached exactly                                                   |
| 9       | Four choices were left open: the font source, the token names, `--bronze-deep`, the refresh of N06    | PL17, PL18, PL19, PL20. Adjusted: `--bronze-deep` is dropped, as a reading of T01 the owner may reverse                                                |
| 10      | The scripts of the earlier session cannot be run as they are                                          | Section 2: adapted copies in the build folder of this session; the old records untouched                                                               |
| 11      | The numbers of PL5 were not by the sRGB curve; the lowest text must be measured after the fonts       | PL5 (cap 0.0793 for 5.0:1), US3.3 AC-06                                                                                                                |
| 12      | The early theme script must be a classic inline script, and tested as such                            | US1.1 changes and AC-06                                                                                                                                |
| 13      | Nineteen guides, not twenty                                                                           | Section 4, US2.2 AC-05                                                                                                                                 |
| 14      | The mapping of tags to kinds could be closed                                                          | Section 4: checked by the first comment of each file; the row of "Not verified" is gone                                                                |
| 15      | Clauses of F02, F03, H09, H13, M04, M06, A07, L02, L05 had no criterion                               | US1.1 AC-07, US1.2 AC-03, US1.3 AC-07, US1.4 AC-02, AC-04, AC-07, US2.1, US2.2, US2.3, US2.5, US3.1 AC-06 to AC-08, US3.2 AC-06, US6.1 AC-02           |
| 16      | US2.3 and US5.1 depend on US1.3; `site.css` and `messages.ts` are a merge risk                        | The two dependencies, section 7, section 9                                                                                                             |
| 17      | US4.3 was too large; US4.6 was more than M                                                            | US4.3 and US4.4 with three widgets each; the story of the player and the film is L                                                                     |
| 18      | The numbers of the session scripts must not reach the site                                            | Section 2                                                                                                                                              |
| 19      | The Pages run rebuilds `/ecmact/starter/` on every push                                               | Section 4, US5.2 AC-06, Q3                                                                                                                             |
| 20      | Where `img.shields.io` stands beside `net.ts` and the scan of N01                                     | PL22, US3.1 AC-06                                                                                                                                      |
| Q1      | Recommendation A needs four conditions                                                                | Q1: the prefixed family names, the address from `document.currentScript.src`, variable files, PL16 decided with it                                     |
| Q2      | Notes on messages of an opaque origin, on `color-scheme`, on popups                                   | Q2 notes, US0.1 AC-03                                                                                                                                  |
| Q3      | a, with findings 5 and 19                                                                             | Q3 notes. Adjusted: the stop before a merge is named for US3.3 alone; the other visual stories carry captures and merge by the autonomy of `AGENTS.md` |
| PL4     | The test of the seam needs a stub of `getContext`                                                     | PL4                                                                                                                                                    |

- 1.2 (2026-12-17): the owner approved version 1.1 and answered Q1 to Q3 (D108). Q1: the fonts of the looks are files of the site, with the four conditions (US4.1 AC-06, PL16 confirmed, specification 1.6). Q2: the probe decides (US4.7 AC-02). Q3: a long branch `redesign`, against the recommendation: sections 1, 2, 6, 7, 8 and 9, PL24, PL25, the task of the merge after US6.1, US2.4 AC-05, US5.2 AC-04 and AC-06. The stories stay twenty-four; the proposed issues are twenty-five with the task of the merge. In the coverage table V06 gains US4.1 and US4.2 (the fonts); nothing else changed there.
