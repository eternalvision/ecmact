# Handoff: the widget set (2026-12-29)

Parallel: `docs/handoff-{claude-plugin,playground,dev-overlay}.md` (#283, #288, #289).

State: epic #240 "the deck", F4. Spec 1.2 and plan 1.2 are approved: `docs/plans/2026-12-19-widget-set-spec.md`, `docs/plans/2026-12-20-widget-set-plan.md`. Records are in `docs/sessions/19122026-WidgetSet/`.

US6.1 (#266) is done; the owner confirmed its copy on 2026-12-28.

US6.2 (#267): built on `feature/267-gallery-flip`, not pushed. The grey palette (D278, #424) and the owner's list on it (D279) are in the branch; the review findings are fixed. The evidence was made again on the final code: `measure/us6.2-record.md`. Sizes are within the limits. Not clean: AC-03 one row (WebKit at 760px shows the column, the styled scrollbar takes 8px), AC-08 (two font files asked twice; production sends `max-age=0` too, so the repeat is a 304 there), AC-11 (`closing.mjs` has 10 FAIL rows: contrast, stop counts, one surface; `focus` finds 42 stops on `/docs/state` and the script asks 45, likely the folded groups).

Left in US6.2:

- The owner: AC-19 trace on a quiet machine (not met in the last traces, not traced on the final code); scan `qr-share` on iOS and Android; tablet check; new fan copy (D266). The `noscript` sentence is confirmed (D276).
- Then the root gate, `sdd-reviewer`, PR, merge on green CI (D159), the public addresses (AC-17).

Open: the brand colours of `lib/brand.ts`.

Found, not this story: a route redirect replaces the history entry (`src/router/router.ts:204`; the GitHub issue is opened); the focus ring of `cart-chip` reads 1.5 on its ground (`widgets/controls.ts:80`). Both are on `main`. The plugin's `list_examples` finds no examples in the new `llm/examples.md` (D275).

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
We continue ECMact. Read docs/handoff.md and docs/sessions/19122026-WidgetSet/measure/us6.2-record.md. The owner's answer on AC-19, AC-03 and AC-08 first, then the gate, review and PR of US6.2.
