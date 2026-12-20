# Handoff: the widget set is planned (2026-12-20)

State: F3 done for epic #240 "the deck". Spec 1.1 and plan 1.1 are approved by the owner (2026-12-20): `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. The design study (four boards: gallery, code page, mark, starter) is in `docs/sessions/19122026-WidgetSet/canvas/`, wireframes W05–W22 in `wireframes.html`. 31 stories exist as #243–#273 (milestone "Widget set", sub-issues of #240, 90 blocked-by links). The signal fan mark (#241, D130) is merged by #242.

Next: F4, story by story, each in its own branch `feature/<n>-<slug>` from `main` (the plan's section 7 names them), one PR each. Start with #243 (US0.1: the decisions D131–D156 plus the owner's answers into `docs/decisions.md`, final numbers), #244 (US0.2) and #246 (US0.4); #245 follows #244. Sessions merge story PRs themselves once CI is green and the review is done, the flip #267 included (owner, 2026-12-20, in AGENTS.md).

Open questions: Q15 (browser checks in the gate) is postponed by the owner; Q16 applies only if a size limit is breached where it binds (US6.2). The `create-ecmact` release before #272 and every tag stay the owner's word.

Earlier lines still open: the 3.2 line (#172, #173, #231; `docs/handoff-3-2-and-pdf-widgets.md`), the redesign follow-ups #233–#236, releases #174/#175. #172 rewrites `template/base/src/app.ts`, which #270 also changes.

Found, outside the task: `docs/sessions/17122026-SiteRedesign/build/fonts-check.mjs:265` and `build/hero.mjs:878` hold unused variables (two lint warnings); an untracked `.claude/launch.json` fails `format:check` locally.

Decisions (do not reopen): D129, D130, and the owner's answers Q1–Q14, Q16 overlap, Q17 and merges in the plan's section 1 (full text in `docs/decisions.md` after #243).

Models: spec and plan on Fable 5.2, reviews on Opus 5.5, issues and stories on Sonnet 5.5, this session on Opus 5.5.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I work on #243 (US0.1), then #244 and #246.
