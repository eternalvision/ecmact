# Handoff: the playground at play.ecmact.dev, US2.1 done (2026-12-22)

State: F4 of #288. Plan 1.2 `docs/plans/2026-12-20-playground-plan.md`, spec 1.2; F3 done (#298 to #308, milestone "Playground").

Done: US0.1, US0.2, US1.1 (#323), US1.2 (#328, D205), US1.3 (#302, record `measure/us1.3-record.md`, D210) and US2.1 (#303, record `measure/us2.1-record.md`, D212): Run, `Ctrl/⌘ + Enter`, the switch "Run as I type" (`ecmact-play:run-as-i-type`), Reset, the frame, the console and its caps, syntax errors, source-map lines, the missing runtime. Records in `docs/sessions/20122026-Playground/measure/`. Written on Sonnet 5.5, reviewed on Opus 5.6.

Next step: US2.2 (share, draft, the confirmation of Reset), then US2.3 (StackBlitz).

For US2.x:

- `setupRun` (`src/run.ts`) returns `{ run, reset }`; `reset` keeps the code. US2.2 adds the confirmation to the Reset button (PG11) and updates the AC-16 case of `tests/browser/run.test.ts`.
- `EditorHandle.setCode` is a flush and never calls `onChange`, so an example or a draft put in does not run by "Run as I type"; US2.1 runs an opened example itself (X02), US2.2's draft and link do not run (Q10).
- Browser cases: helpers in `tests/browser/shell.ts` (`openShell`, `setCode` by lines because Firefox doubles a multi-line `insertText`, `press`, `consoleLines`, `waitText`). Pick keys by the page's user agent, not `process.platform`. A new file in `tests/browser/` goes into `playgroundBrowser` of `scripts/check-tests.ts`. Ports 4317 and 4318: one browser run at a time.
- `src/run.ts` imports Monaco through `compile.ts`, so a browser case cannot import it; constants are written in the cases.
- `?example` is read (`src/examples.ts`, D212): `setupExamples` opens the example and runs it itself; the menu does not rewrite the address, and S06 (US2.2) drops `?example` and `#code` on the first edit. `virtual:examples` and `@site/*` are in place; US2.2's AC-19 reads `playable` from `@site/demos/playable`.
- The shell sends `run` only on the first `ready` of a frame (D199). A frame with no `ready` in 8 s shows the bar `runtime`.
- Narrow layout: Run, the key and a menu choice select the Result tab (`Shell.showResult`, D212); a `Shell` fake in a unit test needs `showResult`.
- Browser runs share ports 4317 and 4318 with every session on the machine: wait for a free port.

The endless loop is decided (D194): AC-16 holds in the full Chromium only.

Depends on #285: only US4.2.

Carry over: `npm run size` is US4.1's; the `dompurify` override (D195) goes with a fixed Monaco; not verified: stock Firefox and Safari with an endless loop, touch use of the run controls, how Cloudflare answers.

Decisions (do not reopen): D170 to D182, D194 to D196, D198, D199, D205, D210, D212; PG1 to PG17 stand unless the owner reverses one.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US2.2.
