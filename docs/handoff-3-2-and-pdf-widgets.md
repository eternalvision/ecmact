# Handoff: ECMact 3.2 F4, PDF widgets and the site redesign (2026-12-17)

_Moved here from `docs/handoff.md` by US6.1 (2026-12-19): `docs/handoff.md` now holds the state of the site redesign only. The lines of 3.2 and of the PDF widgets below are as they stood; nothing in them was changed._

State: three lines of work. (1) 3.2 (standalone applications, D81). The specification `docs/plans/2026-12-05-3-2-spec.md` (version 1.1) is approved by the owner on 2026-12-09 (D88). The plan `docs/plans/2026-12-05-3-2-plan.md` (version 1.1, reviewed by `sdd-reviewer` on Opus 5.5, twenty-two findings taken in) is approved by the owner on 2026-12-09 (D89). Both came with PR #118; no code of 3.2 exists. (2) PDF widgets (D85, D90, D92): the specification and the plan are approved, F3 is done: the milestone "ECMact 3.2" and the issues #164-#175 exist (section 7 of the plan). F4 runs one story per branch and pull request, each merged after green CI. Merged: P1 (US1.1 #164, US1.2 #165) and P2 (US2.1 #166, US2.2 #167, US2.3 #168, US2.4 #169). Next: P3, US3.1 (#170, `show` and `match`), then US3.2 (#171, virtual list), P4 (#172, #173), then stop before the tags of P5 (#174, #175) and ask the owner.

(3) Site redesign (D102-D110, 2026-12-17): the specification `docs/plans/2026-12-17-site-redesign-spec.md` 1.6, the sheets `docs/sessions/17122026-SiteRedesign/` (concept A, `screens-1.html`, `screens-2.html`, `cast.js`, one file pair per widget look in `widgets/`) and the plan `docs/plans/2026-12-17-site-redesign-plan.md` 1.2 (24 stories, reviewed by `sdd-reviewer` on Opus 5.5) are approved (D107, D108). Owner answers: widget fonts as committed woff2 (V06), the idle player decided by the US0.1 probe, a long branch `redesign` (stories branch from it, one final merge into `main` on the owner's word). Next: PR #190 merges into `main`, the issues #191-#215 exist (D109; closed by hand on merges into `redesign`), then `redesign` is cut from `main` and F4 starts in a new session on Sonnet with US0.1. The owner sees the hero recording before US3.3 merges. Exception recorded: spec and plan were written in one session.

Size of the row "a router app" (min / gzip kB): 19.23 / 7.72 at the start of 3.2, 24.56 / 9.72 after P2. The plan's shares were too small for the specified behaviour: D93 (baseline), D94 and D95 are owner decisions (raise), D96 and D97 were taken by the session in the same line, on the owner's standing autonomy; the owner may reverse them. Report the growth of every later story against `main`. Review practice that worked: `sdd-reviewer` (Opus) with mutation checks after every story, fixes through the same `sdd-implementer`.

A macOS webkit job is often not acquired (15 minutes, D83): `gh run rerun <run> --failed` until it passes, then merge.

US4.8 (#211, D122): the gallery has the 22 widgets, the note of N08 and the policy blocks; the bundle is 52.59 kB gzip (limit 80, D115), record `measure/us4.8-record.md`.

US3.3 (#203, D124): the shader of the cast panel is built, reviewed, accepted by the owner on 2026-12-19 and pushed onto `redesign`; #203 is closed by hand. Record `measure/us3.3-record.md`; D115 holds (site script 211.59 kB gzip).

Questions for the owner (not done): (1) a fragment `#//host` or `#/\host` in the `hash` mode becomes the path `//host`, and `navigate(router.location.value.path)` then leaves the page (open redirect; the `browser` mode has the same shape with `http://host//evil`); the fix changes H04 (treat a fragment that starts with `//` or `/\` as "not a route"); recommended: do it as a small fix before 3.2.0. (2) `routing.ts:93` still says "Only history mode is supported"; US4.2 replaces it.

Found by the reviews, not done (each needs an issue proposal): a mid-chain outlet that steps aside keeps frozen `load` data when a lazy layout above returns the same node and two layouts share a route object (`src/router/router.ts`); a component removed during its own `mounted` never disposes its owner (`src/core/component.ts`, older than 3.2); an outlet effect whose first run threw stays subscribed after the outlet is removed (older than 3.2); `memory` after an overtaken asynchronous traversal skips an entry on the next `back()` (D97, pinned by a test).

PDF widgets next: F4 in a new session per story on Sonnet (`sdd-implementer`), starting with #146 (three probes; a contradiction returns to the owner), then #147. The main line is sequential; #153 and #157 may run beside it; #149 and #157 are reviewed on their own. Read `docs/plans/2026-12-09-pdf-widgets-plan.md` sections 1-4 first. Not verified: section 4 of the plan, 2.6 of the specification. Exception recorded: the plan was written in the session of the specification, as the rule allows.

Open questions: none in the plans.

Found, outside the task (not done; each becomes an issue or is dropped by the owner):

- A `resource` or an `effect` created inside a view does not belong to the rendered route (`src/router/router.ts:463-469`, `src/data/resource.ts:107`). Route data of 3.2 does not have the defect; views that make their own resource keep it.
- `router.link` marks the current page by the path only (`src/router/router.ts:398-399`).
- Open: #117; #116, #121, #125 and #133 are fixed on `main` but not closed. For the owner after 3.1.2 (D87): the tags and the release notes; the required context `template-result` in the ruleset. Issues to propose, none created: a `javascript:` URL on a page whose `location.origin` is `"null"` (D87(1)); three computed bugs after an exception (D87(2)); the Trusted Types sinks (D83(3), not verified); `engines` of the starter for Node 22.12 (D87(4)). Waiting: ecmact-ui (D77), the `em-spotify-widget` migration (D65).

Risks: section 4 of the 3.2 plan describes `main` at `50184cf`; 3.1.2 has since changed `src/signals/signals.ts`, `src/core/element.ts` and `packages/create-ecmact`, so check the plan's facts and sizes against `main` before US1.1. The size budgets are estimates; four stories start with a spike. The working copy is shared by several chats: never reset or stash over others' changes. `create-ecmact` 0.6.0 is tagged only after 3.2.0 is on npm. CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D110 (full text in `docs/decisions.md`).

Materials: the specifications, the plans, `docs/sessions/05122026-Release32/`, `docs/sessions/09122026-PdfWidgets/`; the writing rules of the guides in `CONTRIBUTING.md`, "Writing the documentation".

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-05-3-2-plan.md. I work on US3.1 (#170).
