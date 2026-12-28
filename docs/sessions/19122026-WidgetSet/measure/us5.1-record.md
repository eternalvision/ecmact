# US5.1 record: the editorial rule and `scroll-badge` (2026-12-28)

Model: Sonnet 5.6 (implementation). Review: `sdd-reviewer` (Opus). Node 22, darwin arm64, Playwright Chromium, Firefox and WebKit, headless. Branch `feature/264-editorial-scroll-badge`, from `main` through `5bf298f5`.

Scripts in `build/`, outputs in `measure/` (`stage-editorial.json`, `contrast-set-scroll-badge.json`, `clip-set-scroll-badge.json`), captures in `captures/us5.1/`.

## Acceptance criteria

| AC    | Verdict | Evidence                                                                                                                                                                                                                                                                                                                  |
| ----- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | pass    | `editorial.ts`; `editorial.test.ts` (cream on near-black, `--w-bg`, capitals, weight 800, ghost button, note).                                                                                                                                                                                                            |
| AC-02 | pass    | `editorial.test.ts` "puts Forum after Italiana and Unbounded after Syne"; `block-russian-beside-us0.3.png`; `stage-editorial.json` `faces`: italiana, forum, syne and unbounded loaded in three engines.                                                                                                                  |
| AC-03 | pass    | `scrollBadge.test.ts` "is one link named by the words once…", "goes to an https address or a path…", "scrolls one window height down for %j".                                                                                                                                                                             |
| AC-04 | pass    | `deck.mjs --only editorial`, three engines: no running animation of the widget at rest, one under the pointer and one with the keyboard focus, none once the pointer left; `scrollBadge.test.ts` "turns with the scroll of the page…"; `board-vs-widget-scroll-badge-turned*.png` (500 px of scroll, 100 degrees).        |
| AC-05 | pass    | Reduced motion in `deck.mjs`: nothing runs under pointer or focus, `.turn` has no transform. `scrollBadge.test.ts` for `javascript:`, `http:`, `//host` and empty addresses.                                                                                                                                              |
| AC-06 | pass    | Ring of the arrow 3.27:1 on the widget's ground, 3.19 to 3.27:1 on the grain of a tile with `--w-bg: transparent` (`contrast.mjs`, `deck.mjs`, read under reduced motion). Two hundred characters are shortened with `…` and the name is whole (test and `tile-long-*`). Removal stops listeners and the observer (test). |
| AC-07 | pass    | `deck.mjs --only editorial` and `clip.mjs --target set --tags scroll-badge`: the badge is whole inside the 260 by 360 tile, below the tag, the grip corner is free, a press on the link does not pick the tile up; 0 cut texts in 20 cases an engine at 240 to 360 px. `tile-*.png`.                                      |

Common criteria:

| W   | Evidence                                                                                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W-1 | `editorial.ts`, `scrollBadge.ts`, their tests (100% coverage), one row in `content/widgetSet.ts` (family `editorial`, face Syne); the family test passes.                                                   |
| W-2 | Tests for `text`, `href`, `label` and a change without a reload; `stage-editorial.json` `properties`: `--w-bg`, `--w-fg`, `--w-font`, `--w-radius`, `--w-focus` change the computed style in three engines. |
| W-3 | Empty text and label, markup as text, two thousand characters, `fetch` that fails the test, nothing drawn out of view and the right angle back in view, listeners and observer stopped on removal.          |
| W-4 | `board-vs-widget-*.png`; `clip.mjs` above; `contrast.mjs` 36 measures an engine, 0 under. The accessible name is the words; no state is shown by colour.                                                    |

## The badge on its tile (AC-07, V08)

- It holds at 260 by 360; the wider tile of Q19 (b) is not proposed.
- On a stage the page does not scroll (risk 33): the visitor sees the ring turn under the pointer and with the keyboard focus (22 s a turn); with the scroll of the page it turns once the stage is left (0.2 degrees a pixel).
- `tile-own-*` shows the widget's own near-black ground, a band with round corners on the tile; `tile-clear-*` sets `--w-bg: transparent`, one ground with the grain of the tile. US6.2 chooses.

