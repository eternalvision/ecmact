# US2.1: the examples of the gallery (#303)

Measured on 2026-12-22, macOS (darwin arm64), Node 22.21.1, Vite 8.4.2, Playwright 1.65.2, on the branch `feature/303-playground-examples` from `main` at `de0623f`. Implemented on Sonnet 5.5; reviewed by `sdd-reviewer`.

## Criteria

| Criterion                  | How it is verified                                                                                                                                                                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-11, AC-12               | browser `examples.test.ts`: `?example=gels` shows `Usher` in the frame; Monaco's find selects `'Usher`, `s` is typed, `Ctrl/⌘ + Enter` shows `Ushers`                                                                                                                                                                          |
| AC-18 (`fieldbook`)        | browser: `fieldbook` runs (a node in `#app`); `localStorage.setItem('a', '1')` appended to its code gives a `SecurityError` line in the console                                                                                                                                                                                |
| AC-24                      | browser: each of the thirteen is picked in the menu after Reset; a node in `#app` of the real frame and no console line with an error, no error of the shell page; `atlas` opens its teaser. Chromium, Firefox, WebKit                                                                                                         |
| AC-25                      | unit `examples.test.ts` (`menuModel`: five groups, `start` first, titles per language, the `select` written again on a language switch); browser: 13 options in `optgroup`s with English labels for `lang=en` and Russian for `lang=ru`                                                                                        |
| AC-26                      | unit and browser: `?example=counter` selects `exposure` and runs it; `?example=nope` shows "There is no example nope" and runs nothing                                                                                                                                                                                         |
| AC-05 (`?example=<img …>`) | unit and `isolation.test.ts`: the notice holds the characters as text, no `img`, no dialog, no policy violation                                                                                                                                                                                                                |
| X04, PG9                   | site `demos/playable.test.ts`: every entry equals the registry (group, answers, source, English title), the Russian and English titles equal `content/messages.ts`, the module graph read from the files holds no `ecmact`, `@em`, `demos/<id>` or `content/messages` module (the text of a template literal is not an import) |
| Owner item                 | unit `run.test.ts`, `shell.test.ts`; browser (viewport 600 px): `Ctrl+Enter`, the Run button (after opening the menu) and picking an example each select the Result tab; Run as I type does not                                                                                                                                |
| Unit coverage              | workspace 100%; site 100% (`npm test`)                                                                                                                                                                                                                                                                                         |

## The review (`sdd-reviewer`, Opus 5.6)

No critical finding. Agreed and fixed: the notice of an unknown `?example` was hidden with the folded toolbar on a narrow screen (now in `Shell.bars`, browser case at 375 px); AC-18 now clicks "One more Wren" and expects `8 Wren` and the storage message before the `SecurityError`; the module-graph guard reads side-effect and dynamic imports and strips `.ts` (it still reads text, not Vite's graph); the plugin watches the demos in dev; the notice caps and wraps a long id and an empty id is no example; AC-24 counts `li[data-level="error"]` and has its own timeout; the focus goes to the Result tab when the key hides the code pane. Left open: undo of an opened example and re-picking the same one (US2.2); captures W1/W2 (US4.1).

## What was checked first (PG9, "not verified")

`runnerImport` of Vite loads `playable.ts` with its `?raw` imports and the `@site` alias (`configFile: false`, one alias), so the plugin of `vite.config.ts` serves `virtual:examples` and the fallback of PG9 (importing `@site/demos/playable` into the shell) is not used. `llm/` did not change: the texts of the demos and of the documentation are the same.

## Not verified

The first `?example=` run waits for the worker as the editor does (15 s); on a cold CI runner the case relies on `openShell` waiting for `0 errors` first. Touch use of the menu. The look of the `select` (a native control, not designed).
