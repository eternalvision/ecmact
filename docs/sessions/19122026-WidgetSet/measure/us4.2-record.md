# US4.2 record: the search dock `ask-dock` (2026-12-26)

Model: Sonnet 5.6 (implementation). Review: `sdd-reviewer`, after the story. Node 22.21.1, darwin arm64, Playwright Chromium, Firefox and WebKit, headless. Branch `feature/262-ask-dock`, from `main` through `ce1475a8` and the fixups of the review.

Scripts in `build/`, outputs in `measure/` (`controls-dock.json`, `glass-dock.json`, `glass-board.json`, `clip-set-ask-dock.json`, `stage-dock.json`, `requests-dock.json`, `contrast-set-ask-dock.json`), captures in `captures/us4.2/` (the tile captures of Chromium only). The fixture index is `build/fixtures/ask-index.json` (30 invented entries, three scopes).

## Acceptance criteria

| AC    | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | pass    | `askDock.test.ts` "draws the field, the chips, the clear button, the line and the picker"; `controls.mjs --target dock` in three engines, 0 problems; pixel compare with the board (below).                                                                                                                                                                                                                                                                                                        |
| AC-02 | pass    | `search.test.ts` (title start first, scope and `max`, safe shape); `askDock.test.ts` "filters the chosen scope with no request", "keeps at most `max` results", "writes the query of a chip", "chooses by Down, Up and Enter, sends pick", "opens nothing for a cancelled pick or an unsafe address"; `requests.mjs --target dock`.                                                                                                                                                                |
| AC-03 | pass    | `askDock.test.ts` "chooses by Down, Up and Enter", "closes the list by Escape", "opens the picker by Enter, Space or Down and returns the focus"; `controls.mjs --target dock` (combobox and listbox roles, active descendant, announced count, focus return, tab order clear, chips, field, scope).                                                                                                                                                                                               |
| AC-04 | pass    | `askDock.test.ts` "promises nothing without `ask`" and "offers to ask with `ask`", both with `fetch` replaced and asserted not called; "asks nothing and counts nothing while the index is on its way"; `controls.mjs` ask and no ask; `requests.mjs --target dock` on both pages: the only request while used is a font of the widget.                                                                                                                                                            |
| AC-05 | pass    | `askDock.test.ts` "moves the focus into the field by the shortcut", "listens to no key of the page without `hotkey`"; `controls.mjs` on both platforms (hint `⌘K` and `Ctrl K`).                                                                                                                                                                                                                                                                                                                   |
| AC-06 | pass    | `askDock.test.ts` "keeps the field usable and says there is nothing to search", "asks src when near, and on a failure says so with a retry"; `search.test.ts` "finds nothing for an empty query, one space, and a query of two thousand characters", "reads nothing as another shape".                                                                                                                                                                                                             |
| AC-07 | pass    | `controls.mjs --target dock`, Chromium, Pixel 5, CPU 4x, 2000 entries, 5 characters, 3 runs: no task over 50 ms, key to frame at most 22 ms, exactly 3 results in an open list, 0 requests while typing. Two docks of one letter: the first drawn one answers; other letters answer their own; ignored while typing outside (`askDock.test.ts`). The query leaves only in event detail (`requests.mjs`).                                                                                           |
| AC-08 | pass    | `glass.mjs --only dock`, three engines, 11 grounds, dark, light and dark `clear`, states rest, results with an active option, scopes: 572 rows an engine, 0 under the limit (text 4.5:1, icons and focus mark 3:1), lowest 1.01 to 1.02 of its limit. With `clear` 230 (Chromium) and 216 (Firefox, WebKit) of 286 rows are under: the exception of D252.                                                                                                                                          |
| AC-09 | pass    | `deck.mjs --only dock`, three engines, 0 problems: results and scope list inside or over the tile and in front of the neighbours, at home and at two field edges; a press on clear, chip, field, result, list, picker or scope never picks the tile up, with motion and reduced; the grip is free at rest. `clip.mjs --target set --tags ask-dock` at 240, 260, 360: 0 cut texts in 27 cases an engine. Touch scroll in the results (Chromium only): the list scrolls, tile and field do not move. |

At 260 by 360 the dock holds: no control is clipped or unusable and no two-cell tile is proposed. To be seen in the first captures (V08):

- A placeholder longer than the field ends in an ellipsis: "Search the docs or ask anything" (with `ask`) needs 275 px and has 168; "Search the docs" (140 px) fits.
- The chips row lies over the lower half of the third result (the board's layout, owner's choice 2026-12-26), also in the narrow tile.
- The open results list reaches above the tile and covers the grip corner while it is open.
- With the longest values the scope list stays inside the tile: its right edge is 23 px within it.

## W-1 to W-4

