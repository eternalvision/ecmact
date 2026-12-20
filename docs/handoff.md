# Handoff: the widget set, phase 0 (2026-12-20)

Parallel topic: the Claude Code plugin (#283), spec 1.1 waits for the owner; its state is in `docs/handoff-claude-plugin.md`.

State: epic #240 "the deck", F4 started. Spec 1.1 and plan 1.1 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Done and merged into `main`: #243 (the decisions D131 to D161 in `docs/decisions.md`, numbers final, no mapping table needed), #246 (US0.4: `content/widgetSet.ts`, `tests/widgetGuards.ts`, the guards pointed at every file of `src/widgets`), #245 (US0.3, PR 281: the fifteen fonts, 38 families in `widget-public/fonts/`, record `measure/fonts.json`, `node scripts/widget-fonts.mjs --manifest`, record `measure/us0.3-record.md`), #244 (US0.2: `docs/sessions/19122026-WidgetSet/{boards,build,measure}`, record `measure/us0.2-record.md`, with the exceptions below).

Next: #247 (US1.1) on (plan section 7 names the branches); #273, #264 and #247 were waiting for #245. Each story: own branch from `main`, one PR with a title only, gate on Node 22, `sdd-reviewer`, merge when CI is green.

From #245: the owner said yes to the list (Playfair Display italic added) and to the three captures (Q5 paper stage in dark, Q6 Playfair for the Russian headline, Q12 Forum and Unbounded). PL6 is settled: the faces of the deck pages are declared in `site.css` with a relative `url('../embed/fonts/<file>')`, because a build leaves an absolute `/embed/fonts/...` without the base path; US6.2 writes them and adds the test. The dev server answers any path ending in `embed/fonts/<file>` (an already running dev server needs a restart). Forum and Playfair Display also reserve their font names. The public script grew by 6.06 kB minified, 0.38 gzip, 0.23 brotli. The real fetch never triggered AC-06.

Open from #244: AC-06 and AC-09, the fixture photograph. None is committed because its licence is not confirmed; the owner must confirm one (plan section 6), then US4.1 adds `build/fixtures/photo.jpg` and its `.LICENSE.txt`. AC-07: the boards are partial, the runtime `support.js` of the study is missing, so bindings show as text; the owner confirms the first capture of every fan and scene by eye (V07).

Found, outside the task: on `/widgets` of today four font addresses are asked twice (`requests.mjs`, in the record): the new set must not repeat it. Guard exception: `legacyBackdrop` in `tests/widgetGuards.ts` lists four old files that draw `backdrop-filter` outside `@supports`; they leave in US6.2 and the list must go with them. `WidgetSetRow` also carries `background` and `face` (L03 needs them), which the list of AC-01 did not name. Two lint warnings in `docs/sessions/17122026-SiteRedesign/build` and an untracked `.claude/launch.json` (fails `format:check` locally) are older.

Open questions: Q15 stays postponed (D158); Q16 applies in US6.2 only if a limit is breached. The `create-ecmact` release before #272 and every tag stay the owner's word. The 3.2 line (#172, #173, #231) and the redesign follow-ups #233 to #236 are still open; #172 and #270 both change `template/base/src/app.ts`.

Models: reviews on Opus 5.5, this phase on Sonnet 5.5.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on #245 (US0.3) and the stories after it.