## Pixel compare with the board

`compareBoard.mjs scroll-badge scroll-badge-turned`, the badge with 24 px of ground without the grain of the board (the page draws the grain, E14). Firefox and WebKit: 0 pixels differ, at rest and turned. Chromium: 106 pixels over 8 at rest and 2603 turned, all in the edges of the glyphs (a rotated layer is smoothed differently).

## The ring text

The default words are written as the board writes them: `text · text ·`, which the path cuts in the second copy (“…SCROLL TO E”). The owner chose this on 2026-12-28 when shown it beside two whole copies (`ring-variants-*.png`, A). Other words are written whole, as many copies as fit, with the space between letters changed to close the ring; `textLength` was not used, since Firefox ignores it on a `textPath`.

## Decisions taken by the session

- The whole 124 px badge is the link, not only the 48 px circle of the board: hovering the words turns them, and it looks the same.
- The ring turns under `:focus-visible`, not under a focus left by a mouse click, so that it does not turn on with no pointer on it.
- Scroll turns it 0.2 degrees a pixel; the pointer and the focus turn it as the board does, 22 s a turn, and it stops where it is.
- The widget's own ground has the board's radius of 40 px and 24 px of padding (the board has no badge card of its own).

## Departures from the board

- No endless spin (D148, AC-04).
- The focus ring (2 px, the ink); the board draws none.
- The grain is not in the widget (E14).

## Not verified

- A screen reader.
- Touch on a real device.
- Words of joined characters (Hindi, Thai, combining marks, joined emoji) are written whole but may leave the ring part empty in Chromium and Firefox.
- Arabic and Hebrew words are drawn with a left-to-right base; how they read on the ring was not judged, and WebKit disjoins Arabic letters.

## Review and fixes

`sdd-reviewer` (Opus 5.6) on `466529ea`: 0 critical, 3 important, 5 minor; all accepted.

1. On a right-to-left page the ring was empty, the default words included: the SVG text inherited `rtl`. Now `direction: ltr`. This record said before that only the filling suffered; that was wrong.
2. `clip.mjs` passed an empty ring. It now measures the largest arc with no glyph (60 degrees at most) and, for other words than the default, checks that the last mark is drawn. Before the fix of 1 it failed on right to left in three engines. The arc is not asked under raised spacing: `.12em` replaces the board's 3.2px, and the default words stop short of the end with nothing lost.
3. A filled `.ed-button` lost its label on a transparent ground. The label takes the ground without its alpha; with a dark `--w-fg` on a transparent ground it is black, so such a page gives an opaque `--w-bg`.
4. The fitting counts the marks a reader sees, after runs of spaces are collapsed, and asks the engine how many places take the spacing.
5. `ringRatio` returns 0 for a ring that is not drawn, and a ratio that is not a number fails.
6. Each custom property is compared with its own value.
7. Tests for removal, a move and a change of `label`.
8. The ring turns under `:hover` only with `@media (hover: hover)`, so a tap leaves no turning behind.

Second review of the fixes: 2 important, both accepted.

9. Fix 4 made WebKit drop the end of Hindi and Thai words: it spaces joined characters on a path more often than in a plain text. Such words now count no fewer places than their code points. `clip.mjs` has Hindi and Thai cases, which failed in WebKit before this.
10. The removal test could not fail. It now reports the badge near before removing it and compares the listener added with the one removed.

## Checks

Node 22, on the final code: `npm run lint`, `npm run typecheck` and `npm test` pass; `format:check` names only the untracked `.claude/launch.json`. On `466529ea` also `npm run build && npm run llm` (`llm/` unchanged) and `npm run build:all && npm run test:llm`.
