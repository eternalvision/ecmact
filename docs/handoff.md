# Handoff (2026-12-03)

State (2026-12-04): 3.0.2 is released (D78). Minor 3.1 is built and merged into `main` except its release PR: #93 (PR #99, `lib` pin and `build.target`), #94 (PR #100, the consumer check), #95 (PR #101, typed `command`, `commandfor`, `closedby` and `oncommand`), #96 (PR #103, `html` accepts `TrustedHTML`), #97 (PR #104, the guides). #98 is the release PR `feature/98-release-3-1-0`: the version is 3.1.0 in `package.json` and `package-lock.json` (the workspaces keep their versions, as in 3.0.2), and the text for the release notes is a comment of that PR. The guides already say "in 3.1" as a version, not as a promise, so they needed no change. No tag exists (D82).

Next, for the owner: (1) merge the release PR #98. (2) Ask for the tag `v3.1.0` (it publishes to npm; it is made only on the owner's explicit request) and add the release notes comment to the GitHub release. (3) The specification of 3.2 (standalone applications, D81) is written in a new session on Fable once 3.1 is merged. (4) A new issue for the `region` tracking bug (`src/render/children.ts`, found in the review of PR #84) is still to be opened. (5) #74 (the retry pause of `createHttp` ignores the signal) has no version. (6) ecmact-ui (`ecmact/ui`) from F1 with its own specification, under D77 (survey in `docs/sessions/03122026-PlatformForUi/`); then the `em-spotify-widget` migration (D65).

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it).

Decisions (do not reopen): D50, D56-D82 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
