# Handoff: the dev overlay, F4 runs (2026-12-24)

State: #289 (dev tools, layer 1). F1 to F3 done: spec 1.2 (D233), plan 1.1 (D234), issues #361 to #389. Done: US0.1 (#361, `packages/devtools`), US0.2 (#362, D239: browser project and fixtures), US0.3 (#363, the transform, D240), US0.4 (#364, `frame`), US1.1 (#365: the flag, `build:dev` into `.dev-dist/`, `dom-dev`, `test:hook`). Records: `docs/sessions/24122026-DevOverlay/measure/`. For the owner: Vite 8.3.6, the floor of the peer range, has a critical advisory (us0.2-record).

Next step: F4 on Sonnet, one story per session: US1.2 (#366, the attach and the signal records). US2.5 asks `frame` only for addresses of the dev server's origin; the limits of `frame` are in its record. US2.1: with the plugin listed twice the tags come twice, so the agent must stand a second run.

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

Risks: byte identity is measured with a partial hook, each hook story proves its part; `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Carry over from US1.1:

- `readHook` returns nothing; `told` in `signals.ts` already calls `tap?.signal?.`. US1.2 makes `check-hook.ts` require the name of the global in `hook.ts` and both development files.
- A factory of a mocked flag imports nothing from the circle: a browser hangs otherwise (D238).
- A real engine cannot load a fresh graph per module, and `hook.ts` is not in the import circle yet.

Not verified: WebKit with the hook in the circle (US1.2), the shortcut on real systems, touch, Rollup and Parcel, Windows paths; the full list is in section 5 of the plan.

Do not reopen: the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26, D234, PO1 to PO22, D238, D240.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
