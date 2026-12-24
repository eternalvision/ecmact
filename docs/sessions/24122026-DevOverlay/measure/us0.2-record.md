# US0.2 (#362): the browser project, the fixtures and the build check

Model: Sonnet 5.6 (`claude-sonnet-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2 and 8.3.6, Vitest 5.1.2, Playwright 1.65.2.

## Criteria and requirements

| Item                   | Verified by                                                                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-11                  | `scripts/check-build.mjs`: `vite build` with and without the plugin, also `--mode development`: 16 files, equal sizes, no trace; `vite preview` |
| AC-12                  | `check-build.mjs` runs `fixtures/tests/counter.test.ts` under Vitest with the plugin in the config                                              |
| AC-58                  | `npm run size` of the workspace prints the four numbers; `check` runs it and `test:build`; the browser project is in the three engine scripts   |
| G02, N07               | the two above; `test:structure`, lint, format, typecheck                                                                                        |
| Edge: stray file       | run once with `tests/browser/stray.ts`: `test:structure` failed, "browser-only test not on the closed list"                                     |
| Edge: writers          | `fileParallelism: false` in the browser project                                                                                                 |
| Edge: clean clone      | `test:build` passed after `dist/` of the root and of the workspace were removed                                                                 |
| Edge: the second state | `plugin.test.ts` installs a stand-in library with `build:dev`, without and with the `development` condition                                     |

The checks were seen failing: with the plugin off the two tag cases fail; with `apply: () => true` `test:build` stops on a
trace in `index.html`.

## Numbers

`npm run size`, this commit: the agent 73 bytes gzip, the indicator 89, the panel and the fonts not built yet.

Engine jobs in CI (R-P2, the story reports above 12 minutes), pull request 396 at `522e901` with US0.3 and US1.1 in:
chromium 2 m 55 s, firefox 3 m 45 s, webkit 5 m 23 s. `check` with `test:build`: Node 22 4 m 39 s, Node 24 3 m 47 s. The
optional WebKit on macOS passed in 6 m 11 s. All far below the limit.

With US1.1 in `main` the setup runs in its second state: the installed package gets `dist/dev/` and the condition.

## Choices inside the story

- The preparation of the fixture lives in `tests/browser/setup.ts`, which `check-build.mjs` runs with Node, so it imports no alias.
- The dev server runs in a child process without the variables of Vitest, or the plugin would leave itself out.
- The strict policy is sent for `strict.html` only; that page imports no stylesheet, because the dev server would add a `<style>`.
- D239: `floor.test.ts` and free ports.

## Review

`sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`): no critical, 2 important, 5 minor. Fixed: Tailwind was not applied to its
page (`configure` styles do nothing in light DOM) while the case passed; a server stayed alive when a run ended early; the
floor build woke the watcher of the shared server; the 3.1.2 page did not prove its version; the fixture's test did not
notice an active plugin; nothing type-checked the fixtures (now `test:build` does). Not fixed: two runs at once in one
checkout break each other, because both rebuild; the scripts and CI run the engines one after another.

## Not verified

- AC-13, AC-16, AC-17, AC-18 and the marks in a browser: the scripts do nothing yet, the pages are only shown to load.
- Windows.

## For the owner

`npm audit` reports GHSA-p4f5-76q4-ffq7 (critical, remote code execution on a network-exposed dev server) for Vite
8.3.0 to 8.3.6. 8.3.6 is the lower end of the peer range (`^8.3.6`), installed here as a development alias only.
Raising the range changes the specification, so it is not done here.
