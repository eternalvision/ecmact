# Plan: ECMact widget set, "the deck"

- Version: 1.0 (2026-12-20)
- State: draft for comments. Not approved; nothing of it is implemented before the owner writes "approved"
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`) by the subagent `sdd-architect` of the coordinating session. No code is written in this phase
- Specification: [2026-12-19-widget-set-spec.md](2026-12-19-widget-set-spec.md), version 1.1, approved by the owner on 20 December 2026
- Tracker: GitHub Issues of `eternalvision/ecmact`. Epic [#240](https://github.com/eternalvision/ecmact/issues/240). No milestone and no story issue exists for this work. Section 7 proposes them; nothing is created before the owner's "create"
- Materials: [docs/sessions/19122026-WidgetSet/](../sessions/19122026-WidgetSet/): the four boards in `canvas/` (W01 to W04), `wireframes.html` (W05 to W22). The session scripts, their fixtures, captures and records are added to this folder by the stories
- Not reviewed: this version was not read by `sdd-reviewer`

The specification says why, this plan says how, in which order and how each step is verified. Requirement ids (S01, G03, ...) and wireframe ids (W01 to W22) are the specification's, and so are the decisions D131 to D156 and the answers Q1 to Q15. The decisions of this plan are PL1 to PL23 (section 3). The acceptance criteria are numbered inside each story and quoted as "US3.2 AC-03".

## 1. Order of delivery

Ten phases, thirty stories. A story is one issue, one branch from `main` and one pull request into `main` (D129, D146). The gallery of today stays whole and public until US6.2; before it the new widgets are source and tests that nothing registers, bundles or shows. The work can stop after any story with a site that works.

| Phase | What ships                                                                                              | Stories        | Starts after                                              |
| ----- | ------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------------------------------- |
| P0    | The decision log, the captures of the boards, the session scripts, the fonts, the registry of the set   | US0.1 to US0.4 | the issues exist; US0.1 alone waits for the merge of #242 |
| P1    | The frame: the card shell, the slot and the fan; the twelve control patterns, the words, the loader     | US1.1, US1.2   | P0 without US0.1                                          |
| P2    | The twenty-one cards of sections 01 to 04, without `qr-share`                                           | US2.1 to US2.9 | P1                                                        |
| P3    | The code of `qr-share`: the encoder, then the card                                                      | US3.1, US3.2   | the merge of #242, US0.2; the card also US2.2             |
| P4    | Liquid: the glass, `ask-dock`, `toast-stack`, `reader-controls`                                         | US4.1 to US4.3 | P1                                                        |
| P5    | Editorial: the shared rule, `scroll-badge`, `big-stat`, `photo-stack`                                   | US5.1, US5.2   | P1, the owner's yes to the capture of Q12 (US0.3)         |
| P6    | The switch: the content (6a), the flip (6b), then the index of the gallery `ask-dock`                   | US6.1 to US6.3 | P2 to P5                                                  |
| P7    | The code deck at the head of `/examples`                                                                | US7.1          | US6.2                                                     |
| P8    | The starter: the welcome page, the widget page with `widgets.js`, later the end of the old file name    | US8.1 to US8.3 | the merge of #242 only; US8.3 waits for a release         |
| P9    | Closing: every script on the deck pages and the starter, the sizes, the review of the epic, the handoff | US9.1          | everything but US8.3                                      |

- The main line is sequential: P0, P1, then the sections of P2. P3, P4 and P5 depend on P1 (P3 also on #242 and US2.2) and may run beside P2, one story at a time per line. P8 depends on nothing of the set and may run first, last or beside the rest.
- Inside P2 the order is US2.1 and US2.2 first, in either order (they bring the rules of the three card families), then the rest in any order: US2.3, US2.6 and US2.7 need only P1; US2.4 and US2.8 need US2.1 and US2.2; US2.5 and US2.9 need US2.1.
- Two things wait for pull request #242 (issue #241, D130): phase 3, because the plate of `qr-share` draws from `packages/site/src/lib/brand.ts`, and phase 8, because the welcome page shows the logo that #242 changes. On 20 December 2026 #242 is open.
- US0.1 is the first task of phase 0: it writes D131 to D156 into `docs/decisions.md` with their final numbers, after #242 has added D130. The other stories of phase 0 do not wait for it (the specification lets phase 0 wait for nothing); PL20 says how they refer to a decision until it has landed.
- The stops for the owner are in section 6: the list of font files before the fetch, the three captures of Q5, Q6 and Q12 before a font file is committed, the licence of the fixture photograph and of the clip, the two phone scans before the flip, and the release of `create-ecmact`.
- Reviews by `sdd-reviewer`: one of the whole epic in US9.1, and one right after each story that touches requests, storage, the code of `otp-input` or the script name of the starter (V05): US1.2, US2.2, US2.5, US2.9, US4.2, US4.3 and US8.2. This plan adds one before the merge of the flip, US6.2, because that merge is public at once.

The dependency chain, story by story:

```
#242 merged ──► US0.1
US0.2 ──► US0.3 ──┐
US0.4 ────────────┼─► US1.1 ──► US1.2 ──┬─► US2.1 ──┬─► US2.5, US2.9
                  │                     ├─► US2.2 ──┼─► US2.4, US2.8 (with US2.1)
                  │                     ├─► US2.3, US2.6, US2.7
                  │                     ├─► US4.1 ──► US4.2, US4.3
                  │                     └─► US5.1 ──► US5.2
#242 merged, US0.2 ──► US3.1 ──► US3.2 (with US2.2)
US2.1 to US2.9, US3.2, US4.2, US4.3, US5.2 ──► US6.1 ──► US6.2 ──┬─► US6.3
                                                                └─► US7.1
