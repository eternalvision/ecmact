# US4.3 record: `toast-stack` and `reader-controls` (2026-12-27)

Model: Sonnet 5.6 (implementation). Review: `sdd-reviewer`, after the story. Node 22.21.1, darwin arm64, Playwright Chromium, Firefox and WebKit, headless. Branch `feature/263-toast-reader-controls`, from `main` through `7045f238`.

Scripts in `build/`, outputs in `measure/` (`controls-liquid.json`, `glass-liquid.json`, `stage-liquid.json`, `clip-set-toast-stack-reader-controls.json`, `contrast-set-toast-stack-reader-controls.json`), captures in `captures/us4.3/` (tile and glass captures of Chromium, or of the three engines where the file name says so).

## Acceptance criteria

| AC    | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                  |
| ----- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | pass    | `toastStack.test.ts` "shows the newest on top, at most three, with a dot, a title, a line and a named button", "shows as many as max says", "takes a dismissed notice off, tells the page and keeps it hidden"; pixel compare with the board (below).                                                                                     |
| AC-02 | pass    | `toastStack.test.ts` "exists before the first notice and announces a new one once", "lets nothing run out without duration", "runs a notice out after duration, at least five seconds", "does not run out a row under the pointer or the focus"; `controls.mjs --target liquid` (role `log`, `aria-live="polite"`, name).                 |
| AC-03 | pass    | `readerControls.test.ts` "sets the size in the steps", "marks the element with the theme of the radio group, by click and by arrow", "shows the minutes and the share read, computed as read-meter computes them" (`reading.ts`); `controls.mjs --target liquid` (Enter on the steps, arrows, Home and End on the radio group, `change`). |
| AC-04 | pass    | `readerControls.test.ts` "takes the light glass in the Paper theme only, unless tone is given"; `contrast.mjs` (Paper: lowest 9.57:1); radius 18 px in the pixel compare. Under `clear` the bar is the board's dark glass in every theme (owner, D254).                                                                                   |
| AC-05 | pass    | `readerControls.test.ts` "stores the choice under the key, and only with a key", "reads the stored choice over the attributes"; `content/widgets.test.ts` (the allow-list holds `whatsNew.ts` and `readerControls.ts`); `controls.mjs` (a choice survives a reload).                                                                      |
| AC-06 | pass    | `readerControls.test.ts` "describe the error cases": no target, a selector that matches nothing, a rejected selector, a target that leaves and returns, a change of `target`; "works for the visit when the storage throws".                                                                                                              |
| AC-07 | pass    | `toastStack.test.ts` "draws a notice with no title", "takes forty notices at once", "moves the focus to a neighbour, and after the last to the stack"; `controls.mjs` (focus after a dismiss in three engines, the last one goes to the log; a step at the last size is `aria-disabled`).                                                 |
| AC-08 | pass    | `deck.mjs --only liquid`, three engines, 0 problems; `clip.mjs --target set --tags toast-stack,reader-controls` at 240, 260, 300, 360 px: 0 cut texts in 20 cases an engine. Captures `tile-*.png`.                                                                                                                                       |

Common criteria:

| W   | Evidence                                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-1 | `toastStack.ts`, `readerControls.ts`, their tests, two rows in `content/widgetSet.ts` (family `liquid`); they use `glass.ts`, `controls.ts` and `reading.ts`.                                                                                      |
| W-2 | The two test files cover every attribute, event and word; `controls.mjs --target liquid`: `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-focus`, `--w-glass-tint`, `--w-glass-blur` change the computed style; the word scan of the suite. |
| W-3 | Edge tests in both files (not a list, markup as text, 2000 items, a `fetch` that fails the test, no timer, listener or observer after removal).                                                                                                    |
| W-4 | `board-vs-widget-*.png`; `clip.mjs` above; `contrast.mjs` 94 measures an engine, 0 under. The kind of a notice is shown by the colour of its dot only to a sighted reader (the board and AC-01); assistive technology hears a word.                |

## The two on their tiles (V08, Q19)

