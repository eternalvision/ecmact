# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel topics: the Claude Code plugin (#283), `docs/handoff-claude-plugin.md`; the playground (#288), `docs/handoff-playground.md`.

State: epic #240 "the deck", F4 running. The owner approved spec 1.2 and plan 1.2 on 21 December 2026: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage and the fans go (D185 to D191 in `docs/decisions.md`). Wireframes W23 to W29 and the prototype are in `docs/sessions/19122026-WidgetSet/`. Merged: #243 to #249 (US0.1 to US1.3); their records are `measure/us*-record.md` of that folder.

Next:

1. #312 (US1.4, the stage), branch `feature/312-floating-stage`. Its merge waits for the owner's look at the first capture and recording (D189). US2.7, P4, P5, US6.1 and US7.1 wait for it.
2. #249 (US1.3, pull request #316) is done: the words, the host data loader, the scans, the reading maths (D192). The widgets of P2 can start.

Each story: own branch from `main`, one PR with a title only, gate on Node 22, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- US1.4 removes `ui/fan.ts` and the name link of the slot; `card.ts` stays. Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, stays free in every widget (plan, section 2).
- D192, for the first widget stories: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it. Sample and template data has no record the word scan skips yet, and a widget that may not import `net.ts` has no path to `sample-text`, `unavailable-text` and `retry-label`: decide both in US2.1.
- For the owner: on a Russian page the English default words take the Russian plural rule (PL8), so "{n} vote|{n} votes" gives "21 vote". Ask before US2.x.
- D184: the speech pass on the twelve patterns is US9.1 AC-07.
- PL6: US6.2 declares the faces of the deck pages in `site.css` with `url('../embed/fonts/<file>')`.
- The fixture photograph has no confirmed licence (the owner, before US4.1). The boards are partial, so the owner confirms first captures by eye (V07).
- `/widgets` of today asks four font addresses twice; the new set must not. `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2. `baseCss` of `kit.ts` does not reset inherited text for the older widgets.
- #285 may move the site to `ecmact.dev` first: read its state before US6.1, US6.2, US7.1 and US8.2 (PL34).
- Not verified: the stage thresholds 760 and 480 and the cost of a stage; the fixes after the reviews of 1.2 and US1.3 were not reviewed again.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release before #272 and every tag stay the owner's word. The 3.2 line (#172, #173, #231) and the redesign follow-ups #233 to #236 are open; #172 and #270 both change `template/base/src/app.ts`.

Models: stories on Sonnet 5.5, reviews on Opus 5.5.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on #312 (US1.4).
