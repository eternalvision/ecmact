# US2.1 record: uptime-bar and read-meter (2026-12-22)

Model: Sonnet 5.5; review: Opus 5.6 (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/250-uptime-read-meter`.

## Departures and decisions

- D202 to D204: where sample data keeps its record (`sampleData`, skipped by the word scan), the three shared words of a widget that may not import `net.ts` (`sharedWords` in `hostData.ts`), the words and rules added to the two widgets.
- D206: a long label or caption is cut at two lines with the full text in `title`; `findClipped` and the contrast script skip what the widget itself shortens or hides.
- `card.ts` label and caption are now `class="label clamp"` and `class="caption clamp"` with a `title`.
- `read-meter` said "of {n} min in all" by default (AC-04), not "of an 11 min read" as board 02 drew it; D223 (below) reverts that. The other defaults marked † (degraded, down, done, chart-name, top-label, label) are in the record of words of each file.

## Found by the review and fixed (Opus 5.6, 1 critical, 7 important, 4 minor)

- Critical: `read-meter` cut the lower part of "read to the end" at the end of an article (the clamp could shrink in the flex column). `.clamp` is `flex: none`, the ring is 120 px, the big line 26 px; checked at 240, 260, 300 and 360 with the story at its start, middle and end.
- `reading()` counts under 1 px left as the end (a fractional height never reached 1); the percent is floored (99.6 is 99).
- `done` is sent at the end of the text also while the meter is out of view (one read of the box on scroll; nothing is drawn). It is sent again each time the end is reached again after going back up (D204); the AC says "once at the end", this is the reading chosen.
- `uptime-bar` in a failure says "SAMPLE DATA · LIVE DATA IS UNAVAILABLE", so the invented history is never read as the last status.
- The chart of `uptime-bar` has a `tabindex` only after a retry gave it the focus and until it loses it; before, it took presses from the stage. After a retry, until the focus leaves, a press on it does not hold the card.
- `--w-ok`, `--w-warn`, `--w-down` are in the CSS and the row. A set property is proved by the text of the stylesheet in unit tests; no computed-style proof in happy-dom.
- The word scan skips `sampleData` only for an object or array literal. "TODAY" no longer breaks. A focus assertion and a test name were corrected.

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

| Check                                         | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clip.mjs --target set`                       | 0 cut texts in 60 cases (the widths 240, 260, 300, 360, the long values, three scroll places) in all three engines. The planted case finds its 30 on purpose.                                                                                                                                                                                                                                                                                                             |
| `contrast.mjs --target set`                   | 0 under the limit in 10 texts of each engine.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `hostile.mjs`                                 | 0 problems: the card surface is the same on a clean and on a hostile page.                                                                                                                                                                                                                                                                                                                                                                                                |
| `controls.mjs`                                | 0 problems (the twelve patterns, unchanged).                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `press.mjs` (the press check, plan section 2) | 0 problems in 3 engines on the real stage (the chart and the meter hold a card when pressed too) at 1440 by 900: the press on the retry button of `uptime-bar` (44 by 44) holds no card; a press on the bare card holds it and the release lets it go; no card moves with its controls used by the keyboard; the top right 44 by 44 holds no text or control of either widget. `read-meter` has no control, so its press check is only the bare card and the grip corner. |

## Follow-up in US2.3 (2026-12-22): overlap in WebKit

US2.2 found that in WebKit the label of `uptime-bar` overlapped its heading with long values (by 19 px with a long word, 10 with a long sentence at 240 px), and limited the overlap check of `clip.mjs` to its own cards. Cause: WebKit does not apply the two-line clamp (`display: -webkit-box`) to a `button`, so the retry button of a long label grew to 114 px (60 px in the other engines) and the centred body overflowed on both sides. Fix: the retry button keeps one line with an ellipsis (`display: block; white-space: nowrap; text-overflow: ellipsis`, the full label already in `title`) in `uptimeBar.ts`, with a stylesheet test; `repo-pulse` and `local-price` have the same clamp on a button and are not changed here. `clip.mjs` now reads the overlaps of every card of the set and puts the raised spacing into the shadow of every widget of the set; that stricter check found one more case, `read-meter` at 240 px with the raised spacing (label over ring by 5 px, 23 at the end), fixed by letting the ring shrink (`flex: 0 1 120px; aspect-ratio: 1`). Result: `clip.mjs --target set` finds 0 cut texts and 0 overlaps in 84 cases (240, 260, 300 and 360 px) in each of the three engines.

## Not verified

- No screen reader pass; no device; touch outside Chromium. The cost of the stage with the widgets is US6.1.
- `press.mjs` counts the Tab stops of Firefox and WebKit through the whole page (the count of 54 includes the page after the stage); the check is that no card moved.
- `controls.mjs` was not extended: the retry button is a pattern of US1.2 (`action`), and `press.mjs` checks its 44 by 44 box and the grip corner on the real stage.
- Captures: `captures/us2.1/` (240, 260 and 360 px, the story at its start, middle and end, in Chromium, and the stage). The owner confirms the looks by eye (V07).

## Board match, 1:1 (2026-12-22, #250 reopened, D223)

Model: Sonnet 5.5; review: see the end. Node 22.21.1. Branch `feature/250-board-match`. The owner's rule: every card equals its board card 1:1, contrast included; D209 and D216 no longer apply to these cards.

Side by side, board card (left) and widget at 260 px (right), Chromium, same state: `captures/us2.1/board-vs-widget-uptime-bar.png` (sample, 90 days) and `captures/us2.1/board-vs-widget-read-meter.png` (62%, 4 min left of an 11 min read). Made by `node docs/sessions/19122026-WidgetSet/build/compareBoard.mjs uptime-bar read-meter`.

| Card         | What differed                                                                                                      | Now                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `read-meter` | ring 120 px at the left; track a 22% mix; percentage 22 px HTML; line 26 px; "of {n} min in all"; lines bunched    | ring 150 px centred, track `#C3CFB2`, SVG percentage 24/120, line 30 px, "of an {n} min read", spaced as board |
| `uptime-bar` | padding 20; label 12 px, caption 13 px with letter spacing; three brackets; incident bars lower; ok bars full tone | padding 26, 15 px and 14 px, four brackets, one height, ok bars 85%                                            |

One part is not 1:1 and cannot be: the board draws a fixed arc of about half a ring under "62%". The widget's arc is the real share, so at 62% it runs past the bottom. Both are in D223. (Update 2026-12-23: the shadow is now the board's, and the total line chooses "a" or "an" by the number.)

