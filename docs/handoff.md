# Handoff (2026-12-04)

State: 3.1.0 is released (tag `v3.1.0`). The patch 3.1.1 is built, reviewed and merged into `main` except its release PR: #91 (PR #109), #74 (PR #110), #108 (PR #111), #107 (PR #112), decisions in D83. The release PR is #113 (`feature/release-3-1-1`): version 3.1.1 in the root `package.json` and `package-lock.json` only, the guides say "fixed in 3.1.1", and the text for the release notes is a comment of that PR. No tag `v3.1.1` exists (PAC-6): `git tag --list 'v3.1.1'` is empty.

Next, for the owner: (1) the tag `v3.1.1` (it publishes to npm; made only on the owner's explicit request), then the release notes comment of PR #113 goes into the GitHub release. (2) The specification of 3.2 (standalone applications, D81) in a new session on Fable. (3) Issues to propose, none created: the reactive prop `html` writes `innerHTML` under tracking (`src/core/element.ts:74`, same class as #91, D83); the Trusted Types sinks `script.text`, `script.src`, `embed src`, `object data` take plain strings (not verified). (4) ecmact-ui (`ecmact/ui`) from F1 with its own specification, under D77 (survey in `docs/sessions/03122026-PlatformForUi/`); then the `em-spotify-widget` migration (D65).

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it). CI: a `macos-latest` job may be cancelled at 15 minutes with no step recorded (a runner that never started, D83); rerun it.

Decisions (do not reopen): D50, D56-D83 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
