# Handoff: ECMact 3.2 F4 and PDF widgets (2026-12-16)

State: two lines of work. (1) 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` (version 1.1) is approved by the owner on 2026-12-09 (D88). The plan `docs/plans/2026-12-05-3-2-plan.md` (version 1.1, reviewed by `sdd-reviewer` on Opus 5.5, twenty-two findings taken in) is approved by the owner on 2026-12-09 (D89). Both came with PR #118; no code of 3.2 exists. (2) PDF widgets (D85, D90, D92): the specification and the plan are approved, F3 is done: the milestone "ECMact 3.2" and the issues #164-#175 exist and are written into section 7 of the plan. F4 is running, one story per branch and pull request, each merged after green CI: US1.1 (#164, PR #179), US1.2 (#165, PR #180) and US2.1 (#166, PR #181) are merged; the next story is US2.2 (#167, scroll restoration, starts with a spike). The size of the row "a router app" on `main`: 19.54 / 7.84 kB (min / gzip) before US2.1 and 20.16 / 8.05 after it; the limits of D93 and D94 are measured increments, and US2.2-US2.4 report against the rest of the 1.70 / 0.70 kB total of the router features. A macOS webkit job often is not acquired (15 minutes, D83): `gh run rerun <run> --failed` until it passes.

Found by the reviews of US1.2 and US2.1, not done: (1) a mid-chain outlet that steps aside keeps frozen `load` data when the layout above returns the same node and a lazy layout shares a route object between two layouts (`src/router/router.ts`, the revision of #180 does not go further than an outlet that kept its view); fix: raise `level.revision` when `above` changed and the outlet keeps its view; (2) a component removed during its own `mounted` never disposes its owner (`src/core/component.ts:92-117`, older than 3.2); (3) an outlet effect whose first run threw stays subscribed after the outlet is removed (older than 3.2). Each needs an issue proposal to the owner.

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
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-05-3-2-plan.md. I work on US2.2 (#167).
