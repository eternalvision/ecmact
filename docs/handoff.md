# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel: `docs/handoff-claude-plugin.md` (#283), `docs/handoff-playground.md` (#288).

State: epic #240 "the deck", F4 running. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage (D185 to D191 in `docs/decisions.md`). Wireframes, the prototype and the records `measure/us*-record.md` are in `docs/sessions/19122026-WidgetSet/`.

Next:

1. US1.4 (the stage) is merged (D200, D201); US6.1 AC-12 measures its cost with the widgets.
2. US2.1 to US2.5 are merged. Board rule (owner, 2026-12-22, "Совсем 1:1"): every card equals its card on `canvas/Main.dc.html`, contrast too (a failing board colour relaxes `contrast.mjs` for that pair, recorded). Fixed so far: US2.1 (D223), US2.2 (D226, #251). Still to fix, one story per PR: US2.3 (`team-clock`, `price-toggle`), US2.4 (`slot-picker`, `waitlist-card`, `poll-card`, `consent-card`), then `otp-input` (its stage shadow). Method: `build/compareBoard.mjs <card>` captures board vs widget (add the card to its table); a footer band or any element that must reach the edges is a div of the widget, not the shell caption (raised spacing, D226); `clip.mjs` also runs after interactions.
3. US2.6 to US2.9, US2.7, P4, P5, US6.1, US7.1 follow; one at a time (all touch `content/widgetSet.ts`).

Each story: own branch from `main`, one PR (title only), Node 22 gate, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, stays free in every widget.
- D192 to D204: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it (a single lowercase word in a string literal fails the word scan); sample data lives in a `sampleData` literal; a widget that may not import `net.ts` takes `sharedWords` from `hostData.ts`.
- PL6 and D225 (#285): US6.2 names the faces `https://embed.ecmact.dev/fonts/<file>` in `site.css`.
- The board has no "STAR IT" and no convert button (only the older `Float.dc.html` has "STAR IT"); none is built (D226). The owner decides if he wants one.
- The fixture photograph has no confirmed licence (owner, before US4.1). The owner confirms first captures by eye (V07).
- `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2.
- #285 is deployed (D225, 2026-12-23): `ecmact.dev` and `starter.`, `widget.`, `embed.`, `hosts.` run as five Workers from `main`; GitHub Pages is off. Read it before US6.1, US6.2, US7.1, US8.2 (PL34). The ruleset requires the five `worker (<name>)` jobs; `www.ecmact.dev` redirects to the apex (301, path kept).
- Not verified: the stage thresholds 760 and 480 by eye, the cost with widgets, touch outside Chromium.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release and every tag stay the owner's word. Open elsewhere: #172, #173, #231, #233 to #236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I fix the next card of P2 to its board card.
