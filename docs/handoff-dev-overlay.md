# Handoff: the dev overlay, F4 runs (2026-12-24)

State: #289 (dev tools, layer 1). F1 done: spec 1.2, approved (D233). F2: `docs/plans/2026-12-24-dev-overlay-plan.md` 1.1, written on Fable 5.2, reviewed on Opus 5.6, approved (D234). F3: issues #361 to #389, milestone "Dev tools". The spike is measured in section 3 of the plan and is not committed. US0.1 (#361), US0.2 (#362, D239: browser project and fixtures) and US0.3 (#363, the transform, D240) are done; records in `docs/sessions/24122026-DevOverlay/measure/`. Open for the owner: Vite 8.3.6, the lower end of the peer range, has a critical advisory (us0.2-record).

Next step: F4 on Sonnet, one story per session: US0.4 (`frame.ts` and `sourceMap.ts`, already called by the plugin; its review is its own), US1.1 (#365), then the hook stories.

From US0.3 (D240): US2.1 adds the root to the mark's file before `/__open-in-editor`; US1.3 and US2.1 handle a mark that arrives before the element is reported.

Shape: 29 stories. P0 the workspace, P1 the hook (switched off in `main`), P2 the tools, P3 the switch-on, `ecmact` 3.3.0, `ecmact-devtools` 0.1.0, the guide and the starters, P4 Store and Router (0.2.0), P5 Network (0.3.0).

Answers of the owner (D234):

- The hook merges before `v3.2.0`, switched off; the production files stay byte for byte the same.
- AC-40 and AC-45 run on the three-component fixture (PO19); AC-55 on the starter of that day.
- Sessions merge the stories themselves on green CI and a done review. Tags and npm are the owner's.

Learned in the spike (do not repeat):

- One swapped module, `flag.ts`, is enough. `hook.ts` must not read `dev` at its top level (an import cycle), PC-01 guards it.
- Vitest takes the development file, so the plugin excludes Vitest itself; a test server therefore runs outside Vitest's variables.
- WebKit drops the query of stack addresses; Resource Timing gives it back.
- An alias to the development file gives a pre-bundled component library a second copy; the fixture unpacks a package.

Risks: the byte identity of the production files is measured with a partial hook, each hook story proves its part; `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Not verified: the one-module form in WebKit (the run hangs locally, with the flag off too), the shortcut on real systems, touch, Rollup and Parcel, Windows paths; the full list is in section 5 of the plan.

Decisions (do not reopen): the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26, D234, PO1 to PO22.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
