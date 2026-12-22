# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel: `docs/handoff-claude-plugin.md` (#283), `docs/handoff-playground.md` (#288).

State: epic #240 "the deck", F4 running. The owner approved spec 1.2 and plan 1.2 on 21 December 2026: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage and the fans go (D185 to D191 in `docs/decisions.md`). Wireframes W23 to W29 and the prototype are in `docs/sessions/19122026-WidgetSet/`. US0.1 to US1.4 are built; their records are `measure/us*-record.md` of that folder.

Next:

1. US1.4 (the stage) is merged (D200, D201). US6.1 AC-12 measures its cost again with the widgets (D200: 76 ms against 50).
2. US2.1 and US2.2 are merged (D202 to D206, D209): later widgets reuse `sharedWords`, `sampleData` and the `.clamp` of `card.ts`; `net.ts` holds the origins (PL18); the services loop of `widgets.test.ts` is narrowed until US6.2.
3. US2.3 (#252) is merged (D214): `clip.mjs` checks the overlaps of every card; `press.mjs` pans by the grip.
4. US2.4 (#253, `slot-picker`, `waitlist-card`, `poll-card`, `consent-card`): on `feature/253-slot-picker-waitlist-poll-consent`, record `measure/us2.4-record.md`, D216 (the tags `waitlist-card`, `poll-card` and, for US2.6, `testimonial-card`: a custom element name needs a hyphen).
5. US2.5 to US2.9, US2.7, P4, P5, US6.1, US7.1 follow; one at a time (all touch `content/widgetSet.ts`).

Each story: own branch from `main`, one PR (title only), Node 22 gate, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, stays free in every widget (plan, section 2).
- D192 to D204: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it; sample data lives in a `sampleData` literal (the scan skips it); a widget that may not import `net.ts` takes `sharedWords` from `hostData.ts`.
- PL6: US6.2 declares the faces of the deck pages in `site.css` with `url('../embed/fonts/<file>')`.
- The fixture photograph has no confirmed licence (owner, before US4.1). The owner confirms first captures by eye (V07).
- `/widgets` of today asks four font addresses twice; the new set must not. `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2. `baseCss` of `kit.ts` does not reset inherited text for the older widgets.
- #285 may move the site to `ecmact.dev` first: read its state before US6.1, US6.2, US7.1 and US8.2 (PL34).
- Not verified: the stage thresholds 760 and 480 by eye, the cost with widgets, touch outside Chromium.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release before #272 and every tag stay the owner's word. Open elsewhere: #172, #173, #231, #233 to #236.

Models: stories on Sonnet 5.5, reviews on Opus 5.5.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on the first story of P2.
