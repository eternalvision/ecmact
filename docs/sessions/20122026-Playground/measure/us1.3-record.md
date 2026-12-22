# US1.3: the run and the console (#302)

Measured on 2026-12-22, macOS (darwin arm64), Node 22.21.1, Vite 8.4.2, Playwright 1.65.2, on the branch `feature/302-playground-run` from `main` at `70192db`. Implemented on Sonnet 5.5; reviewed by `sdd-reviewer`.

## Criteria

| Criterion            | How it is verified                                                                                                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-11, AC-12 (P01-3) | browser `run.test.ts`: a typed module that sets the text of `#app` shows `Usher` in the frame on `Ctrl+Enter`; the text changed to `Ushers` shows after the Run button. The frame has `sandbox="allow-scripts allow-forms"` and a `title` (H05). The gallery cases land in US2.1                 |
| AC-13                | browser: `console.log({ a: 1 })` shows `{"a":1}`; 1 000 `console.log` calls show 500 lines, "and 500 more", the count `1000 messages`, and Clear answers at once. Unit `console.test.ts`: the cut at 2 000 characters, the 500, the language switch                                              |
| AC-14                | browser: `const x = ;` keeps the old frame (its text is still there), `data-stale` is `true`, the iframe opacity is `0.4`, the message names line 1; `const n: number = 'a'; console.log(n)` runs and logs `a`, and the message and the dimming go                                               |
| AC-15                | browser: an `interface` before a `throw` on line 3 shows `Error: x1 (line 3)` (the emit moved the line); a message that the shell's own window posts, with an old run id and with the current one, is not shown. Unit: another run id, another source, `null` source                             |
| AC-16                | browser, `chromium` only (D194): `while (true) {}`, Reset, the frame is gone, the empty text shows, and the editor takes typing within 5 s. In Firefox and WebKit the case is skipped; a plain Reset case runs in all three                                                                      |
| AC-17                | browser: `**/runtime/*/index.js` answered 404, a run shows the bar "The playground was updated or is offline. Reload to run." and the console is empty. The same bar shows when `/preview` itself is aborted (a frame that says no `ready` in 8 s)                                               |
| AC-18                | browser: a `Map` keeps its tally in memory and `localStorage.setItem` gives a `SecurityError` line in the console (the demo `fieldbook` is US2.1's)                                                                                                                                              |
| AC-01                | `isolation.test.ts`: `localStorage.length` and `parent.document` throw `SecurityError`, `document.cookie` throws or reads empty, `top.location` throws `SecurityError` and leaves the shell at its address, and the key of the "Run as I type" switch in the shell's `localStorage` is unchanged |
| AC-04                | `isolation.test.ts`: `alert` and `window.open` show the warning of H07 in the console, no dialog event, one page in the context                                                                                                                                                                  |
| AC-05                | `isolation.test.ts`: `console.log` and a thrown error with `<img src=x onerror=alert(1)>` show as text, no `img` in the page, no dialog; the same for `?example=<img ...>`                                                                                                                       |
| Q3                   | browser: off by default, a half-typed `while (i < 10) {` does not run, on after a click, the code typed runs after the pause, and the switch is still on after a reload. Unit: the pause of 600 ms restarts at each change, the storage that throws                                              |
| Unit coverage        | `npm test` of the workspace: 100% statements, branches, functions and lines                                                                                                                                                                                                                      |

Browser project of the workspace: 38 cases in `chromium`, 37 and one skipped (AC-16) in `firefox` and in `webkit`.

## The review (`sdd-reviewer`, Opus 5.6)

No critical finding. Agreed and fixed: P11 when the preview page itself does not load (a timer of 8 s for the first `ready`); the `top` failure of AC-01 asserted; code the shell puts in with `setCode` (a flush) does not run by "Run as I type"; the whole compile is timed, not only the probe; code typed during a compile compiles again; the AC-15 case uses a real older frame with a timer; `role="log"` moved to a wrapper so the list keeps its role, and warnings and errors carry a word (`::before`) besides the colour. The `?example` half of AC-05 is only a guard until US2.1 (comment in the test). Left open: in the narrow layout a run does not switch to the Result tab, so a message is out of sight on the Code tab (offered to the owner; W2 asks only for the tabs).

## What the first runs found

- Firefox puts a multi-line `keyboard.insertText` into Monaco twice (`const a` was redeclared); the cases insert each line and press Enter.
- Monaco draws a space as U+00A0, so a text of the editor is compared after replacing it.
- The first draft of the run waited 5 s for the worker, which a cold runner can exceed (the editor allows 25 s in its cases); it now waits as long as the editor does (D209).
- `src/run.ts` imports Monaco through `compile.ts`, so a browser case cannot import its constants; the key of the switch is written in the cases.

## Not verified

- Stock Firefox and Safari with an endless loop (D194).
- Touch use of the new controls; the narrow layout was not looked at with a run in it.
- The time between `Ctrl+Enter` and the first output on a slow machine.

Full gate: see the pull request.
