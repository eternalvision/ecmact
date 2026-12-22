# Handoff: the playground at play.ecmact.dev, US2.2 and US3.1 done (2026-12-22)

State: F4 of #288. Plan 1.2 `docs/plans/2026-12-20-playground-plan.md`, spec 1.2; F3 done (#298 to #308, milestone "Playground").

Done: US0.1, US0.2, US1.1 (#323), US1.2 (#328, D205), US1.3 (#302, record `measure/us1.3-record.md`, D210), US2.1 (#303, record `measure/us2.1-record.md`, D213) and US2.2 (#304, record `measure/us2.2-record.md`, D215): share links in the format of D174, the draft, the prompt for code that has not run, the confirmations of Reset and of replacing edited code; Run, `Ctrl/⌘ + Enter`, the switch "Run as I type" (`ecmact-play:run-as-i-type`), Reset, the frame, the console and its caps, syntax errors, source-map lines, the missing runtime. Records in `docs/sessions/20122026-Playground/measure/`. Written on Sonnet 5.5, reviewed on Opus.

US3.1 (#306, `measure/us3.1-record.md`, D219): the `play` mark of a code block (`code(lang, src, title, { play: true })`), the link "Open in playground" beside Copy and on every demo frame (`src/content/play.ts`: `playOrigin`, `exampleLink`, `codeLink`), the glossary row and Q1 ("песочница" is the playground only). `checkPlayable` is in `packages/site/tests/content/` (it imports `typescript`); a new marked block must pass it. The links are off (`playLinks.enabled = false` in `content/play.ts`) because `play.ecmact.dev` answers only after US4.2: that story sets it to `true` and checks the links by eye.

Next step: US2.3 (StackBlitz and Copy code; the refusal bar `share-long` of S03 needs the export button) if it is not merged, then US4.1.

For US2.x:

- `setupRun` (`src/run.ts`) returns `{ run, reset, onRun, onReset }`; `reset` keeps the code. `onRun(code)` is called at the start of every run, `onReset()` after the Reset button removed the frame.
- `src/session.ts` (`setupSession`) owns what opens (S02: `#code`, `?example`, the draft, the default `estimate`), Share and `Ctrl/⌘ + S`, the draft, the prompt and the two confirmation bars. `src/examples.ts` is only the menu now (`setupExamples({ onPick })` returns `{ show, missing }`). `share.ts` (imports nothing, documented in `README.md`), `address.ts` and `draft.ts` are small and pure.
- `EditorHandle.setCode` is a flush and never calls `onChange`: code the session puts in (example, link, draft, Reset) does not run by "Run as I type"; the session runs examples itself and shows a prompt with a button for a link and for a draft (Q10, PG13).
- Code is "recoverable" when the session put it in from a source that gives it again (an example, an unedited link): replacing it asks nothing, and a run of it does not write the draft. Anything else is the person's: choosing an example or Reset asks in a bar (`data-kind` `replace` and `reset`; focus on "Keep my code", Escape keeps). The refusal bar of S03 is `data-kind="share-long"`: US2.3 adds the export button to it.
- Browser cases: helpers in `tests/browser/shell.ts` (`openShell(browser | context, path, draft)`, `setCode` by lines because Firefox doubles a multi-line `insertText`, `press`, `answer`, `consoleLines`, `waitText`). `openShell` starts from a draft equal to the old starter code (`starter`) so nothing runs by itself; pass `null` for a first visit, where `estimate` opens and runs. Pick keys by the page's user agent, not `process.platform`. A new file in `tests/browser/` goes into `playgroundBrowser` of `scripts/check-tests.ts`. Ports 4317 and 4318: one browser run at a time.
- `src/run.ts` imports Monaco through `compile.ts`, so a browser case cannot import it; `share.ts`, `draft.ts` and `address.ts` import nothing and a browser case may import them.
- `?example` is read by the session; the menu does not rewrite the address; the first edit, a menu choice and Reset drop `?example` and `#code`. `virtual:examples` and `@site/*` are in place.
- The shell sends `run` only on the first `ready` of a frame (D199). A frame with no `ready` in 8 s shows the bar `runtime`.
- Narrow layout: Run, the key and a menu choice select the Result tab (`Shell.showResult`, D213); opening a link or a draft does not (the person reads the code first); a `Shell` fake in a unit test needs `showResult`.
- Browser runs share ports 4317 and 4318 with every session on the machine: wait for a free port.

The endless loop is decided (D194): AC-16 holds in the full Chromium only.

Depends on #285: only US4.2.

Carry over: the link limit of 8 000 characters is measured only in a local `<a>`, not in a GitHub comment or a chat (US4.1 or the owner); `npm run size` is US4.1's; the `dompurify` override (D195) goes with a fixed Monaco; not verified: stock Firefox and Safari with an endless loop, touch use of the run controls, how Cloudflare answers.

Decisions (do not reopen): D170 to D182, D194 to D196, D198, D199, D205, D210, D213, D215, D219; PG1 to PG17 stand unless the owner reverses one.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US2.3.
