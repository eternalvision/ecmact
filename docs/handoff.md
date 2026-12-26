# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel: `docs/handoff-{claude-plugin,playground,dev-overlay}.md` (#283, #288, #289).

State: epic #240 "the deck", F4. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. A deck page is one floating stage (D185-D191). Records are in `docs/sessions/19122026-WidgetSet/`.

Next:

1. US6.1 AC-12 measures the cost of the stage with the widgets (D200, D201).
2. Cards match `canvas/Main.dc.html` 1:1 (owner, 2026-12-22, "Совсем 1:1": contrast too, a failing board colour relaxes `contrast.mjs` for that pair, recorded; D223, D226, D229, D232, D235, D236, D241, D248). P2, P3, US4.1 (D252) and US4.2 (D253) are done; next is US4.3 (`toast-stack`, `reader-controls`). Before each story compare `canvas/Main.dc.html` with `project/Main.dc.html` of the design artifact (slug `23ace2d2-a8c0-4ad1-9490-c09414713510`). Method: `build/compareBoard.mjs <card>`; edge-to-edge parts are divs of the widget, not the shell caption (D226).
3. P4, P5, US6.1, US7.1 follow; one at a time (all touch `content/widgetSet.ts`).

Each story: branch from `main`, PR (title only), Node 22 gate, `sdd-reviewer`, merge on green CI (D159).

Carry over:

- Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, holds no control; drawing from the board may stand there (D223, D232).
- D192 to D204: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it (a single lowercase word in a string literal fails the word scan); sample data lives in a `sampleData` literal; a widget that may not import `net.ts` takes `sharedWords` from `hostData.ts`.
- PL6, D225 (#285): US6.2 names the faces `https://embed.ecmact.dev/fonts/<file>` in `site.css`.
- No "STAR IT" or convert button: the board has none (D226).
- `copyAction`: a second press is silent to a screen reader; `copy` may reach `codeSheet` listeners (unchecked).
- `qr-share`: the owner scans it with two phones (iOS, Android) before US6.2 (AC-07); US6.1 quotes `longestAddress` in the reference.
- The owner confirms first captures (V07).
- US4.3, US6.2 set `clear` on the gallery's liquid tiles (D252).
- US4.3: a `.c-*` control loses the `.gbtn` focus ring to `controlsCss`; outweigh it as `askDock.ts` does.
- US6.2: the tile of `ask-dock` gives the inset (the widget has none) and draws no notch or label of the board.
- `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2.
- #285 is deployed (D225): five Workers from `main`; read it before US6.1, US6.2, US7.1, US8.2 (PL34).
- US6.2 gives the gallery `audio-clip` `src={galleryClip()}` (D236).
- Unverified: stage thresholds 760/480 by eye, cost with widgets, touch outside Chromium.

Open: Q15 postponed (D158); Q16 on a breach in US6.2. Releases and tags need the owner. Elsewhere: #172, #173, #231, #233-#236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I take US4.3.
