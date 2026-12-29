# US6.2 record: the flip (2026-12-29)

Model: Sonnet 5.6 (implementation). Review: not done yet. Node 22.21.1, darwin arm64 (Apple M5), Playwright Chromium, Firefox and WebKit, headless unless a row says headed. Branch `feature/267-gallery-flip`.

The evidence phase is finished. AC-19 is not met: the merge waits for the owner (the AC's own rule).

Scripts: `build/public.mjs` (default modes, and `captures`, `trace`, `grain`), `../17122026-SiteRedesign/build/closing.mjs`. Both read a production build served by `vite preview` (`--origin`, `SITE_ORIGIN`), with the widget script taken from `packages/site/dist/embed`. Records: `measure/us6.2-*.json`, `captures/us6.2/closing.json`.

## Acceptance criteria

The owner changed the pages after the flip was built (D265 to D274). "Three engines" means the default modes of `public.mjs`: 174 checks, all ok.

| AC    | Verdict                         | Evidence                                                                                                                                                                                                                                                                                                                                                              |
| ----- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | superseded by D268, D269, D273  | The dock replaces the header, the hero is not shown, nothing stands under the stage. `layout` passed (three engines). The side by side capture with the prototype was not made.                                                                                                                                                                                       |
| AC-02 | met                             | `requests` en and ru: the script once, every card at its home place after leaving by the logo and coming back. `failures`, held script: shift 0. Leaving by the `/docs` link loses the history entry, as on `main` (below).                                                                                                                                           |
| AC-03 | met; wheel superseded by D269   | `layout` and `walk`, three engines: no sideways scroll, 28 of 28 in view, Tab leaves the stage, nothing to scroll under it.                                                                                                                                                                                                                                           |
| AC-04 | superseded by D269, D271        | The list and the entries are in the reference dialog. `layout`: 28 list items and every entry.                                                                                                                                                                                                                                                                        |
| AC-05 | met as D271 reads it            | `anchors`, three engines. Firefox only: after the load it jumps to the element that the address names, so `#reference` and a retired anchor show the head of the reference with the list above it (the retired anchors stand before that head on purpose). `#reference` did not open the dialog before `e0a51c8e`; `tests/ui/deckPage.test.ts` fails without the fix. |
| AC-06 | met                             | Browser probe of the built page: six tiles, no animation in any of them but the card's own movement, the grain of the three editorial tiles is an inline `data:` image, the only outside request is the widget script, "Notify me" is a `button.deck-notify` of the page. No orb, grain or `feTurbulence` in `widgets/`.                                              |
| AC-07 | met, one note                   | Scan of `packages/site/src`, `public`, `widget-public`, `index.html`, `README.md`, `CONTRIBUTING.md` and `src` for the 27 old tags: in the site only the table of old anchors (`content/widgets.ts`). The JSDoc example of `defineWidget` in `src/widget/widget.ts:92` is named `price-calculator` (library, not the set). Counts say twenty-eight in both languages. |
| AC-08 | met                             | `fonts` en and ru, no interception (an interception turns the cache off, which caused the earlier "asked twice"): no file twice. `requests`: `/` and a guide without a widget ask nothing from embed at load. `/docs/signals` carries a live `slot-picker` and asks for the script and its faces.                                                                     |
| AC-09 | superseded by D266, D267        | The fan holds live widgets (`captures/us6.2/home-fan-1440.png`).                                                                                                                                                                                                                                                                                                      |
| AC-10 | met                             | Below.                                                                                                                                                                                                                                                                                                                                                                |
| AC-11 | met                             | `overflow`, `focus`, `calm` had no failure on the seven host addresses; `contrast host-` rerun: 14 rows, 0 low.                                                                                                                                                                                                                                                       |
| AC-12 | met; `clip.mjs` not run         | `failures`, three engines: script refused, 404, held; fonts refused. No `pageerror`, 28 boxes, list of 28, shift 0.                                                                                                                                                                                                                                                   |
| AC-13 | met                             | `noscript`, three engines: `/`, `/widgets`, `/examples` show the line with the link.                                                                                                                                                                                                                                                                                  |
| AC-14 | met                             | `services`, three engines, stage and column, language `en-US`: no `pageerror`; `repo-pulse` shows its sample and asks nothing; only `local-price` asks. `failures`, fetch replaced: the cards render. A browser whose language names no region (WebKit on this Mac says `ru`) shows no currency line and asks nothing (N05).                                          |
| AC-15 | sizes met; slow profile not run | Below. No `// deck:` mark in the public script.                                                                                                                                                                                                                                                                                                                       |
| AC-16 | met                             | Translation and link tests are green (2211 tests, coverage 100%).                                                                                                                                                                                                                                                                                                     |
| AC-17 | not yet (before the merge)      | Addresses below.                                                                                                                                                                                                                                                                                                                                                      |
| AC-18 | met (Chromium)                  | `closing.mjs calm`: at rest 16 animations, all of the stage's list, 0 with "Hold still", 0 under reduced motion, en and ru, both themes. `pause` (three engines): dock and stage set one choice, nothing runs after a reload. The stage ignored the dock's button before `3cded741` (test fails without the fix).                                                     |
| AC-19 | **not met**                     | Below: tasks over 50 ms at the entrance in all six runs. No check of timers of widgets out of view.                                                                                                                                                                                                                                                                   |
| AC-20 | partly                          | Captures and recording below. The owner's finding on a tablet is open.                                                                                                                                                                                                                                                                                                |

## AC-19: traces of the public page, Chromium

Stage 1440 by 900 with CPU 4x, column 390 by 844 on the phone profile, on AC power, no sleep in either window (`pmset -g log`, last sleep 09:04:09). Not an idle machine: Pen.app held about 1.4 cores. Longest task in ms; in brackets the share of frames missed. "All" lists every entrance task over 50 ms.

| Run | at    | load       | entrance | all of the entrance                | pan        | zoom      | drag  | column    |
| --- | ----- | ---------- | -------- | ---------------------------------- | ---------- | --------- | ----- | --------- |
| 1   | 09:16 | 6.7 to 5.2 | 319      | 319, 54, 108, 73, 57, 125, 76, 114 | 54 (0.011) | 0 (0.041) | 0 (0) | 0 (0)     |
| 2   |       |            | 143      | 142, 79, 125, 143                  | 0 (0.005)  | 0 (0.036) | 0 (0) | 0 (0.004) |
| 3   |       |            | 138      | 138, 74, 122, 125                  | 0 (0.006)  | 0 (0.031) | 0 (0) | 0 (0)     |
| 4   | 10:08 | 3.8 to 4.1 | 284      | 284, 101, 54, 129, 58, 110         | 0 (0.006)  | 0 (0.026) | 0 (0) | 0 (0)     |
| 5   |       |            | 137      | 137, 68, 115, 128                  | 0 (0.006)  | 0 (0.031) | 0 (0) | 0 (0)     |
| 6   |       |            | 148      | 148, 79, 123, 118                  | 0 (0.006)  | 0 (0.026) | 0 (0) | 0 (0)     |

`measure/us6.2-trace.json` holds runs 4 to 6; runs 1 to 3 are the rows above. The first run of each set is the slowest (284 and 319 ms). Against US6.1 (129, 122, 126 ms on a page that defines every widget before the stage; D263 accepted the task that makes the stage and its first layout): the public page also loads the script, and has four to eight tasks over the limit. D263 did not accept these.

The options, for the owner: (a) accept these numbers, as in D263; (b) Q21's fallback, a widget is mounted when its slot first comes near the part in view (it does not shorten the task of the stage itself, D200); (c) split the entrance further. Recommended: (a) - the tasks are at the load only, on a processor slowed four times, and pan, zoom, drag and column are within the limit but for one 54 ms task in one run.

## Grain: frame cost on `/docs/components`, 1280 by 800, 5 s a row

| Browser                            | CPU    | gradient       | frames | mean frame | tasks over 50 ms |
| ---------------------------------- | ------ | -------------- | ------ | ---------- | ---------------- |
| headless, WebGL in software        | 1x     | runs           | 300    | 16.7 ms    | none             |
| headless, software                 | 4x     | runs           | 118    | 42 ms      | one of 53 ms     |
| headless, software                 | 4x     | paused         | 301    | 16.7 ms    | none             |
| headed, Apple M5 GPU (ANGLE Metal) | 1x, 4x | runs or paused | 600    | 8.3 ms     | none             |

The same with and without a moving pointer (`measure/us6.2-grain.json`). On the real GPU the gradient costs no frame. Without a GPU and on a slow processor it drops to about 24 frames a second; the pause of the dock restores 60.

## Captures (`captures/us6.2/`)

- Made from the built page at `b4824023`: `stage-*-1440.png` (light, dark, ru, reduced motion), `dialog-*`, `dialog-list-*`, `column-*`, `docs-grain-*`, `home-fan-1440.png`, `card-<tag>.png` (28), `stage.webm` (13 s: entrance, drag of the paper, zoom).
- `tile-{scroll-badge,big-stat,photo-stack}-{light,dark}.png`: as it is, beside `--w-bg: transparent` set in the browser only. As it is, the ground of the widget shows as a darker inner box on the tile (strong on `scroll-badge`, weak on `photo-stack`). Keeping or changing it is the owner's choice; no source changed.
- `{firefox,webkit}-{stage,column,dialog,docs-grain,home}-{light,dark}.png`: no `pageerror`, the gradient draws.
- `chrome-*.png` (36): retaken after D274 and after the search field fix.

## Sizes, gzip, bytes (Node 22, one session, at `9c7d8717`)

| What            | `main`  | branch  | limit   |
| --------------- | ------- | ------- | ------- |
| site script     | 227,911 | 166,752 | 225,000 |
| site stylesheet | 8,440   | 9,971   | 15,000  |
| widgets bundle  | 54,360  | 58,768  | 80,000  |

## Contrast and overflow

- Fixed: the typed text of the topics search field was cream on the light page colour in the light theme (the grain card takes the dark set, the field took `--page`); `6170cd5b`, test in `theme.test.ts`.
- Fixed: links inside code, docs cards and tables measured 3.3 to 4.4 (`--bronze` over the grain); `9c7d8717`.
- `surfaces` (text over the grain, stage chrome, dialog, 320/375/1280): home and widgets passed. Dialog entry: 16 rows, 0 low. Dialog list, light: 9 rows name a low ratio; four of the texts, probed scrolled to the middle with the underline off, read 5.38, 15.78, 6.24 and 4.81, so those rows measured an underline or a clipped edge. Docs: 0 low but a 5 px sliver of the sidebar title "Delivery" cut by its scroller (en light 1280, three pages).
- The widget rows of `contrast`, each looked at on a crop (`captures/us6.2/row-*.png`): the `output` "2" of `cart-chip` is white 96 px bold on red at 3.68, large text, limit 3:1: **passes**. "Spaces" (`poll-card`) reads 8.97, "Save my choice" (`consent-card`, stage and fan) 11.9, the label "cart-chip" 4.97: **none of the three is real** (the sample took pixels outside the button or under another layer).
- The unlit words of the home reveal read 3.0 while moving; their limit is 3:1 (D103).
- Overflow: none at 320, 360, 640 except `/docs/tooling` at 320 (351 px), the same on `main`.

## Home panel without the shader (D274)

Pixels of `http://localhost:5310/`: dark, `#0d0b09` above and inside every edge; light, a `#0d0b09` panel on `#f3f1ee` with 28 px corners. Captures `captures/us6.2/d274-*.png`.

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

## Not run

- `clip.mjs`, the slow profile of AC-15, the check of timers of widgets out of view (AC-19).
- A trace on an idle machine.
