# Handoff (2026-12-03)

State: #56, #57 and #58 are merged (PR #72, #75, #79; the issues are still open on GitHub, left as they are). `create-ecmact@0.5.0` was released on 2026-12-03 (tag `create-ecmact-v0.5.0`) with the restyled starter. #47 (US4a, the nineteen guides around tasks) is built on `feature/47-guides-by-task` and open as a PR: every guide opens with the reader's task, shows complete files or marked excerpts, keeps its signatures and limits checked against `src/`, and ends with a "Next step" section (D75). The six embedded examples use their new ids (`exposure`, `setlist`, `typecase`, `fieldbook`, `customs`, `switchboard`). Verified: the repository gate on Node 22 (coverage 100%), the anchor test (every baseline id, English and Russian, lands on the heading of the same position), the link test with fragments, and a browser pass on a dev server: all nineteen pages in English at 1280 and 360 px with no sideways scroll and a "Next step" each; getting-started, components and http looked at in both schemes and in Russian. The F5 review (Opus) found nine points, all fixed (D75 (9)). Not verified: the Pages deployment addresses (after the merge); keyboard use of the embedded examples and the long examples in every theme and in Russian (only three pages were looked at in the second scheme and in Russian); the rewritten snippets were type-checked in a scratch project, not run in a browser.

Next: #48 (README, D66, D67), a new session from `main`, branch `feature/48-readme`.

After the redesign (D67): the patch 3.0.2 with the bugs #50, #61, #63, #64; then ecmact-ui (`ecmact/ui`) from F1 with its own specification; then the `em-spotify-widget` migration (D65).

Open library issue #74 (the retry pause of `createHttp` ignores the signal): `loadFeed` keeps its own loop until it is fixed.

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it).

Decisions (do not reopen): D50, D56-D75 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
