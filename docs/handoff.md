# Handoff: the widget set (2026-12-28)

Parallel: `docs/handoff-{claude-plugin,playground,dev-overlay}.md` (#283, #288, #289).

State: epic #240 "the deck", F4. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Records are in `docs/sessions/19122026-WidgetSet/`.

Next:

1. US6.1 (#266) is built: builder `ui/deckPage.ts`, namespace `deck`, record `measure/us6.1-record.md`, D261 to D264. The owner confirms the new copy (EN proposals, RU) and the captures (V07).
2. US6.2, then US7.1; one at a time. Cards match `canvas/Main.dc.html` 1:1 ("Совсем 1:1"); compare it with the design artifact (slug `23ace2d2-a8c0-4ad1-9490-c09414713510`) first.

Each story: branch from `main`, PR (title only), Node 22 gate, `sdd-reviewer`, merge on green CI (D159).

US6.2 carries over:

- Route to `DeckPage`; follow the hash only after the part under the stage is built (D263). AC-19 repeats the traces; the stage's own first task is over 50 ms (D263).
- `clear` on the liquid tiles (D252); inset `reader-controls` and `toast-stack` by 14 px.
- `ask-dock` tile gives the inset, no notch or label; `scroll-badge` tile keeps the widget's ground or sets `--w-bg: transparent` (D256).
- `audio-clip` `src={galleryClip()}` in the gallery (D236).
- Faces from `https://embed.ecmact.dev/fonts/` in `site.css` (PL6, D225, PL34).
- `legacyBackdrop` and `legacyNativeControls` in `tests/widgetGuards.ts` leave.
- The owner scans `qr-share` on iOS and Android first (AC-07).
- `hostPage` of `build-worker.mjs` throws for a page without the widgets script: let `pages/moved.html` pass.
- `ask-dock` index is US6.3.

Keep:

- Nothing stands under a card (D186); the grip corner holds no control (D223, D232).
- A widget keeps default words in `wordDefaults`; sample data in `sampleData` (D192 to D204).
- `copyAction`: a second press is silent to a screen reader (unchecked for `codeSheet`).
- Unverified: stage thresholds 760/480 by eye, touch outside Chromium.

Open: Q15 postponed (D158); Q16 on a breach in US6.2. Releases and tags need the owner. Elsewhere: #172, #173, #231, #233-#236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and the plan docs/plans/2026-12-20-widget-set-plan.md. I take US6.2.
