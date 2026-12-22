# US1.2: the shell and the editor (#301)

Measured on 2026-12-22, macOS (darwin arm64), Node 22.21.1, Vite 8.4.2, Playwright 1.65.2, on the branch `feature/301-playground-editor` from `main` at `270b3fc`. Implemented on Sonnet 5.5; reviewed by `sdd-reviewer` on Opus 5.5.

## Criteria

| Criterion     | How it is verified                                                                                                                                                                                                                                                                                                 | Result                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| AC-07         | `editor.test.ts` (browser): types `signal(1).` and reads the suggestion list for `value` and `peek`; types `mount` after its import and reads the hover for its JSDoc ("Appends children to a container")                                                                                                          | pass in Chromium, Firefox, WebKit |
| AC-08         | browser: `signal<number>('a');` gives "1 error" and a squiggle, the replacement `signal<number>(1);` gives "0 errors"                                                                                                                                                                                              | pass in the three engines         |
| AC-09         | browser, `colorScheme: 'dark'`: the editor has `vs-dark`; a capture listener from `addInitScript` reads `defaultPrevented` of `Ctrl+S` and `Ctrl+Enter` after the page's listeners (`true`); light mode has `vs`. The call of the share hook is the unit test of `shell.ts`, because the hook is empty until US2.2 | pass in the three engines         |
| AC-10         | browser: `page.route` answers `types.json` with 404, so the editor opens, takes input and shows the bar "completion is off"; the worker script answered 404 shows the bar of E06 with a Reload button and no `pageerror`                                                                                           | pass in the three engines         |
| AC-36         | `tests/messages.test.ts`: `// @ts-expect-error` on an object that lacks a label and on one with an extra label; `npm run typecheck`                                                                                                                                                                                | pass                              |
| H02           | `isolation.test.ts` and the cases of `editor.test.ts` read `securitypolicyviolation` after Monaco has opened, a suggestion list and a squiggle have been shown: none                                                                                                                                               | pass in the three engines         |
| N03, N04      | the narrow viewport case: tabs and the folded toolbar work with mouse and arrows; the language is read from `?lang`, switched without losing the fragment                                                                                                                                                          | pass                              |
| Unit coverage | `npm test` of the workspace, 143 tests, 100%                                                                                                                                                                                                                                                                       | pass                              |

Full gate (`npm run lint && npm run format:check && npm run typecheck && npm test`): green, 4 min 2 s.

## What the first runs found

- Monaco takes the first keys after a programmatic `focus()` for nothing: the browser cases click `.view-lines` and type with a 30 ms pause.
- The starter code of the first draft imported `signal` and did not use it, so `noUnusedLocals` gave one error at the start (D202).
- With a worker script answered 404, Monaco logs "Could not create web worker(s)" and rethrows the worker's `error` event; the page sees `Uncaught [object Event]`. `createEditor` handles that event (D202).

## Sizes (gzip level 9, the test build)

| Part                                         | Size        |
| -------------------------------------------- | ----------- |
| the shell and Monaco's editor (`index-*.js`) | 1 014 549 B |
| TypeScript worker                            | 1 488 546 B |
| editor worker                                | 98 769 B    |
| the stylesheet (Monaco's included)           | 28 273 B    |

`npm run size` and the budgets are US4.1's (PG15); these numbers are for the record.

## R-P1: the time of Monaco's build

`vite build` of the playground on this machine: 1.4 s. The time of the browser jobs in CI is added to the pull request.
