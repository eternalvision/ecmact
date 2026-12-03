# Handoff (2026-12-03)

State: the documentation redesign is built. #47 (the nineteen guides, PR #82) is merged. #48 (US5, the README) is built on `feature/48-readme` and open as a PR: the README is a 128-line front page (summary, quick start with the entry file and the visible result, install, one complete example, app or widget, a table of guides, size, stability, browser support, limitations, contributing); every old README anchor still lands (a real heading or an `<a id>` beside the new link), and a test in `packages/site/tests/content/docs/index.test.ts` checks the anchors, the order, and that each link to the site names a page and a section that exist (D76). The reference material the README dropped is now on the guides, and the contributor material is in `CONTRIBUTING.md`. Verified: the repository gate on Node 22 (coverage 100%); the README example pasted into a fresh scaffold passes `npm run check` and in the browser shows `Clicked 0 times`, then `Clicked 2 times` after two clicks. The rendered README on the pushed branch was opened on GitHub in the dark theme (logo, badges, the table of guides, the anchors `#large-lists` and `#migrating-from-2x` land), and GitHub's own HTML has all 55 old anchors. Not verified: the light theme and the view with images off; the Pages addresses after the deployment (the new guide sections are on the site only after the merge); the npm page, which shows the README only after the next `ecmact` release. The templates of create-ecmact still link to README anchors (`#embedding-as-a-widget`, `ecmact#readme`); they land, and pointing them at the site needs a template change and a create-ecmact release. Session exception: #48 ran in the same session as #47 (owner's choice on 2026-12-03; the tool could not start a new one).

Next: the F5 review of #48 and its merge, then the patch 3.0.2 with the bugs #50, #61, #63, #64 (#74 has no version yet).

After the redesign (D67): then ecmact-ui (`ecmact/ui`) from F1 with its own specification; then the `em-spotify-widget` migration (D65).

Open library issue #74 (the retry pause of `createHttp` ignores the signal): `loadFeed` keeps its own loop until it is fixed.

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it).

Decisions (do not reopen): D50, D56-D76 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
