# Handoff (2026-12-03)

State (2026-12-03): the documentation redesign is merged: #47 (the nineteen guides, PR #82) and #48 (the README, PR #83). The four bugs of the patch 3.0.2 are fixed on `main` and not released: #63 (PR #84), #64 (PR #85), #61 (PR #86), #50 (PR #88); the guides and the limitations page say so (D77). The version is still 3.0.1: no bump, no tag, no publish. The GitHub issues #47, #48, #50, #61, #63, #64 (and #56-#58) are still open because the PRs have no closing keyword; nothing was changed on them.

Next, for the owner: (1) release 3.0.2: a version bump and a `v3.0.2` tag publish to npm and need the owner's explicit request; the release notes must name the changes of behaviour in D77 (a move sends `cleanup` to the handler of the old place; a field delegates focus; a second copy renders through a scoped registry). (2) Proposed issue, not created (needs the owner's "create"): `region` in `src/render/children.ts` runs the lifecycle of the children it inserts or removes under tracking, unlike `each`; a signal read in `mounted` subscribes the whole region (found in the review of PR #84). (3) #74 (the retry pause of `createHttp` ignores the signal) has no version; `loadFeed` keeps its own loop. (4) Then ecmact-ui (`ecmact/ui`) from F1 with its own specification; a platform survey for it is in `docs/sessions/03122026-PlatformForUi/`; then the `em-spotify-widget` migration (D65).

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it).

Decisions (do not reopen): D50, D56-D77 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
