# US1.4 (#368): errors, stores, resources and requests

Node 22.21.1, macOS (arm64), Vite 8.4.2, Vitest 5.1.2, merge base `384de67`.

## Production is unchanged (AC-05, N01)

`npm run build:all && npm run test:hook && node scripts/check-hook.ts --base 384de67`:

```
dist/index.js: identical to 384de67
dist/index.cjs: identical to 384de67
size: every row equals 384de67
the production files hold no hook
```

`npm run build && npm run llm` leaves `llm/` unchanged; `npm run test:llm` and `npm run test:consumer` pass. The consumer check failed once: the declaration of `data.ts` named `AbortController`, which is not in `consumer/allowed-globals.json`; the key of a request is now its `AbortSignal`.

## The benchmark of N02 (AC-59)

`npm run bench:hook`, run twice, load average about 12, ns per operation (median, lowest to highest run):

| operation | execution | production             | development, no hook   | difference |
| --------- | --------: | ---------------------- | ---------------------- | ---------: |
| create    |         1 | 73.0 (70.9 to 75.5)    | 64.4 (58.9 to 92.0)    |       -8.6 |
| write     |         1 | 117.4 (110.2 to 128.1) | 117.2 (109.0 to 137.5) |       -0.2 |
| create    |         2 | 67.3 (60.1 to 97.3)    | 73.7 (64.9 to 83.3)    |        6.4 |
| write     |         2 | 119.9 (106.9 to 162.0) | 126.6 (115.3 to 147.4) |        6.7 |

The limit is 15 ns: not breached.

## Gate

`npm run lint && npm run format:check && npm run typecheck && npm test` passes: happy-dom (`dom`, `dom-dev`) 2567 passed, 71 skipped; the library in Chromium, Firefox and WebKit 1430 passed, 14 skipped each; playground, `packages/devtools` and the workspaces pass, coverage 100%. `test:build` of `packages/devtools` passes. Under load two runs failed on known flaky tests (`stays fast` of `applyStyleSheets`, an unhandled `Error: no` of `router.test.ts`); the last run is green.

## Criteria

- AC-01: `tests/core/errors.test.ts` (four phases, with and without a handler, and a real component), `tests/store/store.test.ts`, `tests/data/resource.test.ts`, `tests/http/dispatch.test.ts` (success, two failed statuses, timeout, clarified timeout, cancelled before and in flight, network failure).
- AC-03: a throwing member of each new record, one warning each, same files.
- AC-05: above.
- AC-06: `dispatch.test.ts`, the keys of both records and no secret; with `headers: {}` added to a record the test fails (run once).
- AC-07: `dom-dev` passes, `tests/devTap.ts` now reads and asks about the handed-out signals; the Redux bridge tests pass unchanged (K12).
- AC-65: `packages/devtools/tests/browser/plugin.test.ts` gets `report` (the error of the fixture).
- AC-66: `errors.test.ts`. AC-67 and AC-75: `store.test.ts`. AC-73: `store.test.ts` (field), `resource.test.ts` (`user.data`); the router is US1.5.

## Review

`sdd-reviewer` on Opus 5.6: no critical finding, no defect in the product code, the records of `request` hold no header, body or config. Fixed: the AC-66 test could pass without the change; failure records were not compared whole; no cancellation in flight and no real component for the phases; identity not asserted; the tap of AC-07 did not read `.value` of the handed-out signals; JSDoc of `storeChange` and `request.url`; `tellFailure` took the whole config. Recorded in D258: the new module, `handOut`, the resource of a data route.

## Deviations from the plan

D258.
