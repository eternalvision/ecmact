# US2.8 record: copy-command, contrast-check and recipe-scale (2026-12-24)

Model: Sonnet 5.6; review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/257-copy-contrast-recipe`.

## Departures and decisions

D241 holds them: the verdicts in the board's two fixed colours (AC-02 says "black and white"), the extra words, the changes of `copyAction`, what `package`, `managers` and `items` accept, the rounding of amounts and ratios, `Lucida Grande` for the check mark, the ellipsis of long words and the outline of the disabled `+`.

- A refused copy focuses the line, and the stage then brings the card into view as it does for any focused field. The behaviour of the stage is unchanged; `press.mjs` waits for it and reads the card again.
- At the extremes (a 90-letter name, `999,000,000 tablespoons`, 240 px) the two columns of `recipe-scale` are narrow and a number breaks between lines; nothing is cut.
- Two session tools changed: `pageTools.mjs` no longer calls a text cut when a scroller holds it, `press.mjs` rereads the box.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                 |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `copyCommand.test.ts` (tabs by keys, the panel names its tab, `copy` with manager and command, the browser's own `copy` stays inside); `controls.mjs --target build` in three engines.              |
| AC-02 | `contrastCheck.test.ts`: the card of the board, ratio 16.5:1, both verdicts.                                                                                                                        |
| AC-03 | `recipeScale.test.ts`: amounts scale, the number is announced, `change`; `controls.mjs`, `captures/us2.8/scaled-*.png`.                                                                             |
| AC-04 | `copyCommand.test.ts` and `contrastCheck.test.ts`: one pair of marks, the cut under 80 lines.                                                                                                       |
| AC-05 | `copyCommand.test.ts` for a refused and a missing clipboard; `controls.mjs`, `captures/us2.8/refused-*.png`: the line is selected, no copy is claimed.                                              |
| AC-06 | Unit tests of the readers and limits; `lists.mjs` values (a 60-character name, 8-digit colours, 7 long items, amount 1000000, serves 999) in `clip.mjs`; `captures/us2.8/longest-240-*.png`.        |
| AC-07 | The bundle of the 19 widgets of the new set built so far: 141.51 kB, 37.98 kB gzip (limit 80). These three alone: 14.32 kB gzip with the library. The public bundle does not hold them until US6.2. |

## Session checks (Chromium, Firefox, WebKit)

| Check                                | Result                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `controls.mjs --target build` (new)  | 0 problems.                                                             |
| `press.mjs`                          | 0 problems.                                                             |
| `contrast.mjs --target set`          | 171 checked in each engine, 0 under the limit; no board pair relaxed.   |
| `clip.mjs --target set`              | 0 cut texts and 0 overlaps in 220 cases in each engine.                 |
| `hostile.mjs`                        | 0 problems. One earlier run ended in a crash of the WebKit application. |
| `requests.mjs --target set --scroll` | 26 requests per engine, all local or fixtures.                          |

Board comparisons: `captures/us2.8/board-vs-widget-{copy-command,copy-command-copied,contrast-check,recipe-scale,recipe-scale-scaled}.png` at 260 px, compared pixel by pixel after the fix below. `copy-command`: 7 pixels under the card differ by at most 3 of 255. `recipe-scale`: antialias of text and edges, 121 pixels over 8. `contrast-check`: the check mark of AAA sits a fraction of a pixel off, 80 pixels over 8.

**Fixed after the first push:** the scan lines were missing over the command field. They lay on `.card::before`, under the field, whose `backdrop-filter` blurred them away, and under the positioned tabs; the board draws them over everything. `hiTechBoardFrame` now raises them (`z-index: 1`, the card isolated) for its three cards, and the local copy of that rule in `otp-input` went. `uptime-bar` had the same defect over its positioned parts (8720 pixels of its comparison, at most 5 of 255). Measured in three engines at 260 and 240 px: the lines swing as much over the field as over the ground, and the field takes the keys and the drag as before.

The pixel comparison came too late: the first record said "no visible difference" from the eye alone. `deck.mjs` was not run: the story changes no source of the stage.

## Review

First pass: no critical, 6 important, 5 minor. Fixed: the browser's `copy` reaching the listeners; a list of the page unreachable by keyboard in WebKit; names that a manager reads as a path; the choice lost on a new list; the JSDoc of `manager`; missing tests; the missing runs. Left: a second press of copy is silent for a screen reader (as before this story). Second pass over the fixes: a `manager` set before its list was lost and one branch was uncovered, plus two minor faults; all four fixed with tests. Third pass over the later changes (ellipsis, `title`, the disabled `+`, the scroller rule of `pageTools.mjs`): no blocking defect. Left, minor: `findClipped` also treats overflow before the start of a scroller as reachable; no scroller of the widgets centres or end-aligns its content.

## Not verified

- No screen reader pass, no device, no real touch outside Chromium, forced colours.
- The clipboard of a real browser session: the checks replace or refuse it.
