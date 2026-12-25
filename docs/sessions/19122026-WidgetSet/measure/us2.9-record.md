# US2.9 record: whats-new and pomodoro-timer (2026-12-25)

Model: Sonnet 5.6; review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/258-whats-new-pomodoro`. P2 ends with this story.

## Departures and decisions

D248 holds them.

- `board-vs-widget-pomodoro-timer.png` differs in the label (Q11) and in the round (the fresh card is round 1).
- The sample label of PL19 shows only where the page asked for data and the sample stands in.
- `pageTools.mjs` (`findClipped`) changed: the lines of the list are cut on purpose and stay whole in the `title` of their row.
- `compareBoard.mjs` compares pixels when `PIXELS=<folder>` is set; `controls.mjs` has the new target `daily`.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `whatsNew.test.ts`: three newest of at most twenty from `items` and `src`, the count, `read`, the sample and its label (D248 for the default card).                                 |
| AC-02 | `whatsNew.test.ts`: one value under `ecmact-whats-new:<key>`, nothing without `storage-key`; `widgets.test.ts`: the allow-list is this one file.                                    |
| AC-03 | `pomodoroTimer.test.ts`: rounds, breaks, start, pause, resume, announcements without seconds, `round`, `done`, the label.                                                           |
| AC-04 | Both test files (no drawing timer out of view); `controls.mjs --target daily`: the glow runs, ends, and does not run under reduced motion, three engines.                           |
| AC-05 | `whatsNew.test.ts`: an unknown id, no id, no key, a storage whose getter throws and one that is full.                                                                               |
| AC-06 | `whatsNew.test.ts`: a failed address, the line, the retry; `captures/us2.9/failed-address-*.png`.                                                                                   |
| AC-07 | `pomodoroTimer.test.ts`: ten minutes hidden, wild numbers, a clock set back and jumped ahead; `whatsNew.test.ts`: two instances; `captures/us2.9/longest-240-*.png`.                |
| Size  | The 21 widgets of the new set built so far: 152.08 kB, 41.11 kB gzip (limit 80). These two alone: 14.69 kB gzip with the library. The public bundle does not hold them until US6.2. |

## Session checks (Chromium, Firefox, WebKit)

| Check                                | Result                                                                |
| ------------------------------------ | --------------------------------------------------------------------- |
| `controls.mjs --target daily` (new)  | 0 problems.                                                           |
| `contrast.mjs --target set`          | 183 checked in each engine, 0 under the limit; no board pair relaxed. |
| `clip.mjs --target set`              | 0 cut texts and 0 overlaps in 220 cases in each engine.               |
| `hostile.mjs`                        | 0 problems.                                                           |
| `press.mjs`                          | 0 problems.                                                           |
| `requests.mjs --target set --scroll` | 27 requests per engine, all local or fixtures.                        |

`deck.mjs` was not run: the story changes no source of the stage; the check of a running animation at rest is in `controls.mjs --target daily`.

## Board comparison (600 by 800 px at 2x, each half drawn alone)

| Card                                           | Pixels that differ | Largest | Over 8 | Where                                                           |
| ---------------------------------------------- | ------------------ | ------- | ------ | --------------------------------------------------------------- |
| `whats-new`                                    | 38741              | 23      | 1      | the dither of the gradient and of the shadow; one pixel over 8. |
| `pomodoro-timer` (fresh)                       | 16376              | 165     | 3810   | the two texts of D248: the label and the round.                 |
| `pomodoro-timer` (round 2, label of the board) | 12218              | 5       | 0      | the edge and the shadow.                                        |

## Review

First pass on `d390480e`: 1 critical, 3 important, 4 minor. Fixed: a round whose end a changed clock lost; the unmarked sample of a failed address; the stale status line; a test that could not fail; the silent end of a break; missing tests. Recorded: an older list lowering the shared mark, the extra words. Second pass on the fixes: 2 important (the failure line staying after a recovery, the end timer of an unseen card untested) and 2 minor (a busy loop for a clock set back over 24 days, a timer left after removal); all four fixed with tests. The last changes (those four, a padding of `.round`, the rule of `findClipped`) had no further review.

## Not verified

- No screen reader pass, no device, no real touch outside Chromium, forced colours.
- A machine that really sleeps: the tests move the clock.
