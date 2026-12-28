# US5.2 record: `big-stat` and `photo-stack` (2026-12-28)

Model: Sonnet 5.6 (implementation). Review: `sdd-reviewer` (Opus). Node 22, darwin arm64, Playwright Chromium, Firefox and WebKit, headless. Branch `feature/265-big-stat-photo-stack`, from `main` at `384de672`.

Scripts in `build/`, outputs in `measure/` (`stage-pair.json`, `controls-editorial.json`, `contrast-set-big-stat-photo-stack.json`, `clip-set-big-stat-photo-stack.json`), captures in `captures/us5.2/`.

## Acceptance criteria

| AC    | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | pass    | `bigStat.test.ts`: the sentence whole for assistive technology from the start, the count with a replaced observer and clock, once, in `duration` (at most 2000 ms), a cancelable `action` of a button and of a link. Digits are tabular while they count: `deck.mjs` reads one width of the number through the count. A widget too tall to be half in a low window counts once it fills half of the window.   |
| AC-02 | pass    | `photoStack.test.ts`: the order after each step, wrap around, `change`, arrows from the buttons and from a focused picture, title and count said politely. `controls.mjs --target editorial`: the two names, Enter, Space, Left and Right in three engines, targets of 44 px or more, none overlapping at 240, 260 and 360 px; from a focused picture among five the arrows go on after it goes out of sight. |
| AC-03 | pass    | `photoStack.test.ts`: three colour fields with the placeholder words; the pictures of the slot stay children of the host and only get `data-photo-place`.                                                                                                                                                                                                                                                     |
| AC-04 | pass    | Reduced motion: final number at once (`deck.mjs --only pair`, tests), no transition of the colour fields or of the page's pictures (`deck.mjs`, read in the frames after the step, with the movement seen without reduced motion). A `value` that is not a number shows the template and counts nothing. A picture without alternative text is said by its place alone.                                       |
| AC-05 | pass    | Twelve digits and a sentence of three lines (the type steps down, a part is cut with `…` and whole in its `title` and for assistive technology), a stack of one and of forty, `index` held to the stack.                                                                                                                                                                                                      |
| AC-06 | pass    | `clip.mjs`: 0 cut texts in 20 cases an engine. `deck.mjs --only pair`, three engines: `big-stat` counts once, when its tile is panned into view and not before; the arrows of `photo-stack` change the photo and do not move the tile, the arrows of the grip move the tile and keep the photo; the parts are inside the tiles and the grip corner is free. `captures/us5.2/tile-*`.                          |

Common criteria:

| W   | Evidence                                                                                                                                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-1 | `bigStat.ts`, `photoStack.ts`, their tests, two rows in `content/widgetSet.ts` (family `editorial`, face Syne). `controls.ts`: `prevNext` takes a `count` that changes, its marks and a button class; its defaults are as before.                           |
| W-2 | Tests for each attribute and a change without a reload; the custom properties of the rows are read by the style.                                                                                                                                            |
| W-3 | Empty and missing values, markup as text, a long sentence, `fetch` that fails the test, nothing drawn out of view and the right number back in view, frames and observer stopped on removal (each of the two cleanup lines removed in turn fails the test). |
| W-4 | `board-vs-widget-*.png`; `clip.mjs` above; `contrast.mjs` 114 measures an engine, 0 under the limit; no board colour is relaxed. Right-to-left page: seen in three engines, see below.                                                                      |

## The two on their tiles (AC-06, V08)

- Both hold at 260 by 360; the wider tile of Q19 (b) is not proposed.
- Under a 300 px box the two buttons of `photo-stack` are 44 by 44, so that the title stays beside them.
- All three engines report the intersection when a stage is panned (the point spec risk 33 left unverified).

## Pixel compare with the board

`compareBoard.mjs big-stat photo-stack photo-stack-stepped`, `big-stat` at its final number, `photo-stack` at rest and after one step. Pixels that differ by more than 8 of 255:

| Card                  | Chromium | Firefox | WebKit |
| --------------------- | -------- | ------- | ------ |
| `big-stat`            | 0        | 0       | 0      |
| `photo-stack` at rest | 1890     | 0       | 0      |
| `photo-stack` stepped | 1781     | 0       | 0      |

