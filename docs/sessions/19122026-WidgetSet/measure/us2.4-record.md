# US2.4 record: slot-picker, waitlist-card, poll-card and consent-card (2026-12-22)

Model: Sonnet 5.5; review: Opus (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/253-slot-picker-waitlist-poll-consent`.

## Departures and decisions

- D216 holds them. In short:
  - The tags `waitlist` and `poll` have no hyphen and `defineWidget` throws on them: `waitlist-card`, `poll-card`, and `testimonial-card` for US2.6 (decided by the coordinator of the epic).
  - `poll-card` has the family ground `#DDE5CF`, shows the shares only after the vote, and has the word `mine-name`; `slot-picker` shows at most four days and six times, and a list that is not whole shows the sample under "Sample data"; `consent-card` takes one to three categories and its stamp stands outside the grip corner.
- The check changed: `pageTools.mjs` cuts a text box to its element's box when it clips; `controls.mjs --target ask` is new; `press.mjs` tabs up to 150 times.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `slotPicker.test.ts`: two radio groups, one Tab stop each, keys move; a day change resets the time; `pick` carries day, time and zone and is sent only for a visitor's press (also on the segment that is chosen already, so that the slot shown from the start can be sent); the caption names the choice; without `slots` the sample and "Sample data". `controls.mjs --target ask`: the same with the real keyboard in three engines. |
| AC-02 | `waitlistCard.test.ts`: real `input` with a label, `aria-invalid` and the error text in a `role="alert"`, `join` carries the address (once for the same address in a row), the position line only for a whole `position` of 1 or more. `controls.mjs --target ask`: Enter sends `join`.                                                                                                                                                  |
| AC-03 | `pollCard.test.ts`: one vote per page view, the list with counts and shares after the vote, the vote marked by a check, a heavier border and bold type, without `votes` the sample and the shared word, the PL9 pair of marks (one pair, the cut holds the render function, under 80 lines).                                                                                                                                             |
| AC-04 | `consentCard.test.ts`: `role="switch"` per category, the locked one focusable, on and named "{label} ({locked-text})", Space turns, `save` carries `{ choices }`. `controls.mjs --target ask`: the same in three engines.                                                                                                                                                                                                                |
| AC-05 | All four tests stub `fetch` with a failing function and (waitlist, consent) storage; nothing is stored, logged or sent.                                                                                                                                                                                                                                                                                                                  |
| AC-06 | Unit tests: `options` of one or nine, `votes` of another length, `categories` without ids or duplicated, `slots` with bad times fall back to the default or the sample.                                                                                                                                                                                                                                                                  |
| AC-07 | `clip-set.json` and `lists.mjs` cases: a 200-letter question, 80-letter options, `999999999` position, counts up to `999999` (a poll count above that is no count), the result state of the poll (`CLIP_ATTRIBUTES`, `voted` set), a 90-letter category, the longest weekday names: 0 cut texts and 0 overlaps; shortened texts keep the full text in `title` or an accessible name.                                                     |
| W-1   | `defineWidget`, shadow stylesheet, JSDoc (lint), 100% coverage of each file, four rows in `content/widgetSet.ts`; the family guards and `rowProblems` pass.                                                                                                                                                                                                                                                                              |
| W-2   | A test for every word attribute and every property in the stylesheet; the word scan passes (`wordDefaults`, `sampleData`).                                                                                                                                                                                                                                                                                                               |
| W-3   | Hostile values in the unit tests; `hostile.mjs` 0 problems; no timers or requests.                                                                                                                                                                                                                                                                                                                                                       |
| W-4   | `clip.mjs` 0 cut texts and 0 overlaps in 84 cases per engine, for all four widgets (the first run of this story skipped `waitlist-card` and `poll-card`: the list of tags held the old names, and `lists.mjs` now fails on a registry row that it lacks); `contrast.mjs` 90 texts per engine, 0 under the limit. Captures: `captures/us2.4/` (plain and long, 240 and 360 px, Chromium); the grip corner is free in all four.            |

## Session checks (Chromium, Firefox, WebKit)

| Check                       | Result                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| `clip.mjs --target set`     | 0 cut texts and 0 overlaps in 84 cases in each engine, again with the poll in its result state.  |
| `contrast.mjs --target set` | 90 texts, 0 under the limit in each engine.                                                      |
| `hostile.mjs`               | 0 problems.                                                                                      |
| `controls.mjs --target ask` | 0 problems at 240, 260 and 360 px (targets 44 px, one Tab stop, keys, events, focus after vote). |
| `press.mjs`                 | 0 problems in 3 engines on the real stage; the grip corner is free.                              |

## Not verified

- No screen reader pass; no device; touch outside Chromium.
- Tests of W-2 for custom properties read the text of the stylesheet, not a changed computed style (as the earlier widgets do); `contrast.mjs` does not open the poll result, the error and the saved states; the poll border `#587A3B` is 3.8:1 on the ground.
- WebKit on macOS does not Tab to a button unless the system asks for it: `controls.mjs` and `press.mjs` use Alt+Tab there.
- Captures are Chromium only; the owner confirms the looks by eye (V07); no side by side with the board; forced colours not seen.
- Counts in the rows of the poll are written whole (`1234`) while the caption says "1,234 votes"; the shares are rounded one by one and can total 101%.
- Review by Opus (`sdd-reviewer`) found, among others: the session checks skipped two widgets; options and results of `poll-card` cut without an ellipsis; the action of `waitlist-card` lost to raised spacing; focus lost on save (`consent-card`) and on a new tally (`poll-card`); a preselected slot that could not be sent; a poll that kept an old vote for a new question. All fixed in this story with a test each; the findings that remain are listed above.

## Board match (2026-12-23, D231)

The rows above are the record of the first build; where they differ, this section and D231 hold.

Model: Sonnet 5.6; review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1. Captures: `captures/us2.4/board-vs-widget-{slot-picker,waitlist-card,poll-card,poll-card-voted,consent-card,consent-card-flipped}.png`, `captures/us2.5/board-vs-widget.png` (the ring round the active cell there is the focused state).

Checks in Chromium, Firefox and WebKit: `clip.mjs --target set` 0 cut texts in 172 cases (also after a vote with a large count and after a refused address); `contrast.mjs` 105 pairs, 0 under the limit, so no pair was relaxed; `hostile.mjs`, `controls.mjs --target set` and `--target ask`, `press.mjs` 0 problems; `requests.mjs --scroll` 21 requests each, all local or fixtures. `clip.mjs` exits 0 also when it finds a cut, so its count is read, not its code.

Review: no critical, 5 important, 8 minor. All fixed (the refused address, four poll options, the word of the sample after a vote, the kept time of another day, the heading of consent, the live region and plural forms of the waitlist, the knob, the tests, the scope of the `press.mjs` exception, the documents), but the zone's short name around a change of the clocks, which is written down in D231 and the widget's comment instead: a day label has no date.

Not verified: a device, a screen reader, touch outside Chromium, forced colours; the captures are Chromium only.
