# US1.5 (#369): routers and navigations

Node 22.21.1, macOS 27.2 (arm64), Vite 8.4.2, Vitest 5.1.2, merge base `5bf298f`.

## Production is unchanged (AC-05, N01)

`npm run build:all && npm run test:hook && node scripts/check-hook.ts --base 5bf298f`:

```
dist/index.js: identical to 5bf298f
dist/index.cjs: identical to 5bf298f
size: every row equals 5bf298f
the production files hold no hook
```

`npm run build && npm run llm` leaves `llm/` unchanged; `npm run test:llm` passes. `npm run test:consumer` passes. It failed once: the declaration of `routers.ts` named `Parameters` and `NonNullable`, which no declaration may, so the types are spelled out.

## The benchmark of N02 (AC-59)

`npm run bench:hook` (after `build` and `build:dev`), ns per operation as the median of five runs (lowest to highest), one-minute load average 7.9:

| operation | production          | development, no hook | difference |
| --------- | ------------------- | -------------------- | ---------: |
| create    | 46.2 (45.3 to 48.9) | 49.0 (46.2 to 53.8)  |        2.9 |
| write     | 90.8 (88.1 to 94.4) | 90.6 (87.2 to 96.9)  |       -0.1 |

The limit is 15 ns: not breached. A run at load 7 with a busy spell before it read 12.7 and 11.3, with runs spread over 28 to 45 ns. The paths measured are not changed by this story.

## How it works

- **A router** (`src/devtools/routers.ts`) is told once, at the end of `createRouter`, with `location` and `match`, which are handed out to `sources` and `readers` (`handOut` of `signals.ts`). The first navigation (`load`) follows at once, before the guards of the first location run.
- **A navigation** is told after the history has the entry and before `location` is written (D259). The match is computed for the report by the matching of the router; `router.match` is not run.
- **Kinds:** `push`, `replace` (also the current address, and every redirect of a guard), `pop`. A cancelled navigation tells nothing.
- **Where the history holds no route** (hash mode, a fragment that is not a path), nothing is told.

## Criteria

- AC-01 (a navigation of each kind, `dispose`), AC-03, AC-63, AC-73 (`router.link`, and `match`), AC-75 (`push` with a view that throws, and a reader of `location` that throws): `tests/devtools/routers.test.ts`, under `dom-dev` and in three engines.
- AC-05: above.
- AC-07: `tests/devTap.ts` takes `router`, `navigation` and `routerDisposed` and asks the inspect functions about both signals, so the router tests of the library run with a listening tool.
- PC-01: `tests/devtools/flagOn.test.ts` loads `routers.ts` as the first module of a graph.

## Gate

`npm run lint && npm run format:check && npm run typecheck && npm test`: happy-dom (`dom` and `dom-dev`, coverage 100%) 2545 passed and 51 skipped; the library in Chromium (coverage 100%), Firefox and WebKit 1409 passed and 14 skipped each; the browser tests of the playground and of `packages/devtools` and the workspaces pass. At a load average of about 48 six browser tests of the playground failed in Firefox; `npm run test:firefox` on a quieter machine passed whole. `test:hook`, `test:llm` and `test:consumer` pass.

`main` moved three times and was merged in three times; after each merge the whole gate passed again in one run. The last one is at `3749729` (#418, US2.3): 2583 passed and 85 skipped in happy-dom, 1445 and 14 in each engine, the four browser files of `packages/devtools` in each, `test:build` of the workspace, and `check-hook.ts --base 3749729` with both production files identical and every size row equal. The tests of routers take the recording copy of US1.4, `tests/devtools/reportsCopy.ts`.

The Firefox test `scrolls to the top without a transition when the lazy view fails` did not fail in any run.

## Review

`sdd-reviewer` on Opus 5.6: no critical finding, two important and four minor, all fixed: the dom run had no member for routers (AC-07 was not exercised); this record; the report could throw on a location that is no route; handing out `match` was untested; D259 was wrong about `load`; the JSDoc of `navigation` did not say that it comes before the write.

## Deviations from the plan

D259: the module `routers.ts` with its own test file, and `navigation` before the write of `location`.

## Found, not fixed

In hash mode, a back that waits for an async guard while the fragment turns into one that is no route (`#section`) writes `undefined` into `location`: `onPopState` returns for the second change without giving up the first. It is older than this story and needs its own issue.
