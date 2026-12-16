# Handoff: ECMact 3.2 tasks and PDF widgets F4 (2026-12-09)

State: two lines of work. (1) F3 of 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` (version 1.1) is approved by the owner on 2026-12-09 (D88). The plan `docs/plans/2026-12-05-3-2-plan.md` (version 1.1, reviewed by `sdd-reviewer` on Opus 5.5, twenty-two findings taken in) is approved by the owner on 2026-12-09 (D89). Both came with PR #118. The issues of section 7 of the plan are proposed and not created; no code of 3.2 exists. (2) PDF widgets (D85, D90, D92): the specification and the plan are approved, F3 is done: milestone "PDF widgets 0.1", issues #146-#161. The patch 3.1.2 is merged on `main` (D87: #133, #121, #116, #125; `ecmact` 3.1.2, `create-ecmact` 0.5.1); the tags `v3.1.2` and `create-ecmact-v0.5.1` are not created and wait for the owner's word.

Done: the 3.2 plan with twelve stories in five phases (the twelfth, the history modes `hash` and `memory`, was added to the specification as US9 and to the plan as US2.4 by D91). Its decisions are PL1-PL16.

Next step, for the owner: say "create" for the milestone "ECMact 3.2" and the twelve issues of section 7 of the plan (F3); their numbers are then written back into the plan. Implementation (F4) starts in a new session on Sonnet with US1.1, never in the session that wrote the plan.

PDF widgets next: F4 in a new session per story on Sonnet (`sdd-implementer`), starting with #146 (three probes; a contradiction returns to the owner), then #147. The main line is sequential; #153 and #157 may run beside it; #149 and #157 are reviewed on their own. Read `docs/plans/2026-12-09-pdf-widgets-plan.md` sections 1-4 first. Not verified: section 4 of the plan, 2.6 of the specification. Exception recorded: the plan was written in the session of the specification, as the rule allows.

Open questions: none in the plans.

Found, outside the task (not done; each becomes an issue or is dropped by the owner):

- A `resource` or an `effect` created inside a view does not belong to the rendered route (`src/router/router.ts:463-469`, `src/data/resource.ts:107`). Route data of 3.2 does not have the defect; views that make their own resource keep it.
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Open: #117; #116, #121, #125 and #133 are fixed on `main` but not closed. For the owner after 3.1.2 (D87): the tags and the release notes; the required context `template-result` in the ruleset. Issues to propose, none created: a `javascript:` URL on a page whose `location.origin` is `"null"` (D87(1)); three computed bugs after an exception (D87(2)); the Trusted Types sinks (D83(3), not verified); `engines` of the starter for Node 22.12 (D87(4)). Waiting: ecmact-ui (D77), the `em-spotify-widget` migration (D65).

Risks: section 4 of the 3.2 plan describes `main` at `50184cf`; 3.1.2 has since changed `src/signals/signals.ts`, `src/core/element.ts` and `packages/create-ecmact`, so check the plan's facts and sizes against `main` before US1.1. The size budgets are estimates; four stories start with a spike. The working copy is shared by several chats: never reset or stash over others' changes. `create-ecmact` 0.6.0 is tagged only after 3.2.0 is on npm. CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D92 (full text in `docs/decisions.md`).

Materials: the specifications, the plans, `docs/sessions/05122026-Release32/`, `docs/sessions/09122026-PdfWidgets/`; the writing rules of the guides in `CONTRIBUTING.md`, "Writing the documentation".

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-05-3-2-plan.md. I work on US1.1.
