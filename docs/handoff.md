# Handoff (2026-12-02)

State: #56 and #57 are merged (PR #72, #75). #58 (US6, the starter in the site's style) is built on `feature/58-restyle-starter`: the app template (plain and Tailwind) and the widget template take the site's ink and paper in both schemes, the mark is inline svg from the brand geometry, no image or font request (D74). Verified: `npm run build:all && npm run test:template` (three variants: check, build, `dist/widget/price-widget.js`), the repository gate on Node 22, `estimate.test.ts`, the brand geometry test, and captures (`sessions/19112026-DocsRedesign/captures/starter/`, script `build/starter.mjs`) of plain, Tailwind and the widget dev page at 360 and 1280 px in light and dark: no request outside the page, no horizontal overflow, identical font stack and line height in plain and Tailwind. Not verified: the Pages addresses `/ecmact/starter/`, `/ecmact/widget/`, `/ecmact/widget/embed.html`, `/ecmact/widget/price-widget.js` (depend on the deployment after the merge). The restyled template reaches `npm create ecmact` only with a `create-ecmact-v*` tag, which is not part of this story.

Next: #47, #48 (D66, D67). Start each in a new session from `main`, branch `feature/<issue>-<slug>`.

After the redesign (D67): the patch 3.0.2 with the bugs #50, #61, #63, #64; then ecmact-ui (`ecmact/ui`) from F1 with its own specification; then the `em-spotify-widget` migration (D65).

Open library issue #74 (the retry pause of `createHttp` ignores the signal): `loadFeed` keeps its own loop until it is fixed.

Risks: the starter and the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. The template is formatted with its own `.prettierrc` (the root ignores it).

Decisions (do not reopen): D50, D56-D74 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), the scripts in `sessions/19112026-DocsRedesign/build/`.
