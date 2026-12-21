# Handoff: the playground at play.ecmact.dev, US0.1 done (2026-12-21)

State: F4 of #288. Plan 1.1 `docs/plans/2026-12-20-playground-plan.md` approved (D182), spec 1.1 (D180); F3 done (#298 to #308, milestone "Playground").

Done: US0.1 (#298), the spike: the three gates pass in the three engines. Record `docs/sessions/20122026-Playground/measure/us0.1-record.md`, source map fixture `us0.1-emit.json`. Written on Sonnet 5.5, reviewed on Opus 5.5.

Next step: US0.2 (#299), the workspace, on Sonnet through `sdd-implementer`; review by `sdd-reviewer` after it.

Take into US0.2 and later (from the record): the shell's policy needs `style-src 'unsafe-inline'` and `img-src data:`; Chromium runs as `channel: 'chromium'` (check that executable in `scripts/check-browsers.ts`); the worker options need `outDir`; `getTypeScriptWorker()` rejects until the TypeScript mode has loaded; a top-level throw of a run arrives as a rejection of `import()`.

Open, the owner's, before US1.3: an endless loop in the frame freezes the shell in Firefox, WebKit and headless-shell Chromium, not in full Chromium (R2, AC-16).

Depends on #285: only US4.2 (the Worker `play.ecmact.dev`, the deployed headers). Everything else builds and tests on a local server that applies `_headers` (PG4, PG6).

Found, outside the task: `typescript@latest` on npm is 7.x; anything that reads `typescript` at run time pins 6.x (US3.1 uses the repository's 6.0.3). Monaco 0.58 carries TypeScript 5.9.3 (R3, checked in the spike).

Risks: R-P1 build time of Monaco in `browsers.yml`, R-P2 `_headers` semantics, R-P3 the spike's gate, R-P4 the endless loop, R-P5 overlap with the widget set flip in `messages.ts`; R1 to R8 of the spec.

Decisions (do not reopen): D170 to D180; PG1 to PG17 are the plan's and stand unless the owner reverses one.

Materials: the spec, the plan, `docs/sessions/20122026-Playground/`, PR of `feature/288-playground-plan`.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US0.2 (#299).
