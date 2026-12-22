# US4.1: the closing pass (#307)

Measured on 2026-12-22 on macOS (darwin arm64), Node 26.14 for the playground's own runs (the gate runs on Node 22, below), Vite 8.4.2, Playwright 1.65.2 with Chromium (full, `channel: 'chromium'`), Firefox and WebKit. Branch `feature/307-playground-closing`, library build of `main` at `6dd18e1`. Written on Sonnet 5.5, reviewed by `sdd-reviewer` on Opus 5.6.

## Criteria

| Criterion | How it is verified                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-34     | `npm run size --workspace packages/playground` fails on a breach of a budget (below); the workspace `test` runs it after the unit project when a build exists, and CI runs it after `build:all` (`ci.yml`, Node 22). The gate (lint, format, typecheck, tests) is green on Node 22: see the gate line at the end.                                                                                                                  |
| AC-35     | `tests/browser/access.test.ts`, 11 cases, green in Chromium, Firefox and WebKit: axe finds no violation outside Monaco and the preview frame in en and ru, light and dark, in the folded toolbar at 375 px, and with a notice, a Reset question and a Share message shown (dark); Tab (Option + Tab in WebKit on a Mac) reaches every toolbar control once, in the order of the page; the edge case (an `inert` control) fails it. |
| W2 at 375 | captures `captures/us4.1/w2-{en,ru}-{light,dark}.png` and `-menu.png`, taken in Chromium. The toolbar folds into the Menu button; Code and Result are tabs.                                                                                                                                                                                                                                                                        |
| W1        | captures `captures/us4.1/w1-{en,ru}-{light,dark}.png`, and `toolbar-{en,ru}.png` (the export buttons, carry-over of US2.3).                                                                                                                                                                                                                                                                                                        |

## Sizes (gzip level 9, `dist`, `npm run size --workspace packages/playground` on this machine)

| Part                                         | Size      | Budget (PG15)       |
| -------------------------------------------- | --------- | ------------------- |
| shell without Monaco and the SDK             | 34 864 B  | 38 400 B (see D220) |
| first load, main thread, without the workers | 1 207 135 | 1 330 000           |
| editor worker                                | 99 147    | 110 000             |
| TypeScript worker                            | 1 490 197 | 1 640 000           |
| runtime (loaded by a run, not a budget)      | 25 723    |                     |

The first load is `index.html`, every file of `assets/` but the two workers (the icon font included) and `types.json`. The shell without Monaco is the entry chunk of the same build with `monaco-editor` and `@stackblitz/sdk` left external; it holds the shell, the examples data and the starter code.

## Monaco's own findings

axe on `.editor` with nothing left out finds no violation in Chromium, Firefox or WebKit (the case `lists what axe finds in Monaco` prints the list; it is `[]`). Not verified: Monaco with a screen reader, and its high-contrast theme.

## Found by the captures, the review and the checks, and fixed

- An empty, hidden notice was drawn as a 13 px yellow strip under the toolbar (`.bars .message { display: flex }` beat `hidden`). Fixed in `shell.css`, with a browser case that fails without it.
- axe: the tabs of the narrow layout stood outside every landmark (`region`); they sit in a `nav` now. The notice of an unknown `?example` had 4.21:1 in the dark scheme; it uses `--fg`. The native buttons of the shell failed contrast in the dark scheme of WebKit on Linux (CI found it; macOS WebKit passed); the toolbar, tab, prompt, console and message buttons are styled with `--button` and `--fg`.
- The "Open in playground" link of a code block wrapped to two lines at 375 px (checked by eye at 375 px with the links on locally; the flag stays `false`). The bar wraps now and a button keeps one line. The link was 135 by 50 px, it is 168 by 29 px.
- Review finding 4: Reset answered with "Keep my code" released the click-to-run hold of a link or a draft. The prompt is restored, also after two Resets (the security review of the commit found the double press).
- Review finding 7: dragging the split to the right over a running preview lost the pointer (a frame in another process takes the moves). The pointer is captured, the frame lets pointers through during the drag, `pointercancel` ends it. The browser case fails without it.
- Review finding 9: a refused pasted link stayed in the address; it is dropped, unless the address is no longer that link.
- Review finding 3: CI never ran the budgets. `ci.yml` runs `npm run size` after `build:all`; the script takes the newer of `dist` and `.test-dist` and fails when a group matches no file.
- Review finding 1: `size.mjs` failed lint; fixed.

## The flaky `isolation.test.ts` (carry-over of D219)

Not reproducible here (5 runs in WebKit, all green). The CI log of the failed run is gone. The review read two failed `main` runs: the polls of the browser project used the default of `expect.poll`, 1 s in Vitest 5.1.2, and the failing cases are those polls (the messages of a frame, `controlRun`). Cause, inferred and not observed: a cold runner needs longer than 1 s for a frame and the page's own Monaco start-up. Fix: `expect.poll.timeout` of the browser project is 25 s (`vite.config.ts`), and the polls of `isolation.test.ts` name `slow`.

## Carry-overs

- **US3.1, starter options drift:** `compilerOptions` of `editor.ts` against `options` of `checkPlayable` (now exported): a unit test in `tests/editor.test.ts` compares them, minus what only the checker or only the worker needs. The enum numbers are checked against `typescript`.
- **US2.3, screenshots of the export buttons:** `toolbar-en.png` and `toolbar-ru.png`.
- **US2.2, macOS WebKit:** the whole browser project (7 files, 77 cases, one known failure skipped) ran green on macOS WebKit 27.2 and in Firefox and Chromium on this Mac.
- **AC-28 is not verified.** The exported `gels` project was not run on stackblitz.com; `tsc && vite build` of the exports passes locally (D218). This needs the owner or a session with a browser signed in to stackblitz.com. #305 stays open.

## Not verified, and left to the owner or a later story

- Review findings 8 (a wrong message for a bad pasted link), 10 (the "updated or offline" and worker bars outlive their cause), 11 (focus lost when the Code pane is hidden) and 12 (no visible "Preview" label, R8) are real and small; not fixed here (D220).
- The 375 px look of the link is by eye in Chromium only.
- Stock Safari and Firefox, touch use, a screen reader, `ru` captures by a Russian reader.
- The photograph licence question of the widget epic does not touch the playground.
