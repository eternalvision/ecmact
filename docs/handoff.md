# Handoff (2026-12-02)

State: #56 is merged (PR #72). #57 (US4e) is built on `feature/57-more-widgets`, PR #75: `morse-key`, `fret-map`, `clue-box` in their v2 looks, registered, with the reference in both languages, and in the four hosts (cafe: `proof-clock`, `row-counter`, `clue-box`, `moon-dial`; terminal: `feed-lamp`, `morse-key`, `fret-map`, `moon-dial`; zine: `print-quote`, `proof-clock`, `clue-box`, `morse-key`; kids: `row-counter`, `fret-map`, `feed-lamp`, `print-quote`). Measured in three engines at 1280 and 360 px with no problem row, and the bundle measured by `npm run size` (D73). Reviewed twice by `sdd-reviewer` (eight and five findings, all fixed, D73 (7)-(19)); waiting for the owner's merge. Not verified on a device: a real IME and Android keyboards in `clue-box`, screen readers on the repeated announcement.

Next: #58, #47, #48 (D66, D67). Start each in a new session from `main`, branch `feature/<issue>-<slug>`.

After the redesign (D67): the patch 3.0.2 with the bugs #50, #61, #63, #64; then ecmact-ui (`ecmact/ui`) from F1 with its own specification; then the `em-spotify-widget` migration (D65).

Open library issue #74 (the retry pause of `createHttp` ignores the signal): `loadFeed` keeps its own loop until it is fixed.

Risks: the dials of the widgets use system font stacks, so the look shifts per system and was captured on macOS only; the moon is the mean month, right to about a day; `color-mix()` and CSS masks have fallbacks only for masks. A new font or stack needs the 360 px run again (`build/hosts.mjs`).

Decisions (do not reopen): D50, D56-D73 (full text in `docs/decisions.md`).

Materials: [plan](plans/2026-11-19-docs-redesign-plan.md) (update 1.3), [specification](plans/2026-11-19-docs-redesign-spec.md), [v2 mocks](sessions/19112026-DocsRedesign/concepts-v2.html), [host mocks](sessions/19112026-DocsRedesign/hosts-mock.html), [style matrix](sessions/19112026-DocsRedesign/style-matrix.md), PR #72, the scripts in `sessions/19112026-DocsRedesign/build/`.
