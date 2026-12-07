# Handoff (2026-12-07)

State: the documentation rewrite of #120 (D84, D86) is merged in eight PRs (#122-#131) and #120 is closed. All 19 guides, the strings of the interface and the home page follow the rules of `CONTRIBUTING.md`, "Writing the documentation". The patch 3.1.1 is merged and not tagged: no tag `v3.1.1` exists (PAC-6, `git ls-remote --tags origin 'v3.1.1'` is empty); its release PR is #113.

Next, for the owner: (1) the tag `v3.1.1` (it publishes to npm; only on the owner's explicit request); the release notes are a comment of PR #113. (2) Resume the 3.2 specification: branch `docs/release-3-2-spec`, PR #118 (D81 standalone applications, D85 PDF widgets); it can now write its guides in the new voice and add them to `rewritten` in `packages/site/tests/content/translation.ts`. (3) Issues to propose, none created, all in D86(5) and D83: the router skips guards for a URL on another origin (`src/router/router.ts:285-290`); the reactive prop `html` writes `innerHTML` under tracking (`src/core/element.ts:74`); the Trusted Types sinks `script.text`, `script.src`, `embed src`, `object data` (not verified). (4) The home-page headings and leads that changed outside the prototype are listed in the comment of #120; the owner may revert any of them. (5) ecmact-ui (D77), then the `em-spotify-widget` migration (D65).

Risks: the comparison sizes are measured on 3.0.1 (measure again on 3.1.1). No captures of the rewritten pages were reviewed. CI: a `macos-latest` job may be cancelled at 15 minutes with no runner (D83); rerun it.

Decisions (do not reopen): D50, D56-D86 (full text in `docs/decisions.md`).

Materials: `docs/sessions/06122026-DocsVoice/` (the research, the samples, the inventory); the docs redesign [plan](plans/2026-11-19-docs-redesign-plan.md) and [specification](plans/2026-11-19-docs-redesign-spec.md).
