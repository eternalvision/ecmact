# Handoff: the dev overlay, plan 1.1 waits for the owner (2026-12-24)

State: #289 (dev tools, layer 1). F1 done: spec 1.2, approved (D233). F2: `docs/plans/2026-12-24-dev-overlay-plan.md` 1.1, written on Fable 5.2, reviewed on Opus 5.6, a draft until the owner approves it. No product code; the spike is measured in section 3 of the plan and is not committed.

Next step: the owner answers Q-A to Q-C, approves the plan and says "create" for the issues of section 9 (F3). Then F4 on Sonnet, one story per session: US0.1 (the workspace) and US1.1 (the flag and the development build) can start side by side.

Shape: 29 stories. P0 the workspace, P1 the hook (switched off in `main`), P2 the tools, P3 the switch-on, `ecmact` 3.3.0, `ecmact-devtools` 0.1.0, the guide and the starters, P4 Store and Router (0.2.0), P5 Network (0.3.0).

Questions for the owner (options in section 10):

- Q-A may the hook merge into `main` before `v3.2.0`, switched off. Recommended: yes. It blocks US1.1.
- Q-B AC-40 and AC-45 run on a fixture with the three components of today's starter, because #172 changes the starter; AC-55 on the starter of that day. Recommended: yes.
- Q-C sessions merge the stories themselves on green CI and a done review. Recommended: yes.

Learned in the spike (do not repeat):

- One swapped module, `flag.ts`, is enough. `hook.ts` must not read `dev` at its top level (an import cycle), PC-01 guards it.
- Vitest takes the development file, so the plugin excludes Vitest itself.
- WebKit drops the query of stack addresses; Resource Timing gives it back.
- An alias to the development file gives a pre-bundled component library a second copy; the fixture unpacks a package.

Risks: the byte identity of the production files is measured with a partial hook, each hook story proves its part; `NODE_ENV=development vite build` ships the hook (R2); the time of an engine job (R-P2).

Not verified: the one-module form in WebKit (the run hangs locally, with the flag off too), the shortcut on real systems, touch, Rollup and Parcel, Windows paths; the full list is in section 5 of the plan.

Decisions (do not reopen): the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26. PO1 to PO22 are proposals until the plan is approved.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the plan docs/plans/2026-12-24-dev-overlay-plan.md. I take <story>.
