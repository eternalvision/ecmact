# US2.1 record: uptime-bar and read-meter (2026-12-22)

Model: Sonnet 5.5; review: Opus 5.5 (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/250-uptime-read-meter`.

## Departures and decisions

- D202 to D204: where sample data keeps its record (`sampleData`, skipped by the word scan), the three shared words of a widget that may not import `net.ts` (`sharedWords` in `hostData.ts`), the words and rules added to the two widgets.
- D205: a long label or caption is cut at two lines with the full text in `title`; `findClipped` and the contrast script skip what the widget itself shortens or hides.
- `card.ts` label and caption are now `class="label clamp"` and `class="caption clamp"` with a `title`.
- `read-meter` says "of {n} min in all" by default (AC-04), not "of an 11 min read" as board 02 drew it. The other defaults marked † (degraded, down, done, chart-name, top-label, label) are in the record of words of each file.

## Acceptance criteria

| AC         | How it was verified                                                                                                                                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01      | `hiTech.ts`, `organic.ts`, one file each with a unit test (`hiTech.test.ts`, `organic.test.ts`); `uptimeBar.test.ts` and `readMeter.test.ts` check that the widget takes the rules; the family guard of `widgetGuards.ts` passes.                                                              |
| AC-02      | `uptimeBar.test.ts`: windows of 1, 29, 30, 31, 45, 90, 100 and 365 days, 0, 366 and NaN give 90, the worst state of a bar, named dates, the incident shape, the chart name with uptime and incidents.                                                                                          |
| AC-03      | Unit: the sample writes "SAMPLE DATA · n INCIDENTS"; `data` and `src` show the days of section 7.5, a missing day is unknown. Chromium capture `captures/us2.1/stage-chromium.png`.                                                                                                            |
| AC-04      | `readMeter.test.ts`: share and minutes left, default "of {n} min in all", `done` once at the end and again after leaving it, an empty `target` takes the first `article` then `main`.                                                                                                          |
| AC-05      | `uptimeBar.test.ts` and `requests-set.json`: a failure, a slow answer, another shape and a refused address keep the sample, say one line and show the retry. Stage capture shows the unavailable line and the retry.                                                                           |
| AC-06      | Unit: missing, empty and short target show the read state and divide by nothing; no timer out of view (fake observer). `clip-set.json`: organic shape cuts no text at 240, 260, 360 and with 90 characters.                                                                                    |
| AC-07      | The session bundle of the two widgets is 53.99 kB minified, 13.77 kB gzip with the library and the shared kit counted once more; with the 22 widgets of today (53.04 kB gzip, `npm run size`) the sum is at most 66.8 kB gzip, under 80. The widgets are not in the public bundle until US6.2. |
| W-1 to W-3 | One file per widget through `defineWidget`, a row each in `widgetSet.ts`, 100% coverage of the library and the site, the word scan passes with the record.                                                                                                                                     |
| W-4        | B01: no `fetch(` and no `net.ts` in `readMeter.ts` (`widgets.test.ts`). `requests-set.json`: 7 requests, all local, 4 font addresses and none asked twice.                                                                                                                                     |

## Session checks (Chromium, Firefox, WebKit)

| Check                                         | Result                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `clip.mjs --target set`                       | 0 cut texts in 15 cases (240, 260, 360; the long values) in all three engines. The planted case finds its 30 on purpose.                                                                                                                                                                                                                                                                                           |
| `contrast.mjs --target set`                   | 0 under the limit in 10 texts of each engine.                                                                                                                                                                                                                                                                                                                                                                      |
| `hostile.mjs`                                 | 0 problems: the card surface is the same on a clean and on a hostile page.                                                                                                                                                                                                                                                                                                                                         |
| `controls.mjs`                                | 0 problems (the twelve patterns, unchanged).                                                                                                                                                                                                                                                                                                                                                                       |
| `press.mjs` (the press check, plan section 2) | 0 problems in 3 engines on the real stage at 1440 by 900: the press on the retry button of `uptime-bar` (44 by 44) holds no card; a press on the bare card holds it and the release lets it go; no card moves with its controls used by the keyboard; the top right 44 by 44 holds no text or control of either widget. `read-meter` has no control, so its press check is only the bare card and the grip corner. |

## Not verified

- No screen reader pass; no device; touch outside Chromium. The cost of the stage with the widgets is US6.1.
- `press.mjs` counts the Tab stops of Firefox and WebKit through the whole page (the count of 54 includes the page after the stage); the check is that no card moved.
- Captures: `captures/us2.1/` (240, 260 and 360 px in Chromium and the stage). The owner confirms the looks by eye (V07).
