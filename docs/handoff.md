# Handoff: ECMact 3.2, plan (2026-12-09)

State: F2 of 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` (version 1.1) is approved by the owner on 2026-12-09 (D88). The plan `docs/plans/2026-12-05-3-2-plan.md` is a draft for approval. Both are on the branch `docs/release-3-2-spec`, PR #118. No issue and no code of 3.2 exists. Released: `ecmact@3.1.1` (tag `v3.1.1`). Written on Fable 5.2.

Done: the plan with eleven stories in five phases: the size rows and the fix of the double view call (P1); route data, scroll restoration, view transitions (P2); `show`, `match`, `virtualList` (P3); the app starter and the guides (P4); the release preparation of `ecmact` 3.2.0 and `create-ecmact` 0.6.0 (P5). Its decisions are PL1-PL15.

Next step, for the owner: approve the plan, or say what to change. Then: record the approval and PL1-PL15 as the next decision; merge PR #118; say "create" for the milestone "ECMact 3.2" and the eleven issues of section 7 of the plan (F3). Implementation (F4) starts in a new session on Sonnet with US1.1.

Open questions: none in the plan.

Found, outside the task (not done; each becomes an issue or is dropped by the owner):

- A `resource` or an `effect` created inside a view does not belong to the rendered route (`src/router/router.ts:463-469`, `src/data/resource.ts:107`). Route data of 3.2 does not have the defect; views that make their own resource keep it.
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Open: #133 (the patch 3.1.2 works on it and edits `go` of the router, so US1.2 starts from a `main` that has it), #116, #117, #121, #125. Waiting: the PDF widgets (D85), ecmact-ui (D77), the `em-spotify-widget` migration (D65).

Risks: the size budgets are estimates, no feature was prototyped; three stories start with a spike (the scrolling test page, the reported error of a transition, the mechanism of the virtual list). The working copy is shared by several chats: work on an own branch and never reset or stash over others' changes. `create-ecmact` 0.6.0 is tagged only after 3.2.0 is on npm. CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D88 (full text in `docs/decisions.md`).

Materials: the specification, the plan, `docs/sessions/05122026-Release32/`; the writing rules of the guides in `CONTRIBUTING.md`, "Writing the documentation".

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-05-3-2-plan.md. I work on US1.1.
