# US2.5 record: otp-input (2026-12-22)

Model: Sonnet 5.5; review: Opus 5.6 (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/254-otp-input`.

## Departures and decisions

- D217 holds them. In short:
  - `codeCells` (US1.2) changed for every user: the code is the property of the input and not a `value` attribute (the library sets every prop as an attribute, so the old binding left the code in the markup, B07); the caret is parked at the end of the digits; a composing keyboard is shown at once and taken at `compositionend`; length and name may be signals, so a change of them keeps the field and the focus.
  - `length` 1 to 8, `resend` 0 to 3600, digits only; `complete` on the last digit and again on `[ CONFIRM ]` or Enter while whole; `resend` has no detail, restarts the wait and returns the focus with the old code selected; one polite status says the resend label when the wait ends.
  - The hue is the board's green (`#9DFF6A` on `#0B0F0C`) with the hi-tech family rules; the idle cell border is 40% of the accent, 3.29:1.
- The checks changed: `controls.mjs --target ask` covers `otp-input` (real clipboard paste, typing, a click on a cell, composition in Chromium, resend, a new code); `pageTools.mjs` counts a `.c-code` cell as a bordered control; `lists.mjs` has the case of `otp-input` and the text attributes `sent-to`, `hint`, `cta`; `press.mjs` and `captureSet.mjs` know its ground.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `otpInput.test.ts`: one `input` with `inputmode="numeric"`, `autocomplete="one-time-code"` and a name; typing fills from the left, a shorter value clears; a paste fills all cells; `complete` carries the code once, again on CONFIRM and Enter. `controls.mjs --target ask`: the same with the real keyboard and the real clipboard in three engines, and a click on a cell does not move the next digit. |
| AC-02 | Unit tests with a fake clock: the wait counts down by the second, the resend shows at 0, `resend` is sent on a press and restarts the wait; no `aria-live`, alert or timer role, one status that is empty during the countdown and says the label at the end. `controls.mjs`: the resend appears after one real second in three engines.                                                                    |
| AC-03 | The border of an idle cell is `color-mix` of 40% of the accent, 3.29:1 on `#0B0F0C`, measured by `contrast.mjs` (103 checked per engine, 0 under the limit, the cells counted as controls). The board's 33% is 2.63:1 (a test pins both numbers).                                                                                                                                                           |
| AC-04 | `otpInput.test.ts` stubs `fetch`, `XMLHttpRequest`, both storages and `sendBeacon` with throwing functions and spies on `console`; no attribute of the host or of any element holds the code. `controls.mjs` checks the attributes in three engines.                                                                                                                                                        |
| AC-05 | Unit: a paste with spaces, letters, longer and shorter takes the digits that fit; `length` of 0, 9, 12, `-1`, `4.5`, empty, `0x4`, `1e1`, text gives 6; the same for `resend`. `controls.mjs`: the real paste of `12 ab 34 56 789` gives 123456.                                                                                                                                                            |
| AC-06 | `controls.mjs`: pastes in the three engines (real clipboard in all three); composition through CDP in Chromium (the cell shows the digit while composing, the field is untouched, the code is taken at the end), `insertText` in the other two. Unit: removal clears the timer, the observer and the listener.                                                                                              |
| AC-07 | Unit: out of view no timer runs and the text stays; back in view it shows the time left, or the resend if the wait is over; the same for a hidden tab.                                                                                                                                                                                                                                                      |
| W-1   | `defineWidget`, shadow stylesheet, JSDoc (lint), 100% coverage of the site, one row in `content/widgetSet.ts` (family hi-tech, former `pin-pad`); the family guards and `rowProblems` pass.                                                                                                                                                                                                                 |
| W-2   | A test for every word attribute and for `length`, `resend`, `sent-to`; custom properties are read in the stylesheet (`--w-focus` through the pattern's rule); the word scan passes.                                                                                                                                                                                                                         |
| W-3   | Hostile values in the unit test; `hostile.mjs` 0 problems; no network, storage or log.                                                                                                                                                                                                                                                                                                                      |
| W-4   | `clip.mjs` 0 cut texts and 0 overlaps in 84 cases per engine, also with `resend=0` (the resend button state) and eight cells; `contrast.mjs` 0 under the limit; roles and names tested. Captures: `captures/us2.5/` (240, 260, 360; filled; resend; stage). The grip corner is free (`press.mjs`).                                                                                                          |

## Session checks (Chromium, Firefox, WebKit)

| Check                       | Result                                                                                                                |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `controls.mjs --target ask` | 0 problems at 240, 260 and 360 px for all five widgets of section 02.                                                 |
| `clip.mjs --target set`     | 0 cut texts and 0 overlaps in 84 cases in each engine, with the default state and with `CLIP_ATTRIBUTES` `resend: 0`. |
| `contrast.mjs --target set` | 103 checked in each engine, 0 under the limit.                                                                        |
| `hostile.mjs`               | 0 problems.                                                                                                           |
| `press.mjs`                 | 0 problems in 3 engines on the real stage; the grip corner is free.                                                   |

## Review (Opus 5.6)

No critical finding. Important, all fixed with a test each: the new code could not be typed after a resend (a full field cut every digit; now the old code is selected); a click on a cell put a digit in the middle and sent a code the visitor never typed (the caret is parked); a composing keyboard showed an empty field (the cells show the digits); the record and the captures of the filled and resend states were missing. Minor, fixed: a leaked effect and a dropped focus when `field-name` or `length` changed (one field, reactive cells); a second `complete` for a code that was whole already; the contrast number in D217 (3.29, not 3.7); the end of the wait was not announced (one status); `--w-focus` and the missing `value` attribute check in the tests. Left: a change of the page that makes the code whole sends no `complete` (recorded in D217, tested).

## Board match (owner rule of 22 December 2026: 1:1 with the board card)

`captures/us2.5/board-vs-widget.png` (made by `build/compareBoard.mjs`): the board card cut from `canvas/Main.dc.html`, flat at 260 by 360, next to the widget at 260 with three digits typed and 0:24 left. Same: padding 26, label 15 px at .1em, scan lines, bracket geometry (12 px inset, 18 by 2), the three-row layout with the free space between, the cells, the green outlined `[ CONFIRM ]`, the footer, the copy and the colours. Differences, to be decided by the owner (not by this story):

- The board draws four brackets; the card has three. The top right one sits in the grip corner, which D186 keeps free in every widget.
- The cell border is 40% of the accent, not the board's 33% (spec 2.6 row 4, the one allowed departure).
- `[ CONFIRM ]` stays solid while the code is not whole (the board shows a solid button); `aria-disabled` is set, the dashed cue of C15 is dropped here.
- The widget shows the keyboard focus ring of the library on the active cell; the board has none.
- The widget starts empty; the board shows `417` as a sample.

## Not verified

- No screen reader pass; no real phone keyboard, so composition is checked only through CDP in Chromium; touch outside Chromium.
- Full-width digits typed through an input method are not turned into ASCII digits (only ASCII digits are taken).
- Captures are Chromium only; the owner confirms the looks by eye (V07); forced colours not seen.
- `contrast.mjs` measures the border of the cell next to the card ground, not the page behind a card with a custom `--w-bg`.
