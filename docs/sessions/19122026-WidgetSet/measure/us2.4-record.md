# US2.4 record: slot-picker, waitlist-card, poll-card and consent-card (2026-12-22)

Model: Sonnet 5.5; review: Opus (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/253-slot-picker-waitlist-poll-consent`.

## Departures and decisions

- D215 holds them. In short:
  - The tags `waitlist` and `poll` have no hyphen and `defineWidget` throws on them: `waitlist-card`, `poll-card`, and `testimonial-card` for US2.6 (decided by the coordinator of the epic).
  - `poll-card` has the family ground `#DDE5CF`, shows the shares only after the vote, and has the word `mine-name`; `slot-picker` shows at most four days and six times, and a list that is not whole shows the sample under "Sample data"; `consent-card` takes one to three categories and its stamp stands outside the grip corner.
- The check changed: `pageTools.mjs` cuts a text box to its element's box when it clips; `controls.mjs --target ask` is new; `press.mjs` tabs up to 150 times.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                                       |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `slotPicker.test.ts`: two radio groups, one Tab stop each, keys move; a day change resets the time; `pick` carries day, time and zone and is sent only for a visitor's choice; the caption names the choice; without `slots` the sample and "Sample data". `controls.mjs --target ask`: the same with the real keyboard in three engines. |
| AC-02 | `waitlistCard.test.ts`: real `input` with a label, `aria-invalid` and the error text in a `role="alert"`, `join` carries the address (once for the same address in a row), the position line only for a whole `position` of 1 or more. `controls.mjs --target ask`: Enter sends `join`.                                                   |
| AC-03 | `pollCard.test.ts`: one vote per page view, the list with counts and shares after the vote, the vote marked by a check, a heavier border and bold type, without `votes` the sample and the shared word, the PL9 pair of marks (one pair, the cut holds the render function, under 80 lines).                                              |
| AC-04 | `consentCard.test.ts`: `role="switch"` per category, the locked one focusable, on and named "{label} ({locked-text})", Space turns, `save` carries `{ choices }`. `controls.mjs --target ask`: the same in three engines.                                                                                                                 |
| AC-05 | All four tests stub `fetch` with a failing function and (waitlist, consent) storage; nothing is stored, logged or sent.                                                                                                                                                                                                                   |
| AC-06 | Unit tests: `options` of one or nine, `votes` of another length, `categories` without ids or duplicated, `slots` with bad times fall back to the default or the sample.                                                                                                                                                                   |
| AC-07 | `clip-set.json` and `lists.mjs` cases: a 200-letter question, 80-letter options, `999,999,999` position, a 90-letter category, the longest weekday names: 0 cut texts and 0 overlaps; shortened texts keep the full text in `title` or an accessible name.                                                                                |
| W-1   | `defineWidget`, shadow stylesheet, JSDoc (lint), 100% coverage of each file, four rows in `content/widgetSet.ts`; the family guards and `rowProblems` pass.                                                                                                                                                                               |
| W-2   | A test for every word attribute and every property in the stylesheet; the word scan passes (`wordDefaults`, `sampleData`).                                                                                                                                                                                                                |
| W-3   | Hostile values in the unit tests; `hostile.mjs` 0 problems; no timers or requests.                                                                                                                                                                                                                                                        |
| W-4   | `clip.mjs` 0 cut texts and 0 overlaps in 84 cases per engine; `contrast.mjs` 72 texts per engine, 0 under the limit. Captures: `captures/us2.4/` (plain and long, 240 and 360 px, Chromium); the grip corner is free in all four.                                                                                                         |

## Session checks (Chromium, Firefox, WebKit)

| Check                       | Result                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| `clip.mjs --target set`     | 0 cut texts and 0 overlaps in 84 cases in each engine.                                           |
| `contrast.mjs --target set` | 72 texts, 0 under the limit in each engine.                                                      |
| `hostile.mjs`               | 0 problems.                                                                                      |
| `controls.mjs --target ask` | 0 problems at 240, 260 and 360 px (targets 44 px, one Tab stop, keys, events, focus after vote). |
| `press.mjs`                 | 0 problems in 3 engines on the real stage; the grip corner is free.                              |

## Not verified

- No screen reader pass; no device; touch outside Chromium.
- `contrast.mjs` does not open the poll result, the error and the saved states; the poll border `#587A3B` (3.8:1 on the ground) was computed by hand after the last run.
- WebKit on macOS does not Tab to a button unless the system asks for it: `controls.mjs` and `press.mjs` use Alt+Tab there.
- Captures are Chromium only; the owner confirms the looks by eye (V07); no side by side with the board; forced colours not seen.
