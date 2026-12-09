# Handoff (2026-12-09)

State: patch 3.1.2 is merged on `main` (D87): #133 (the router skips guards for another origin; documented, not changed), #121 (a computed with no readers unsubscribes), #116 (the write of `html` is untracked), #125 (the starter with pnpm, Yarn, Bun). The release PRs bump `ecmact` to 3.1.2 and `create-ecmact` to 0.5.1. The tags `v3.1.2` and `create-ecmact-v0.5.1` are not created: they wait for the owner's word. The documentation rewrite of #120 (D84, D86) is merged; 3.1.1 is released.

Next, for the owner: (1) Tags and the release notes (comments of the release PRs). (2) Ruleset: add the required context `template-result` (D87(4)). (3) Resume the 3.2 specification: PR #118 (D81 standalone applications, D85 PDF widgets); write its guides in the new voice and add them to `rewritten` in `packages/site/tests/content/translation.ts`. (4) ecmact-ui (D77), then the `em-spotify-widget` migration (D65). (5) The home-page changes outside the prototype are listed in the comment of #120.

PDF widgets (D85, D90, D91): the specification and the plan are approved, F3 is done: milestone "PDF widgets 0.1", issues #146-#161. Next is F4 in a new session per story on Sonnet (`sdd-implementer`), starting with #146 (three probes; a contradiction returns to the owner), then #147. The main line is sequential; #153 and #157 may run beside it; #149 and #157 are reviewed on their own. Read `docs/plans/2026-12-09-pdf-widgets-plan.md` sections 1-4 first. Not verified: section 4 of the plan, 2.6 of the specification. Exception recorded: the plan was written in the session of the specification, as the rule allows.

Issues to propose, none created: a `javascript:` URL on a page whose `location.origin` is `"null"` (D87(1)); three computed bugs after an exception (D87(2)); the Trusted Types sinks `script.text`, `script.src`, `embed src`, `object data` (D83(3), not verified); `engines` of the starter for Node 22.12 (D87(4)).

Risks: the comparison sizes are measured on 3.0.1 (measure again on 3.1.2). A computed recomputes when its readers disappear for a moment (3 calls against 1). CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D87, D90, D91 (full text in `docs/decisions.md`).

Materials: `docs/sessions/06122026-DocsVoice/`; the docs redesign [plan](plans/2026-11-19-docs-redesign-plan.md) and [specification](plans/2026-11-19-docs-redesign-spec.md).
