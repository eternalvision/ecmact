# Handoff: the widget set, version 1.2 approved (2026-12-21)

Parallel: `docs/handoff-claude-plugin.md` (#283), `docs/handoff-playground.md` (#288).

State: epic #240 "the deck", F4 running. The owner approved spec 1.2 and plan 1.2 on 21 December 2026: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Each deck page is one floating stage (D185 to D191 in `docs/decisions.md`). Wireframes, the prototype and the records `measure/us*-record.md` are in `docs/sessions/19122026-WidgetSet/`.

Next:

1. US1.4 (the stage) is merged (D200, D201); US6.1 AC-12 measures its cost with the widgets.
2. US2.1 to US2.4 are merged, and fixed to the board in separate PRs (US2.1: D223; D202 to D216): later widgets reuse `sharedWords`, `sampleData` and the `.clamp` of `card.ts`; `net.ts` holds the origins (PL18); the services loop of `widgets.test.ts` is narrowed (US6.2); `clip.mjs` checks the overlaps of every card; `press.mjs` pans by the grip; the tags are `waitlist-card`, `poll-card` and, for US2.6, `testimonial-card` (a custom element name needs a hyphen).
3. US2.5 (#254, `otp-input`) is merged (D217).
4. Board rule (owner, 2026-12-22, "Совсем 1:1"): every card equals its board card, contrast too; a failing board colour relaxes `contrast.mjs` for that pair, recorded. `compareBoard.mjs <card>` captures board vs widget; `clip.mjs` also runs after interactions. `uptime-bar` also reads Statuspage `incidents.json` (D223).
5. US2.6 to US2.9, US2.7, P4, P5, US6.1, US7.1 follow; one at a time (all touch `content/widgetSet.ts`).

Each story: own branch from `main`, one PR (title only), Node 22 gate, `sdd-reviewer`, merge when CI is green (D159).

Carry over:

- Nothing stands under a card (D186). The grip corner, the top right 44 by 44 px of a card, stays free in every widget (plan, section 2).
- D192 to D204: a widget keeps its default words in `wordDefaults` and passes `wordAttributes` of it; sample data lives in a `sampleData` literal (the scan skips it); a widget that may not import `net.ts` takes `sharedWords` from `hostData.ts`.
- PL6: US6.2 declares the faces of the deck pages in `site.css` with `url('../embed/fonts/<file>')`. D225 (#285): that address no longer exists on `ecmact.dev`; name `https://embed.ecmact.dev/fonts/<file>` instead.
- The fixture photograph has no confirmed licence (owner, before US4.1). The owner confirms first captures by eye (V07).
- `/widgets` of today asks four font addresses twice; the new set must not. `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave in US6.2.
- #285 is deployed (D225, 2026-12-23): `ecmact.dev` and `starter.`, `widget.`, `embed.`, `hosts.` run as five Workers from `main`; GitHub Pages is off. Read it before US6.1, US6.2, US7.1, US8.2 (PL34). The ruleset requires the five `worker (<name>)` jobs; `www.ecmact.dev` redirects to the apex (301, path kept).
- Not verified: the stage thresholds 760 and 480 by eye, the cost with widgets, touch outside Chromium.

Open: Q15 postponed (D158); Q16 only if a limit is breached in US6.2. The `create-ecmact` release before #272 and every tag stay the owner's word. Open elsewhere: #172, #173, #231, #233 to #236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on the next story of P2.
