# US6.2 record: the flip (2026-12-29)

Model: Sonnet 5.6 (implementation). Review: the findings of a first review are fixed (below), and those of the review of the grey site (D279, `49a02347`); the story's `sdd-reviewer` pass before the merge is not done. Node 22.21.1, darwin arm64 (Apple M5), Playwright Chromium, Firefox and WebKit, headless. Branch `feature/267-gallery-flip`.

The evidence below was made again on the final code: the build of `833d7bd8` (later commits change tests and docs only), after the grey palette, no borders, the fish-eye dock, Inter and Cormorant Garamond, the smoke ring of the home page, the calm fan and the changes of the docs (D277 to D279). AC-19 is the exception: **it has not been remeasured or traced on the final code.** It is not met in the last traces, and the merge waits for the owner (the AC's own rule).

Scripts: `build/public.mjs` (default modes and `captures`), `../17122026-SiteRedesign/build/closing.mjs` (every mode, from an empty `closing.json`). Both read a production build made with `VITE_EMBED_URL=https://embed.ecmact.dev/` and served by `vite preview`, with the widget script taken from `packages/site/dist/embed`. Records: `measure/us6.2-public.json`, `us6.2-captures.json`, `captures/us6.2/closing.json`.

- `public.mjs`: 174 checks, 168 ok, **6 FAIL**: one layout row in WebKit (AC-03) and five rows of the mode `fonts` (AC-08).
- `closing.mjs`: 934 checks, 923 ok, **11 FAIL**: five contrast rows, four stop counts of `focus`, one `surfaces` row (below).

## Acceptance criteria

The owner changed the pages after the flip was built (D265 to D279). "Three engines" means `public.mjs`.

| AC    | Verdict                                           | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | superseded by D268, D269, D273                    | The dock replaces the header, nothing stands under the stage. The side by side capture with the prototype was not made.                                                                                                                                                                                                                                                                                                                                 |
| AC-02 | met but for a shift of 0.0009                     | `requests` en and ru, three engines: the script once, every card at its home place after leaving by the logo and coming back. `failures`, held script: shift 0.00088 in Chromium; Firefox and WebKit have no `layout-shift` entries, so their 0 measures nothing. Leaving by the `/docs` link loses the history entry, as on `main` (below).                                                                                                            |
| AC-03 | met but for one row; wheel superseded by D269     | `walk` three engines: 28 of 28 in view, Tab leaves the stage, nothing to scroll. `layout`: one FAIL, WebKit at 760 by 556 shows the column and not the stage. The styled scrollbar of D279 takes 8px there once the page is tall (width 752, under 760), and the column keeps itself tall. Chromium and Firefox headless hide scrollbars; a browser with classic scrollbars was not tried.                                                              |
| AC-04 | superseded by D269, D271                          | The list and the entries are in the reference dialog. `layout`: 28 list items and every entry.                                                                                                                                                                                                                                                                                                                                                          |
| AC-05 | met as D271 reads it                              | `anchors`: 57 addresses in Chromium, 3 in Firefox and 3 in WebKit. Firefox only: after the load it jumps to the element that the address names, so `#reference` and a retired anchor show the head of the reference with the list above it. The fixes of `e0a51c8e` are held by `tests/ui/deckPage.test.ts`; `captures/us6.2/fix-anchor-open-page.png` is from before D278.                                                                             |
| AC-06 | met                                               | Probe of the built page, three engines: six tiles, no running animation inside one, the grain of the three editorial tiles is an inline `data:` image, "Notify me" is `button.deck-notify`; outside the site `/widgets` asked for the widget script and the faces of the widgets. No orb, grain or `feTurbulence` in `widgets/` (comments only).                                                                                                        |
| AC-07 | met, one note                                     | The scan for the 27 old tags finds, outside the table of old anchors (`content/widgets.ts`), only the JSDoc example of `defineWidget` in `src/widget/widget.ts:92`, named `price-calculator` (library, not the set).                                                                                                                                                                                                                                    |
| AC-08 | **not met by the script's measure**               | `fonts`, five of six rows FAIL: `inter-tight-latin.woff2` (and in Firefox and WebKit `jetbrains-mono-latin.woff2`) is asked twice. The script's font server sends `max-age=0, must-revalidate` and no validator; the same run with `max-age=31536000` has no second request in any of the six rows. The embed Worker's `_headers` sets no `Cache-Control`; what production answers is **not verified**. `/` and a guide ask nothing from embed at load. |
| AC-09 | superseded by D266, D267, D279                    | The fan holds live widgets (`captures/us6.2/home-fan-1440.png`).                                                                                                                                                                                                                                                                                                                                                                                        |
| AC-10 | met                                               | Below.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| AC-11 | met                                               | `overflow`, `focus` and `contrast` had no failure on the seven host addresses.                                                                                                                                                                                                                                                                                                                                                                          |
| AC-12 | met but for a shift of 0.0009; `clip.mjs` not run | `failures`, three engines: script refused, 404, held; fonts refused. No `pageerror`, 28 boxes, list of 28.                                                                                                                                                                                                                                                                                                                                              |
| AC-13 | met                                               | `noscript`, three engines: `/`, `/widgets`, `/examples` show the line with the link. The owner confirmed the sentence (D276).                                                                                                                                                                                                                                                                                                                           |
| AC-14 | met                                               | `services`, three engines, stage and column, language `en-US`: only `local-price` asks; with `fetch` replaced, 28 widgets draw. A browser whose language names no region shows no currency line and asks nothing (N05).                                                                                                                                                                                                                                 |
| AC-15 | sizes met; slow profile not run                   | Below. No `// deck:` mark in the public script.                                                                                                                                                                                                                                                                                                                                                                                                         |
| AC-16 | met                                               | Site: 2255 tests passed, 8 skipped, coverage 100%; `test:llm` after `build:all`: 20 passed, 2 skipped.                                                                                                                                                                                                                                                                                                                                                  |
| AC-17 | not yet (before the merge)                        | Addresses below.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| AC-18 | met (Chromium)                                    | `closing.mjs calm`: stage at rest 16 animations, none but the bob and the floor shadow, 0 with "Hold still", 0 under reduced motion, en and ru, both themes; no endless animation outside stages on the other calm routes. `pause`, three engines: dock and stage set one choice, nothing runs after a reload.                                                                                                                                          |
| AC-19 | **not met; not remeasured on the final code**     | The traces below are of code before D274 to D279 (the grain colours, a second shader, the fan and the dock changed since). No check of timers of widgets out of view.                                                                                                                                                                                                                                                                                   |
| AC-20 | partly                                            | Captures and recording below. The owner's finding on a tablet is open.                                                                                                                                                                                                                                                                                                                                                                                  |

## AC-19: traces of the public page, Chromium (history, not of the final code)

Runs 1 to 6, before the fixes of the review:

Stage 1440 by 900 with CPU 4x, column 390 by 844 on the phone profile, on AC power, no sleep in either window (`pmset -g log`, last sleep 09:04:09). Not an idle machine: Pen.app held about 1.4 cores. Longest task in ms; in brackets the share of frames missed. "All" lists every entrance task over 50 ms.

| Run | at    | load       | entrance | all of the entrance                | pan        | zoom      | drag  | column    |
| --- | ----- | ---------- | -------- | ---------------------------------- | ---------- | --------- | ----- | --------- |
| 1   | 09:16 | 6.7 to 5.2 | 319      | 319, 54, 108, 73, 57, 125, 76, 114 | 54 (0.011) | 0 (0.041) | 0 (0) | 0 (0)     |
| 2   |       |            | 143      | 142, 79, 125, 143                  | 0 (0.005)  | 0 (0.036) | 0 (0) | 0 (0.004) |
| 3   |       |            | 138      | 138, 74, 122, 125                  | 0 (0.006)  | 0 (0.031) | 0 (0) | 0 (0)     |
| 4   | 10:08 | 3.8 to 4.1 | 284      | 284, 101, 54, 129, 58, 110         | 0 (0.006)  | 0 (0.026) | 0 (0) | 0 (0)     |
| 5   |       |            | 137      | 137, 68, 115, 128                  | 0 (0.006)  | 0 (0.031) | 0 (0) | 0 (0)     |
| 6   |       |            | 148      | 148, 79, 123, 118                  | 0 (0.006)  | 0 (0.026) | 0 (0) | 0 (0)     |

`measure/us6.2-trace-first.json` holds runs 4 to 6; runs 1 to 3 are the rows above.

Runs 7 to 12, on the build of that time (`9c7d8717`; the owner chose to measure again), 12:21 to 12:24, `caffeinate -i`, AC power, no sleep (`pmset -g log`, last sleep 09:04:09). Again not an idle machine: load 4.0 before and 5.2 after; before the runs Pen.app held about 0.55 of a core, WindowServer 0.3, Telegram 0.27; after them WindowServer 0.5, Pen.app 0.56 and a Codex app 0.52. Nothing of this session ran but the preview server and the trace. Brackets now list every task over 50 ms of the phase; then the share of frames missed.

| Run | entrance, all over 50 ms  | pan          | zoom                     | drag         | column |
| --- | ------------------------- | ------------ | ------------------------ | ------------ | ------ |
| 7   | 305, 94, 58, 195, 59, 112 | none (0.006) | none (0.016)             | none (0)     | none   |
| 8   | 120, 61, 95, 105          | none (0.007) | none (0.021)             | 56 (0.034)   | none   |
| 9   | 130, 65, 109, 110         | 63 (0.006)   | none (0.016)             | none (0)     | none   |
| 10  | 120, 62, 95, 104, 54      | none (0.018) | 67 (0.056)               | none (0)     | none   |
| 11  | 142, 78, 112, 109         | none (0.007) | 51, 124, 64, 116 (0.092) | none (0.006) | none   |
| 12  | 120, 60, 99, 118, 52      | 52 (0.011)   | 60, 81, 59 (0.101)       | 102 (0.029)  | none   |

`measure/us6.2-trace.json` holds runs 7 to 12. The longest entrance task is 120 to 142 ms in five runs and 305 ms in the first one; in runs 1 to 6 it was 137 to 319 ms. Against US6.1 (129, 122, 126 ms on a page that defines every widget before the stage; D263 accepted the task that makes the stage and its first layout): the public page also loads the script, and has three to seven tasks over the limit. D263 did not accept these. Pan, zoom and drag have tasks over the limit in five of the six new runs (up to 124 ms); in runs 1 to 6 only run 1 had one, a pan task of 54 ms. The load was not clearly higher than in runs 1 to 6, so a regression of the code is not excluded; the cause is not measured.

The options, for the owner: (a) accept these numbers, as in D263; (b) Q21's fallback, a widget is mounted when its slot first comes near the part in view (it does not shorten the task of the stage itself, D200); (c) split the entrance further. Recommended: (a) for the entrance, after one trace of pan, zoom and drag on an idle machine.

## Grain: frame cost on `/docs/components` (history, before the grey palette and the second shader; not remeasured)

| Browser                            | CPU    | gradient       | frames | mean frame | tasks over 50 ms |
| ---------------------------------- | ------ | -------------- | ------ | ---------- | ---------------- |
| headless, WebGL in software        | 1x     | runs           | 300    | 16.7 ms    | none             |
| headless, software                 | 4x     | runs           | 118    | 42 ms      | one of 53 ms     |
| headless, software                 | 4x     | paused         | 301    | 16.7 ms    | none             |
| headed, Apple M5 GPU (ANGLE Metal) | 1x, 4x | runs or paused | 600    | 8.3 ms     | none             |

The same with and without a moving pointer (`measure/us6.2-grain.json`). On the real GPU the gradient costs no frame. Without a GPU and on a slow processor it drops to about 24 frames a second; the pause of the dock restores 60.

## Captures (`captures/us6.2/`)

- Made again from the build of `833d7bd8`. By `public.mjs captures`: `stage-*-1440.png` (light, dark, ru, reduced motion), `dialog-*`, `dialog-list-*`, `column-*`, `docs-grain-*`, `home-fan-1440.png`, `tile-*.png`, `card-<tag>.png` (28), `stage.webm` (entrance, drag of a card and of the paper, zoom out); `noscript-widgets.png` by `noscript`.
- By a script of the session that is not in the repository, under the same names: `chrome-*.png` (36) and `{firefox,webkit}-{stage,column,dialog,docs-grain,home}-{light,dark}.png` (20). No `pageerror` in the run of the engines.
- Not made again, and showing the site before D278: `d274-*.png` (the flat panel, since replaced by the smoke ring), `fix-*.png`, `row-*.png`.
- The owner chose the transparent ground of the three editorial tiles (D276; `styles/deck.css`, only on the site's stage).

## Sizes, gzip, bytes (Node 22, build of `833d7bd8`)

| What            | `main`  | branch  | limit   |
| --------------- | ------- | ------- | ------- |
| site script     | 227,911 | 168,583 | 225,000 |
| site stylesheet | 8,440   | 10,461  | 15,000  |
| widgets bundle  | 54,360  | 58,751  | 80,000  |

The numbers of `main` are those recorded before (`main` has not moved). `npm run size`: the bundle of 28 is 192.55 kB minified, 57.37 kB gzip, 48.63 kB brotli (its own gzip level).

Fonts added by D279 (woff2 bytes, no limit set): Inter latin 48,260 and cyrillic 18,540, Cormorant Garamond italic latin 39,304 and cyrillic 21,264. An English page loads the latin files (with Geist Mono latin, 23,108, where there is code); Geist sans is no longer loaded.

## Contrast, focus and overflow (final code)

- `contrast`: five rows under 4.5, the home page in ru dark and the four `/widgets` rows; the light home rows passed this time (the fan is drawn at random). `cart-chip`'s "2" (3.68) is large bold text, limit 3:1: passes. "Spaces" (2.74) and the label `cart-chip` (1.21) on `/widgets` in dark lie at the places of the mini map and the toolbar, over the sample; seen on a capture, "Spaces" is dark on beige. The label "CONTRAST-CHECK" of the fan (3.29) is **not verified**.
- `surfaces`: one row, the list of the dialog, en light 320: a link cut to a 4px sliver by the scroller reads 1.4. Scrolled to the middle it is dark on the light ground (looked at, not measured). Every other row: 0 low, no sideways scroll, including `/docs/tooling` at 320.
- `focus`: no weak mark on any route. The four rows of `/docs/state` FAIL on the number of stops (42, the script asks 45); the other pages reach theirs. The likely cause is the folded groups of the topics (D279), not verified.
- `overflow`, `requests`, `calm`, `failing`, `fonts-refused`: all ok.

## Public addresses that must answer after the merge (AC-17)

- `https://ecmact.dev/`
- `https://ecmact.dev/widgets`
- `https://ecmact.dev/widgets#morse-key` (an old anchor)
- `https://embed.ecmact.dev/ecmact-widgets.js`
- `https://hosts.ecmact.dev/` with `cafe`, `kids`, `newsroom`, `portfolio`, `terminal`, `travel`, `zine` (`<id>.html`)

## For the owner

- Open the built page on a tablet in the same network: in `packages/site`, `npx vite build`, then `npx vite preview --port 5311 --host`.
- Scan `qr-share` with an iPhone and an Android phone: **open**.
- Tablet check of the stage (drag, pan, zoom, dialog): **open**.
- AC-19: a trace on a quiet machine, on the final code.
- The copy of the fan (D266). The colours of `lib/brand.ts`.

## Fixes of the first review

Each code fix has a test that fails without it: with the seven source files of the fixes put back, 12 tests fail; the theme test fails twice without its CSS.

- Fold cards and tables carry their own ground and text; an anchor opens the dialog on the open page; fold cards and `motion.ts` take their listeners away with the page; a pause of another tab is taken once; a table is a Tab stop only when the table is wider than its box; a followed topic is not saved as a choice; `qr-share` is tested by its `href`.
- `llm/examples.md` answers again (D275); the sentences about the deleted notebook demo and stale comments are gone.

Partial records in `measure/` from earlier commits, superseded by `us6.2-public.json`: `us6.2-anchors-services.json` (`b4824023`), `us6.2-layout-walk-anchors-failures-services-requests-fonts-pause.json` (`e0a51c8e`), `us6.2-requests.json` (`c59a599b`); `us6.2-grain.json` and the traces are history as said above.

## Not run

- `clip.mjs`, the slow profile of AC-15, `trace` (AC-19), `grain`, the check of timers of widgets out of view.
