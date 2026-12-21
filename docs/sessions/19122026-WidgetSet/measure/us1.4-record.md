# US1.4 record: the floating stage (2026-12-21)

Model: Sonnet 5.5; review: Opus 5.5 (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/312-floating-stage`.

The story merges only after the owner's look at the captures and the recording (D189).

## For the owner

1. **A task over 50 ms (AC-14).** In Chromium with the processor slowed four times, the script task that builds the
   stage and makes its first layout takes 76 ms in the recorded run (68 ms in the run before it, 54 to 65 ms in six single runs of the same page).
   The pan, the zoom, the drag and the column have no task over 50 ms. A page with the same 28 names and no stage has
   a first task of 37 to 61 ms, so most of the time is the first layout. AC-14 sends this to the owner with the
   options of Q21. Recommendation: keep Q21 (all widgets mounted) and measure again with the widgets in US6.1; the
   fallback of Q21 (mount on approach) does not shorten this task, which holds plain boxes only.
2. **960 by 470, a window lower than the least stage.** The limit of the pan (J02, 160 px) does not let a card of
   the left column out from under the hero panel, so its focused field and buttons lie under that panel (J06). AC-04
   asks the walk at 1440 by 900 and 1280 by 600, where it passes. The grip and "Tidy up" still take a card out.
   Options: accept it (recommended: the window is below the least stage and the list holds every card); let the
   focus pan go past the limit (changes J02 and J15); hide the hero panel in such a window.

## Departures from the prototype, to look at in the captures

- No name under a card (D186); the grip in a token of the paper over the corner of the card (D191); "Hold still" is
  the first button (J08); least height 480 (Q30); no zoom by Control with the wheel (D187); column below 760 px (Q23).
- The orbs of a liquid tile are in the tones of the paper set. The opacity of a grip is computed per ground (0.55,
  raised in steps of 0.05 until 3:1).
- The dot grid is a background of the stage. The held mark of the minimap is `--paper-muted`: the paper set has no
  accent token (J11 says "the accent").
- A press does not pan for the focus it gives. The wheel over a region that scrolls stays with the region.
- A label counts as a control. At 1440 by 900 the bob can reach about 2 px into the hero panel at its corner.
- The dots of the grip are drawn in SVG: the braille character has no face in the fonts of the page.

## Acceptance criteria

Evidence: `stage.test.ts`, `stageMath.test.ts` (100% statements, branches, functions, lines of both sources),
`measure/stage.json`, `controls-stage.json`, `contrast-stage.json`, `captures/us1.4/`.

| AC    | Verified by                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `stageMath.test.ts` for 5, 8, 12, 17, 28. `deck.mjs` layout, three engines: stage 824; 28 boxes, least gap 44.8 at rest and 58.9 risen (computed 45); 17 with switches 8.8 and 16.6 (computed 14). No pair meets. The pair with switches is closer than computed.                                                                                                                                                                                                   |
| AC-02 | Unit for limits and steps; `deck.mjs` pan: limit, page scroll from the limit, Control wheel not cancelled, dot grid scales.                                                                                                                                                                                                                                                                                                                                         |
| AC-03 | Unit: mouse, pen, touch, controls, grip, held state, order of nodes. `deck.mjs` press, three engines; a pen through the protocol of Chromium; a touch in Chromium.                                                                                                                                                                                                                                                                                                  |
| AC-04 | `deck.mjs` walk, three engines, 100% and 120%, 1440 by 900 and 1280 by 600: 32 stops, the toolbar first, then slot by slot, the link after the stage; Shift+Tab leaves; no scroll position changes; half scrolled brings the top to 76; Page Down and Space scroll. PL27: the pan from `focusin`, and `scrollTop`/`scrollLeft` of the stage set back on `scroll`; every shadow root on the path is listened to, because a move inside one does not reach the stage. |
| AC-05 | Unit and `deck.mjs` sizes, keys: order of the toolbar, `aria-pressed` and the pause of the site, Tidy, Replay, chip, minimap press. Held mark: see the departures.                                                                                                                                                                                                                                                                                                  |
| AC-06 | Wave of 28 ends at 2565 ms. At rest only `deck-bob` and `deck-floor`, transform and opacity. Each state that stops the bob: unit and `deck.mjs` motion. The bob stops within 0.02 px. A pointer resting 10 s on each edge meets one slot.                                                                                                                                                                                                                           |
| AC-07 | `deck.mjs` column at 759, 640, 390, 360, 320 and 1024 coarse, three engines: one column in order, 36 px gap, ±3 degrees, column text, chip first, no grip, toolbar or minimap, no sideways scroll, a card rises once. A touch scrolls the page: Chromium only. 760 px of **stage** width is kept: with scrollbars that take room, a window of 760 gives the column.                                                                                                 |
| AC-08 | `deck.mjs` tiles: 260 by 360, no animation, tag left of the grip; a widget in a tile moves with it in a drag; its list lies in front at home and at an edge. Orbs and grain: the CSS scan of the unit tests.                                                                                                                                                                                                                                                        |
| AC-09 | `deck.mjs` motion, reduced: 0 animations, 0 transitions, "Hold still" and "Replay" not shown.                                                                                                                                                                                                                                                                                                                                                                       |
| AC-10 | `controls.mjs --target stage`: 0 problems (44 by 44, focus marks, the grip corner within 1 px with nothing under it, every fixture control by keyboard). `contrast.mjs --target stage`: 0 under the limit. Unit for the token of the grip.                                                                                                                                                                                                                          |
| AC-11 | Unit for every ending of J14, and a widget that captures the pointer itself (a mouse; for a finger or a pen the target is captured by the browser, so only an ancestor's capture is seen). `deck.mjs`: a drag out of the window and back; touch on paper, card and scrolling region, Chromium only.                                                                                                                                                                 |
| AC-12 | `deck.mjs` late: boxes 260 by 360 with the tag name, bob and drag, defined after 6 s plus the steps before, no shift. The elements are defined by the script, not by a timer of exactly 10 s.                                                                                                                                                                                                                                                                       |
| AC-13 | `deck.mjs` sizes, three engines: heights 824, 581, 524, 480; no panel over another; 960 by 470: chip and "Hold still" in the window, the wheel scrolls, a card under the hero panel taken out by grip and "Tidy up"; a typed value survives the change to the column and back. 480 px is kept. No storage call besides `lib/motion.ts`.                                                                                                                             |
| AC-14 | `deck.mjs` trace, Chromium: longest task 76 ms at the entrance (see "For the owner"), 0 tasks over 50 ms in pan, zoom, drag and column; missed frames 0, 0.005, 0, 0 and 0.001. Gzip: `stageMath.ts` 2434, `stage.ts` with what it imports 11321, `deck.css` 2614. 28 plain boxes; the set has no cards yet.                                                                                                                                                        |
| AC-15 | No file outside the two sources and their tests imports them; no entry of the site imports `deck.css`; structure check and coverage pass.                                                                                                                                                                                                                                                                                                                           |
| AC-16 | Open: the owner's look. `captures/us1.4/`: `stage-1440.png`, `stage-card-held-1440.png`, `column-390.png`, `stage-reduced-motion-1440.png`, `tab-walk-01..10.png`, `tile-liquid.png`, `tile-editorial.png`, `stage-entrance-and-bob.webm`.                                                                                                                                                                                                                          |

## Found and fixed

- A move of the focus inside a shadow root never reached the stage: no pan, and the page scrolled.
- The pan did not count the bob, and took the strip of the stage below the window for free.
- A press of the secondary button could stay; another pointer could end a press.
- A finger could not pick a card up once the capture of a widget was respected: its target is captured by itself.
- The grip was under 3:1 on grounds of middle lightness.
- The braille character of the grip held the first layout up (a task of 117 ms and more).

## Not verified

- The fixes made after the review were not reviewed again.
- Touch in Firefox and WebKit (no emulation); no real device; no screen reader.
- The cost with widgets (US6.1); the thresholds 760 and 480 by the owner's eye.
