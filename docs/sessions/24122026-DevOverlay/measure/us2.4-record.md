# US2.4 (#373): the panel - size, sheet, theme, fonts and the strict policy

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 29 December 2026. macOS (arm64), Node 22.21.1, Vite 8.4.2, Vitest 5.1.2, Playwright 1.65.2.

## What it is

The box of 452 by 596 px stands beside the corner of the indicator and keeps 24 px to the edges of the viewport. Below 600 px of width it is a sheet, `min(380px, 60%)` high, with a grip (`panel/sheet.ts`). The theme switch applies and keeps its choice. The two Latin files of Geist and Geist Mono are copied from the site into `dist`, served by the plugin and registered when the panel first opens (`panel/fonts.ts`); the badge of the indicator takes Geist Mono from then on.

## Criteria

| Item  | Verified by                                                                                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-35 | browser `panel`: the rectangle of `#app` is unchanged and its button counts; 700 by 400 gives 452 by 292 inside the viewport; 500 by 400 gives the sheet, 240 px high                                                                                 |
| AC-37 | browser `panel`: at 360 px the sheet; a tap and a drag down of the grip close it; the tab list has `overflow-x: auto`, and at 200 px it scrolls (three tabs fit into 360)                                                                             |
| AC-39 | browser `panel`: "Light" on a system in dark mode is light, also after a reload; "Auto" follows the system again                                                                                                                                      |
| AC-61 | unit `ui/theme`: text, muted and accent on the two panel grounds and the selected row, and the colour on the accent, at 4.5:1; ring and grip at 3:1. Shown once failing: `muted` of the light palette at `#8a8076` gave 3.87 on `panel`, then removed |
| AC-18 | browser `plugin`: on the strict page every tab opens, the fonts load, no violation is reported and every request from the load on stays on the origin                                                                                                 |
| P09   | browser `panel`: no entrance under reduced motion. The bar of a changed value comes with the tabs that show values                                                                                                                                    |
| DO11  | browser `panel`: the two faces load on the first open and the panel uses them; with the files aborted the panel shows and nothing is thrown. Unit: a refused load is taken                                                                            |

## The review

`sdd-reviewer`: no critical, three important and seven minor findings, all agreed and fixed: the test of a refused font could not fail; the scroll of the tabs was not proven; this record was missing; the ring of the grip was clipped; the button was hidden under the sheet also in a top corner; a sideways drag of the grip closed the sheet; no test held the grip colour or the family in use; AC-18 did not watch the load; the address of a font was not quoted.

## Numbers

N04, `npm run size --workspace packages/devtools` (gzip level 9):

| part                           |  bytes |  limit |
| ------------------------------ | -----: | -----: |
| classic script (the agent)     |  2 947 |  5 000 |
| indicator with its ECMact copy | 11 586 | 15 000 |
| panel                          |  3 881 | 30 000 |
| fonts                          | 52 396 | 52 396 |

N03 was not measured: `src/agent` is unchanged.

## Runs

The gate of `AGENTS.md`, `npm run build:all` and `npm run test:build --workspace packages/devtools` passed on 29 December 2026 at the code of the review fixes, load average 16 to 35: in each of Chromium, Firefox and WebKit 44 browser cases of the tools; 380 unit and ui tests of the tools at 100% coverage. `vite build` of the fixture has the same sizes with and without the plugin.

Two cases of the indicator (AC-19, the arrow of AC-22) failed in some local runs and then in all three engines of the first CI run. The cause was not load: the plugin's case with the Tailwind page puts a stylesheet into the server that scanned `styles.css`, and saving that file then reloaded the page instead of updating it. The same order of the files fails on `main`; there the indicator's file ran first, because Vitest without a cache orders files by size, and this story made `panel.test.ts` the largest. `fixtures/src/tailwind.css` now scans the `.ts` files only; after that change the files pass in that order in the three engines. A run of one file, or a run with a cache, had hidden it.

## Look

`captures/us2.4/`: the boards as static markup with the fonts of the site beside the built panel, both palettes, the sheet at 360 px, and 700 and 500 by 400. Differences from the boards: three tabs (B22); no pick button (US2.8); "Playground ↗" (Q7); the tab list 6 px lower (D260); the links of the light palette take its accent, where the board keeps the bronze of the dark one at about 2.2:1 (N06); the grip bar is muted and the sheet has no "Docs" (D267); the sheet shows the empty state, its tree comes with US2.7.

The owner accepted the look on these captures (29 December 2026).

## Not verified

- Touch on a real device (the drag of the grip was driven by a mouse); a finger that scrolls the tabs.
- The safe-area insets on a device; real Safari; a screen reader.
- A viewport with a mobile URL bar.
