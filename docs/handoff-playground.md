# Handoff: the playground at play.ecmact.dev, US4.2 repository part in review (2026-12-23)

State: F4 of #288. Plan 1.2 `docs/plans/2026-12-20-playground-plan.md`, spec 1.2; F3 done (#298 to #308).

Done: US0.1, US0.2, US1.1 to US1.3, US2.1 (#303, D213), US2.2 (#304, D215), US2.3 (#305, D218), US3.1 (#306, D219), US4.1 (#307, D220). Records: `docs/sessions/20122026-Playground/measure/us*-record.md`. Written on Sonnet 5.5, reviewed on Opus.

US3.1 (#306, `measure/us3.1-record.md`, D219): the `play` mark of a code block (`code(lang, src, title, { play: true })`), the link "Open in playground" beside Copy and on every demo frame (`src/content/play.ts`: `playOrigin`, `exampleLink`, `codeLink`), the glossary row and Q1 ("песочница" is the playground only). `checkPlayable` is in `packages/site/tests/content/` (it imports `typescript`); a new marked block must pass it. The links are on since US4.2 (`playLinks.enabled`, D227).

US4.1 (#307, `measure/us4.1-record.md`, D220): `npm run size --workspace packages/playground` fails on a breach of the four budgets (CI runs it after `build:all`), `tests/browser/access.test.ts` runs axe and a Tab walk in the three engines, the whole playground was reviewed by `sdd-reviewer` and its findings 1, 3, 4, 5, 6, 7, 9 and 13 are fixed. Captures `captures/us4.1/`.

US4.2 (#308, D227, `measure/us4.2-record.md`): `workers/play/wrangler.jsonc`, `play` in `ORIGINS` and `build-worker.mjs`, the `worker (play)` check, `playLinks.enabled = true`. Waiting for the owner: import `ecmact-play` in Workers Builds (runbook, section 1) and add `worker (play)` to the ruleset, then the deployed checks of the record.

Open for the owner: AC-28 (the exported `gels` run on stackblitz.com, #305 stays open; `npm run dev`, `npm run build`, recorded with the date), and the four small review findings 8, 10, 11 and 12 (D220).

For US3.x and later:

- `session.ts` (`setupSession`) owns what opens (S02), Share, the export and Copy code, the draft, the prompt and the confirmation bars; `exportProject.ts` is pure (`projectOf`, `exportCode`, `copyCode`) and the title of an export is English. `SessionOptions.version` is the `play-version` fact. `share.ts`, `address.ts`, `draft.ts` import nothing and are documented in `README.md`.
- `EditorHandle.setCode` never calls `onChange`; code from a link or a draft is shown and never runs on its own (Q10, PG13). Code the session can give again (example, unedited link) is replaced without a question; the person's own asks in a bar (D215). A bar of Share or the export goes at the next edit.
- Browser cases: helpers in `tests/browser/shell.ts` (`openShell`, `setCode`, `press`, `answer`, `consoleLines`, `editorText`); `null` as the draft is a first visit. Pick keys by the page's user agent. A new file in `tests/browser/` goes into `playgroundBrowser` of `scripts/check-tests.ts`. A stubbed `navigator.clipboard` needs `write` too (Monaco copies with it); abort requests to `https://stackblitz.com/**`. The servers take free ports and each run builds into `.test-dist/<port>`, the library included (D249, #403).
- The shell sends `run` only on the first `ready` of a frame (D199); no `ready` in 8 s shows the bar `runtime`. Narrow layout: Run and a menu choice select the Result tab (D213).

Carry over: the link limit of 8 000 characters is measured only in a local `<a>` (the owner, US4.2); the `dompurify` override (D195) goes with a fixed Monaco; not verified: stock Firefox and Safari with an endless loop, touch use, Cloudflare, a screen reader.

Decisions (do not reopen): D170 to D182, D194 to D196, D198, D199, D205, D210, D213, D215, D218, D219, D220, D222; PG1 to PG17 stand unless the owner reverses one. Depends on #285: only US4.2.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md. I run the deployed checks of US4.2 (`measure/us4.2-record.md`).
