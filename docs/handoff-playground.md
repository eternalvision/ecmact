# Handoff: the playground at play.ecmact.dev, US1.2 done (2026-12-22)

State: F4 of #288. Plan 1.2 `docs/plans/2026-12-20-playground-plan.md`, spec 1.2; F3 done (#298 to #308, milestone "Playground").

Done: US0.1 (#298, spike), US0.2 (#299, the workspace and its build), US1.1 (#300, pull request #323) and US1.2 (#301, the shell and the editor, record `measure/us1.2-record.md`, D205): the preview page with its inline hashed bridge `src/bridge.ts`, and the isolation cases in three engines. Records in `docs/sessions/20122026-Playground/measure/`. Written on Sonnet 5.5, reviewed on Opus 5.5.

Next step: US1.3 (#302), the run and the console.

From US1.2, for US1.3:

- `mountShell` (`src/shell.ts`) gives `previewHost` (put the frame there), `consoleHost`, the empty `slots` of the toolbar, `hooks.run` and `hooks.share` (the keys are taken already; assign a member), `onLocale` for labels you write yourself, and `messages.previewTitle` for the frame's `title`.
- `createEditor` (`src/editor.ts`) returns `getCode`, `setCode`, `focus`. `workerReady(timeoutMs)` is a real round trip with a timeout: use it (or the same pattern) before the emit in `compile.ts`, because a worker that never started accepts a call and never answers.
- Monaco takes the first keys after a programmatic `focus()` for nothing: the browser cases click `.view-lines` and type with a pause.

Take into US1.2 and later:

- The shell sends `run` only on the first `ready` of a frame, or a run that reloads its frame runs without end (D199). `frameRun` of `isolation.test.ts` shows it.
- The messages of the frame carry `line` and `column` of the emitted module; the bridge already writes values as text, the cuts of P05 are the console's (D199). A syntax error, a missing import binding and a rejection of a non-`Error` carry no line.
- The bridge imports `ecmact` before the code; its failure is `runtime-missing` (P11).
- `getTypeScriptWorker()` rejects until the TypeScript mode has loaded.
- A new file in `tests/browser/` goes into `playgroundBrowser` of `scripts/check-tests.ts`. The browser project uses ports 4317 and 4318, so two sessions cannot run it at once.

The endless loop is decided (D194): AC-16 holds in the full Chromium only, no loop guard, so US1.3 does not wait.

Depends on #285: only US4.2 (the Worker `play.ecmact.dev`, the deployed headers and the `curl` checks of its story).

Carry over: `npm run size` of the workspace is US4.1's; the time of Monaco's build in CI is measured in US1.2 (R-P1); the `dompurify` override (D195) goes with a fixed Monaco; how Cloudflare itself answers is not verified. Outside the task: `typescript@latest` is 7.x, US3.1 uses the repository's 6.0.3.

Decisions (do not reopen): D170 to D182, D194 to D196, D198, D199; PG1 to PG17 stand unless the owner reverses one.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US1.2 (#301).
