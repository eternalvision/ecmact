# Handoff: the dev overlay, F4 runs (2026-12-24)

State: #289 (dev tools, layer 1). F1 to F3 done: spec 1.2 (D233), plan `docs/plans/2026-12-24-dev-overlay-plan.md` 1.1 (D234), issues #361 to #389. F4 runs. Done: US0.1 (#361, `packages/devtools`), US0.3 (#363, the transform, D240), US0.4 (#364, `frame`), US1.1 (#365: the flag, `npm run build:dev`, `dom-dev`, `npm run test:hook`), US1.2 (#366: the attach, `signal` and `change`, `npm run bench:hook`, D242). Production files unchanged byte for byte. US0.4 (#364) is in `main`. Records in `docs/sessions/24122026-DevOverlay/measure/`.

Next step: F4 on Sonnet, one story per session: US1.3 (#367, components and the inspect functions), US0.2, US2.1.

From US0.3 (D240): US2.1 adds the root to the mark's file before `/__open-in-editor`; US1.3 and US2.1 handle a mark that arrives before the element is reported.

Shape: 29 stories. P0 the workspace, P1 the hook (switched off in `main`), P2 the tools, P3 the switch-on, `ecmact` 3.3.0, `ecmact-devtools` 0.1.0, the guide and the starters, P4 Store and Router (0.2.0), P5 Network (0.3.0).

Answers of the owner (D234):

- The hook merges before `v3.2.0`, switched off; the production files stay byte for byte the same.
- AC-40 and AC-45 run on the three-component fixture (PO19); AC-55 on the starter of that day.
- Sessions merge the stories themselves on green CI and a done review. Tags and npm are the owner's.

Learned in the spike (do not repeat):

- One swapped module, `flag.ts`, is enough. `hook.ts` must not read `dev` at its top level (an import cycle), PC-01 guards it.
- Vitest takes the development file, so the plugin excludes Vitest itself.
- WebKit drops the query of stack addresses; Resource Timing gives it back.
- An alias to the development file gives a pre-bundled component library a second copy; the fixture unpacks a package.

Risks: the byte identity of the production files is measured with a partial hook, each hook story proves its part; `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Carry over from US1.1 and US1.2:

- A factory of a mocked flag imports nothing from the circle of flag, signals and hook (D238); hook tests also hand out `version` and `ownWarn`.
- `inspect` answers nothing yet. US1.3 fills it; a call made inside `attach` runs before the signals module is evaluated, so test that it at worst leaves the copy unobserved.
- The hook may import only what leaves the production bundle as it is: check with `check-hook.ts --base`.
- A further development copy in a browser run is a module imported with `?ecmact-copy=<name>`.

Not verified: the shortcut on real systems, touch, Rollup and Parcel, Windows paths; the full list is in section 5 of the plan.

Decisions (do not reopen): the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26, D234, PO1 to PO22, D238, D240, D242.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