Both hold at 260 by 360; the two-cell tile of Q19 (b) is not proposed. Captured flush with the tile and inset by 14 px with `clear`, as the gallery will draw them (`tile-*-flush-*`, `-inset-*`), and with long values (`-long-*`).

- A stack of three very long notices is taller than the tile; its width holds. Short notices fit.
- On a stage the page does not scroll (risk 33): the bar's sample text is short and in view, so the line reads "0 min left · 100% read" and the track is full.
- Long theme names wrap and the radio group takes a second line.
- Flush, both look tight; the inset is the look of the gallery (US6.2 gives it).

## Glass and contrast

`glass.mjs --only liquid`: 11 grounds, dark, light and dark `clear`, one button focused; 462 rows of the default glass an engine, 0 under the limit (text 4.5:1, mark, dot and focus ring 3:1), lowest 1.01 to 1.02 of its limit. With `clear` 165 (Chromium) and 157 (Firefox, WebKit) of 231 rows are under: the exception of D252. The light "ok" dot was darkened from `#2e7d12` to `#276c0f` to hold 3:1 over black.

## Pixel compare with the board

`compareBoard.mjs`, pixels that differ by more than 8 of 480000 (`toast-stack` with `clear`; `reader-controls` with `clear` unless named).

| Card                                | Chromium | Firefox | WebKit |
| ----------------------------------- | -------- | ------- | ------ |
| `toast-stack`                       | 275      | 0       | 0      |
| `reader-controls` night             | 26       | 999     | 0      |
| `reader-controls` paper             | 0        | 999     | 0      |
| `reader-controls` sepia             | 26       | 999     | 0      |
| `reader-controls` paper, no `clear` | 171896   | 171848  | 170849 |

The Chromium pixels are subpixel edges of the crosses; the 999 of Firefox lie in the top row of the capture, outside the card. Without `clear` the Paper bar takes the light glass (AC-04), so it differs from the board's dark card as intended.

## Departures from the board

- Without `clear` the bar takes the light glass in Paper (D254).
- A run-out notice also sends `dismiss`; a notice with no title and no line is not drawn.
- The second and third notices keep the board's scale (.97, .94); their dismiss buttons answer in an area of 44 px (an invisible layer), drawn as the board draws them.
- A step is written in percent of the size the target has of its own (the computed size of the element against its parent's), so a step over 100 is never smaller; at 100% the target keeps its own size. The last bar of an element gives it its size and attribute back.
- A click on the cross moves the focus to the neighbour, and a row with the focus does not run out (AC-02 as written): with `duration` set, that row stays until the focus leaves it.
- `reader-controls` has a `clear` attribute, as the family (D252).
- The focus rings (2 px accent) and the hover states are the family's; the board draws none.

## Not verified

- A screen reader (a re-surfacing row is marked `aria-live="off"`).
- Touch on a real device.
- The four focus rings by eye.

## Fixes of the review

Each has a test in `toastStack.test.ts` or `readerControls.test.ts`, the size also in `controls.mjs --target liquid` (a story of 20 px: 20, 22.4, 24.8).

- A step over 100 made the text smaller when the element had a size of its own.
- A notice that came back, or whose words changed, was not announced; a row drawn anew under the pointer never ran out; a `duration` past the limit of a timer ran out at once.
- Lists that shrank threw in the tone effect; a choice was lost when the key came before the steps and names; two bars on one element left it changed; a text changed in place was not measured.
- The tests now prove that both observers stop.
- From the second pass: in Chromium a row drawn anew under a resting pointer ran out (the row is asked before it leaves); a transition on the target hid its size; the ratio now follows a resize. A theme fade of the target is skipped when a step other than 100 is written.

## Size (P01)

Built by `lib.mjs` `buildSession`, gzip level 9: the 25 widgets of the new set built so far 193.87 kB, 54.20 kB gzip (limit 80). The two alone with the library: 58.37 kB, 14.75 kB gzip. The public bundle does not hold the new set until US6.2.

## Fixes made while measuring

- Long theme names left the radio group: it wraps, and the buttons break words.
- The dismiss buttons of the scaled rows answered in less than 44 px.
- The light "ok" dot was 2.93:1 over black.