The Chromium pixels are in the edges of the rotated photos (a rotated layer is smoothed differently). The rest of the differences are one step of 255.

## Right-to-left pages

Seen on a Hebrew page: the number with a Latin unit keeps its order (`dir="auto"` on it, so a Hebrew unit goes to the left of the number), "1 / 3" does not turn round (direction marks in the one run of text), and left stays left: the stack and its two buttons are not mirrored.

## Decisions taken by the session

- The default of a `before`, `unit`, `after`, `note` or `cta` is empty; without a number the template "[Before] [Number] [After]" shows (B04).
- The number is written as given, with no grouping of thousands, as the board writes "6226km".
- The count eases out, starts when half of the widget is in the window, stops out of it and goes on by its start time.
- A long sentence is set smaller in two steps (over 30 and over 60 letters around the number).
- `photo-stack` has a word attribute the specification's list has not: `label` "Photo stack", the name of the group of buttons.

## Departures from the board

- The type and the stack scale down with a box narrower than the board's card.
- A long sentence is set smaller and cut, the narrow buttons are 44 px square.
- The focus ring (2 px, the ink); the board draws none. No grain (E14).
- Reduced motion: no count and no transition.
- The number has digits of one width while it counts and the board's own at its end, so the unit moves once then: by some 3 px for "6226km", by much more for a number of narrow digits such as 1111.

## Not verified

- A tall `big-stat` inside a scroll box or a cross-origin frame much lower than itself may never count and shows 0: it asks for half of itself, or half of the window it is in.
- A screen reader.
- Touch on a real device.
- A change of the `alt` or `data-title` of a picture already in the slot shows at the next step or slot change, not at once.
- A picture that is not an `img` (a `figure`, a `video`) is placed by the same rule; only `img`, `div`, `a` and `figure` were tried.

## Review and fixes

`sdd-reviewer` (Opus 5.6) on `cedbd1cc`: 0 critical, 5 important, 5 minor; all accepted.

1. Nothing set `data-counting`, so the digits changed their width while they counted and this record said they did not. It is set while the count is unfinished; `deck.mjs` compares the widths.
2. A widget more than about twice as tall as the window never counted. It now also starts when the part in the window fills half of it.
3. The three colour fields were made anew at each step, so they jumped. They stay the same elements.
4. The check of no movement under reduced motion could not fail. It now reads the frames after the step, with pictures of the page on one variant, and asks for movement without reduced motion.
5. A focused picture that left the three seen dropped the focus and the arrows stopped. The picture on top, or else the next button, takes it; `controls.mjs` failed without the fix.
6. The marks stayed on the page's pictures after removal. They are taken off, and the attribute is `data-photo-place`.
7. Alt, Ctrl and Meta with an arrow are left to the browser, in the stack and in `prevNext`.
8. A negative number beside a right-to-left unit showed its minus at the wrong side. The number reads from the left.
9. The template test could not tell whether an observer was made. It now can.
10. The outputs were partly made on Node 26. All were made again on Node 22.21.1.

Second review of the fixes (on `6f6dce25`): 0 critical, 0 important, 5 minor.

11. A focus on something inside a picture was missed. Accepted: the picture that contains it counts.
12. The number in a scroll box much lower than the widget does not count. Not changed, listed under "Not verified".
13. The check of the digit widths passed when it read none. Accepted: it now fails.
14. This record named the old attribute. Accepted.
15. The unit moves once at the end of the count. Kept, since the board is matched at rest; listed under the departures.

## Checks

Node 22.21.1 on the final code: `npm run lint`, `npm run typecheck` and `npm test` pass, coverage 100%; `format:check` names only the untracked `.claude/launch.json`. `npm run build && npm run llm` (`llm/` unchanged), `npm run build:all && npm run test:llm` pass. `npm test` failed once in `packages/playground` ("shows the link in a field to copy by hand", a test this story does not touch) and passed on the next runs.

The branch was then rebased onto `main` at `ed5c52e2` (the dev tools epic, no file of this story but `docs/decisions.md`); the gate and `test:llm` were run again and pass. The five findings of the second review were fixed after it and have no third review.
