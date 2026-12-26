# US4.1 record: the glass of the liquid family (2026-12-26)

Model: Sonnet 5.6 (the session, implementation). Review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64, Playwright Chromium, Firefox and WebKit, headless. Base commit `0c24d98b`. Branch `feature/261-glass-surface`.

Script: `build/glass.mjs`, output `measure/glass.json`, captures `captures/us4.1/`.

## The smallest tint (AC-02)

Placeholder with a label, a title, a second line, an accent word, a text button, an icon button, its focus mark and the hover wash, in both tones, over white, black, `#808080`, the three orbs of the liquid tile ground, four orbs of the board and the fixture photograph. Text is held at 4.5:1, control parts and the focus mark at 3:1.

| Engine   | Rows | Under the limit | Smallest tint, dark | Smallest tint, light |
| -------- | ---- | --------------- | ------------------- | -------------------- |
| Chromium | 484  | 0               | 0.84                | 0.74                 |
| Firefox  | 484  | 0               | 0.84                | 0.74                 |
| WebKit   | 330  | 0               | 0.83                | 0.74                 |

The floor of `glass.ts` is 0.84 dark and 0.74 light. The lowest text ratio with the filter on is 4.54 to 4.59.

## The board

The glass of the board has no tint. By the colours alone its light text over white reads at about 1:1, so it cannot be the default; the owner chose the floor as the default and the glass of the board behind `clear` (D252). Compare of one panel, 460 by 300 at two pixels per pixel, pixels that differ:

| Compare      | Chromium | Firefox | WebKit  |
| ------------ | -------- | ------- | ------- |
| clear, stage | 10 616   | 0       | 11 285  |
| clear, white | 10 195   | 0       | 11 012  |
| floor, stage | 194 211  | 193 098 | 194 141 |
| floor, white | 194 148  | 193 150 | 194 123 |

The differences of `clear` in Chromium and WebKit are an offset of the text; Firefox is equal to the pixel. Screenshots of Firefox and WebKit do not draw `backdrop-filter`, so their compare is without the blur.

On the dark tile of the stage `clear` reads, lowest of the three engines (Chromium): small label 2.69, second line 2.97, key 4.13, title 4.42, button text 6.2. This is the exception of D252.

## Reduced transparency (AC-04, AC-05)

| Engine   | Emulation                                                                                         | Result                          |
| -------- | ------------------------------------------------------------------------------------------------- | ------------------------------- |
| Chromium | CDP `Emulation.setEmulatedMedia`                                                                  | opaque tone, filter none        |
| Firefox  | preferences `layout.css.prefers-reduced-transparency.enabled` and `ui.prefersReducedTransparency` | opaque tone, filter none        |
| WebKit   | none                                                                                              | the unit test of the sheet only |

With the `@supports` block deleted (a browser with no filter) the panel is the opaque tone in all three engines, `clear` too, with no row under its limit.

## The properties (AC-03)

Read in the three engines: a `--w-glass-tint` under the floor changes nothing, a higher one adds a layer, a broken one drops the gradient and keeps the floor, `--w-glass-blur` is read, a property named after the floor is ignored.

## On the stage (AC-07)

The probes are liquid tiles of the session stage. Blur is judged from frames of a recorded video over hard stripes: the number of difference between neighbouring pixels of the panel, beside the same moment with the filter taken away. A verdict is given only where the control shows 20 or more; under that the card is too faded for the stripes to say anything.

| State                   | Chromium                      | Firefox                        | WebKit                        |
| ----------------------- | ----------------------------- | ------------------------------ | ----------------------------- |
| entrance, 200 to 400 ms | not decidable                 | not decidable                  | not decidable                 |
| after the entrance      | 6 / 49, blur, 5.20            | 6 / 49, blur, 5.19             | 4 / 43, blur, 5.25            |
| bob                     | 5 to 9 / 43 to 48, blur, 5.20 | 2 to 12 / 47 to 49, blur, 5.15 | 3 to 5 / 41 to 45, blur, 5.24 |
| drag                    | 4 / 40, blur, 5.20            | 2 / 40, blur, 5.10             | 2 / 40, blur, 5.20            |
| zoom 60%                | 2 / 42, blur, 5.25            | 2 / 43, blur, 5.20             | 1 / 39, blur, 5.26            |

Each cell is stripes with the filter / without it, then the lowest text ratio; no scored row is under its limit. During the wave the whole card fades in from opacity 0, so its text is under any limit for that moment whatever the glass does: those moments are not scored, and only the card after its entrance is.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-01 | `glass.test.ts`: gradient, border, highlight, blur and saturation with and without the prefix inside `@supports`, accent, fonts; computed values in three engines. |
| AC-02 | The table of the smallest tint.                                                                                                                                    |
| AC-03 | `glass.test.ts`, the properties above. `clear` departs (D252).                                                                                                     |
| AC-04 | `glass.test.ts`, `glass.mjs` with the filter off and under reduced transparency.                                                                                   |
| AC-05 | The table of reduced transparency.                                                                                                                                 |
| AC-06 | `captures/us4.1/grounds-*.png`.                                                                                                                                    |
| AC-07 | The table of the stage.                                                                                                                                            |

## Departures and what is not verified

- `clear` (D252).
- AC-07, entrance: the text is not held at its limits while the card fades in, and the blur cannot be read then (D252).
- The 12 px blur of the button of the board is left out (D252).
- The fixture photograph `build/fixtures/photo.jpg` is CC0 (`photo.LICENSE.txt`); Wikimedia Commons lists it for a licence review. It never enters the site bundle.
- Not verified: the blur by eye in a headed browser, a real Safari and a real Firefox, touch.
