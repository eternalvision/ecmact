# Handoff: the dev overlay, F4 runs (2026-12-28)

State: #289 (dev tools, layer 1). F1 to F3 done: spec 1.2.1 (D233), plan 1.1 (D234), issues #361 to #389. Done: US0.1 to US0.4 (D239, D240), US1.1 (#365), US1.2 (#366; D242), US1.3 (#367; D246), US1.4 (#368, errors, stores, resources, requests; D258), US2.1 (#370, the page agent; D243), US2.2 (#371, the indicator; D247), US2.3 (#372, the panel; D260). Records: `docs/sessions/24122026-DevOverlay/measure/`. The lowest Vite is 8.3.7 (D244).

Next step: F4 on Sonnet, one story per session: US1.5 (#369), US2.4 (the panel's size, sheet, theme, fonts, strict policy). US2.5 asks `frame` only for addresses of the dev server's origin.

US2.2: the overlay is `<ecmact-devtools-overlay>`; `ecmact` is aliased to `src` only in the `ui` build and test project.

US2.3: `panel.js` imports from `ui.js`; a tab goes to `panel/tabs/`, its data through `PanelModel`. The theme switch does nothing until US2.4.

From US2.1: the interface connects through `__ECMACT_DEVTOOLS__.ecmactOverlay.connect` (`shared/messages.ts`); `agent.js` 2.95 kB of 5 (D245), `ui.js` 11.4 of 15, `panel.js` 2.5 of 30.

Answers of the owner (D234):

- The hook merges before `v3.2.0`, switched off; production files stay byte-identical.
- AC-40, AC-45 on the three-component fixture (PO19); AC-55 on the starter of that day.
- Sessions merge the stories themselves on green CI and a done review. Tags and npm are the owner's.

Learned in the spike (do not repeat):

- One swapped module, `flag.ts`, is enough. Flag, signals and hook import each other; what the hook reads while it is evaluated comes from outside it (D242; PC-01).
- Vitest takes the development file, so the plugin excludes Vitest itself; a test server therefore runs outside Vitest's variables.
- WebKit drops the query of stack addresses; only V8 starts a stack with a header.

Risks: byte identity (each hook story proves its part); `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Carry over from US1.1 and US1.2:

- A mocked flag imports nothing from the circle (D238); a test that loads components takes a real copy, as `records.test.ts` does.
- US1.5 hands out the router's signals with `handOut` of `signals.ts` (US1.4 does it for a store and a resource, in `devtools/data.ts`), or `sources` and `readers` leave them out (AC-73). A recording copy for call-site tests: `tests/devtools/reportsCopy.ts`.
- In `change` the readers are not invalidated yet: `read` of a computed value may still say `fresh`; ask later.
- The hook may import only what leaves the production bundle as it is: check with `check-hook.ts --base`.

N03 was over its limit in US2.3: measure again (US2.7, US2.9 or US3.2).

Not verified: section 5 of the plan and the records.

Do not reopen: the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26, D234, PO1 to PO22, D238, D240, D242, D243 to D247, D260.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
