# Handoff: the playground at play.ecmact.dev, US0.2 done (2026-12-21)

State: F4 of #288. Plan 1.2 `docs/plans/2026-12-20-playground-plan.md`, spec 1.2; F3 done (#298 to #308, milestone "Playground").

Done: US0.1 (#298, spike) and US0.2 (#299): the workspace `packages/playground` with an empty shell and preview page, the build (runtime under its hash, `types.json`, `_headers`), its unit project and its browser project in three engines. Records in `docs/sessions/20122026-Playground/measure/`. Written on Sonnet 5.5, reviewed on Opus 5.5.

Next step: US1.1 (#300), the preview page and the bridge; review by `sdd-reviewer` after it (isolation).

Take into US1.1 and later:

- `src/bridge.ts` becomes an inline script of `preview.html`; the build already hashes every inline script of the built page into `_headers` (`vite.config.ts`, `src/build/preview.ts`). `script-src` of the preview is `<origin>/runtime/ blob: <hashes>` (D196).
- The other origin `127.0.0.1:4318` (`tests/browser/server.ts`) answers one empty page; US1.1 adds the hostile pages.
- US1.1 records PG17 in `docs/decisions.md` (the preview is framed at `/preview`).
- A top-level throw of a run arrives as a rejection of `import()`; the shell's policy is in place; `getTypeScriptWorker()` rejects until the TypeScript mode has loaded.
- A new file in `tests/browser/` goes into `playgroundBrowser` of `scripts/check-tests.ts`.

The endless loop is decided (D194): AC-16 holds in the full Chromium only, no loop guard, so US1.3 does not wait.

Depends on #285: only US4.2 (the Worker `play.ecmact.dev`, the deployed headers and the `curl` checks of its story).

Carry over: `npm run size` of the workspace is US4.1's; the time of Monaco's build in CI is measured in US1.2 (R-P1); the `dompurify` override (D195) goes with a fixed Monaco; how Cloudflare itself answers is not verified. Outside the task: `typescript@latest` is 7.x, US3.1 uses the repository's 6.0.3.

Decisions (do not reopen): D170 to D182, D194 to D196; PG1 to PG17 stand unless the owner reverses one.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US1.1 (#300).
