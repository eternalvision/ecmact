# US2.6 record: cart-chip, launch-countdown and testimonial-card (2026-12-24)

Model: Sonnet 5.6; review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/255-sell-cards`.

## Departures and decisions

D235 holds them: the board's quantity 2 and `free-at` 4, five stars in the template state of `testimonial-card`, the states the board does not draw.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `cartChip.test.ts`: two named buttons, a polite `output`, both limits, `change` with a number, one pair of PL9 marks with a cut under 80 lines, the buttons and focus stay when the page changes a limit or a name. `controls.mjs --target sell` in three engines.                                                                                                                 |
| AC-02 | `launchCountdown.test.ts`: days, hours and minutes to `to`, the date, no live region, no drawing timer out of view or in a hidden tab, everything stopped on removal.                                                                                                                                                                                                              |
| AC-03 | `testimonialCard.test.ts`: without `quote` the bracketed words and the board's five stars (hidden from a reader); with a quote, stars only with `rating`, named.                                                                                                                                                                                                                   |
| AC-04 | `hostile.mjs`: the pixels in the notches and perforations show the dark page (the perforations at 85%, as the board's squares are drawn), three engines. `captures/us2.6/dark.png`.                                                                                                                                                                                                |
| AC-05 | `launchCountdown.test.ts`: passed at load shows `done-label` and the date and sends nothing; passing while open sends `done` once; a bad `to` is the template. `captures/us2.6/states-{240,360}.png`.                                                                                                                                                                              |
| AC-06 | Unit tests: three and four digits, 400 characters, more than 999 days, a summer-time change. `hostile.mjs` `fit` and `fitCart`: 3, 4 and 7 digits of days and 3 and 4 of quantity at 240, 260 and 360 px touch nothing. `clip.mjs` with the long values: 0 cuts. `captures/us2.6/long-{240,360}.png`. A quote too long for the card ends with an ellipsis and is whole in `title`. |

## Session checks (Chromium, Firefox, WebKit)

| Check                                | Result                                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `clip.mjs --target set`              | 0 cut texts and 0 overlaps in 172 cases in each engine; again with the launched state and an accented `done-label`, and with an accented caption. It now exits 1 on a finding. |
| `contrast.mjs --target set`          | 127 checked, 0 under the limit; no board pair relaxed.                                                                                                                         |
| `hostile.mjs`                        | 0 problems, the cut-outs and the fit included.                                                                                                                                 |
| `controls.mjs --target sell` (new)   | 0 problems.                                                                                                                                                                    |
| `press.mjs`                          | 0 problems.                                                                                                                                                                    |
| `requests.mjs --target set --scroll` | 24 requests per engine, all local or fixtures.                                                                                                                                 |

Board comparisons: `captures/us2.6/board-vs-widget-{cart-chip,cart-chip-free,launch-countdown,testimonial-card}.png` at 260 px; the differences left are one-pixel antialias edges.

## Review

No critical, 4 important, 4 minor. Fixed: three digits of days ran into the colon; accents of the first line were cut; `cart-chip` rebuilt its stepper and lost focus when the page changed a limit or a name; no removal test; narrow, long, launched and dark captures were missing; a `qty` set before a wider `max` stayed clamped. Found while fixing, by eye: three digits of `cart-chip` met the plus button at 240 px; the quote mark of a long quote met the label. Not changed: the attribute `role` of `testimonial-card` is also the ARIA role of the host (the name is the specification's, 7.2; a rename is cheap before US6.2 and is the owner's call). Renamed to `job` in US2.7 (D236).

## Not verified

- No screen reader pass, no device, touch outside Chromium, forced colours.
- Captures are Chromium only; the owner confirms the looks by eye (V07).
- The review ran before the fixes; they are covered by tests and the session checks, not by a second review.
