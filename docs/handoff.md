# Handoff: ECMact 3.2, specification (2026-12-07)

State: F1 of 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` is version 1.1, a draft on the branch `docs/release-3-2-spec` (PR #118), not approved: no plan, issue or code exists. The documentation rewrite of #120 (D84, D86) is merged and closed. 3.1.1 is released (tag `v3.1.1`, on npm).

Done: the specification with eight user stories (route data with `load` and `defineRoute`, scroll restoration, view transitions, `show` and `match`, `virtualList`, the app starter, the guides, measurements and the release preparation) and the materials in `docs/sessions/05122026-Release32/`. The owner answered Q1-Q4 on 2026-12-06 as recommended: a navigation does not wait for `load`; `switch` of D81 is `match(value, cases, fallback?)`; the router app replaces the `app` starter; `tests/browser/` gains `navigation.test.ts` and `virtual-list.test.ts`. `sdd-reviewer` (Opus 5.5) reviewed 1.0; its twenty-two findings are in 1.1 (section 10). Written on Fable 5.2.

Next step, for the owner: read the specification and write "approved", or say what to change. Then: record the approval in the header and P1-P15 with the answers as D87 in `docs/decisions.md`; write the plan `docs/plans/2026-12-05-3-2-plan.md` (F2, Fable); after its approval propose the issues (F3, created only after "create"). The guides of 3.2 are written in the voice of D84 and added to `rewritten` in `packages/site/tests/content/translation.ts`. D85 (PDF widgets) is not in this specification: the owner decides whether it joins 3.2 or gets its own.

Open questions: none in the specification. Q5-Q8 and P14-P15 were taken under the autonomy rule; the owner can overrule them with the approval.

Found, outside the task (not done):

- A `resource` or an `effect` created inside a view does not belong to the rendered route (`src/router/router.ts:463-469`, `src/data/resource.ts:107`).
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Issue #133 is open (D86(5)): the router skips guards for a URL on another origin (`src/router/router.ts:285-290`).
- Still waiting: issues #116 and #117; the home-page headings changed outside the prototype (comment of #120); ecmact-ui (D77); the `em-spotify-widget` migration (D65).

Risks: the size budgets (7.2) are estimates, no feature was prototyped; the virtual list mechanism is chosen by a spike; the pinned WebKit is ahead of released Safari. `create-ecmact` 0.6.0 is tagged only after 3.2.0 is on npm. The comparison sizes are measured on 3.0.1. CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D86 (full text in `docs/decisions.md`).

Materials: the specification and its session folder; the 3.1 [plan](plans/2026-12-03-3-1-plan.md) as the format of the plan.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and docs/plans/2026-12-05-3-2-spec.md. I work on the plan of 3.2 (F2) once the specification is approved.
