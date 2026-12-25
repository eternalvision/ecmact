# Handoff: the dev overlay, F4 runs (2026-12-25)

State: #289 (dev tools, layer 1). F1 to F3 done: spec 1.2.1 (D233), plan 1.1 (D234), issues #361 to #389. Done: US0.1 to US0.4 (#361 to #364; D239, D240), US1.1 (#365), US1.2 (#366: the attach, `signal` and `change`, `bench:hook`, D242), US2.1 (#370, the page agent, D243), US2.2 (#371, the indicator, D247). Records: `docs/sessions/24122026-DevOverlay/measure/`. The lowest Vite is 8.3.7 (D244).

Next step: F4 on Sonnet, one story per session: US1.3 (#367, components and the inspect functions), US2.3 (the panel; the click of the indicator and the shortcut are its seam, `ui/host.ts`). When US1.3 and US1.4 merge, extend AC-65 in `tests/browser/plugin.test.ts` with components and `report`. US2.5 asks `frame` only for addresses of the dev server's origin; the limits of `frame` are in its record.

US2.2: the overlay is `<ecmact-devtools-overlay>` (prefix `ecmact-devtools`); `ecmact` is aliased to `src` only in the `ui` build and the `ui` test project.

From US2.1: the interface connects through `__ECMACT_DEVTOOLS__.ecmactOverlay.connect` (`shared/messages.ts`); `agent.js` is 2.95 kB gzip of 5 (D245). US1.3 allows for a mark before the element is reported (D240).

Answers of the owner (D234):

- The hook merges before `v3.2.0`, switched off; production files stay byte-identical.
- AC-40 and AC-45 run on the three-component fixture (PO19); AC-55 on the starter of that day.
- Sessions merge the stories themselves on green CI and a done review. Tags and npm are the owner's.

Learned in the spike (do not repeat):

- One swapped module, `flag.ts`, is enough. Flag, signals and hook import each other; what the hook reads while it is evaluated comes from outside that circle (D242), PC-01 guards it.
- Vitest takes the development file, so the plugin excludes Vitest itself; a test server therefore runs outside Vitest's variables.
- WebKit drops the query of stack addresses; Resource Timing gives it back.
- Only V8 starts a stack with a header; strip it by no other rule.
- An alias to the development file gives a second copy; the fixture unpacks a package.

Risks: byte identity (each hook story proves its part); `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Carry over from US1.1 and US1.2:

- A factory of a mocked flag imports nothing from the circle of flag, signals and hook (D238); hook tests also hand out `version` and `ownWarn`.
- `inspect` is empty until US1.3; a call inside `attach` runs before the signals module, so test that it at worst leaves the copy unobserved.
- The hook may import only what leaves the production bundle as it is: check with `check-hook.ts --base`.
- A further development copy in a browser run: a module imported with `?ecmact-copy=<name>`.

Not verified: section 5 of the plan and the records.

Do not reopen: the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26, D234, PO1 to PO22, D238, D240, D242, D243 to D245.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
