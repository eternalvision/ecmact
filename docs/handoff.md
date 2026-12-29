# Handoff: the widget set (2026-12-29)

Parallel: `docs/handoff-{claude-plugin,playground,dev-overlay}.md` (#283, #288, #289).

State: epic #240 "the deck", F4. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Records are in `docs/sessions/19122026-WidgetSet/`.

US6.1 (#266) is done; the owner confirmed its copy on 2026-12-28.

US6.2 (#267): built on `feature/267-gallery-flip`, not pushed. The owner's changes are D265 to D274. Record: `measure/us6.2-record.md`.

Left in US6.2:

- AC-19 traces, grain cost, captures and recording (AC-20), Firefox and WebKit, `closing.mjs surfaces` for the dialog and the docs pages. Lid open, on power; commands at the end of the record.
- The root gate, `sdd-reviewer`, PR, merge on green CI (D159), then the public addresses (AC-17).
- The owner: scan `qr-share` on iOS and Android, tablet check, new fan copy (D266), the widget contrast rows of the record.

Found, not this story: a route redirect replaces the history entry (`src/router/router.ts:204`), so Back after the `/docs` link leaves the site; `/docs/tooling` scrolls sideways at 320px. Both are on `main`.

Next: US6.2 to merge, then US7.1; one at a time. D268 takes back parts of US7.1: read it first. Later story: the infinite wrap-around canvas (D265), specification first.

Keep:

- Cards match `canvas/Main.dc.html` 1:1 except where D269 to D271 say otherwise.
- Nothing stands under a card (D186); the grip corner holds no control (D223, D232).
- A widget keeps default words in `wordDefaults`; sample data in `sampleData` (D192 to D204).
- `copyAction`: a second press is silent to a screen reader (unchecked for `codeSheet`).
- Unverified: stage thresholds 760/480 by eye, touch outside Chromium.
- `ask-dock` index is US6.3.

Open: Q15 postponed (D158); Q16 on a breach. Releases and tags need the owner. Elsewhere: #172, #173, #231, #233-#236.

Prompt for the new session:
We continue ECMact. Read docs/handoff.md and docs/sessions/19122026-WidgetSet/measure/us6.2-record.md. Finish the evidence of US6.2.
