# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel: `docs/handoff-claude-plugin.md` (#283), `docs/handoff-playground.md` (#288), `docs/handoff-dev-overlay.md` (#289).

State: epic #240 "the deck", F4. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage (D185 to D191 in `docs/decisions.md`). Wireframes and records are in `docs/sessions/19122026-WidgetSet/`.

Next:

1. US6.1 AC-12 measures the cost of the stage with the widgets (D200, D201).
2. All cards of US2.1 to US2.9 match their cards on `canvas/Main.dc.html` 1:1 (owner, 2026-12-22, "Совсем 1:1": contrast too, a failing board colour relaxes `contrast.mjs` for that pair, recorded; D223, D226, D229, D232, D235, D236, D241, D248). P2 and P3 (D250, D251) are done; next is P4, US4.1. Before each story compare `canvas/Main.dc.html` with `project/Main.dc.html` of the design artifact (slug `23ace2d2-a8c0-4ad1-9490-c09414713510`). Method: `build/compareBoard.mjs <card>`; edge-to-edge parts are divs of the widget, not the shell caption (D226).
3. P4, P5, US6.1, US7.1 follow; one at a time (all touch `content/widgetSet.ts`).

Each story: a branch from `main`, one PR (title only), Node 22 gate, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, holds no control; drawing from the board may stand there (D223, D232).
- D192 to D204: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it (a single lowercase word in a string literal fails the word scan); sample data lives in a `sampleData` literal; a widget that may not import `net.ts` takes `sharedWords` from `hostData.ts`.
- PL6 and D225 (#285): US6.2 names the faces `https://embed.ecmact.dev/fonts/<file>` in `site.css`.
- The board has no "STAR IT" and no convert button (only the older `Float.dc.html` has "STAR IT"); none is built (D226). The owner decides if he wants one.
- A second press of `copyAction` is silent to a screen reader; the browser's `copy` can reach `codeSheet` listeners (not checked).
- `qr-share`: the owner scans it with an iOS and an Android phone before US6.2 (US3.2 AC-07).
- The fixture photograph has no confirmed licence (owner, before US4.1). He confirms first captures (V07).
- `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2.
- #285 is deployed (D225): five Workers from `main`; read it before US6.1, US6.2, US7.1, US8.2 (PL34).
- US6.2 gives the gallery `audio-clip` `src={galleryClip()}` (D236); session scripts that play it are silent.
- Not verified: the stage thresholds 760 and 480 by eye, the cost with widgets, touch outside Chromium.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release and every tag stay the owner's word. Elsewhere: #172, #173, #231, #233-#236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I take US4.1.
