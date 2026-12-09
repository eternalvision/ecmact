# Handoff: ECMact 3.2, tasks (2026-12-09)

State: F3 of 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` (version 1.1) is approved by the owner on 2026-12-09 (D88). The plan `docs/plans/2026-12-05-3-2-plan.md` (version 1.1, reviewed by `sdd-reviewer` on Opus 5.5, twenty-two findings taken in) is approved by the owner on 2026-12-09 (D89). Both came with PR #118. The issues of section 7 of the plan are proposed and not created; no code of 3.2 exists. The patch 3.1.2 is merged on `main` (D87: #133, #121, #116, #125; `ecmact` 3.1.2, `create-ecmact` 0.5.1); the tags `v3.1.2` and `create-ecmact-v0.5.1` are not created and wait for the owner's word. Written on Fable 5.2.

Done: the plan with eleven stories in five phases: the size rows and the fix of the double view call (P1); route data, scroll restoration, view transitions (P2); `show`, `match`, `virtualList` (P3); the app starter and the guides (P4); the release preparation of `ecmact` 3.2.0 and `create-ecmact` 0.6.0 (P5). Its decisions are PL1-PL15.

Next step, for the owner: say "create" for the milestone "ECMact 3.2" and the eleven issues of section 7 of the plan (F3); their numbers are then written back into the plan. Implementation (F4) starts in a new session on Sonnet with US1.1, never in the session that wrote the plan.

Open questions: none in the plan.

Found, outside the task (not done; each becomes an issue or is dropped by the owner):

- A `resource` or an `effect` created inside a view does not belong to the rendered route (`src/router/router.ts:463-469`, `src/data/resource.ts:107`). Route data of 3.2 does not have the defect; views that make their own resource keep it.
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Open: #117; #116, #121, #125 and #133 are fixed on `main` but not closed. For the owner after 3.1.2 (D87): the tags and the release notes; the required context `template-result` in the ruleset. Issues to propose, none created: a `javascript:` URL on a page whose `location.origin` is `"null"` (D87(1)); three computed bugs after an exception (D87(2)); the Trusted Types sinks (D83(3), not verified); `engines` of the starter for Node 22.12 (D87(4)). Waiting: the PDF widgets (D85), ecmact-ui (D77), the `em-spotify-widget` migration (D65).

Risks: section 4 of the plan describes `main` at `50184cf`; 3.1.2 has since changed `src/signals/signals.ts`, `src/core/element.ts` and `packages/create-ecmact`, so check the plan's facts and sizes against `main` before US1.1. The size budgets are estimates, no feature was prototyped; three stories start with a spike (the scrolling test page, the reported error of a transition, the mechanism of the virtual list). The working copy is shared by several chats: work on an own branch and never reset or stash over others' changes. `create-ecmact` 0.6.0 is tagged only after 3.2.0 is on npm. The comparison sizes are measured on 3.0.1 (measure again on 3.1.2). CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D89 (full text in `docs/decisions.md`).

Materials: the specification, the plan, `docs/sessions/05122026-Release32/`; the writing rules of the guides in `CONTRIBUTING.md`, "Writing the documentation".

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-05-3-2-plan.md. I work on US1.1.