Statuspage (owner "Формат Statuspage"): `parseIncidents` and `parseStatus` in `uptimeBar.ts`; unit tests with a fixture in the service's shape (impact mapping, spans over days, an unresolved incident, a hostile span, another shape, an empty list, an address and the `data` attribute); `origins.status`, `policies['uptime-bar']` and the registry row; spec 7.5 and row 27, plan AC-02 and AC-04 follow. The live service was read once on 2026-12-22 (CORS `*`, no key, 50 incidents, the oldest GitHub's 2026-10-30) and is never fetched in a test.

Session checks after the change (Chromium, Firefox, WebKit):

| Check                                           | Result                                                                                                                                                                                                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clip.mjs --target set`                         | 0 cut texts and 0 overlaps in 108 cases per engine, with the new variants "after retry" and "after retry raised spacing". The first run found 36 cases in WebKit at 240 px with raised spacing (`.bars` did not shrink); fixed with `min-height: 0`. |
| `contrast.mjs --target set`                     | 103 checked per engine, 0 under the limit (no relaxation needed).                                                                                                                                                                                    |
| `hostile.mjs`, `controls.mjs`, `press.mjs`      | 0 problems (`controls.mjs --target set` and `--target ask` too).                                                                                                                                                                                     |
| `requests.mjs --target set` (+ scroll, refused) | Fonts asked once; with `--scroll` the Statuspage fixture is asked once and shows "3 INCIDENTS"; refused, it keeps the sample.                                                                                                                        |

## Review of the board match (Opus 5.6, 0 critical, 5 important, 8 minor)

All important findings and the minor 6 to 12 are fixed and described in D223: the coverage branch (test added), incidents counted as incidents, the headline and uptime of Statuspage data, a list with no readable incident, a hidden list of incident dates (A04), the open incident past midnight, the `constructor` impact, the cap of 500 incidents, `--w-track`, the shared `hiTechBoardFrame`, N01 and the registry comment, and the missing tests. Accepted and recorded: the greyscale contrast of one-height bars (colour carries it, text names it) and the 9 px bars in the tightest state.
