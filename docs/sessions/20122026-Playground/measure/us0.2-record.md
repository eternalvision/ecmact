# US0.2: the workspace, its build and its test projects (#299)

Measured on 2026-12-21, macOS (darwin arm64), Node 22.21.1, Vite 8.4.2, Playwright 1.65.2, on the branch `feature/299-playground-workspace` from `main` at `3fd2639`. Implemented on Sonnet 5.5, reviewed by `sdd-reviewer` on Opus 5.5.

## Criteria

| Criterion            | How it is verified                                                                                                                                                            | Result                                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| AC-03, the unit half | `tests/build/headers.test.ts` reads the text of `headers()` with `src/build/headersFile.ts`: the policies of H02 to H04 line by line, at most one policy rule per served path | pass                                                                                               |
| AC-34, in part       | `npm run lint && npm run format:check && npm run typecheck && npm test` with the workspace in it                                                                              | pass, 3 min 8 s                                                                                    |
| Edge: a stray file   | `touch packages/playground/tests/browser/stray.test.ts && npm run test:structure`                                                                                             | fails: `browser-only test not on the closed list: packages/playground/tests/browser/stray.test.ts` |

The browser cases see the protections they stand for: with no hash of the importmap in `script-src` the two preview cases fail in Chromium, and without `Access-Control-Allow-Origin` on `/runtime/*` they fail in Firefox. A `knownFailure(999)` written into a file of the playground fails `test:structure` with the path of the file.

## Times (R-P1)

One run each, after removing every `dist/`:

| Command                                                  | Time  |
| -------------------------------------------------------- | ----- |
| `npm run build:all`                                      | 2 s   |
| `npm run test:chromium` (library and playground)         | 11 s  |
| `npm run test:firefox` (library and playground)          | 13 s  |
| `npm run test:webkit` (library and playground)           | 126 s |
| the playground's Chromium run alone, its builds included | 2 s   |

These are times without Monaco: no module imports it yet, so R-P1 is measured again in US1.2. The times of the jobs of `browsers.yml` are those of the pull request.

## What the plan left open

- PG3: Vite 8.4.2 loads `vite.config.ts` with static imports of the TypeScript modules of `src/build/`, written with their `.ts` extension; neither `runnerImport` nor an import by file URL is needed.
- `scripts/check-browsers.ts` also starts Chromium as `channel: 'chromium'`, which the playground's tests use.
- The preview page has its importmap and no bridge yet (US1.1). The hashes of `_headers` are taken from every inline script of the built page, so the bridge is covered when it lands.
- `npm run size` of the workspace (PG15) is not added: its script is US4.1's. `npm run dev` serves the two pages without the runtime and the headers.
- D195: the override of `dompurify`.
- Not verified: how Cloudflare itself answers (`_headers`, the `307`s); US4.2 compares the deployed headers.

## Review

Two important and eight minor findings, none critical. Fixed: `script-src` of the preview narrowed to `/runtime/` with a browser case for H04 (D196); D194 quotes the decision as relayed and names the case of "Run as I type"; the redirects of a folder index follow the documented table; the source map of the runtime is served; US4.2 has more `curl` checks; the deviations are D196 and the engine of the browser run has no default; the build fails on a preview without an importmap; the handoff. Rejected: a `/index.html` rule with the shell's policy, because Cloudflare documents that rules match the requested address and `/index.html` is answered by a redirect (PG6 keeps the shell's policy on `/`).
