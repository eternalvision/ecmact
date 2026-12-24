# US1.2 (#366): the attach and the signal records

Node 22.21.1, macOS 27.2.1 (arm64), Vite 8.4.2, Vitest 5.1.2.

## Production is unchanged (AC-05, N01)

`npm run build:all && npm run test:hook && node scripts/check-hook.ts --base origin/main` (at `87d590c`):

```
dist/index.js: identical to origin/main
dist/index.cjs: identical to origin/main
size: every row equals origin/main
the production files hold no hook
```

| script                                               | minified |  gzip | brotli |
| ---------------------------------------------------- | -------: | ----: | -----: |
| a counter widget                                     |    10.82 |  4.54 |   4.09 |
| the widget of the starter template                   |    13.36 |  5.46 |   4.89 |
| the one bundle of the 22 widgets of the site gallery |   185.14 | 53.09 |  44.63 |
| the whole library                                    |    44.85 | 17.28 |  15.68 |
| a router app                                         |    24.56 |  9.72 |   8.80 |
| conditions                                           |     8.52 |  3.63 |   3.28 |
| a virtual list                                       |    10.08 |  4.29 |   3.88 |

`npm run build && npm run llm` leaves `llm/` unchanged; `npm run test:llm` passes. `src/types` is unchanged, so `test:consumer` was not run.

The first form, with `hook.ts` importing `warn`, was not identical: `warn.ts` moved up in both files. D242.

## The benchmark of N02 (AC-59)

`node scripts/bench-hook.mjs` (`npm run bench:hook`), source of `966fb87`, load average 7.8, two executions, ns per operation as the median of five runs (lowest to highest run):

| operation | execution | production          | development, no hook | difference |
| --------- | --------: | ------------------- | -------------------- | ---------: |
| create    |         1 | 43.3 (42.2 to 48.1) | 44.3 (42.6 to 45.0)  |        1.1 |
| write     |         1 | 85.1 (83.8 to 90.5) | 84.8 (83.8 to 90.1)  |       -0.4 |
| create    |         2 | 44.5 (44.1 to 47.7) | 44.7 (43.3 to 48.3)  |        0.2 |
| write     |         2 | 89.1 (85.4 to 90.7) | 84.8 (83.8 to 89.9)  |       -4.3 |

The limit is 15 ns: not breached. N03 comes with the agent (US2.1).

## The engines and the import circle (R-P3)

The library tests pass in Chromium, Firefox and WebKit, `tests/browser/copies.test.ts` included. It loads four further development copies, entered through the signals module, the hook, the flag and the index, so each engine runs the circle of flag, signals and hook with the switched flag. No engine failed on it.

## How the copies of AC-09 are loaded

The plan had this as not verified. A small plugin of the `browser` project (`vite.config.ts`, `ecmact:copies`) keeps the query `?ecmact-copy=<name>` on every source module that such a module imports, and takes `flagOn` for the flag. It needs no build and no `vi.mock`.

## Criteria

- AC-01 (signal, computed), AC-03: `tests/devtools/hook.test.ts`, the recording tap, the throwing tap and the refused hooks (null, a string, a function, protocol 2, no `attach`, a throwing `attach`).
- AC-04: `check-hook.ts` requires the name of the global in `devtools/hook.ts` and in both development files, and in no other file of `src` and no production file.
- AC-05: above.
- AC-07: `tests/devTap.ts` is the tool of `dom-dev`; `tests/devtools/flag.test.ts` fails when it no longer attaches.
- AC-09: `tests/browser/copies.test.ts`, three engines.
- AC-59: above.
- AC-62 (records): `tests/devtools/flagOn.test.ts`, under `dom-dev`: `show`, `virtualList`, `styled` under a theme, a router with an outlet, a store field, a widget with an attribute and a resource; only the two signals of the fixture are told. It stands there and not in `hook.test.ts`, which mocks the flag and so cannot load a whole copy.
- AC-66 (`signal`, `change`): `hook.test.ts`, "charges no effect with what the tap reads".
- PC-01: `flagOn.test.ts`, each module of `src` first in a fresh graph attaches once under `dom-dev` and not at all with the production flag; a throwing `attach` is said once through three entries.
- PC-02: `check-hook.ts` loads both development files under a tool: they name the version of `package.json` and hold no description and no repository address of it.

## The gate

On the tree with `main` at `87d590c` taken in: `npm run lint && npm run format:check && npm run typecheck && npm test` passes. happy-dom (`dom` and `dom-dev`, coverage 100%) 2501 passed and 11 skipped; the library in Chromium, Firefox and WebKit 1369 passed and 12 skipped each; the browser tests of the playground and of `packages/devtools` and the workspaces pass. `npm run test:hook`, `test:llm` and the workspace's `test:build` pass. Other sessions shared the machine: a run that met a taken port 4318 was repeated after it.

## Review

`sdd-reviewer` on Opus 5.6: no critical finding, three important and five minor, all accepted and fixed: a production copy loaded from the source attached (D242); nothing noticed a `dom-dev` without its tool; this record and D242 were missing; the check of the throwing `attach` could pass empty; a missing development file crashed the check; an unused field; a wrong count in a comment; sources compared by shape instead of identity.

## Not verified, and for the next stories

- `inspect` returns empty answers until US1.3. A tool that calls it inside `attach` runs before the signals module is evaluated.
- A library test of speed, `applyStyleSheets` "stays fast on unnamed rules", fails on this machine at a load average above about 30, in the production project too.
- `docs/decisions.md` of `main` holds a stray `||||||| e8e8009` line in D238; not changed here.