#242 merged ──► US8.1 ──► US8.2 ──► (release of create-ecmact, the owner) ──► US8.3
everything but US8.3 ──► US9.1
```

## 2. Common rules for every story

- Branch `feature/<issue number>-<slug>` from `main`, one story per branch, one pull request into `main` with a title only (D129). No long branch, no worktree.
- Commits: one-line Conventional Commits in English, lowercase, a hyphen instead of a dash, no body, no attribution.
- The gate before a commit is the one of `AGENTS.md`: `npm run lint && npm run format:check && npm run typecheck && npm test`. A story that changes a file under `packages/create-ecmact/template` also runs `npm run build:all && npm run test:template` (it needs the network). No story touches `src/types`, so `test:consumer` is not needed.
- Node 22 for every local run, as CI uses. The machine of the planning session has Node 26.14.0; on Node 26 six tests of `create-ecmact` fail for a reason that is not in the code (`AGENTS.md`). A session switches to Node 22 before it runs the gate or measures a size, and a record names the Node version.
- Autonomy follows `AGENTS.md`: a session decides what is not critical and reports it, commits, pushes and merges without asking, and starts the next phase in a new session. The owner's are: a breaking change of the 3.x API, a tag or a publish, a new runtime dependency, a deletion of data, and the stops of section 6.
- The library does not change. No story touches `src/` of the library or its `package.json` dependencies. A story that seems to need it stops and asks. `npm run size` shows the rows of the library equal to `main` (P02).
- No runtime dependency is added anywhere: not in the library, not in the site, not in the starter. The one development dependency of this epic is `jsqr` (Q8), added to the root `package.json` by US3.1 and used by one unit test and by `scan.mjs`. It never enters the widget bundle, the site script or the library. Playwright and `pngjs` are there already for the session scripts.
- Site code: imports through the aliases only (`@site/...`, `@tests/...`, `ecmact`), never relative; named arrow function exports, no default exports; a JSDoc block on every function, interface and interface member in `src`.
- Tests: every `packages/site/src/**/x.ts` has `packages/site/tests/**/x.test.ts`, and a test file without a source fails `npm run test:structure`, so a scan test lives in the test file of the module it guards. Coverage stays at 100% of statements, branches, functions and lines in the library and in the site. The tests of the site run in happy-dom only (D145); a test that needs an API happy-dom lacks replaces it inside the test and restores it (V06). No test contacts a service or depends on the real clock (N08).
- What needs an engine is checked by a session script in Chromium, Firefox and WebKit (section 7.9 of the specification). The scripts live in `docs/sessions/19122026-WidgetSet/build/*.mjs` (linted by the block `docs/sessions/*/build/*.mjs` of `eslint.config`), run against `npm run build --workspace packages/site` served locally under the base path, or against a starter scaffolded into a temporary folder, answer every other origin from fixtures or refuse it, and write captures to `captures/<story>/` and one record per story to `measure/<story>-record.md` of the session folder. They are outside the gate and CI (D145, Q15). A number in a record names the script, the engine, the system, the Node version and the commit.
- Until US6.2 a new widget is checked on a page of the session (V03, PL4), and nothing in `packages/site/src` registers, bundles, routes or shows it. Every story of P1 to P5 leaves the public pages and the public script as they are, apart from what PL5 and PL18 name.
- Every pull request of a story that draws something carries its captures beside the board or the wireframe, at the default size and at the narrow width, for the owner to look at. Autonomy does not remove the captures. Where section 6 names a look of the owner before a commit or a merge, the session waits for it. The corrections of section 2.6 of the specification and every default marked † in section 7.2 are marked on the first capture of the widget they belong to.
- The boards are the reference for the look and the copy; a fact of the repository or a requirement corrects them (section 2.6 of the specification). Nothing is copied from the canvas files as code: the `{{...}}` holes and `renderVals()` are the state of the mock.
- Documentation and site strings exist in English and Russian, block for block (D84). A change in `packages/site/src/content/docs/x.ts` has the matching change in `ru/x.ts`; a new key of `content/messages.ts` has both languages. Russian is written from the meaning with rules R01 to R12 and the glossary of `CONTRIBUTING.md`. The words inside a widget stay English (D139).
- A measured number on the site or in its documentation comes from `npm run size` or `npm run bench` and says where it was measured. The numbers of the session scripts go into the records and into `docs/decisions.md` only. No number is estimated.
- Sizes are measured in every story that adds to the widget sources or to the site: the one bundle against 80 kB gzip (D115, P01), and from US6.1 on the script and the stylesheet of the site against 225 kB and 15 kB gzip (D115, H02). A breach stops the story and goes to the owner with the options (risk 1 of the specification; Q16 of this plan).
- Sessions and models: implementation runs in new sessions through `sdd-implementer` (Sonnet), review through `sdd-reviewer` (Opus), searches through `sdd-scout` (Haiku). After two failed attempts a task goes one tier up. Every report names its model.
- A deviation from this plan is recorded in `docs/decisions.md` and reported. A gap found inside a story is closed in the story; a defect outside it becomes an issue proposal, not a side fix. The implementer stops and reports when the plan does not cover a new dependency, a data shape, a changed public name of section 7 of the specification, a scope change or a contradiction in the specification.
- At the end of a phase: `docs/handoff.md` is updated (at most 3 kB), and the folder of the project in the Obsidian vault.

## 3. Decisions of this plan

Choices inside the approved specification, made by this session with the alternatives it considered. The owner may reverse any of them; the questions that are his alone are in section 8. File names of new files are proposals: the implementer may adjust a name and reports it.

| Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Alternatives considered                                                                                                                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PL1  | Thirty stories. Phase 2 is cut into nine: section 01 in three (the two widgets that bring the hi-tech and the organic rules; the two service widgets with the brutal rules; the two own looks), section 02 in two (`otp-input` alone, because it gets its own review), sections 03 and 04 in two each. The liquid family is three stories, the editorial two.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | One story a section: 01 would hold six widgets, two services and three family rule sets in one review. One story a widget: twenty-eight pull requests that each touch the registry.                                                                                              |
| PL2  | The sources stay flat in `packages/site/src/widgets/`, one file a widget named by its tag in camel case (`uptimeBar.ts`), each exporting `define<Name>` as the widgets of today do. The shared parts are files beside `kit.ts`: `card.ts` (the shell: sizes, the top label, the caption, the common custom properties), `brutal.ts`, `hiTech.ts`, `organic.ts` (the rules of a family, written once, L02), `controls.ts` (the twelve patterns), `words.ts` (word attributes, `{n}`, plural forms), `hostData.ts` (the loader of host data), `glass.ts`, `editorial.ts`, `qrCode.ts` (the encoder), `search.ts` (the search of `ask-dock`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Folders by family or by kind: the source guards read `/src/widgets/*.ts` and allow imports that match `@site/widgets/<name>` only; a folder would need both changed for no gain. Everything in `kit.ts`: one file of several thousand lines.                                     |
| PL3  | The rows of the new set live in a new file, `packages/site/src/content/widgetSet.ts`, with its test: the type of a row (tag, section, family, attributes with defaults, word attributes with defaults, events, custom properties, origins, the old tags it succeeds), the closed lists of sections and families, and the list itself, which each widget story extends. Nothing but tests imports it before US6.2 (V03). In US6.2 its content becomes `content/widgets.ts` and the file of today's rows goes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | The new rows in `content/widgets.ts` beside the old ones behind a flag: the page, the registry test and the bundle read that list today.                                                                                                                                         |
| PL4  | A page of the session is built by a helper of the session scripts (US0.2): from a list of tags it writes a temporary entry that imports the `define<Name>` functions and the page parts it needs, bundles it as a classic script with the build API of Vite and the aliases of the site, and serves it with `widget-public/fonts` beside it, so that the fonts register as they do for the public script. No file of `packages/site/src` registers a new widget before US6.2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | A hidden route of the site: it would ship in the public script and be reachable. A second public bundle: the same, and a second address to remove.                                                                                                                               |
| PL5  | Fonts. One record of this session, `docs/sessions/19122026-WidgetSet/measure/fonts.json`, holds every file with its family, subset, style, weight, range, bytes and source address. `scripts/widget-fonts.mjs` reads that record; it gains a mode that writes the manifest `widgets/fonts.ts` from the record without a request, so that US6.2 removes the twenty families without the network. Between US0.3 and US6.2 the folder and the manifest hold thirty-eight families (the twenty-three of today and the fifteen new), and the public script grows by the fifteen manifest entries; US0.3 measures that growth.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A second manifest for the new families until the flip: `kit.ts` reads one manifest, and `tests/widgets/fonts.test.ts` asks that it lists exactly the committed files. Fetching again at the flip: the specification says once.                                                   |
| PL6  | The faces of the deck pages are declared in `site.css` with `@font-face` at the absolute address `/embed/fonts/<file>`, the address the script serves them from (F03). In development the plugin `widgetsBundle` of `packages/site/vite.config.ts` answers `<base>embed/fonts/<file>` from `widget-public/fonts/`. Not verified: whether the production build of Vite keeps the base path on an absolute `url()` whose file is not in `public/` (Geist is, the fonts of the looks are not). US0.3 probes it on a build under `/ecmact/`; if the base is lost, the story teaches the build to write it and records how, keeping one folder and one address per file. In development a widget registers no font, as today (the script answers with a module); captures are made from a build.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | A copy of the shared faces in `public/fonts/`: a visitor downloads three faces twice, against the one folder of D140. Registering the faces of the page from script: F03 names `site.css`, and the scan of F06 reads `site.css`.                                                 |
| PL7  | The rules of the deck pages (the stage, the slot, the fan, the row, the scenes, the code deck) are a stylesheet of their own, `packages/site/src/styles/deck.css`, which uses tokens only. Its tokens (`--paper` and its inks, G08) are declared once in `site.css` in US1.1. `main.ts` imports `deck.css` from US6.2 on; before that only the pages of the session load it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | The rules in `site.css` from US1.1: the public stylesheet would carry rules of pages that do not exist yet, against a limit of 15 kB gzip.                                                                                                                                       |
| PL8  | Word attributes (S08). A row of the registry lists the word attributes of its widget with their English defaults, exactly the table of section 7.2 of the specification. `words.ts` reads them, fills `{n}` and the named placeholders, and picks the plural form with `Intl.PluralRules` of the language of the page. The scan of S08 compares the text literals of a widget source with the defaults of its row. In the reference a word attribute is described by one generated sentence per kind (`-label`, `-text`, `-name`, and the names that stand alone), in both languages, with its default beside it; a data attribute, an event and a custom property each have a sentence of their own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A hand-written sentence for each of the about one hundred and thirty word attributes in two languages: the script of the site has a limit (D115), and the sentences would repeat the convention of section 7.2.                                                                  |
| PL9  | The source marks of the code deck (X03): two line comments, `// deck:code` before and `// deck:end` after the render function of the widget, one pair a file, written by the story that builds the widget (US2.3 `price-toggle`, US2.4 `poll`, US2.6 `cart-chip`, US2.8 `copy-command` and `contrast-check`). The text between them is cut when the site is built, by a plugin of `packages/site/vite.config.ts` that calls a tested function of `src/lib`, so the script of the site holds five cuts and not five files. The commit of the build is the constant `__SITE_COMMIT__`, set from `GITHUB_SHA`, empty in a local build, which then links the file on `main`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `?raw` of the five files and a cut in the browser, as the examples do: five whole sources in a script that has about 13 kB gzip of room. A JSDoc tag as the mark: `cleanSource` removes JSDoc blocks.                                                                            |
| PL10 | The code of `qr-share`. The encoder writes byte mode only, at correction level H, in the sizes 1 to 10 (21 to 57 modules). The plate is drawn in the sizes 1 to 6, where no alignment pattern stands in the centre, and only where R03 holds block by block: twice the codewords the plate touches in a block is at most what that block can correct; where it does not hold, the plate shrinks while the mark keeps 16 pixels, and below that the code has no plate (R07). The sizes 7 to 10 have no plate. The longest address is 119 bytes of UTF-8 (size 10 at level H), lowered by US3.2 to the largest size that `scan.mjs` decodes at 240 pixels and one device pixel per pixel (R05). Byte capacities at level H, as this session remembers the table of the standard, not verified against it: 7, 14, 24, 34, 44, 58, 64, 84, 98, 119 for the sizes 1 to 10. The reference codes of R01 are made once with a reference encoder outside the repository, named with its version in the record, and committed as module matrices with the mask each uses; the test compares the matrix under the mask of the fixture and tests the choice of the mask apart. The gallery instance sets `href` to the address of the gallery without query and anchor, so that its code keeps its size and its plate whatever anchor the visitor arrived with. | Level M or Q for longer addresses: R05 asks for "the level of R03", one level. A reference encoder as a development dependency: Q8 allows `jsqr` only. A fixture compared with the mask the encoder chose itself: two correct encoders may break a tie of penalties differently. |
| PL11 | The page at an old host address (W09, D147) is one static document, committed seven times as `packages/site/public/hosts/<id>.html` for the seven ids of today, with its text in English and in Russian and a relative link to the gallery; a unit test holds the seven files equal. `public/hosts/data/` is removed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | One file and seven redirects: GitHub Pages serves files, not redirects. A route of the app: the address would answer through `404.html`.                                                                                                                                         |
| PL12 | The caps of the look matrix, counted over the twelve examples alone (section 7.8 of the specification), take the counts the examples have today: sharp corners one (`typecase`), dark stages two (`darkroom`, `gels`), monospace as the main type none, small uppercase monospace labels none. Counted for this plan from `src/demos/index.ts` and `tests/demos/index.test.ts`. The examples do not change in this epic (Q3), so the rule holds what is there until their own epic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The limits of D104 as they are (three, eight, three, three): written for thirty-four pieces, they would allow a quarter of the examples to turn sharp.                                                                                                                           |
| PL13 | `styleAxes` of `src/demos/index.ts` is not changed: the values that only the old widgets used stay in the closed sets, because the examples and their looks are out of scope (Q3). The test of the closed sets keeps its lengths and loses the words "for the widgets". Listed as "found, outside the task" for the epic of the examples.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Shrinking the sets in US6.2: a change of the looks rule of the examples inside the flip.                                                                                                                                                                                         |
| PL14 | The widget template. `src/widget.ts` stays the file of `price-widget` and keeps exporting `formatPrice`, so `src/widget.test.ts` and the sentence of the guide "put this complete file in `src/widget.ts`" stay true. The timer is `src/timer.ts` with `src/timer.test.ts`. The entry of the script is a new `src/widgets.ts` that imports both and re-exports `formatPrice`, so `EcmactWidgets.formatPrice` holds what `PriceWidget.formatPrice` held. Each of the two files defines its tag only where the name is free (K16). `vite.widget.config.ts` takes the entry `src/widgets.ts`, the name `EcmactWidgets` and the file `widgets.js`; `src/main.ts` imports `./widgets`. `pages.yml` copies the one built file to `/widget/widgets.js` and to `/widget/price-widget.js` (Q10).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | One file with both widgets: the guide quotes `src/widget.ts` whole. A global with nothing in it: a page that read `formatPrice` from the old global would lose the function as well as the name.                                                                                 |
| PL15 | The unit checks of the template that the specification asks for (K02, K03, K05, K11) live in one new file, `packages/create-ecmact/tests/template/pages.test.ts`, and its name joins the closed list `templateTests` of `scripts/check-tests.ts` beside `tokens.test.ts` (D118 e). The tests inside the template (`counter.test.ts`, `widget.test.ts`, `timer.test.ts`) run in the scaffolded project by `npm run test:template`, as today.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Everything in `tokens.test.ts`: a file about tokens that tests strings and file names.                                                                                                                                                                                           |
| PL16 | The gallery script is added to a deck page by one module of the site, `packages/site/src/lib/widgetScript.ts`: one classic `script` element with the address of `embed/ecmact-widgets.js` under the base path, added once however often a deck route is entered (G05, D132). `/widgets` and `/examples` both call it; the home page and the guides do not.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | A `script` element in `index.html`: the home page would load the script (H02).                                                                                                                                                                                                   |
| PL17 | The states of a deck page without its script (G09, X07) are drawn by the page with `:not(:defined)`: a slot has its final size from `deck.css`, and an element that is not defined shows a plain box with the name of its tag, which the page writes. This covers the gallery script refused, failed or slow. With every script off the site shows its `noscript` line, as today: the site is drawn by its own script. That half of G09 and X07 is Q17.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Prerendering the two routes at build time: a new build step for the whole site, outside this epic.                                                                                                                                                                               |
| PL18 | `packages/site/src/widgets/net.ts` holds the origins of both sets from US2.2 to US6.2: the five of today and `api.github.com` and `api.frankfurter.dev`; `interactive-examples.mdn.mozilla.net` is listed already. The public script names the two new origins in that time and asks neither, because no widget that uses them is registered. US6.2 leaves the three of N01. The loader of host data, `hostData.ts`, is new beside `api.ts` of `feed-lamp`, which goes with its test in US6.2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A second file of origins: N01 and the address guard know one.                                                                                                                                                                                                                    |
| PL19 | The gallery instances that show invented facts say "sample" so (D138, section 2.6 row 12). In its own sample state a widget writes the shared word (`sample-text`) itself: `uptime-bar` "SAMPLE DATA · {n} INCIDENTS" and `repo-pulse` "OWNER/REPO · SAMPLE", as the board has them; `slot-picker` top label "slot-picker · sample"; `poll` caption "{n} votes · sample"; `whats-new` top label "WHATS-NEW · SAMPLE". The page sets the rest: `launch-countdown` counts to a moment fourteen days after the visit (section 2.6 row 30) under `top-label="launch-countdown · sample"`; the three notices of `toast-stack` as the board writes them, the second ending " · sample"; `big-stat` `note="the number counts up when the block scrolls in · sample number"`; "(sample article)" under the text of the `reader-controls` scene. The four strings that are not on the board (`slot-picker`, `poll`, `whats-new`, `launch-countdown`) are proposals and go to the owner on the first capture.                                                                                                                                                                                                                                                                                                                                                 | The word in a badge drawn by the page over the card: the card would look different embedded than on the gallery.                                                                                                                                                                 |
| PL20 | Until US0.1 has landed, no source file, test title, commit or site text names one of the provisional numbers D131 to D156; a story refers to the requirement id or to the specification. If a final number differs from the provisional one, `docs/decisions.md` gets a table that maps them, and the specification and this plan keep the numbers they were approved with.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Holding all of phase 0 until #242 is merged: the specification lets phase 0 wait for nothing.                                                                                                                                                                                    |
| PL21 | `closing.mjs` is changed in place, in `docs/sessions/17122026-SiteRedesign/build/`, in US6.2 (V04): `CONTRIBUTING.md` names that path as the check before a change to a page lands. The other scripts of this epic are new files of the folder of this session; nothing else of the earlier session is touched.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A copy in the new folder: two closing checks, and `CONTRIBUTING.md` pointing at the stale one.                                                                                                                                                                                   |
| PL22 | Code that loses its last user in US6.2 goes in US6.2: `packages/site/src/lib/frame.ts` with its test (`fitFrame` is read by `pages/widgets.ts` alone), `src/widgets/api.ts` with its test, the function `holdHash` of `pages/widgets.ts` with its tests, and the fixtures of the four old origins in the test helpers of `tests/widgets/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Leaving them for a cleanup story: dead code that the structure check and the coverage keep alive.                                                                                                                                                                                |
| PL23 | The closing story US9.1 does not wait for US8.3. US8.3 waits for a release of `create-ecmact`, which is the owner's word and has no date; the epic closes on evidence without it, and US8.3 stays open under the epic until that release.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | US9.1 after US8.3, as "waits for everything" of section 7.11 of the specification reads word for word: the closing pass and the review of the epic would wait for a tag.                                                                                                         |

## 4. Facts this plan relies on

Checked in the working tree of `feature/240-widget-set` at `da2e463` on 2026-12-20: `main` at `940644d` plus the two commits of the specification. Section 2.1 of the specification holds the facts it checked at `cd18fe6`; the list below is what this plan adds or checked again.

- Pull request #242 ("feat: draw the signal fan mark on the site and in the starter") is open, not merged; issues #240 and #241 are open. `packages/site/src/lib/brand.ts` on this branch does not hold the signal fan yet.
- The body of #240 still says "a new set of 22 practical widgets" and names the plan as `docs/plans/2026-12-19-widget-set-plan.md`; the set is twenty-eight and this file is `2026-12-20-widget-set-plan.md`.
- `packages/site/src/widgets/` holds twenty-two widget files and `api.ts`, `bundle.ts`, `fonts.ts`, `icon.ts`, `index.ts`, `kit.ts`, `net.ts`. No file name of the new set meets a file name of the old one. `kit.ts` exports `widgetCss`, `money`, `plain`, `moveIndex`, `readNumber`, `announcer`, `fontFamily`, `fontAddress`, `useFonts`, `safeHref`, `readRecords`, `svgIcon` and `svg`.
- The source guards of `packages/site/tests/content/widgets.test.ts` read every file of `/src/widgets/*.ts` by `import.meta.glob`, so they already apply to a new widget file before the flip: no `@font-face`, `url(` or `new FontFace(` outside `kit.ts`; no address and no `fetch(` outside `net.ts`; imports only from `ecmact` and `@site/widgets/<name>`; `@site/widgets/net` only in the files of the constant `networkTags`. The guards that read the registry (custom properties, monospace, the look rows) do not see a new file before the flip.
- `scripts/check-tests.ts` fails on a source without a test and on a test without a source, in every package. It exempts the closed list of `tests/browser/` of the library and one name of `create-ecmact`, `tests/template/tokens.test.ts` (D118 e).
- `packages/site/tests/widgets/fonts.test.ts` asks that the manifest lists exactly the committed woff2 files and that every family has its `OFL-<key>.txt` and no licence stands alone. `scripts/widget-fonts.mjs` reads the record `docs/sessions/17122026-SiteRedesign/measure/fonts.json`, asks the css2 endpoint of Google Fonts, keeps `latin` and `cyrillic`, and writes the whole manifest.
- The committed files of the three families that stay: `familjen-grotesk-latin.woff2`, `marcellus-latin-400.woff2`, `unbounded-latin.woff2`, `unbounded-cyrillic.woff2`. The font links of the boards ask for Familjen Grotesk 500 and 700, Unbounded 500 and 800, Marcellus 400, Inter Tight 500, 700 and 800, Instrument Serif regular and italic, JetBrains Mono 400 and 500, Space Mono 400 and 700, Fraunces with the optical size axis at 400, 600 and italic 400, Bricolage Grotesque with the optical size axis at 500 and 800, Bebas Neue, Space Grotesk 500 and 700, Courier Prime 400 and 700, Archivo Black, Chakra Petch 500 and 700, Italiana, Syne 500, 700 and 800.
- `site.css` declares Geist with `url('/fonts/...')`, files of `public/fonts/`. `main.ts` imports `site.css` and `fanArt.css`. The routes are imported statically by `app/router.ts`: the site is one script, with no chunk per route, and `index.html` holds only a `noscript` line inside `#app`.
- D115: the home page may load at most 225 kB gzip of JavaScript and 15 kB gzip of CSS. The last record that names them, `docs/sessions/17122026-SiteRedesign/measure/us3.3-record.md`, has the script at 211.59 kB and the CSS at 7.33 kB gzip. Not measured again for this plan.
- The built public script `dist/embed/ecmact-widgets.js` starts with `(function(){` and assigns no global, although `vite.widgets.config.ts` names the build `EcmactWidgets`: `bundle.ts` exports nothing. The script of the starter will set a global of that same name (D154).
- `tests/inventory.ts` lists five former tags, four host pages (`cafe`, `terminal`, `zine`, `kids`) and four deployed addresses, `/widget/price-widget.js` among them; its checks are in `tests/demos/index.test.ts` ("the compatibility inventory"), which also reads `pages.yml`.
- The fan of the home page is the constant `fan` of `pages/home.ts` (five tags), drawn by five rules of `styles/fanArt.css`.
- `pages.yml` builds the widget template with `npx vite build --config vite.widget.config.ts` and moves `widget/price-widget.js` to `/widget/price-widget.js`. `scripts/check-template.mjs` runs `check` and `build` in every scaffolded variant and fails when `dist/widget/price-widget.js` is missing. `scripts/size.mjs` has the rows "the widget of the starter template" (`template/widget/src/widget.ts`) and "the one bundle of the 22 widgets of the site gallery".
- The template: `base/tsconfig.json` has `types: ["vite/client"]`, so a `?raw` import type-checks. `template/widget/src/widget.test.ts` imports `formatPrice` from `./widget`. The starter board uses Geist at the weights 500 to 800 and Geist Mono; its one serif line is the title of the board, not of the page.
- Issue #172 ("Make the app starter a router app in the light DOM") and #231 are open and change `template/base/src/app.ts`, the file of US8.1. Issue #175 is the open release issue of `create-ecmact` 0.6.0.
- The tracker has the milestones "Browser tests", "Documentation redesign", "ECMact 3.1", "PDF widgets 0.1", "ECMact 3.2" and "Site redesign", and the labels `P0` to `P6`, `site`, `enhancement`, `documentation`, `bug`, `browser-tests`, `github_actions`, `pdf`.
- The session folder holds `canvas/` and `wireframes.html`. It has no `build/`, `boards/`, `captures/` or `measure/` yet. The wireframes W05 to W22 are all in `wireframes.html`.

Not verified, and where it is checked:

| What                                                                                                                                | Checked in                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| That the artifact page of the study opens in the browser of a session, and that the address in the specification is its current one | US0.2                                 |
| The script and the stylesheet of the site, and the bundle, measured on Node 22 at the commit the work starts from                   | US0.2                                 |
| The files, subsets and bytes of the fifteen families, and of Forum and Playfair Display the weights and styles to take              | US0.3                                 |
| Whether the committed files of Familjen Grotesk, Unbounded and Marcellus hold the weights the boards ask for                        | US0.3                                 |
| Whether a production build keeps the base path on `url('/embed/fonts/...')` (PL6)                                                   | US0.3                                 |
| The two thresholds of G03 (1400 and 1000 pixels), which the specification computed and did not measure                              | US1.1                                 |
| The licence of the fixture photograph                                                                                               | US0.2, the owner                      |
| The 202 answer of GitHub for a pending statistic and its cache headers; the terms, the limits and the currency list of Frankfurter  | US2.2                                 |
| The licence text and the length of the clip of MDN                                                                                  | before US2.7, the owner               |
| The byte capacities of PL10 against the standard, and that `jsqr` loads in a test of the site                                       | US3.1                                 |
| What `lib/brand.ts` exports after #242 and what importing it adds to the bundle                                                     | US3.2                                 |
| Which engines of Playwright emulate `prefers-reduced-transparency`                                                                  | US4.1                                 |
| That a file asked by a rule of `site.css` and by a `FontFace` of a widget is requested once                                         | US6.2, US7.1                          |
| Whether #172 lands before phase 8, which would change the page that US8.1 redraws                                                   | US8.1                                 |
| What a screen reader says on the controls (risk 12 of the specification)                                                            | US1.2 and US9.1, by hand              |
| Who links from outside to an old anchor, a host page or a script, and whether a page outside reads `window.PriceWidget`             | cannot be checked from the repository |

## 5. Stories

Each story lists its changes, the requirements and wireframes it covers, its acceptance criteria, its tests, its estimate and what it depends on. A file marked "new" does not exist today; every other path was checked in the tree. "Session script" means a script of section 7.9 of the specification, run in Chromium, Firefox and WebKit unless the story says otherwise. Every story also passes the gate and keeps the rules of section 2; that is not repeated as a criterion.

Four criteria hold for every story that builds a widget (US2.1 to US2.9, US3.2, US4.2, US4.3, US5.1, US5.2) and are not repeated there:

- W-1 (S02, V03): one file a widget, made with `defineWidget`, its stylesheet in its Shadow DOM, a JSDoc block on every function; its test file at 100% coverage; its row in `content/widgetSet.ts`; nothing of `src` registers it.
- W-2 (S03, S08, L05): one test for every attribute, event and state of section 7.2 of the specification; every word attribute changes its text; every documented custom property changes the computed style; an attribute changed on the page changes the widget without a reload.
- W-3 (S06, S07; error and edge): an empty text, markup, a number where a list is expected and a list of two thousand items leave the widget on its default or its template state, with nothing thrown and nothing logged; after the element is removed no timer, observer, request, listener or playback of it runs.
- W-4 (L01, L06, A01, A03, A04): the capture of the widget stands beside the capture of the board at the default size, with the corrections marked; `clip.mjs` finds no cut text at 240, 260 and 360 pixels with the longest values; `contrast.mjs` finds no row under its limit; roles, names and live regions are tested; no state is shown by colour alone.

### P0. Ground

### US0.1 The decision log (task)

As the owner I want the decisions of the specification in `docs/decisions.md` under their final numbers, so that every later story and record can name them.

- Changes: `docs/decisions.md` (the entries D131 to D156 of sections 2.3 and 2.4 of the specification, each with its date, its text and the alternatives; D150 and the answers Q1 to Q14 as the owner's, with his words; Q15 as knowingly postponed). No other file.
- Requirements: none of section 5; the header and sections 2.3 and 2.4 of the specification. Wireframes: no screen.
- AC-01 Every decision D131 to D156 of the specification has an entry after D130, dated, with the alternatives that were set aside.
- AC-02 The entries of D150 and of the answers Q1 to Q14 quote the owner's words as the specification has them, and say that the approval of 20 December 2026 made the decisions of section 2.4 his.
- AC-03 Error case: the story does not start before #242 is merged and D130 is in `docs/decisions.md` on `main`. If another decision has taken a number from 131 on in the meantime, the entries take the next free numbers and a table maps each provisional number to its final one (PL20); the specification and this plan are not edited.
- AC-04 Edge case: the entry of Q15 names its three options and says that D145 holds until the owner answers.
- Tests: none in the gate; `npm run format:check`.
- Estimate S. Depends on: the merge of #242.

### US0.2 The boards, the session scripts and the baselines (task)

As the owner I want pictures of the four boards, the measuring tools and the numbers of today before a widget is written, so that "as drawn" and "under the limit" can be checked.

- Changes: new `docs/sessions/19122026-WidgetSet/boards/` (the captures of the four boards); new `docs/sessions/19122026-WidgetSet/build/` with the shared helpers (a local server under the base path, the three engines, the fixtures that answer `api.github.com`, `api.frankfurter.dev` and `interactive-examples.mdn.mozilla.net`, the builder of a session page of PL4) and the nine scripts of section 7.9 of the specification as skeletons that start, take their arguments and write an empty record; new `build/fixtures/photo.jpg` and `build/fixtures/photo.LICENSE.txt`; new `measure/us0.2-record.md`. No file of `packages/` changes.
- Requirements: V02, V07, N08, P01, E02. Wireframes: W01, W02, W03, W04.
- AC-01 `boards/` holds a capture of each of the four boards at 1440 pixels of width, and of every fan, scene and page of them on its own, taken from the artifact page of the study in the browser of the session.
- AC-02 The record holds, for `main` at a named commit on Node 22: the output of `npm run size`, and the gzip size of the script and of the stylesheet of the built site, with the system and the Node version.
- AC-03 Each of the nine scripts runs against a build of the site in the three engines and leaves a record; a session page built by the helper shows a widget of today from its source with its font registered.
- AC-04 The fixture photograph has a light sky and a dark ground, and its licence file names the source, the author and the licence that allows the copy.
- AC-05 Error case: if the artifact page does not open or cannot be captured, the story says so in the record, `boards/` holds what the owner supplies or stays empty, and from then on the owner confirms the first capture of every fan and scene by eye (V07); the story does not stop for it.
- AC-06 Edge case: with the network refused the scripts still run: every origin but the local server is answered from a fixture or refused, and a request that would leave is listed in the record as a failure.
- AC-07 Error case: a photograph whose licence the owner has not confirmed is not committed; the story then leaves the fixture to US4.1 and says so in the handoff.
- Tests: none in the gate; the scripts are linted. Session scripts: all nine as skeletons, in the three engines.
- Estimate M. Depends on: nothing.

### US0.3 The fonts and the three captures

As a visitor I want the faces of the set served by the site itself, and as the owner I want to see the three looks I decided on a recommendation before a file is committed.

- Changes: `scripts/widget-fonts.mjs` (the record of this session, the list of thirty-eight families, the mode that writes the manifest without a request, PL5); new `docs/sessions/19122026-WidgetSet/measure/fonts.json` and `measure/us0.3-record.md`; `packages/site/widget-public/fonts/` (the woff2 files of the fifteen families and their `OFL-<key>.txt`); `packages/site/src/widgets/fonts.ts` (the manifest, written by the script); `packages/site/vite.config.ts` (the font addresses in development, PL6); `CONTRIBUTING.md`, "Fonts" (the count that is true until the flip); captures in `captures/us0.3/`.
- Requirements: F01, F02, F04, F06, P03. Wireframes: W05, W22.
- AC-01 Before any file is fetched the owner has the list: family, subset, style, weight, file, bytes and source for each of the fifteen, and the total beside the 1660 kB of today. The fetch runs after his yes (Q7).
- AC-02 Before a font file is committed the owner has three captures and has said yes to each: the paper stage between the header and the footer of the site in the dark theme (Q5), the Russian headline of a deck page in Playfair Display beside the English one in Instrument Serif (Q6), and the editorial block with a Russian line in Forum and Unbounded (Q12). They are made from mock pages of the session that link the built stylesheet of the site and the fetched files.
- AC-03 Each family is fetched in `latin`, and in `cyrillic` where it has one; a variable family is one file per style; the files are committed as served, with their names (Marcellus and Italiana reserve theirs). The record lists families, subsets, files and bytes, before and after.
- AC-04 `tests/widgets/fonts.test.ts` passes unchanged with thirty-eight families. `node scripts/widget-fonts.mjs` in its manifest mode rewrites `fonts.ts` from the record with no request and no difference.
- AC-05 The record answers PL6: what a build under `/ecmact/` writes for `url('/embed/fonts/<file>')`, and how the address keeps the base path.
- AC-06 Error case: a family whose licence is not the SIL Open Font License in `google/fonts`, or that cannot be fetched whole, is not committed in part: the script stops, nothing of that family stays in the folder or in the manifest, and the family goes back to the owner with the look it belongs to.
- AC-07 Edge case: if a committed file of Familjen Grotesk, Unbounded or Marcellus lacks a weight the boards ask for, the missing file joins the list of AC-01; the public script is measured before and after the manifest grows, and the growth is in the record.
- AC-08 Error case: if the owner says no to a capture of AC-02, the files of that face are not committed and the story stops with his choice among the faces he set aside (Cormorant, Noto Serif Display; Tenor Sans, Prata; a dark stage).
- Tests: unit (happy-dom): `tests/widgets/fonts.test.ts`, unchanged. Session scripts: the three captures in Chromium; `requests.mjs` on the built site: no request to another origin.
- Estimate M. Depends on: US0.2; the owner's yes of AC-01 and AC-02.

### US0.4 The registry of the set and its guards

As a maintainer I want the type and the list of the new set, and the guards of today pointed at it, before the first widget is written.

- Changes: new `packages/site/src/content/widgetSet.ts` (the row type, the six sections, the six families `brutal`, `hi-tech`, `organic`, `liquid`, `editorial`, `own`, an empty list) and new `packages/site/tests/content/widgetSet.test.ts`; `packages/site/tests/content/widgets.test.ts` (the source guards read both lists; the constant `networkTags` becomes the list of files that may import `net.ts`).
- Requirements: S01, S04, V03, L03, M02. Wireframes: no screen.
- AC-01 A row holds the tag, the section, the family, the attributes with defaults, the word attributes with defaults, the events, the custom properties, the origins of a service widget and the old tags the widget succeeds. The test fails on an unknown section or family, on a tag twice, and on a row whose source file is missing.
- AC-02 For every row of the new list the guards hold that today hold for a registry row: every custom property starts with `--w-` and is read by the stylesheet that documents it; animations and transitions only inside a `prefers-reduced-motion: no-preference` block; masks and `backdrop-filter` only inside `@supports`.
- AC-03 The test of the list counts as it grows: at most four, four, four, three, three and ten rows by family, at most six, five, six, five, three and three by section, in the order of section 7.1 of the specification; two rows of the family `own` share neither the background colour nor the main face (L03).
- AC-04 Until the flip a test fails when `content/widgetSet.ts` is imported by a file of `src/pages`, by `widgets/index.ts` or by `widgets/bundle.ts` (V03).
- AC-05 Error case: each guard is shown to fail on a planted source: a property without the prefix, a transition outside the block, a `backdrop-filter` outside `@supports`.
- AC-06 Edge case: the public pages, the registry of today and the public script are unchanged: `npm run size` shows the bundle equal to the baseline of US0.2.
- Tests: unit (happy-dom): `widgetSet.test.ts`, `widgets.test.ts`. No session script.
- Estimate S. Depends on: nothing.

### P1. The frame

### US1.1 The card shell, the slot and the fan

As a visitor I want the cards fanned out, each lifting under my pointer or my focus, at every width, so that the deck reads as one idea and no card is cut.

- Changes: new `packages/site/src/widgets/card.ts` (the shell of a card, D135: 260 by 360 by default, the layout held from 240 to 360 by 360 to 470, the top label, the caption, the common custom properties of L05) with its test; new `packages/site/src/ui/fan.ts` (the fan and the slot with the name link, D156) with its test; new `packages/site/src/styles/deck.css` (PL7); `packages/site/src/styles/site.css` (the tokens of the stage, G08); `packages/site/tests/app/theme.test.ts` (the new tokens); the session scripts `deck.mjs` and `hostile.mjs`; `measure/us1.1-record.md`.
- Requirements: G02, G03, G08, G10, L04, L05, M01, M03, C10, A06. Wireframes: W06, W07.
- AC-01 A slot is a card and, under it, the name of its tag as a link to `#<tag>`. A slot under the pointer or holding the focus stands upright above its neighbours, by a transition of its transform. A card is no Tab stop of its own.
- AC-02 `deck.mjs` in the three engines at 2560, 1440, 1400, 1399, 1280, 1024, 1000, 999, 820, 760, 640, 360 and 320 pixels: no card of a fan of six or of five is cut by the edge of the stage, and none shows less than half of its width. At 1400 and wider the overlap is 48 pixels; from 1000 to 1399 it grows evenly; under 1000 the fan is a row that scrolls sideways with the cards upright. A fan of five is symmetric. The record confirms the two thresholds or names the ones that hold the rule (risk 27 of the specification).
- AC-03 The stage draws with its own tokens, the same in both themes; no rule of `deck.css` holds a colour literal (a unit scan), and `theme.test.ts` covers the new tokens.
- AC-04 `hostile.mjs`: the shell with a placeholder body on a page with hostile CSS and a dark ground keeps its surface, radius, padding and shadow at 240, 260, 300 by 470 and 360 pixels.
- AC-05 Edge case: under reduced motion a slot stands upright at once; at 360 and 640 pixels the page of the session does not scroll sideways and only the row does, by touch, wheel and keyboard, and the focus brings a card into view; at 320 pixels nothing but the row scrolls sideways.
- AC-06 Edge case: the name link is a pointer target of at least 44 by 44 pixels and overlaps no other target; a control of a card that a neighbour covers is reachable once its slot has lifted, by pointer, by touch at 1024 pixels and by focus.
- AC-07 Error case: a slot whose element is not defined shows a plain box of the final size with the name of its tag, and nothing shifts when the element is defined later (PL17).
- Tests: unit (happy-dom): `card.test.ts`, `fan.test.ts`, `theme.test.ts`, the scan of `deck.css`. Session scripts: `deck.mjs` (the widths, the Tab walk, reduced motion), `hostile.mjs`, in the three engines.
- Estimate M. Depends on: US0.2, US0.3, US0.4.

### US1.2 The twelve control patterns, the words and the loader of host data

As a visitor I want every control of the set drawn by the widget and working by keyboard, pointer and touch, so that nothing looks native and nothing needs a mouse.

- Changes: new `packages/site/src/widgets/controls.ts` (the twelve patterns of section 7.4 of the specification), new `words.ts` (PL8), new `hostData.ts` (B02), each with its test; `packages/site/tests/content/widgets.test.ts` (the scan for native controls, C01; `hostData.ts` may import `net.ts`); the session script `controls.mjs`; `measure/us1.2-record.md`, with the record of the screen reader pass.
- Requirements: C01, C02, C03, C04, C05, C06, C07, C08, C09, C10, C11, C12, C13, C14, C15, C16, S08, B02, B05, B08, A02, V06. Wireframes: W10, W11, W15.
- AC-01 Each pattern has the element, the role and the keys of its row in section 7.4: segmented choice, tabs, stepper, switch, slider, code cells, text field, search field with results, picker, notice list, previous and next, action. Unit tests cover the roles, the roving stop, the keys and the announced values.
- AC-02 `controls.mjs` in the three engines on a session page with one instance of each pattern: the keys, a drag by mouse and by touch on the slider, a paste into the code cells, a refused clipboard, the scroll into view, and the box of every target at least 44 by 44 pixels with no two overlapping.
- AC-03 `words.ts`: `{n}` and a named placeholder are filled; the plural form is chosen for 1, 2, 5, 11, 21 and 1.5 on an English and on a Russian page; a text with one form serves every number.
- AC-04 `hostData.ts` reads a list from an inline attribute or from the address in `src`: `https:` or a path of the host, no credentials, no referrer, inside the time limit of `net.ts`, only when the widget is near the window, and the request is aborted when the widget leaves.
- AC-05 No pattern uses a control the browser draws: the scan finds no checkbox, radio, select, visible range track, number spinner, date picker, colour well, file button, progress or meter element and no `controls` attribute in a widget source, and fails on a planted one.
- AC-06 Error case: host data that is missing, of another shape, too slow or refused by the policy of the page leaves the caller on its sample or its empty state with the failure named, and a retry asks again; a clipboard that rejects or is missing makes the copy pattern select its text and say so, and its button claims no copy.
- AC-07 Error case: a control that is unavailable is announced as such; the locked switch stays reachable and its name says that it is always on; text from an attribute or an answer is set as text, never as markup, and an address passes `safeHref`.
- AC-08 Edge case: every control shows a focus mark of at least 3:1 on the session page and on the hostile page; a test that needs pointer capture, the clipboard, an observer or a media element replaces it inside the test and restores it.
- AC-09 A screen reader pass by hand on the twelve patterns is in the record, with what was heard for each (risk 12 of the specification; section 6).
- Tests: unit (happy-dom): `controls.test.ts`, `words.test.ts`, `hostData.test.ts`, the scan of C01. Session scripts: `controls.mjs`, `hostile.mjs`, in the three engines. Review by `sdd-reviewer` after the story (requests).
- Estimate L. Depends on: US1.1.

### P2. The cards, section by section

### US2.1 Section 01, first part: `uptime-bar` and `read-meter`, with the hi-tech and the organic rules

As a visitor I want a status bar and a reading meter that show real states, so that I can check an uptime and how much of a page is left.

- Changes: new `packages/site/src/widgets/hiTech.ts`, `organic.ts`, `uptimeBar.ts`, `readMeter.ts`, each with its test in `packages/site/tests/widgets/`; `content/widgetSet.ts` (two rows); the session scripts `contrast.mjs` and `clip.mjs` (their first full runs); `measure/us2.1-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L02, L05, L06, B01, B02, B03, B08, B10, A01, A03, A04, M02, P01, P04, V03. Wireframes: W01, W06.
- AC-01 The hi-tech rules (a near-black ground, one neon hue, corner brackets, scan lines, Chakra Petch) and the organic rules (uneven round shapes, Fraunces with its italic, earth colours) are each one file; a unit test holds that a widget of the family uses the shared rules.
- AC-02 `uptime-bar` draws one bar a day up to thirty days and thirty bars for more, by the grouping of B10, for 1, 29, 30, 31, 45, 90, 100 and 365 days; `days` under 1, over 365 or not a number counts as 90. A bar shows the worst state of its group and names its dates; an incident has a shape, not only a colour; the chart has a text that says the uptime and the incidents.
- AC-03 Without data `uptime-bar` shows its sample and writes "SAMPLE DATA · {n} INCIDENTS" (PL19); with `data` or `src` it shows the days of section 7.5, and missing days as unknown.
- AC-04 `read-meter` shows the share of its target that has been scrolled past and the minutes left from the length of its text, with the default line "of {n} min in all" (section 2.6 row 27); it sends `done` once at the end; `target` empty takes the first `article`, else `main`.
- AC-05 Error case: when the address of `src` fails, is too slow, answers in another shape or is refused by the policy of the page, `uptime-bar` keeps its sample, says in one line that the data is unavailable and offers a retry (B08).
- AC-06 Edge case: a `read-meter` whose target is missing, empty or shorter than the window shows the read state and divides by nothing; out of view neither widget runs a timer that draws (P04); the uneven shape of the organic card cuts no text at 240 pixels (risk 9).
- AC-07 The bundle of today plus the sources so far, built as the session page, is in the record against 80 kB gzip.
- Tests: unit (happy-dom): the four test files; `fetch` replaced by a function that fails the test for `read-meter` (B01). Session scripts: `contrast.mjs`, `clip.mjs`, `hostile.mjs`, `controls.mjs`, in the three engines.
- Estimate L. Depends on: US1.1, US1.2.

### US2.2 Section 01, the two service widgets: `repo-pulse` and `local-price`, with the brutal rules

As a visitor I want the stars and the activity of a repository and a price in my currency, without the page handing a service anything it does not need.

- Changes: new `packages/site/src/widgets/brutal.ts`, `repoPulse.ts`, `localPrice.ts`, each with its test; `packages/site/src/widgets/net.ts` (the two origins and their policies, PL18) and `packages/site/tests/widgets/net.test.ts` (the list of origins); `packages/site/tests/content/widgets.test.ts` (the two files may import `net.ts`); `content/widgetSet.ts` (two rows with their origins); the fixtures of the two services in `build/fixtures/`; the session script `requests.mjs`; `measure/us2.2-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L02, L03, L06, N01, N02, N03, N04, N05, N06, N08, B03, A03, P01, V05. Wireframes: W01, W06.
- AC-01 The brutal rules (a black border of 3 pixels, no radius, a hard black shadow, Archivo Black and Space Mono, white and black with one loud colour) are one file, used by `repo-pulse`.
- AC-02 `repo-pulse` shows its sample from the first frame, marked "OWNER/REPO · SAMPLE", and replaces it only with a whole answer: the stars and fourteen weeks of seven days. `repo` must match `owner/name` with the characters GitHub allows; anything else is the sample. The activity has a text that says what it shows.
- AC-03 `local-price` shows the price it was given from the first frame and adds the converted line only with a real rate, with the day of the rate in its accessible text, and sends `convert`. It shows no sample rate (D138).
- AC-04 The currency is `to` or, without it, the currency of the region in the language of the browser, from a table in the widget; with no region, an unknown region, the same currency as the price or a currency the service does not offer, the line is not shown (N05).
- AC-05 Both ask with no key, no credentials, no referrer and no redirect, inside the time limit, only when the widget is near the window and the tab is visible, once per view of the page and again only on a retry; the request is aborted when the widget leaves; nothing of an answer is stored; an answer is treated as untrusted data (N02, N03).
- AC-06 Error case: a service that cannot be reached, answers 403, 429 or 202, answers in another shape, takes too long or is refused by the policy of the host page leaves the widget in its first state with one line that says so and a retry; nothing is thrown (N06).
- AC-07 Edge case: a repository name of thirty-nine and one hundred characters, a count of six digits and a long currency amount fit or shorten with an ellipsis and a full accessible name.
- AC-08 `requests.mjs`: with the session page loaded and not scrolled no request leaves; with the origins refused there is no `pageerror`; the record holds what the fixtures answer for the 202 of GitHub and what was found about the terms and the currency list of Frankfurter, or "could not be checked".
- AC-09 No test contacts a service: `npm test` passes with other origins refused (N08).
- Tests: unit (happy-dom): `brutal.test.ts`, `repoPulse.test.ts`, `localPrice.test.ts`, `net.test.ts`, with `fetch`, the observer and the visibility replaced. Session scripts: `requests.mjs`, `contrast.mjs`, `clip.mjs`, `hostile.mjs`, in the three engines. Review by `sdd-reviewer` after the story (requests).
- Estimate L. Depends on: US1.1, US1.2.

### US2.3 Section 01, the two own looks: `team-clock` and `price-toggle`

As a visitor I want to see who of a team is awake now and what a plan costs by month and by year.

- Changes: new `packages/site/src/widgets/teamClock.ts`, `priceToggle.ts`, each with its test; `content/widgetSet.ts` (two rows); `measure/us2.3-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L03, L06, C02, B01, A03, X03. Wireframes: W01, W06.
- AC-01 `team-clock` shows the time in each zone, who is inside `hours` now and the hours all zones share, or "no shared hours", all from one rule and the real clock; it changes once a minute and announces nothing by itself. The numbers of the board are not reproduced (section 2.6 row 9).
- AC-02 `price-toggle` is a radio group of two segments: one Tab stop, the arrows, Home and End move and choose; it shows the price of the chosen plan, sends `plan`, and `start` can be cancelled; with `href` the action is a link whose address passed `safeHref`.
- AC-03 The source of `price-toggle` holds one pair of marks, `// deck:code` and `// deck:end`, around its render function (PL9), and that function reads well alone.
- AC-04 The two looks share neither the background colour nor the main face with another own look of the list (L03).
- AC-05 Error case: a zone name the browser does not know, an `hours` text that is not a range and a price that is not a number fall back to the default or the template state, with nothing thrown.
- AC-06 Edge case: zones on both sides of midnight and of the date line, a range of hours that crosses midnight, and three zones with no shared hour give the right text; a team of eight zones keeps the layout or shortens it.
- Tests: unit (happy-dom): the two test files, with the clock replaced. Session scripts: `contrast.mjs`, `clip.mjs`, `controls.mjs` (the segments, with a hit area of 44 pixels though drawn 40), in the three engines.
- Estimate M. Depends on: US1.1, US1.2.

### US2.4 Section 02: `slot-picker`, `waitlist`, `poll` and `consent-card`

As a visitor I want to pick a time, join a list, vote and set my consent with controls that the widget draws.

- Changes: new `packages/site/src/widgets/slotPicker.ts`, `waitlist.ts`, `poll.ts`, `consentCard.ts`, each with its test; `content/widgetSet.ts` (four rows); `measure/us2.4-record.md`.
- Requirements: S02, S03, S06, S08, L01, L03, L06, C02, C05, C08, B01, B03, B04, B07, A03, A04, X03. Wireframes: W01, W06.
- AC-01 `slot-picker` shows up to four days and their free times as two radio groups, sends `pick` with the day, the time and the zone, and says what is chosen in its caption; without `slots` it shows its sample under the top label "slot-picker · sample" (PL19).
- AC-02 `waitlist` is a real `input` with a visible label; a refused value sets `aria-invalid` and an error text tied to the field that names the reason; `join` carries the address; the position line shows only when the host page gives one (B04).
- AC-03 `poll` takes one vote per page view by a press, then shows the shares as a list with numbers and marks the visitor's vote with more than a colour; without `votes` it shows a sample and its caption says "{n} votes · sample"; its source holds one pair of marks (PL9).
- AC-04 `consent-card` has a switch per category, a `button` with `role="switch"` whose row is the pointer target; the locked switch can be focused, is announced as on and unavailable, and its name says that it is always on; `save` carries the choices.
- AC-05 The address typed into `waitlist` and the choices of `consent-card` leave the widget only in the detail of its event: nothing is stored, logged or sent (B07), and a test fails on any storage call or request.
- AC-06 Error case: `options` with one text or with nine, `votes` of another length than `options`, `categories` without an id and `slots` whose times are not times fall back to the default or the template state.
- AC-07 Edge case: a question of two hundred characters, an option of eighty, a vote count of three digits and a day label of the longest weekday name fit or shorten with a full accessible name; the day labels keep the tighter word spacing of the board.
- Tests: unit (happy-dom): the four test files. Session scripts: `controls.mjs` (the two radio groups, the switch, the field), `contrast.mjs`, `clip.mjs`, in the three engines.
- Estimate L. Depends on: US2.1, US2.2.

### US2.5 Section 02: `otp-input`

As a visitor I want to type or paste a code into one field that looks like cells, and have my device offer it.

- Changes: new `packages/site/src/widgets/otpInput.ts` with its test; `content/widgetSet.ts` (one row); `measure/us2.5-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L06, C07, B07, A03, V05. Wireframes: W01, W06.
- AC-01 The code is one `input` with `inputmode="numeric"` and `autocomplete="one-time-code"` under drawn cells: typing fills from the left, Backspace clears, a pasted code fills all cells, only digits are taken; `complete` carries the code once it is whole.
- AC-02 The resend is offered after the wait of `resend` seconds; the wait is not announced every second; `resend` is sent on a press.
- AC-03 The border of an idle cell keeps 3:1 against the card, in the hue of the board (section 2.6 row 4).
- AC-04 The code leaves the widget only in the detail of `complete`: it is not stored, not logged and not sent, and it is not left in an attribute of the element (B07).
- AC-05 Error case: a paste with spaces, with letters, longer than `length` and shorter than it takes the digits that fit and nothing else; `length` of 0, of 12 and not a number gives the default.
- AC-06 Edge case: `controls.mjs` pastes in the three engines, and types with a composing keyboard where the engine can emulate one; the removed element stops its timer.
- Tests: unit (happy-dom): `otpInput.test.ts`, with the clock replaced. Session scripts: `controls.mjs` (typing, paste), `contrast.mjs`, `clip.mjs`, in the three engines. Review by `sdd-reviewer` after the story (the code).
- Estimate M. Depends on: US2.1.

### US2.6 Section 03, first part: `cart-chip`, `launch-countdown` and `testimonial`

As a visitor I want a quantity with its way to free shipping, a countdown that ends honestly, and a quote that claims no more than it was given.

- Changes: new `packages/site/src/widgets/cartChip.ts`, `launchCountdown.ts`, `testimonial.ts`, each with its test; `content/widgetSet.ts` (three rows); `measure/us2.6-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L03, L04, L06, C04, B01, B03, B04, B09, A03, A05, X03, P04. Wireframes: W01, W06.
- AC-01 `cart-chip` is a stepper: two named buttons around a value that is announced when it changes; at `min` and at `max` the button says it is unavailable and does nothing; with `free-at` it shows the way to free shipping; `change` carries the quantity as a number; its source holds one pair of marks (PL9).
- AC-02 `launch-countdown` counts days, hours and minutes to the moment of `to` and shows the date; the count is not announced every second; out of view it runs no timer that draws.
- AC-03 `testimonial` shows one quote on a ticket; it shows stars only with a `rating`, and without its data the bracketed words of the board and no star (section 2.6 row 26).
- AC-04 The notches of `testimonial` and the perforations of `launch-countdown` are cut out: on a dark page of `hostile.mjs` they show the page behind the widget (section 2.6 row 13).
- AC-05 Error case: when the moment of `to` has passed, at load or while the page is open, `launch-countdown` shows the word of `done-label` with the date; `done` is sent once, and only when the moment passes while the page is open; a `to` that is not a date is the template state (B09).
- AC-06 Edge case: a quantity of three digits, a quote of four hundred characters, a countdown of more than 999 days and the change of the clock for summer time keep the layout and the count.
- Tests: unit (happy-dom): the three test files, with the clock replaced: before, at and after the moment. Session scripts: `hostile.mjs`, `contrast.mjs`, `clip.mjs`, `controls.mjs`, in the three engines.
- Estimate M. Depends on: US1.1, US1.2.

### US2.7 Section 03, second part: `before-after` and `audio-clip`

As a visitor I want to drag a divider over two pictures and play one clip, by pointer, touch and keyboard.

- Changes: new `packages/site/src/widgets/beforeAfter.ts`, `audioClip.ts`, each with its test; `content/widgetSet.ts` (two rows; the row of `audio-clip` names the origin of the clip of the gallery instance); `packages/site/tests/content/widgets.test.ts` (the scan for `controls`); `measure/us2.7-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L03, L06, C06, C09, B05, B12, N01, N03, A03. Wireframes: W01, W06.
- AC-01 The divider of `before-after` moves by a drag anywhere on the picture, by touch and by the arrows, Home and End; a range input that draws nothing carries the value and a spoken value such as "Before 50 percent"; the focus mark is drawn on the picture; `change` carries the split. The pictures are the host page's own elements in two slots; without them the widget draws the two grounds of the board.
- AC-02 `audio-clip` is a button with a state and a row of thirty-two bars that is a slider with the time as its spoken value; the arrows seek; the bars come from `peaks` or are even and never from the clip; the caption shows the length of the clip only (section 2.6 row 28); `play`, `pause` and `ended` are sent.
- AC-03 The element loads nothing before the first press (`preload="none"`), nothing plays by itself, `src` passes `safeHref`, and no native audio control shows.
- AC-04 Error case: a clip that cannot be loaded or played (a missing file, a format the browser does not play, a policy of the page, playback that the browser blocks) puts the button back to play with one line that says the clip is unavailable, and a new press tries again (B12).
- AC-05 Edge case: `controls.mjs` drags by mouse and by touch in the three engines; a `split` of -5, 140 and not a number is held to the range; `peaks` of two hundred numbers, of numbers over 1 and of text falls back to what fits or to even bars; the removed element stops playback.
- AC-06 Error case: the gallery instance of `audio-clip` is given the clip of MDN only after its licence is confirmed (section 6); until then, and if it is not, the row keeps the template state and the handoff says so.
- Tests: unit (happy-dom): the two test files, with the media element and pointer capture replaced. Session scripts: `controls.mjs` (drag, touch, keys), `contrast.mjs`, `clip.mjs`, `requests.mjs` (no request before the press), in the three engines.
- Estimate L. Depends on: US1.1, US1.2; for AC-06 the licence of the clip.

### US2.8 Section 04, first part: `copy-command`, `contrast-check` and `recipe-scale`

As a developer I want an install line to copy, a contrast verdict and amounts scaled to my table.

- Changes: new `packages/site/src/widgets/copyCommand.ts`, `contrastCheck.ts`, `recipeScale.ts`, each with its test; `content/widgetSet.ts` (three rows); `measure/us2.8-record.md`.
- Requirements: S02, S03, S06, S08, L01, L06, C03, C04, C16, B01, A03, X03, P01. Wireframes: W01, W06.
- AC-01 The managers of `copy-command` are tabs with one panel: the arrows, Home and End move, the panel names its tab; the button copies the command of the chosen manager, says so and the change is announced; `copy` carries the manager and the command.
- AC-02 `contrast-check` shows the ratio of `fg` on `bg`, drawn in them, and the two verdicts drawn in black and white so that a failing pair stays readable; a verdict has a word for assistive technology, not only a mark; `result` carries the ratio and the two verdicts. For `#000000` on `#FFE500` it shows 16.5:1.
- AC-03 `recipe-scale` is a stepper of servings between `min` and `max` that scales the amounts of `items` from `base` and announces the new number; `change` carries the servings.
- AC-04 The sources of `copy-command` and of `contrast-check` hold one pair of marks each (PL9).
- AC-05 Error case: when the clipboard refuses or is missing, `copy-command` selects the line of its command, says in one line to copy it by hand, and its button does not claim a copy (C16).
- AC-06 Edge case: a colour that is not a colour gives the default pair; three-digit and eight-digit hex colours are read; a package name of sixty characters scrolls inside its line; an amount that scales to a long fraction is rounded the way the language of the page writes numbers; `managers` with one name draws no tab list of one.
- AC-07 The size of the bundle built from the sources so far is in the record against 80 kB gzip.
- Tests: unit (happy-dom): the three test files, with a clipboard that rejects and with none. Session scripts: `controls.mjs` (the tabs, the steppers, the refused clipboard), `contrast.mjs`, `clip.mjs`, in the three engines.
- Estimate M. Depends on: US2.1, US2.2.

### US2.9 Section 04, second part: `whats-new` and `pomodoro-timer`

As a visitor I want to see what is new since my last visit and to run a work timer that tells me when a round ends.

- Changes: new `packages/site/src/widgets/whatsNew.ts`, `pomodoroTimer.ts`, each with its test; `packages/site/tests/content/widgets.test.ts` (the scan for storage calls, B06); `content/widgetSet.ts` (two rows); `measure/us2.9-record.md`.
- Requirements: S02, S03, S06, S07, S08, L01, L06, B02, B03, B06, B08, B11, A03, A05, M02, P01, P04, V05. Wireframes: W01, W06.
- AC-01 `whats-new` shows the newest three of at most twenty items from `items` or `src`, the number that are new, and a button that marks them read and sends `read`; without data it shows its sample under the top label "WHATS-NEW · SAMPLE" (PL19).
- AC-02 It writes one value, the id of the newest item read, under `ecmact-whats-new:<key>`, and only when `storage-key` is set; the scan finds a storage call in this file alone so far.
- AC-03 `pomodoro-timer` counts a round of `minutes`, a break of `break` and `rounds` rounds, with start, pause and resume; it announces the start, the pause and the end of a round and not the seconds; `round` and `done` are sent; its top label reads "pomodoro-timer" (Q11).
- AC-04 The glow of `whats-new` ends within five seconds and does not run under reduced motion (section 2.6 row 8); out of view neither widget runs a timer that draws.
- AC-05 Error case: a stored id that is not in the list, no stored id and no `storage-key` all mean that every item shown is new; a storage that is blocked or full lets the widget work for the visit and say nothing, and marking as read then holds for the view of the page (B08, B11).
- AC-06 Error case: an address of `src` that fails follows B08: the sample or the empty state, one line, a retry.
- AC-07 Edge case: a tab that was hidden for ten minutes shows the right time afterwards; `minutes` of 0, negative, 600 and not a number give a timer that works or the default; two instances with the same key share the value and two with different keys do not.
- Tests: unit (happy-dom): the two test files, with the clock, the observer and a storage that throws replaced. Session scripts: `contrast.mjs`, `clip.mjs`, `controls.mjs`, `deck.mjs` on the session page (no running animation at rest after five seconds), in the three engines. Review by `sdd-reviewer` after the story (storage).
- Estimate M. Depends on: US2.1.

### P3. The code of `qr-share`

### US3.1 The QR encoder

As a visitor I want the code on the card to be a real code of the address, so that my phone opens the page.

- Changes: new `packages/site/src/widgets/qrCode.ts` (the encoder, PL10) and `packages/site/tests/widgets/qrCode.test.ts`; new `packages/site/tests/widgets/qrFixtures.ts` (the reference codes); root `package.json` and `package-lock.json` (the development dependency `jsqr` 1.4.0, Q8); `measure/us3.1-record.md`.
- Requirements: R01, R02, R04, R05, P02. Wireframes: W16.
- AC-01 The encoder returns the module matrix of a QR code by ISO/IEC 18004 that holds the bytes of an address in UTF-8, in byte mode at level H, in the smallest of the sizes 1 to 10 that holds it; it names the size, the mask and the modules that are function patterns.
- AC-02 For the shortest address, a usual one, the longest supported one and one with characters outside ASCII, the matrix under the mask of the fixture equals the committed reference code module for module; the choice of the mask is tested apart against the four penalty rules. The record names the reference encoder, its version and how the fixtures were made; it is no dependency of the repository.
- AC-03 Every function pattern is where the standard puts it, whole: three finder patterns of seven modules with their separators, the timing and alignment patterns, the format information, and the version information in the sizes that have one; every line through the centre of a finder reads 1 : 1 : 3 : 1 : 1.
- AC-04 The unit test paints the matrix into a pixel buffer with a ground of four modules and takes the area of the plate as unknown: painted all dark, all light and inverted, `jsqr` reads the address back each time, for every address of AC-02 whose size takes a plate. The area is the one US3.2 will hide, computed by the rule of PL10.
- AC-05 The size picked is tested at each boundary of the byte capacities: one byte under, at and one byte over, for the sizes 1 to 10; the capacities are checked against the standard or against the reference encoder, and the record says which.
- AC-06 Error case: an address longer than the largest size returns no matrix and a reason, with nothing thrown; an empty address returns none.
- AC-07 Edge case: `jsqr` is imported by the test alone; `git diff main -- src package.json packages/site/package.json packages/create-ecmact/template` shows the one new development dependency and nothing else (P02); the bundle of the site does not hold it.
- Tests: unit (happy-dom): `qrCode.test.ts`, in the gate. No session script.
- Estimate L. Depends on: the merge of #242 (the gate of the phase), US0.2.

### US3.2 The card of `qr-share`, with the plate and the scans

As a visitor I want the code in the look of its card with the mark in the middle, and the address beside it to copy.

- Changes: new `packages/site/src/widgets/qrShare.ts` with its test; `packages/site/tests/content/widgets.test.ts` (this one file may import `@site/lib/brand`); `content/widgetSet.ts` (one row); the session script `scan.mjs`; `measure/us3.2-record.md`.
- Requirements: S02, S03, S06, S08, L01, L06, R02, R03, R04, R05, R06, R07, R08, R09, C16, A03, P01. Wireframes: W16, W21.
- AC-01 The card is the one of the board: black modules on white inside a black frame with a hard shadow, under the yellow header, with a white ground of at least four modules around the modules; the brutal rules of US2.2 dress it.
- AC-02 The signal fan stands in the middle, yellow `#FFE500` on a black square plate with a white outline, drawn from the geometry of `lib/brand.ts`, at least 16 pixels wide, with the stroke of the ring that file gives for that size. The plate takes at most five modules of twenty-one of the width, touches no function pattern, and is drawn only where the rule of PL10 holds; a unit test counts the codewords under it, block by block.
- AC-03 `scan.mjs` decodes the rendered card with `jsqr` from captures in the three engines at 240, 260 and 360 pixels, at one and two device pixels per pixel, on paper and on a dark hostile page, for the addresses of US3.1. The record fixes the smallest module that decoded at 240 pixels and one device pixel per pixel and the largest size the widget therefore draws; the widget never draws a module smaller (R05), and the reference says how long an address it takes.
- AC-04 The address is on the card as text and one button copies it; the picture has an accessible name that says it is a QR code of that address; after a copy the button says so and the change is announced; `copy` carries the address.
- AC-05 Error case: an address whose code would put the plate over a function pattern, or the mark under 16 pixels, is drawn without the plate; an address too long for the sizes of AC-03 draws no code, and the card keeps the address and the button and says so in one line; an address that does not pass `safeHref` counts as missing; a clipboard that refuses selects the address and says to copy it by hand. Nothing is thrown (R07).
- AC-06 Edge case: a relative `href` (a path, a path with `..`, a query alone, a document with a `base` element) is resolved before it is encoded, and the code, the text and the detail of `copy` hold the resolved address (R09); `mark="none"` draws no plate; a mark of the host page in the slot `mark` follows the rule of the plate.
- AC-07 Before US6.2 the code of the gallery instance is scanned from a screen with the camera of an iOS phone and of an Android phone, by hand, and the result is in the record (R04; section 6).
- AC-08 The record names what importing `lib/brand.ts` adds to the bundle, and the bundle built from the sources so far against 80 kB gzip.
- Tests: unit (happy-dom): `qrShare.test.ts`. Session scripts: `scan.mjs` (the three engines, three widths, two pixel ratios, two grounds), `contrast.mjs`, `clip.mjs`, `hostile.mjs`.
- Estimate M. Depends on: US3.1, US2.2, the merge of #242.

### P4. Liquid

### US4.1 The glass

As a visitor I want glass that I can read over any page, so that a widget that floats does not lose its text over a white one.

- Changes: new `packages/site/src/widgets/glass.ts` (the shared rule of the liquid family, D151) with its test; the session script `glass.mjs`; `measure/us4.1-record.md`; captures of both tones over each ground in `captures/us4.1/`.
- Requirements: E01, E02, E03, E04, C15, A01. Wireframes: W22.
- AC-01 The glass is one rule: a translucent gradient, a blur of 22 pixels and a saturation of 170% of what is behind, a light border, an inner highlight, the accent `#5FE3FF`, Inter Tight for text and JetBrains Mono for small labels; the filter is written with and without the `-webkit-` prefix, inside `@supports`.
- AC-02 Under the glass lies a tint. `glass.mjs` on a placeholder with text, a control and a focus mark, in both tones and the three engines, over a white page, a black page, `#808080`, the fixture photograph and each orb of the gallery scenes at full strength: every text keeps 4.5:1, every meaningful part of a control and every focus mark 3:1. The record fixes the smallest value of `--w-glass-tint` that holds it.
- AC-03 The attribute `tone` gives `dark` (the default, light text on dark glass) or `light` (dark text on light glass); `--w-glass-tint` cannot be set under the value of AC-02, and `--w-glass-blur` is read.
- AC-04 Error case: where the browser has no `backdrop-filter`, and where the visitor asks for less transparency, the surface is an opaque tint of the tone with the same layout, border and contrast; the stylesheet has it outside `@supports` and inside the media query, and `glass.mjs` measures it with the filter switched off.
- AC-05 Edge case: the record says which engines emulate `prefers-reduced-transparency`; for an engine that does not, the rule is verified by the unit test of the stylesheet alone and the record says so.
- AC-06 The captures of both tones over the five grounds are in the pull request for the owner (risk 16 of the specification).
- Tests: unit (happy-dom): `glass.test.ts` (the rule, the two tones, the opaque surface, the guard of `@supports`). Session scripts: `glass.mjs`, in the three engines.
- Estimate M. Depends on: US1.1, US1.2; the fixture photograph of US0.2.

### US4.2 `ask-dock`

As a visitor I want a search field on glass that finds a page of the docs as I type and promises nothing it cannot do.

- Changes: new `packages/site/src/widgets/search.ts` (the search of section 7.5) and `askDock.ts`, each with its test; `content/widgetSet.ts` (one row); a fixture index in `build/fixtures/`; `measure/us4.2-record.md`.
- Requirements: S02, S03, S06, S07, S08, E05, E06, E15, C11, C12, B02, B05, B07, B08, A02, A03, V05, P01. Wireframes: W10.
- AC-01 The dock is the one of the board: a row of suggestion chips with a button that clears the field, the field with the hint of its shortcut, a line that says what the search found, a picker of the scope, and above the field the results, each with its title and a short hint.
- AC-02 Typing filters the index of the chosen scope with no request: the query, without case, is looked for in the title and the hint, a match at the start of the title first, at most `max` results; a chip puts its query into the field; choosing a result sends `pick`, which can be cancelled, and opens its address through `safeHref`; `search` carries the query, the scope and the count.
- AC-03 The field and its results follow the combobox pattern and the scope picker the listbox pattern of US1.2: the field names the list and the active result; Down, Up, Enter and Escape work as C11 says; the number of results is announced politely; the picker opens by Enter, Space and Down and returns the focus to its button.
- AC-04 Without `ask` the placeholder is "Search the docs", an empty result says "Nothing found" and Enter does nothing there; with `ask` the placeholder and the empty line offer to ask, and Enter on an empty result sends `ask` with the query; no request leaves the widget in either state (E06).
- AC-05 With `hotkey` the shortcut moves the focus into the field from anywhere on the page, Command and the key on Apple systems and Control and the key elsewhere, and the hint shows the one that applies; without `hotkey` the widget listens to no key of the page.
- AC-06 Error case: an index that is missing, empty or of another shape leaves the field usable and the result line says "Nothing to search"; an index address that fails follows B08; a query with no result, of one space and of two thousand characters breaks nothing (E15).
- AC-07 Edge case: two docks on one page answer one shortcut, the first in the document; the shortcut is ignored while the visitor types in a field outside the dock; an index of two thousand entries filters without a task over 50 ms on the phone profile; the query leaves the widget only in the detail of its events (B07).
- AC-08 The dock is checked against a fixture index on the session page, in both tones, with `glass.mjs`.
- Tests: unit (happy-dom): `search.test.ts`, `askDock.test.ts`. Session scripts: `controls.mjs` (the combobox, the picker, the shortcut on both kinds of system), `glass.mjs`, `clip.mjs`, in the three engines. Review by `sdd-reviewer` after the story (requests).
- Estimate L. Depends on: US4.1.

### US4.3 `toast-stack` and `reader-controls`

As a visitor I want notices that stay until I dismiss them and a bar that sets the size and the theme of what I read.

- Changes: new `packages/site/src/widgets/toastStack.ts`, `readerControls.ts`, each with its test; `content/widgetSet.ts` (two rows); `measure/us4.3-record.md`.
- Requirements: S02, S03, S06, S07, S08, E03, E08, E09, E15, C02, C04, C13, B06, B08, A03, V05, P01. Wireframes: W11, W12.
- AC-01 `toast-stack` shows the notices of `items` as glass rows, the newest on top, at most `max`: a dot, a title, a line and a button named after what it dismisses; the kind sets the colour of the dot and a word for assistive technology; a dismissed notice leaves the stack, sends `dismiss` and stays hidden while its id is in the list.
- AC-02 The stack is a log that exists before the first notice and announces a new notice once, politely; nothing disappears by itself unless `duration` is set, at least five seconds, and a row under the pointer or the focus does not run out (WCAG 2.2.1).
- AC-03 `reader-controls` sets the font size of the element that `target` names, in the steps of `sizes`, with two named buttons and the size in percent between them; it sets `data-reader-theme` on that element from a radio group of the three themes; it shows the minutes left and the share read, computed from that element as `read-meter` computes them; `change` carries the size and the theme.
- AC-04 The bar takes the tone that fits the theme it has set, unless `tone` is given; in the Paper theme its text keeps 4.5:1 (section 2.6 row 17); its radius is 18 pixels.
- AC-05 It writes the size and the theme under `ecmact-reader:<key>`, and only when `storage-key` is set; the scan of B06 finds storage calls in two files, this one and `whatsNew.ts`.
- AC-06 Error case: without `target`, with a `target` that matches nothing, and with one that is removed from the page later, the bar shows no numbers, changes nothing and throws nothing; a storage that throws lets it work for the visit (E15, B08).
- AC-07 Edge case: a notice with no title, forty notices at once, and a dismissal of the last row, after which the focus goes to the stack and not to the top of the page; a step at the first and the last size says that it is unavailable.
- Tests: unit (happy-dom): the two test files, with the clock, the scroll position and a storage that throws replaced. Session scripts: `glass.mjs` (both widgets, both tones, the three themes), `controls.mjs`, `clip.mjs`, in the three engines. Review by `sdd-reviewer` after the story (storage).
- Estimate L. Depends on: US4.1.

### P5. Editorial

### US5.1 The editorial rule and `scroll-badge`

As a visitor I want display type on a dark ground that also draws my language, and a badge that turns when I move, not by itself.

- Changes: new `packages/site/src/widgets/editorial.ts` (the shared rule, E10, with the stacks of F04) and `scrollBadge.ts`, each with its test; `content/widgetSet.ts` (one row); `measure/us5.1-record.md`.
- Requirements: S02, S03, S06, S07, S08, E10, E11, E16, F04, M03, A03. Wireframes: W13, W22.
- AC-01 The rule is one file: display capitals in Italiana with the stressed words in Syne at weight 800, cream `#EDE6DA` on near-black `#0C0B0A`, ghost buttons with a cream border that fill on hover and focus, notes in Syne; a widget draws the dark ground itself and takes the ground of the page where the page sets `--w-bg`.
- AC-02 The stack names Forum after Italiana and Unbounded after Syne; a capture of the block with a Russian line shows both second faces, beside the capture the owner confirmed in US0.3.
- AC-03 `scroll-badge` is one link: a circle of text that runs around an arrow, with the text as its accessible name once; `href` empty scrolls one window height down; the address passes `safeHref`.
- AC-04 The circle turns with the scroll of the page and while the pointer or the focus is on the link, and stands still otherwise: `deck.mjs` finds no running animation at rest (D148).
- AC-05 Error case: under reduced motion the badge never turns and keeps its function; an `href` that does not pass `safeHref` leaves the default.
- AC-06 Edge case: a text of two hundred characters keeps the circle or shortens with a full accessible name; the ring of the badge, drawn at 3.27:1 on the board, keeps 3:1 measured; the removed element stops listening to the scroll.
- Tests: unit (happy-dom): `editorial.test.ts`, `scrollBadge.test.ts`, with the scroll position replaced. Session scripts: `deck.mjs` (rest, reduced motion), `contrast.mjs`, `clip.mjs`, in the three engines.
- Estimate M. Depends on: US1.1, US1.2; the owner's yes to the capture of Q12 (US0.3).

### US5.2 `big-stat` and `photo-stack`

As a visitor I want one number that counts up once and a stack of photos I can leaf through.

- Changes: new `packages/site/src/widgets/bigStat.ts`, `photoStack.ts`, each with its test; `content/widgetSet.ts` (two rows; the list is now complete); `packages/site/tests/content/widgetSet.test.ts` (the exact counts); `measure/us5.2-record.md`.
- Requirements: S01, S02, S03, S06, S07, S08, E12, E13, E16, C14, B04, B05, A03, P01. Wireframes: W14, W15.
- AC-01 `big-stat` is a line of display type with one number and an optional ghost button; the number counts up once, when half of the widget has entered the window, in `duration` milliseconds and at most two seconds; assistive technology has the whole sentence with the final number from the start; the digits keep their width while they change; `action` can be cancelled. It counts only to a number it was given (B04).
- AC-02 `photo-stack` shows the pictures of the slot `photo` as a stack of tilted photos with the title of the top one and its place; two buttons named "Previous photo" and "Next photo" wrap around; the left and right arrows do the same while the focus is in the widget; the new title and the count are announced politely; `change` carries the index.
- AC-03 Without pictures `photo-stack` shows three colour fields and says "photos are colour placeholders"; the pictures are the host page's own elements and are never copied into the shadow tree (B05).
- AC-04 Error case: under reduced motion the number shows its final value at once and the photos change place without a transition; a `value` that is not a number shows the template state; a picture without alternative text is announced by its place only (E16).
- AC-05 Edge case: a number of twelve digits, a sentence of three lines, a stack of one picture and of forty keep their layout or shorten with a full accessible name; an `index` out of range is held to the stack.
- AC-06 The registry test now holds the exact counts of S01: twenty-eight rows in the order of section 7.1, four, four, four, three, three and ten by family, six, five, six, five, three and three by section. The story that lands last among US2.9, US3.2, US4.3 and US5.2 turns the counts from "at most" to "exactly".
- Tests: unit (happy-dom): the two test files, with the observer and the clock replaced. Session scripts: `clip.mjs` with the long values, `controls.mjs`, `contrast.mjs`, `deck.mjs` (reduced motion), in the three engines.
- Estimate M. Depends on: US5.1.

### P6. The switch

### US6.1 The content of the gallery, unrouted (6a)

As a reader I want every text around the widgets in English and Russian, so that the flip is a change of pages and not of words.

- Changes: `packages/site/src/content/messages.ts` (in both languages: the hero with its six pills, the labels, headings and leads of the six sections, the note on services, the embed block, the head of the reference, a sentence for every widget, data attribute, event and custom property, the generated sentences of the word attributes, the unavailable line and the policy block of the service widgets, the head of the code deck); `packages/site/src/content/widgetSet.ts` (the rows complete, with the gallery instance of each); new `packages/site/public/hosts/moved.html`, the one document of PL11: from this merge it answers at `/hosts/moved.html`, linked from nowhere, and the seven host pages of today stay as they are; `packages/site/tests/content/messages.test.ts` and `tests/content/widgetSet.test.ts`; captures of the texts in `captures/us6.1/`.
- Requirements: T01, T02, N07, B03, E03, R08, S01, G06. Wireframes: W08, W09.
- AC-01 Every key exists in both languages, for every row of the new list: a test fails on a widget, a data attribute, an event or a custom property without its sentence in either language, and on a sentence for something no row has.
- AC-02 The English copy of the hero, the sections and the head of the code deck is the copy of the boards with the corrections of section 2.6: the number is the number of the registry, the pills are six, `ask-dock` says "Search the docs" (Q9), the timer is `pomodoro-timer` (Q11). The three places where the copy of the `ask-dock` instance changed are listed for the owner.
- AC-03 The Russian copy is written from the meaning by rules R01 to R12, with the names of the families, the words on a widget and the words Live and Code left in English (D139), and is in the pull request for the owner as a Russian reader.
- AC-04 The note says once, in both languages, which widgets contact which service and that the browser of the visitor then sends that service its address; the entry of each lists the origin, the directives a host policy needs and what the widget shows without them; the entry of `audio-clip` names the origin of the clip and `media-src` (N07).
- AC-05 The reference says, per widget: which instance of the gallery is a sample (B03); for a liquid widget which tone suits which page (E03); for `qr-share` that the code needs dark modules on a light ground, what was verified and how long an address it takes (R08); for `consent-card` that it is an interface and stores nothing; for `local-price` what the line is based on; for `ask-dock` what the gallery instance searches.
- AC-06 Error case: the page of today, its registry, its messages, its seven host pages and the public script are unchanged: the tests of `pages/widgets.ts` pass untouched and `/widgets` renders as before; the new keys are read by no page, and the one new public address is `/hosts/moved.html`.
- AC-07 Edge case: no new text holds a count or a name of the old set; the size of the script of the site with the new texts is in the record against 225 kB gzip, and a breach stops the story (Q16).
- Tests: unit (happy-dom): `messages.test.ts`, `widgetSet.test.ts`, the translation checks of the site. No session script.
- Estimate L. Depends on: US2.1 to US2.9, US3.2, US4.2, US4.3, US5.2.

### US6.2 The flip (6b)

As a visitor I want `/widgets` to be the deck, with every widget live, and every old address still answering.

- Changes:
  - The page: `packages/site/src/pages/widgets.ts` (the stage, the hero, the four fans, the two scenes, the note, the embed block, the reference with the old anchors; `holdHash` goes), new `packages/site/src/lib/widgetScript.ts` (PL16), `packages/site/src/main.ts` (imports `deck.css`), `packages/site/src/styles/deck.css` (the scenes, the orbs, the grain), `packages/site/src/styles/site.css` (the four faces of the deck pages, PL6; the rules of the host frames go).
  - The set: `packages/site/src/content/widgets.ts` (the content of `widgetSet.ts`, which goes), `packages/site/src/widgets/index.ts` (the twenty-eight), `net.ts` (the three origins of N01), `fonts.ts` and `widget-public/fonts/` (eighteen families), `scripts/widget-fonts.mjs` (the list), `scripts/size.mjs` (the label of the bundle row).
  - Removed: the twenty-two old widget files and their tests, `src/widgets/api.ts`, `src/lib/frame.ts` and their tests (PL22), the files and licences of the twenty families, `public/hosts/data/`, the old texts of `messages.ts`.
  - The addresses: `packages/site/public/hosts/<id>.html` for the seven ids (the page of W09, PL11; `moved.html` goes).
  - Around: `packages/site/src/pages/home.ts` and `packages/site/src/styles/fanArt.css` (the five successors, D149); `packages/site/src/content/docs/widgets.ts` and `ru/widgets.ts` (the one sentence about the gallery); `README.md` (the line that names the gallery); `CONTRIBUTING.md` ("Fonts", "Widgets", "The closing check" with the scripts of this epic); `docs/sessions/17122026-SiteRedesign/build/closing.mjs` (the page list, PL21).
  - Tests: `tests/content/widgets.test.ts`, `tests/pages/widgets.test.ts`, `tests/pages/home.test.ts`, `tests/widgets/index.test.ts`, `bundle.test.ts`, `fonts.test.ts`, `net.test.ts` (rewritten); `tests/looks.ts` and `tests/demos/index.test.ts` (narrowed, PL12, PL13); `tests/inventory.ts` (seven host addresses, twenty-seven former tags); `tests/content/docs/index.test.ts` (the anchor of the guide link); `tests/app/theme.test.ts`; `tests/main.test.ts` if it lists the stylesheets.
- Requirements: G01, G02, G03, G04, G05, G06, G07, G08, G09, G10, E14, S01, S04, S05, F03, F05, F06, H01, H02, T03, T04, T05, N01, N07, B01, L01, M01, P01, P03, P05, V04, X06. Wireframes: W01, W05, W07, W08, W09, W22.
- AC-01 `/widgets` shows on the stage the hero of the board, then the six sections in its order: four fans, the liquid section with its three scenes, the editorial block. Every widget is the live element of the public script; the hero has the six pills, the fourth corrected to pass its contrast in the hue of the board (section 2.6 rows 1 and 4); a capture at 1440 pixels stands beside the board.
- AC-02 The page adds the script once when the route is entered, shows every card and scene in its final size before the script has run, and loads nothing twice when the route is left and entered again; `requests.mjs` records the request list and the layout shift.
- AC-03 `deck.mjs` on the built page in the three engines, both languages and both themes: G03 at its thirteen widths for the four fans; the six scene widgets against their scenes with none cut or covered (G04); the Tab walk through the controls and the name links in the order of the page; no sideways scroll at 360 and 640 pixels but in the rows.
- AC-04 Under the sections stand the note, the embed block with tags and attributes of the registry, and the reference: one entry per row with its anchor, its sentence, the tag to copy and its table. The name link of a widget leads to its entry.
- AC-05 An address with the anchor of one of the twenty-eight tags lands on its entry; each of the twenty-seven old anchors lands on its successor by the last column of section 7.1 of the specification, or on the top of the reference for the eight old tags without one.
- AC-06 The scenes are drawn by the page with tokens of the stage: no orb, grain or scene control is in a widget source, the orbs have no animation, the grain is an inline pattern, and the button that adds a sample notice is a control of the page (E14); `closing.mjs` finds no running animation on the page at rest.
- AC-07 After the flip a scan of `src` and `public` for the twenty-seven old tags finds the table of old anchors only (S05); no text in either language keeps a count or a name of the old set (T05); the route description, the lead, the `README.md` line and the two sections of `CONTRIBUTING.md` say what is true: twenty-eight widgets, no host pages, the families, the three origins (T04).
- AC-08 The fonts are the eighteen families of section 7.6 of the specification: `fonts.test.ts` finds no file without its family and no licence without its files (F05). `site.css` declares Instrument Serif, Playfair Display, Inter Tight and JetBrains Mono at the addresses the script serves them from, and only the deck pages ask for them; `requests.mjs` finds no font address twice on `/widgets` in either language, and no font of a look on `/` and on a guide (F03, F06, P03).
- AC-09 The fan of the home page shows `team-clock`, `price-toggle`, `whats-new`, `cart-chip` and `slot-picker`, drawn in `fanArt.css` from the board, each a link to its entry; its heading, its line and its motion stay; the home page loads neither the gallery script nor a font of a look, and its script and stylesheet are under 225 kB and 15 kB gzip (H01, H02).
- AC-10 Each of the seven old host addresses answers with the page of W09 in English and Russian with a link to the gallery; `closing.mjs`, with its page list changed, reports no problem row (V04).
- AC-11 Error case: with the gallery script refused, and with it failed, the page shows the hero, every card and scene as a plain box with the name of its widget, and the whole reference; with the font folder refused every widget is readable in the fallback stack of its look and no text is cut (G09). With every script off the page shows what Q17 decides.
- AC-12 Error case: with the origins of the services refused there is no `pageerror`; before a scroll no request leaves `/widgets` for another origin; with `fetch` replaced by a function that fails, the twenty-two widgets of B01 render (B01, N01).
- AC-13 Edge case: on the slow profile of the redesign the hero and the plain boxes show before the script and the fonts arrive (P05); the built public script holds no mark text of PL9 (X06); the bundle of the twenty-eight is under 80 kB gzip, measured on `main` and on the branch in one session on Node 22 (P01).
- AC-14 Edge case: the guide sentence in both languages names the gallery as it is, with a link to an anchor that exists, and the translation test and the link test pass (T03).
- Tests: unit (happy-dom): every test file named under "Tests" above. Session scripts: `deck.mjs`, `requests.mjs`, `contrast.mjs`, `clip.mjs`, `hostile.mjs`, `closing.mjs`, on the built site in the three engines. Review by `sdd-reviewer` before the merge (the public switch).
- Estimate L. Depends on: US6.1.

### US6.3 The index of the gallery `ask-dock`

As a visitor of the gallery I want the dock to find real pages of this site, so that it shows the widget at work and marks nothing as a sample.

- Changes: new `packages/site/src/content/searchIndex.ts` (the curated index, built from the guides, the registry and the examples) with its test; `packages/site/src/pages/widgets.ts` (the instance gets the index of the language of the page, its three scopes and its chips); `packages/site/src/content/messages.ts` (the labels of the scopes and the chips, both languages).
- Requirements: E07. Wireframes: W10.
- AC-01 The index holds, in the language of the page, one entry for each guide and for each second-level heading of a guide under the scope Docs, one for each widget of the registry under Widgets, one for each example under Examples, each with an address under the base path.
- AC-02 Every entry names a guide, a heading, a widget or an example that exists, and its address passes the link test of the site, in both languages.
- AC-03 The gallery instance carries no "sample" word, and its entry in the reference says what it searches.
- AC-04 Error case: no entry exists for a heading of the third level or for the text of a guide; a guide without a second-level heading gives one entry.
- AC-05 Edge case: the index adds no request (it is given by the page); the size of the script of the site with it is in the record against 225 kB gzip.
- Tests: unit (happy-dom): `searchIndex.test.ts`, `tests/pages/widgets.test.ts`. Session scripts: `deck.mjs` on the scene of the dock, in the three engines.
- Estimate S. Depends on: US6.2.

### P7. The code page

### US7.1 The code deck at the head of `/examples`

As a developer I want five running cards with their source one press away, so that I read real code on the widget it draws.

- Changes: new `packages/site/src/ui/codeDeck.ts` (the fan of five slots, the switch, the Code side) and new `packages/site/src/lib/deckCode.ts` (the cut between the marks), each with its test; `packages/site/vite.config.ts` (the plugin that cuts at build time and the constant `__SITE_COMMIT__`, PL9) with its type declaration; `packages/site/src/pages/examples.ts` (the band of the stage at the head of the page; it calls `widgetScript.ts`); `packages/site/src/styles/deck.css`; `packages/site/src/content/messages.ts` (wired to the head of the code deck); `packages/site/tests/pages/examples.test.ts`; `.github/workflows/pages.yml` only if the build does not see `GITHUB_SHA`.
- Requirements: X01, X02, X03, X04, X05, X06, X07, C10, F03, P03, T02. Wireframes: W02, W17.
- AC-01 The deck is the fan of the board at the head of `/examples`, above the twelve examples, on a band of the stage: five slots for `price-toggle`, `copy-command`, `poll`, `contrast-check` and `cart-chip`, under the label, the headline "The gallery, with the source." and the lead of the board; the fan is symmetric and follows G03; the Live side is the real element of the public script.
- AC-02 Under each card stands the switch: a neutral pill drawn by the page, the same for all five, a group named after the widget with two buttons, Live and Code, each with `aria-pressed`; Tab reaches both, Enter and Space press, each is a pointer target of 44 pixels though drawn 36 high, and the pill moves with its card.
- AC-03 The Code side shows the text between the marks of the widget's file and nothing typed by hand: the test finds the text of each side in its source file and fails on a missing mark or an empty cut. Under the code a link opens the file on GitHub at `__SITE_COMMIT__`, or on `main` when the build knows no commit.
- AC-04 A press changes the card in place: it keeps its size and its place, the side not shown is out of the tab order and of the accessibility tree, the focus stays on the switch, and the widget keeps its state through Code and back (a vote, a quantity, a chosen plan).
- AC-05 The code is text of at least 12 pixels in JetBrains Mono, selectable, in source order, its lines not wrapped, in a named region that scrolls in both directions by pointer and by keyboard, in the code tokens of the site; a scan finds no colour literal in the rules of the deck, and a linked name keeps the tooltip of D128; `contrast.mjs` finds no pair of the five Code sides under 4.5:1.
- AC-06 Error case: with the gallery script refused the Live side says that the widget did not load and the Code side still shows the source; a switch pressed twice fast ends on the side pressed last (X07). With every script off the page shows what Q17 decides.
- AC-07 Edge case: at 360 pixels a long line scrolls inside its card and the card does not grow wider than the row; the public script holds no mark text and its size is the size of US6.2 (X06); `requests.mjs` finds no font address twice on `/examples` (P03); the script and the stylesheet of the site are under their limits.
- AC-08 The first capture of the Code sides goes to the owner (section 2.6 rows 2 and 3, risk 18).
- Tests: unit (happy-dom): `codeDeck.test.ts`, `deckCode.test.ts`, `examples.test.ts`, `theme.test.ts` unchanged. Session scripts: `deck.mjs` (the box of a card before and after, 360 pixels, the script refused), `controls.mjs` (the switch, the scroll by keys), `contrast.mjs`, `requests.mjs`, in the three engines.
- Estimate M. Depends on: US6.2 (and the marks of US2.3, US2.4, US2.6, US2.8).

### P8. The starter

### US8.1 The welcome page and the counter, `plain` and `tailwind`

As a developer who ran `npm create ecmact` I want a first screen in the idea of the deck, with the words, the tokens and the fonts it has today.

- Changes: `packages/create-ecmact/template/base/src/app.ts` (the page and its styles; the card of `src/main.ts` reads the file with `?raw`), `template/base/src/components/counter.ts` and `counter.test.ts`, `template/tailwind/src/components/counter.ts`; new `packages/create-ecmact/tests/template/pages.test.ts` and `scripts/check-tests.ts` (PL15); the session script `starter.mjs`; captures in `captures/us8.1/`; `measure/us8.1-record.md`. Not touched: `src/styles.css`, `src/main.ts`, `src/setup.ts`, `src/reset.css`, `index.html`, the configs, `src/components/logo.ts`.
- Requirements: K01, K02, K03, K04, K05, K06, K07, K13, K14, K15. Wireframes: W03, W18, W21.
- AC-01 The welcome page is the one of the board: the logo of D130 on top, the large heading, the hint, the four links as chips with the first one filled, the three commands as three dashed chips, the counter as a bronze card and a second card fanned behind it; a capture of the scaffolded project at 1440 pixels, dark, stands beside the board.
- AC-02 The words are the words of today (the heading, the hint, the four link names and addresses, the three commands, the label `src/components/counter.ts`, "a signal and one text that follows it", "count is N"), and the new ones are `src/main.ts` and "mounts the app"; a test compares the strings of `app.ts`.
- AC-03 The page uses the tokens of `src/styles.css` and no colour of its own; `tokens.test.ts` passes unchanged; the border of the chips takes `--line`; a scan finds no colour literal in the styles of `app.ts` and of the counter; both schemes are captured, dark as drawn and light from the same tokens, and the light one goes to the owner.
- AC-04 The counter card is the counter component: the big numeral and the button "count is N" read one signal, a press changes both, and the numeral is hidden from assistive technology.
- AC-05 The second card shows the text of `src/main.ts` as the file has it, six lines, each whole, selectable, read by the bundler; a test holds the text of the card equal to the file.
- AC-06 The `tailwind` variant shows the same page: its counter is the same card in utility classes and the tokens; a capture beside the `plain` variant shows no visible difference; `npm run build:all && npm run test:template` pass for both variants.
- AC-07 The two cards lift upright under the pointer and when the focus is inside, by a transition and only where motion is allowed; under 900 pixels the text and the cards stack and the cards stand upright; `starter.mjs` captures 1440, 900, 640, 360 and 320 pixels in the three engines, and nothing scrolls sideways.
- AC-08 The controls draw nothing of the browser, every target is at least 44 by 44 pixels, the focus mark is `--focus`, text keeps 4.5:1 and the meaningful parts of a control 3:1 in both schemes, measured by `starter.mjs`.
- AC-09 Error case: with Geist blocked the page keeps its layout in the system stack, the heading and the numeral fit their boxes, and a capture of it goes to the owner (Q13); a count of four digits fits its card.
- AC-10 Edge case: if #172 has merged before this story starts, the page it redraws is another one: the story stops and asks the owner (a scope change). `/starter-preview`, the starter dialog and `/starter/` show the redrawn page in a local assembly of the site as `pages.yml` does it.
- Tests: unit: `pages.test.ts` (in the gate); `counter.test.ts` of the template (in the scaffolded project, by `test:template`). Session scripts: `starter.mjs` on the `plain` and the `tailwind` variant, both schemes, reduced motion, Geist blocked, in the three engines.
- Estimate M. Depends on: the merge of #242.

### US8.2 The widget page, the two widgets and `widgets.js`

As a developer who chose the widget template I want two widgets with different logic on one page and one script to embed, under a name that is true.

- Changes:
  - The template: `packages/create-ecmact/template/widget/index.html` (the page), `src/widget.ts` (the look of `price-widget`, `--widget-shadow`, the guard of K16), new `src/timer.ts` and `src/timer.test.ts`, new `src/widgets.ts` (the entry, PL14), `src/main.ts` (the entry and the second event), `vite.widget.config.ts`, `README.md`.
  - What follows the name: `scripts/check-template.mjs`, `.github/workflows/pages.yml`, `.github/pages/embed.html`, `scripts/size.mjs` (a row for the script of both widgets), `packages/site/tests/inventory.ts` and its checks in `packages/site/tests/demos/index.test.ts`.
  - The guides, block for block: `packages/site/src/content/docs/widgets.ts`, `tooling.ts`, `getting-started.ts` and the three files under `ru/`.
  - Tests: `packages/create-ecmact/tests/template/pages.test.ts`; `measure/us8.2-record.md`.
- Requirements: K08, K09, K10, K11, K12, K13, K14, K15, K16, T03, T05, A05, V05. Wireframes: W03, W19, W20.
- AC-01 The widget page is the one of the board: the project name, the line "Two widgets, two ideas: one adds up a price, one counts down time.", the two widgets as two fanned cards, the log line as a status that announces what a widget reports, and the snippet on a dark block; a capture of the scaffolded variant at 1440 pixels, light, stands beside the board, and the dark scheme goes to the owner.
- AC-02 `price-widget` keeps its interface: `price`, `currency`, `label`, the event `add`, the six `--widget-*` properties; `widget.test.ts` is unchanged where the interface is. Its look is the card of the board; what the page changes from outside is a custom property, and `--widget-shadow` is documented in the widget and in the guide.
- AC-03 `focus-timer` has `minutes`, the time as minutes and seconds, a bar that shows what is left, Start, Pause, Resume and Reset, and `done` once at zero, which the page writes into the log line; it counts with one effect that ticks every second and stops with its cleanup; it is styled by the same seven properties, here with the `.themed` look; the time is not announced every second, the end is.
- AC-04 `npm run build` of the variant writes one script, `dist/widget/widgets.js`, with the global `EcmactWidgets` holding `formatPrice`, that defines both tags; the snippet of the page shows that script and both tags.
- AC-05 A scan for `price-widget.js`, `widgets.js`, `PriceWidget` and `EcmactWidgets` over the places of section 7.12 of the specification finds the new names everywhere and the old file name in two places only: the copy step of `pages.yml` and the sentences of the guides about the published version. The site answers `/widget/widgets.js` and `/widget/price-widget.js` with the same script; the inventory lists five deployed addresses.
- AC-06 The passages of the three guides say what the template now is, in English and Russian, block for block: the file names, the quoted build config, the script name, the global name, the properties. They name both files, `widgets.js` for the template in the repository and on the site and `price-widget.js` for a project made by the published version (K12); the translation test passes.
- AC-07 Error case: the script loaded twice on one page, and beside its copy at the old address, defines a tag only where the name is free and raises no `pageerror` (K16).
- AC-08 Error case: `minutes` that is missing, zero, negative, not a number or six hundred gives a timer that works or the default; a timer removed from the page stops; one in a tab that was hidden for a minute shows the right time afterwards.
- AC-09 Edge case: with Geist blocked the time fits its box; a project name of sixty characters wraps and cuts nothing; the two accents on the dark panel, 3.02:1 and 3.19:1 on the board's numbers, keep 3:1 measured, and text 4.5:1, in both schemes; every target is 44 by 44 pixels.
- AC-10 `/widget/` and `/widget/embed.html` show the redrawn page and both widgets in a local assembly of the site; `npm run build:all && npm run test:template` pass; `closing.mjs` passes on the page list.
- Tests: unit: `pages.test.ts`, the inventory checks, the translation and link tests of the guides (in the gate); `widget.test.ts` and `timer.test.ts` of the template, with a replaced clock (in the scaffolded project, by `test:template`). Session scripts: `starter.mjs` on the `widget` variant, both schemes, the script twice, in the three engines. Review by `sdd-reviewer` after the story (the script name).
- Estimate L. Depends on: US8.1.

### US8.3 The end of the old file name in the guides (task)

As a reader of the guides I want one file name once the published `create-ecmact` makes the new template.

- Changes: `packages/site/src/content/docs/widgets.ts`, `tooling.ts`, `getting-started.ts` and the three files under `ru/` (the sentence about `price-widget.js` and the published version goes).
- Requirements: K12, T05. Wireframes: W20.
- AC-01 No guide names `price-widget.js`, in either language; the scan of US8.2 AC-05 finds the old name in the copy step of `pages.yml` alone, and `/widget/price-widget.js` keeps answering.
- AC-02 The translation test and the link test pass.
- AC-03 Error case: the story does not start before the owner has released a version of `create-ecmact` that carries the template of US8.2; a session creates no tag and publishes nothing.
- AC-04 Edge case: a project scaffolded by the released version builds `dist/widget/widgets.js` (checked once by `npm create ecmact@latest` into a temporary folder; it needs the network).
- Tests: unit (happy-dom): the translation test, the scan. No session script.
- Estimate S. Depends on: US8.2; the release of `create-ecmact` by the owner.

### P9. Closing

### US9.1 The closing pass (task)

As the owner I want every measure taken once more on the finished pages, a review of the whole epic and a handoff, so that the epic closes on evidence.

- Changes: the records of every session script on the deck pages and the starter in `docs/sessions/19122026-WidgetSet/measure/us9.1-record.md`; fixes of what they find; `CONTRIBUTING.md` ("Widgets", "The closing check": the scripts of this epic as the check before a change to a widget lands, risk 23 of the specification); `docs/handoff.md`; `docs/decisions.md` (the deviations of the stories).
- Requirements: A01, A02, A03, A04, A06, C10, C15, G09, H02, L04, L06, M01, M02, M03, N08, P01, P02, P03, P04, P05, V01, V02, V05, V06. Wireframes: W01 to W22, as the reference of the captures.
- AC-01 `contrast.mjs` on every card, `glass.mjs` on the liquid widgets, `starter.mjs` on the starter and `closing.mjs` on the pages, both themes and both languages: no row under its limit; the criteria of WCAG 2.1 that A01 lists are each tied to its evidence in the record, and no other criterion is claimed.
- AC-02 `controls.mjs` and `deck.mjs` in the three engines: everything works by keyboard alone with a visible focus mark, in a sensible order, with no trap; every target is 44 by 44 pixels; under reduced motion no widget loses a function (M03).
- AC-03 `clip.mjs` with raised text spacing and at 200% zoom finds no cut or overlapping text; `deck.mjs` and `starter.mjs` at 320 pixels find no sideways scroll besides the rows (A06); `hostile.mjs` holds every widget on the hostile page (L04).
- AC-04 The sizes, on `main` before the epic and after it, in one session on Node 22: the bundle under 80 kB gzip, the script and the stylesheet of the site under 225 kB and 15 kB gzip, the font files before and after; `git diff <base> -- src package.json packages/site/package.json packages/create-ecmact/template` shows no dependency but `jsqr` (P02).
- AC-05 The trace of `/widgets` on the phone profile of the redesign: no task longer than 50 ms while scrolling, no timer that draws out of view (P04); the slow profile shows the hero and the plain boxes first (P05).
- AC-06 `npm test` passes twice in a row, the second time with the network off (V06, N08); the captures in greyscale show no state told by colour alone (A04).
- AC-07 A screen reader pass by hand on the deck pages is in the record (risk 12 of the specification; section 6).
- AC-08 Error case: a row under its limit, a cut text or a failed scan is fixed in this story when the fix is inside one widget or one page, and becomes an issue proposal otherwise; nothing is waved through.
- AC-09 `sdd-reviewer` reviews the whole epic against the specification and this plan; the "Agree" findings are fixed; the handoff names what the gate does not guard (Q15) and the gap between the site and the published starter (risk 17).
- Tests: the gate; every session script, in the three engines; `npm run size`.
- Estimate M. Depends on: every story but US8.3.

## 6. Manual steps of the owner

| Step                                                                                                                                                                                                                                       | When                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Say "create" for the milestone, the three labels and the thirty issues of section 7; say whether the body of #240 is updated (twenty-eight widgets, the path of this plan)                                                                 | F3                                                                    |
| Merge #242, or say when it merges: US0.1, phase 3 and phase 8 wait for it                                                                                                                                                                  | before US0.1, US3.1, US8.1                                            |
| Give the session the pictures of the four boards, or open the artifact page for it, only if the browser of the session cannot reach the page; otherwise confirm the first capture of every fan and scene by eye (V07)                      | US0.2, then with each first capture                                   |
| Confirm the licence of the fixture photograph (E02)                                                                                                                                                                                        | US0.2                                                                 |
| Say yes to the list of font files, with their bytes and sources, before the fetch (Q7)                                                                                                                                                     | US0.3                                                                 |
| Say yes to three captures before a font file is committed: the paper stage in the dark theme (Q5), the Russian headline in Playfair Display (Q6), the editorial block with a Russian line in Forum and Unbounded (Q12)                     | US0.3                                                                 |
| A screen reader pass on the twelve control patterns, and later on the deck pages (risk 12 of the specification), or the word that a session does it with a screen reader he names                                                          | US1.2, US9.1                                                          |
| Confirm the licence of the clip of MDN for the gallery `audio-clip`, or choose a file made for the site (risk 24 of the specification)                                                                                                     | before US2.7 gives the instance its clip                              |
| Look at the captures of each section: the first fan with the name links (section 2.6 row 29), the sameness inside a family (risk 3), the four proposed "sample" strings (PL19), every default marked † and every correction of section 2.6 | with US1.1, US2.1 to US2.9, US3.2, US4.1 to US4.3, US5.1, US5.2       |
| Scan the code of the gallery `qr-share` from a screen with an iOS phone and an Android phone (R04)                                                                                                                                         | before US6.2                                                          |
| Read the Russian strings as a Russian reader, and the three changed places of the `ask-dock` copy (Q9)                                                                                                                                     | US6.1                                                                 |
| Look at the first capture of the Code sides (section 2.6 rows 2 and 3)                                                                                                                                                                     | US7.1                                                                 |
| Look at the light welcome page, the dark widget page and the pages in the system stack (section 2.6 rows 23 and 24, Q13)                                                                                                                   | US8.1, US8.2                                                          |
| Release `create-ecmact` with the redrawn starter (a tag `create-ecmact-v*`; issue #175). No story creates a tag                                                                                                                            | after US8.2, when he chooses; US8.3 waits for it                      |
| Answer Q15, postponed, and Q16 and Q17 of section 8                                                                                                                                                                                        | Q17 before US6.2; Q16 only if a limit is reached; Q15 when he chooses |

Q15 changes stories only if the owner answers (b) or (c); with (a) nothing changes. Without assuming an answer:

- Under (b), a browser project for the site: one new story in P1 after US1.2 (the browser project of `packages/site`, its closed list in `scripts/check-tests.ts`, the reusable `browsers.yml`, `AGENTS.md` and `CONTRIBUTING.md`); US1.2 moves the engine checks of the twelve patterns from `controls.mjs` into that list; US2.5 (paste), US2.7 (drag), US2.8 (clipboard), US4.2 (the combobox and the shortcut) and US7.1 (the switch) each add their case to it; US3.2 adds the decoding of the rendered code; US9.1 and the handoff name the new gate. The contrast of the glass and the captures stay scripts.
- Under (c), only the scan of the code in a browser: a small setup story before US3.2, one browser test in US3.2, and the same lines of US9.1. US1.2 and the widget stories stay as planned.
- If the answer comes after a story has merged, the checks move in one follow-up story; no requirement changes.

## 7. F3 proposal: the issues

Nothing is created before the owner's "create". As proposed: the milestone, the labels, then the issues in this order, each with the epic #240 as its parent and "is blocked by" links for the dependencies. The numbers are then written back into this plan and into the branch names.

- Milestone (new): "Widget set".
- Labels: the phase labels `P0` to `P6` and the topic label `site` exist; `P7`, `P8` and `P9` are new. `enhancement` and `documentation` exist.
- Each description follows the template of the skill (Story: scope, description with paths and requirement ids, wireframes, acceptance criteria as a checklist, tests, estimate and dependencies, materials: the specification and this plan with the story number). US0.1, US0.2, US8.3 and US9.1 use the Task template.

| Story | Type  | Title                                                                       | Labels                        | Estimate | Depends on                                 |
| ----- | ----- | --------------------------------------------------------------------------- | ----------------------------- | -------- | ------------------------------------------ |
| US0.1 | Task  | Record the decisions of the widget set in the decision log                  | `P0`, `site`, `documentation` | S        | #242 merged                                |
| US0.2 | Task  | Capture the boards and set up the measuring scripts and baselines           | `P0`, `site`                  | M        | -                                          |
| US0.3 | Story | Serve the fonts of the widget set from the site                             | `P0`, `site`, `enhancement`   | M        | US0.2                                      |
| US0.4 | Story | Add the registry of the new set and point the guards at it                  | `P0`, `site`, `enhancement`   | S        | -                                          |
| US1.1 | Story | Build the card shell, the slot and the fan                                  | `P1`, `site`, `enhancement`   | M        | US0.2, US0.3, US0.4                        |
| US1.2 | Story | Build the twelve control patterns, the words and the host data loader       | `P1`, `site`, `enhancement`   | L        | US1.1                                      |
| US2.1 | Story | Add the status bar and the reading meter with the hi-tech and organic looks | `P2`, `site`, `enhancement`   | L        | US1.1, US1.2                               |
| US2.2 | Story | Add the repository and local price widgets with the brutal look             | `P2`, `site`, `enhancement`   | L        | US1.1, US1.2                               |
| US2.3 | Story | Add the team clock and the price toggle                                     | `P2`, `site`, `enhancement`   | M        | US1.1, US1.2                               |
| US2.4 | Story | Add the slot picker, waitlist, poll and consent card                        | `P2`, `site`, `enhancement`   | L        | US2.1, US2.2                               |
| US2.5 | Story | Add the one-time code input                                                 | `P2`, `site`, `enhancement`   | M        | US2.1                                      |
| US2.6 | Story | Add the cart chip, launch countdown and testimonial                         | `P2`, `site`, `enhancement`   | M        | US1.1, US1.2                               |
| US2.7 | Story | Add the before and after slider and the audio clip                          | `P2`, `site`, `enhancement`   | L        | US1.1, US1.2                               |
| US2.8 | Story | Add the copy command, contrast check and recipe scale                       | `P2`, `site`, `enhancement`   | M        | US2.1, US2.2                               |
| US2.9 | Story | Add the updates list and the pomodoro timer                                 | `P2`, `site`, `enhancement`   | M        | US2.1                                      |
| US3.1 | Story | Write the QR encoder with reference codes and a decoding test               | `P3`, `site`, `enhancement`   | L        | #242 merged, US0.2                         |
| US3.2 | Story | Add the QR share card with the mark on its plate                            | `P3`, `site`, `enhancement`   | M        | US3.1, US2.2                               |
| US4.1 | Story | Build the glass surface that stays readable over any page                   | `P4`, `site`, `enhancement`   | M        | US1.1, US1.2                               |
| US4.2 | Story | Add the search dock                                                         | `P4`, `site`, `enhancement`   | L        | US4.1                                      |
| US4.3 | Story | Add the notice stack and the reader controls                                | `P4`, `site`, `enhancement`   | L        | US4.1                                      |
| US5.1 | Story | Build the editorial look and the scroll badge                               | `P5`, `site`, `enhancement`   | M        | US1.1, US1.2, US0.3                        |
| US5.2 | Story | Add the big number and the photo stack                                      | `P5`, `site`, `enhancement`   | M        | US5.1                                      |
| US6.1 | Story | Write the gallery texts for the new set in both languages                   | `P6`, `site`, `documentation` | L        | US2.1 to US2.9, US3.2, US4.2, US4.3, US5.2 |
| US6.2 | Story | Switch the gallery to the new set and remove the old one                    | `P6`, `site`, `enhancement`   | L        | US6.1                                      |
| US6.3 | Story | Give the gallery search dock an index of the site                           | `P6`, `site`, `enhancement`   | S        | US6.2                                      |
| US7.1 | Story | Show five running widgets with their source on the examples page            | `P7`, `site`, `enhancement`   | M        | US6.2                                      |
| US8.1 | Story | Redraw the welcome page of the starter                                      | `P8`, `site`, `enhancement`   | M        | #242 merged                                |
| US8.2 | Story | Redraw the widget template with two widgets and one script                  | `P8`, `site`, `enhancement`   | L        | US8.1                                      |
| US8.3 | Task  | Drop the old script name from the guides after the starter release          | `P8`, `site`, `documentation` | S        | US8.2, the release                         |
| US9.1 | Task  | Check the finished widget set against the cross-page requirements           | `P9`, `site`                  | M        | all before it but US8.3                    |

Four stories S, fifteen M, eleven L.

## 8. To decide

Q1 to Q14 are answered by the owner (section 2.3 of the specification). Q15 is his and is postponed. Planning found two more questions; Q16 is open only if a measured limit is reached.

### Q15. Do the checks that need a real browser enter the gate? (postponed by the owner)

The question, its options (a), (b) and (c) and the recommendation of the specification, (b), are in its section 9. The owner's answer on 19 December was "подумаем о тестах потом", and to the coordinating session on 20 December again that the tests are decided later. This plan assumes no answer: it is written for D145 as it holds, and section 6 lists the stories that change under (b) and under (c).

### Q16. What gives when the deck does not fit the limits of D115? (only if measured)

Two limits bind this epic. The bundle of the widgets has 80 kB gzip, with 52.65 kB taken by the old set (risk 1 of the specification). The script of the site has 225 kB gzip on the home page, and the last record has it at 211.59 kB: the site is one script, so the texts of the reference for twenty-eight widgets in two languages, the deck pages and the code deck all load on the home page, and about 13 kB gzip is the room. The specification holds the second limit (H02) and names no way out of it.

- (a) Keep both limits and cut inside them: the generated sentences of PL8, the cut at build time of PL9, shared rules written once. This is what the plan does.
- (b) If the script of the site still passes 225 kB: load the deck pages as a part of their own, asked for when `/widgets` or `/examples` is entered. The home page then gets lighter than today. It is a new boundary in the app, so it is the owner's.
- (c) If the bundle of the widgets passes 80 kB: a second script for the liquid and the editorial family, or fewer widgets (the two options the specification names).
- (d) Raise a limit.

Recommendation: (a), and (b) before (d) if the script of the site is the one that breaks: the home page should not pay for the reference of the gallery. For the bundle, the second script of (c) before fewer widgets. No story takes (b), (c) or (d) by itself: a breach stops the story with the measured numbers.

### Q17. What do the deck pages show with every script switched off?

G09 says that with the gallery script failed "or scripts off" `/widgets` still shows the hero, every card as a plain box and the whole reference, and X07 says the same for the Code side. The site is drawn by its own script: `packages/site/index.html` holds a `noscript` line and nothing else, on every route, today. With the gallery script refused, failed or slow the requirement is buildable and US6.2 and US7.1 build it (PL17). With every script off it is not, as the site is built.

- (a) Read "scripts off" as "the gallery script did not run". With every script off the site shows its `noscript` line, as every page of it does today. No requirement text changes but that reading; the wireframe of the starter already says "the app does not mount, as today".
- (b) Extend the `noscript` line of `index.html` with one sentence and a link to the source of the widgets on GitHub. Small, and true for every route.
- (c) Draw `/widgets` and `/examples` to static HTML when the site is built. It meets G09 and X07 as written; it is a new build step for the site and its own piece of work, outside this epic's scope as section 4 of the specification draws it.

Recommendation: (a). It is what the site does everywhere, and the cases a visitor really meets, a blocked or failed script of the gallery, are covered. (b) can be added to (a) at no cost if the owner wants the line to say more. (c) is worth its own epic only together with the question whether the whole site should be readable without scripts.

## 9. Risks of the plan

The specification has twenty-seven risks (its section 8). These are the ones the plan adds or sharpens.

- The script of the site. About 13 kB gzip of room for the texts of twenty-eight widgets in two languages, two deck pages and five code cuts (Q16). The number of today is from the record of the redesign, not measured for this plan; US0.2 measures it first.
- US1.2 builds twelve patterns before the widgets that use them. A pattern may turn out wrong for its widget; the story that finds it changes the pattern and its test, and says so.
- Three lines run side by side (P2, P4, P5, and P3 and P8 beside them) and every widget story appends to `content/widgetSet.ts`, `tests/content/widgets.test.ts` and the session scripts. A story takes `main` in before its review, and keeps its rows and its script cases in a block of its own.
- US6.2 is large by nature: the page, the registry, the bundle, the fonts, the home fan and the removal of twenty-two widgets in one pull request, because `main` is published on every merge. US6.1 takes the texts out of it; the review happens before the merge, not after.
- Every merge that touches `packages/site/**` starts a Pages run. Before the flip the public pages must not change; US0.4 AC-06 and the unchanged tests of `pages/widgets.ts` guard it, and PL5 and PL18 name the two things that do reach the public script early.
- The plate of the code. The rule of R03 (twice what the plate hides) may leave the smallest codes with a smaller plate than drawn or with none; an address of the usual length takes the sixth size, where there is room. PL10 fixes the rule and US3.2 the numbers. A gallery address with a query and an anchor would pass the sixth size and lose the plate, which is why the gallery instance sets `href`.
- The reference codes need an encoder that is not in the repository and must not become a dependency. US3.1 names it in its record; the decoding by `jsqr` is the second, independent proof.
- The fonts of the deck pages rest on an address that the main build of the site does not own (PL6). If the build drops the base path, the headline of the public page falls into its fallback and no unit test sees it; `requests.mjs` in US6.2 is the check.
- #172 and #231 rewrite the same `app.ts` as US8.1. Whichever lands second meets the other's page (US8.1 AC-10).
- The owner has many looks to give: about fifteen rows in section 6. Those that hold a commit (the fonts, the three captures) come at the start; the others travel with the pull requests and do not block a merge, so a look that comes late may become a follow-up fix.
- Node 22. The machine of the sessions has Node 26.14.0; a gate run on it fails six tests that are not this epic's, and a size measured on it is not the size of the record.
- The body of the epic #240 names twenty-two widgets and another plan file. The issues of F3 link this plan; the body changes only on the owner's word.
- The estimates are relative sizes, not days. Eleven of thirty stories are L.

## 10. Coverage of the requirements

Every requirement of the specification 1.1 (142) with the stories that cover it, in the order of delivery: a requirement is met when the last story of its row has landed. The table was built from the "Requirements" lines of section 5 and checked by a script (section 11).

| Requirement | Stories                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| S01         | US0.4, US5.2, US6.1, US6.2                                                                              |
| S02         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US4.2, US4.3, US5.1, US5.2        |
| S03         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US4.2, US4.3, US5.1, US5.2        |
| S04         | US0.4, US6.2                                                                                            |
| S05         | US6.2                                                                                                   |
| S06         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US4.2, US4.3, US5.1, US5.2        |
| S07         | US2.1, US2.2, US2.3, US2.5, US2.6, US2.7, US2.9, US4.2, US4.3, US5.1, US5.2                             |
| S08         | US1.2, US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US4.2, US4.3, US5.1, US5.2 |
| G01         | US6.2                                                                                                   |
| G02         | US1.1, US6.2                                                                                            |
| G03         | US1.1, US6.2                                                                                            |
| G04         | US6.2                                                                                                   |
| G05         | US6.2                                                                                                   |
| G06         | US6.1, US6.2                                                                                            |
| G07         | US6.2                                                                                                   |
| G08         | US1.1, US6.2                                                                                            |
| G09         | US6.2, US9.1                                                                                            |
| G10         | US1.1, US6.2                                                                                            |
| L01         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US6.2                             |
| L02         | US2.1, US2.2                                                                                            |
| L03         | US0.4, US2.2, US2.3, US2.4, US2.6, US2.7                                                                |
| L04         | US1.1, US2.6, US9.1                                                                                     |
| L05         | US1.1, US2.1                                                                                            |
| L06         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US9.1                             |
| E01         | US4.1                                                                                                   |
| E02         | US0.2, US4.1                                                                                            |
| E03         | US4.1, US4.3, US6.1                                                                                     |
| E04         | US4.1                                                                                                   |
| E05         | US4.2                                                                                                   |
| E06         | US4.2                                                                                                   |
| E07         | US6.3                                                                                                   |
| E08         | US4.3                                                                                                   |
| E09         | US4.3                                                                                                   |
| E10         | US5.1                                                                                                   |
| E11         | US5.1                                                                                                   |
| E12         | US5.2                                                                                                   |
| E13         | US5.2                                                                                                   |
| E14         | US6.2                                                                                                   |
| E15         | US4.2, US4.3                                                                                            |
| E16         | US5.1, US5.2                                                                                            |
| F01         | US0.3                                                                                                   |
| F02         | US0.3                                                                                                   |
| F03         | US6.2, US7.1                                                                                            |
| F04         | US0.3, US5.1                                                                                            |
| F05         | US6.2                                                                                                   |
| F06         | US0.3, US6.2                                                                                            |
| C01         | US1.2                                                                                                   |
| C02         | US1.2, US2.3, US2.4, US4.3                                                                              |
| C03         | US1.2, US2.8                                                                                            |
| C04         | US1.2, US2.6, US2.8, US4.3                                                                              |
| C05         | US1.2, US2.4                                                                                            |
| C06         | US1.2, US2.7                                                                                            |
| C07         | US1.2, US2.5                                                                                            |
| C08         | US1.2, US2.4                                                                                            |
| C09         | US1.2, US2.7                                                                                            |
| C10         | US1.1, US1.2, US7.1, US9.1                                                                              |
| C11         | US1.2, US4.2                                                                                            |
| C12         | US1.2, US4.2                                                                                            |
| C13         | US1.2, US4.3                                                                                            |
| C14         | US1.2, US5.2                                                                                            |
| C15         | US1.2, US4.1, US9.1                                                                                     |
| C16         | US1.2, US2.8, US3.2                                                                                     |
| B01         | US2.1, US2.3, US2.4, US2.6, US2.8, US6.2                                                                |
| B02         | US1.2, US2.1, US2.9, US4.2                                                                              |
| B03         | US2.1, US2.2, US2.4, US2.6, US2.9, US6.1                                                                |
| B04         | US2.4, US2.6, US5.2                                                                                     |
| B05         | US1.2, US2.7, US4.2, US5.2                                                                              |
| B06         | US2.9, US4.3                                                                                            |
| B07         | US2.4, US2.5, US4.2                                                                                     |
| B08         | US1.2, US2.1, US2.9, US4.2, US4.3                                                                       |
| B09         | US2.6                                                                                                   |
| B10         | US2.1                                                                                                   |
| B11         | US2.9                                                                                                   |
| B12         | US2.7                                                                                                   |
| N01         | US2.2, US2.7, US6.2                                                                                     |
| N02         | US2.2                                                                                                   |
| N03         | US2.2, US2.7                                                                                            |
| N04         | US2.2                                                                                                   |
| N05         | US2.2                                                                                                   |
| N06         | US2.2                                                                                                   |
| N07         | US6.1, US6.2                                                                                            |
| N08         | US0.2, US2.2, US9.1                                                                                     |
| R01         | US3.1                                                                                                   |
| R02         | US3.1, US3.2                                                                                            |
| R03         | US3.2                                                                                                   |
| R04         | US3.1, US3.2                                                                                            |
| R05         | US3.1, US3.2                                                                                            |
| R06         | US3.2                                                                                                   |
| R07         | US3.2                                                                                                   |
| R08         | US3.2, US6.1                                                                                            |
| R09         | US3.2                                                                                                   |
| X01         | US7.1                                                                                                   |
| X02         | US7.1                                                                                                   |
| X03         | US2.3, US2.4, US2.6, US2.8, US7.1                                                                       |
| X04         | US7.1                                                                                                   |
| X05         | US7.1                                                                                                   |
| X06         | US6.2, US7.1                                                                                            |
| X07         | US7.1                                                                                                   |
| K01         | US8.1                                                                                                   |
| K02         | US8.1                                                                                                   |
| K03         | US8.1                                                                                                   |
| K04         | US8.1                                                                                                   |
| K05         | US8.1                                                                                                   |
| K06         | US8.1                                                                                                   |
| K07         | US8.1                                                                                                   |
| K08         | US8.2                                                                                                   |
| K09         | US8.2                                                                                                   |
| K10         | US8.2                                                                                                   |
| K11         | US8.2                                                                                                   |
| K12         | US8.2, US8.3                                                                                            |
| K13         | US8.1, US8.2                                                                                            |
| K14         | US8.1, US8.2                                                                                            |
| K15         | US8.1, US8.2                                                                                            |
| K16         | US8.2                                                                                                   |
| T01         | US6.1                                                                                                   |
| T02         | US6.1, US7.1                                                                                            |
| T03         | US6.2, US8.2                                                                                            |
| T04         | US6.2                                                                                                   |
| T05         | US6.2, US8.2, US8.3                                                                                     |
| H01         | US6.2                                                                                                   |
| H02         | US6.2, US9.1                                                                                            |
| A01         | US2.1, US4.1, US9.1                                                                                     |
| A02         | US1.2, US4.2, US9.1                                                                                     |
| A03         | US2.1, US2.2, US2.3, US2.4, US2.5, US2.6, US2.7, US2.8, US2.9, US3.2, US4.2, US4.3, US5.1, US5.2, US9.1 |
| A04         | US2.1, US2.4, US9.1                                                                                     |
| A05         | US2.6, US2.9, US8.2                                                                                     |
| A06         | US1.1, US9.1                                                                                            |
| M01         | US1.1, US6.2, US9.1                                                                                     |
| M02         | US0.4, US2.1, US2.9, US9.1                                                                              |
| M03         | US1.1, US5.1, US9.1                                                                                     |
| P01         | US0.2, US2.1, US2.2, US2.8, US2.9, US3.2, US4.2, US4.3, US5.2, US6.2, US9.1                             |
| P02         | US3.1, US9.1                                                                                            |
| P03         | US0.3, US6.2, US7.1, US9.1                                                                              |
| P04         | US2.1, US2.6, US2.9, US9.1                                                                              |
| P05         | US6.2, US9.1                                                                                            |
| V01         | US9.1                                                                                                   |
| V02         | US0.2, US9.1                                                                                            |
| V03         | US0.4, US2.1                                                                                            |
| V04         | US6.2                                                                                                   |
| V05         | US2.2, US2.5, US2.9, US4.2, US4.3, US8.2, US9.1                                                         |
| V06         | US1.2, US9.1                                                                                            |
| V07         | US0.2                                                                                                   |

Wireframes: W01 (US0.2, US2.1 to US2.9, US6.2), W02 (US0.2, US7.1), W03 (US0.2, US8.1, US8.2), W04 (US0.2), W05 (US0.3, US6.2), W06 (US1.1, US2.1 to US2.9), W07 (US1.1, US6.2), W08 (US6.1, US6.2), W09 (US6.1, US6.2), W10 (US1.2, US4.2, US6.3), W11 (US1.2, US4.3), W12 (US4.3), W13 (US5.1), W14 (US5.2), W15 (US1.2, US5.2), W16 (US3.1, US3.2), W17 (US7.1), W18 (US8.1), W19 (US8.2), W20 (US8.2, US8.3), W21 (US3.2, US8.1), W22 (US0.3, US4.1, US5.1, US6.2).

## 11. Changes

- 1.0 (2026-12-20): the first version, written after the owner approved the specification 1.1. The coverage table of section 10 was generated from the stories and checked by a script of the planning session against the requirement ids of section 5 of the specification: 142 ids in the specification, 142 in the table, none without a story, no id in a story that the specification does not have, and every pair of the table backed by the "Requirements" line of its story.
