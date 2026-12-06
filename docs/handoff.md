# Handoff: ECMact 3.2, specification (2026-12-06)

State: F1 of 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` is version 1.1, a draft for approval, on the branch `docs/release-3-2-spec`. It is not approved: no decision is recorded in `docs/decisions.md` yet, and no plan, issue or code exists. 3.1.1 is released (tag `v3.1.1`, on npm).

Done: the specification with eight user stories (route data with `load` and `defineRoute`, scroll restoration, view transitions, `show` and `match`, `virtualList`, the app starter, the guides, measurements and the release preparation), the materials in `docs/sessions/05122026-Release32/` (a diagram, the wireframes W01-W04, `probes.sh`). The owner answered Q1-Q4 on 2026-12-06, each as recommended: a navigation does not wait for `load`; the helper that D81 calls `switch` is `match(value, cases, fallback?)`; the router app replaces the `app` starter; `tests/browser/` gains `navigation.test.ts` and `virtual-list.test.ts`. `sdd-reviewer` (Opus 5.5) reviewed 1.0; its twenty-two findings are in 1.1 (section 10). Written on Fable 5.2.

Next step, for the owner: read the specification and write "approved", or say what to change. Then, in this order: record the approval in the header and P1-P15 with the answers as D84 in `docs/decisions.md`; write the plan `docs/plans/2026-12-05-3-2-plan.md` (F2, Fable); after its approval propose the issues (F3, created only after "create").

Open questions: none in the specification. Q5-Q8 (the `defineRoute` helper, one fixed `rowHeight`, what `scrollRestoration` covers, where `viewTransition` can be set) and P14-P15 were taken under the autonomy rule; the owner can overrule them with the approval.

Found, outside the task (not done; each becomes an issue or is dropped by the owner):

- A `resource` or an `effect` created inside a view does not belong to the rendered route: it outlives the route or is stopped by an unrelated owner (`src/router/router.ts:463-469`, `src/data/resource.ts:107`). Route data of 3.2 does not have the defect; views that create their own resource keep it.
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Still waiting: issues #116 and #117; ecmact-ui from F1; the `em-spotify-widget` migration (D65).

Risks: the size budgets of the specification (7.2) are estimates, no feature was prototyped; the mechanism of the virtual list is chosen by a spike at the start of its story; the pinned WebKit is ahead of released Safari. `create-ecmact` 0.6.0 must be built and tagged only after 3.2.0 is on npm. CI: a `macos-latest` job may be cancelled at 15 minutes with no step recorded (D83); rerun it.

Decisions (do not reopen): D50, D56-D83 (full text in `docs/decisions.md`).

Materials: the specification and its session folder; the 3.1 [plan](plans/2026-12-03-3-1-plan.md) as the format of the plan.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and docs/plans/2026-12-05-3-2-spec.md. I work on the plan of 3.2 (F2) once the specification is approved.