| W   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-1 | `askDock.ts`, `search.ts`, their tests, the row in `content/widgetSet.ts` (family `liquid`); `widgetSet.test.ts` "reads the family from the source of every row".                                                                                                                                                                                                                                                                                                            |
| W-2 | `askDock.test.ts` "keeps the words of the page and follows a change of each", "takes its scopes from `scopes` and starts at `scope`, following both", "says the count without a scope when the index names none" (`count-all-text`); the custom properties `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-focus`, `--w-glass-tint`, `--w-glass-blur` each change the computed style (`controls.mjs --target dock`); the word scan of the suite.                      |
| W-3 | `askDock.test.ts` "reads at most eight chips, and another shape as none", "keeps markup of the index as text", "keeps at most twenty scopes and twenty results", "drops the listener of an open picker when it leaves" (also over an index from `src`), "asks nothing when it leaves before it was near", "aborts a request that runs when it leaves and keeps no timer", the shortcut test after `element.remove()`; `search.test.ts` "reads at most two thousand entries". |
| W-4 | captures `board-vs-widget-ask-dock*.png`, `tile-*.png`; `clip.mjs` above; roles, names and live regions in `askDock.test.ts` and `controls.mjs`; states are not shown by colour alone (the active option has a ring, the focus an outline). `contrast.mjs`: see below.                                                                                                                                                                                                       |

## `contrast.mjs`

`contrast.mjs --target set --tags ask-dock` (both tones, 360 and 240 px, rest, results, scopes): 128 measures an engine, 2 under. The hairline of the glass buttons (1.0 to 1.03, the board's colour) is relaxed to 1 for this widget (D223). The 2 left are the texts of the third result at 240 px, dark (1.09 and 1.32), which lies under the chips, as on the board (owner, 2026-12-26). The method composes computed colours and does not read the gradient and the blur of the glass; the measure of the glass is `glass.mjs` (pixels), with 0 under.

## Pixel compare with the board

`compareBoard.mjs`, pixels that differ by more than 8 of 920 by 460 at two per pixel, after the fixes below:

| Card             | Chromium | Firefox | WebKit |
| ---------------- | -------- | ------- | ------ |
| ask-dock (rest)  | 125      | 0       | 156    |
| ask-dock-results | 126      | 0       | 312    |
| ask-dock-scopes  | 122      | 0       | 156    |

WebKit differs in the `⌘` glyph.

## Departures from the board

- The cyan notch and the section label belong to the ground of the page, not to the widget.
- The widget has no outer margin; the page gives the inset.
- The chips paint over the lower half of the third result, as on the board (owner, 2026-12-26).
- Rows and options blur the page behind them by 12 px (owner, 2026-12-26: add it).
- The fallback of `glassFace` is `'Inter Tight', sans-serif`, so that the icons (◎ ◐ ▼) come from the same font as on the board.
- A long result title wraps with line height 1.
- Fixed in this session, with tests in `askDock.test.ts`, no pixel of the board compare changed: the field target grew from 24 to 44 px (C10); the hint of the active or hovered result takes the ink of the panel (it was 4.07 to 4.48:1); the focus mark of the field, list and picker is the 2 px accent again (a shared rule won over it with a dark green ring at 1.73:1); a long scope name wraps inside the dock; the field's outline has a radius of 8 px.

## The 2 px offset of US4.1

In Chromium and WebKit the text of the glass probe stood about 2 CSS px lower than on the board. The cause was not a missing `faced()`. The board side inherits `system-ui` from the page, while the probe panel took Inter Tight from `.glass`, so the line box differed (Chromium board span at y 112, probe at 113). `glass.mjs` now sets `font-family: system-ui` on the probe panel. With it `clear` against the board differs by 0 pixels on the stage and on white in all three engines (`glass-board.json`; US4.1 had about 10 000 in Chromium and WebKit).

## Not verified

- Real Safari and Firefox, and the blur on screen (the screenshots of Firefox and WebKit do not draw `backdrop-filter`).
- A real touch device; the touch scroll in Firefox and WebKit.
- A screen reader.

## Size (P01)

Built by `lib.mjs` `buildSession`, gzip level 9: the 23 widgets of the new set built so far 179.06 kB, 49.90 kB gzip (limit 80). `ask-dock` alone with the library: 60.06 kB, 15.55 kB gzip. The public bundle does not hold the new set until US6.2.

## Fixes of the review

Each has a test in `askDock.test.ts` or `search.test.ts`.

- Each shortcut letter has its own first dock, and a dock that is not drawn (`display: none`) is skipped.
- The picker is built once and takes its name and options as signals, so its page listener leaves with the widget also over `src`; it is hidden without scopes.
- A press in the field opens the results again, and the count is announced after a choice of scope.
- While the index loads, Enter asks nothing and no `search` is sent; it is sent when the index arrives under a query.
- An entry with no scope is found in every scope.
- A new index keeps the chosen scope while it names it; a change of `scope` takes the choice back.
- At most 20 scopes and 20 results.
- A failed address is announced once.
- Without scopes the line reads by the new word `count-all-text` ("{n} found").
- A keyboard-active result keeps 24 px from the lower edge of the list, clear of the chips.
- The arrow of the picker has a plain `content` before the one with an alternative text.

The board compare after these fixes is the one in the table above, unchanged.
