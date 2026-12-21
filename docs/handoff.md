# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel topics: the Claude Code plugin (#283), `docs/handoff-claude-plugin.md`; the playground (#288), `docs/handoff-playground.md`.

State: epic #240 "the deck", F4 running. The owner approved spec 1.2 and plan 1.2 on 21 December 2026: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage and the fans go (D185 to D191 in `docs/decisions.md`). Wireframes W23 to W29: `docs/sessions/19122026-WidgetSet/wireframes-stage.html`; the prototype: `canvas/Float.dc.html`, `FloatPhone.dc.html`. Merged: #243 to #248 (US0.1 to US1.2); their records are `measure/us*-record.md` of that folder.

Next:

1. F3 of 1.2 is done (2026-12-21): US1.4 is #312, branch `feature/312-floating-stage`; twelve issues rewritten, "blocked by #312" on #256, #261, #264, #266, #269 and #273; the body of #240 updated.
2. #249 (US1.3, unchanged) can start now.
3. #312 (US1.4, the stage) after #248, which is merged. Its merge waits for the owner's look at the first capture and recording (D189). US2.7, P4, P5, US6.1 and US7.1 wait for it.

Each story: own branch from `main`, one PR with a title only, gate on Node 22, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- US1.4 removes `ui/fan.ts` and the name link of the slot; `card.ts` stays. Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, stays free in every widget (plan, section 2).
- D183: the slider is a native range input. D184: the speech pass (VoiceOver, NVDA, TalkBack) on the twelve patterns is US9.1 AC-07.
- PL6: US6.2 declares the faces of the deck pages in `site.css` with `url('../embed/fonts/<file>')`.
- The fixture photograph has no confirmed licence (the owner, before US4.1). The boards are partial, so the owner confirms first captures by eye (V07).
- `/widgets` of today asks four font addresses twice; the new set must not. `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2. `baseCss` of `kit.ts` does not reset inherited text for the older widgets.
- #285 may move the site to `ecmact.dev` first: read its state before US6.1, US6.2, US7.1 and US8.2 (PL34).
- Not verified in 1.2: the gaps of the stage layout are computed, the thresholds 760 and 480 and the cost of a stage are not measured; the fixes after the review of 1.2 were not read again by `sdd-reviewer`.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release before #272 and every tag stay the owner's word. The 3.2 line (#172, #173, #231) and the redesign follow-ups #233 to #236 are open; #172 and #270 both change `template/base/src/app.ts`.

Models: version 1.2 on Fable 5.2; stories on Sonnet 5.5, reviews on Opus 5.5.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on #249 (US1.3).
