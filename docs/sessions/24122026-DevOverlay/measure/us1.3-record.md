# US1.3 (#367): components, widgets, `mount` and the inspect functions

Node 22.21.1, macOS 27.2 (arm64), Vite 8.4.2, Vitest 5.1.2, merge base `7c37958`.

## Production is unchanged (AC-05, N01)

`npm run build:all && npm run test:hook && node scripts/check-hook.ts --base 7c37958`:

```
dist/index.js: identical to 7c37958
dist/index.cjs: identical to 7c37958
size: every row equals 7c37958
the production files hold no hook
```

`npm run build && npm run llm` leaves `llm/` unchanged; `npm run test:llm` passes. `npm run test:consumer` passes. It failed once in CI: the declaration of `signals.ts` named `ReturnType`, which no declaration may; `src/types` is unchanged, so the run had not been made locally.

The first form was not identical: `source instanceof ComputedImpl` inside the constructor made the bundler print `var ComputedImpl = class ComputedImpl`. The brand check `#dirty in source` does not name the class.

## The benchmark of N02 (AC-59)

`npm run bench:hook` (the script run twice after `build` and `build:dev`), source of the branch, load average 5.8 (one-minute) after a busy spell, ns per operation as the median of five runs (lowest to highest run):

| operation | execution | production            | development, no hook | difference |
| --------- | --------: | --------------------- | -------------------- | ---------: |
| create    |         1 | 57.0 (53.4 to 59.8)   | 53.1 (51.8 to 59.7)  |       -3.9 |
| write     |         1 | 103.8 (96.4 to 117.0) | 98.5 (95.9 to 112.7) |       -5.3 |
| create    |         2 | 53.4 (49.8 to 65.8)   | 55.3 (46.3 to 63.7)  |        2.0 |
| write     |         2 | 97.3 (94.3 to 100.0)  | 96.4 (95.2 to 101.0) |       -0.9 |

The limit is 15 ns: not breached.

## How it works

- **Elements** (`src/devtools/records.ts`): a component is told at the start of `connectedCallback`, with the props of the `em` call (empty for one the page made itself), so before its bindings and `mounted` run; a widget after `replaceChildren`. `disconnected` follows only a told `connected`. `mount` tells after it placed its children. Without a tap nothing is kept; the props are let go once `component` was told.
- **The graph** (`src/signals/signals.ts`): the sources a tool was told of are kept in a `WeakSet`; the effect of a binding is tied to its node on each run and untied when it is disposed. A computed value is read through a function that the first computed value sets, because only code of the class can read its private fields and a method would stay in the production files. What `sources` and `readers` need is kept only with a tap.
- **A released computed value** (nothing reads it any more) answers `stale` although no source of it may have changed: it let go of its sources and cannot know.
- **Inside `change`** the readers are not invalidated yet, so `read` of a computed value of that source may still answer `fresh`. A tool asks later (C08 does, once per frame).

## Gate

`npm run lint && npm run format:check && npm run typecheck && npm test` passes. happy-dom (`dom` and `dom-dev`, coverage 100%) 2529 passed and 37 skipped; the library in Chromium (coverage 100%), Firefox and WebKit 1394 passed and 14 skipped each; the browser tests of the playground and of `packages/devtools` and the workspaces pass. `test:hook`, `test:llm` and the workspace's `test:build` pass. No known-flaky test failed.

## Criteria

- AC-01 (components, widgets, `mount`), AC-02, AC-64, AC-73 (styled element, `batch`, `readers(tone)`): `tests/devtools/records.test.ts` (`dom-dev` and three engines); AC-02 also in `tests/signals/signals.test.ts`. The plan's table names `tests/widget/widget` for AC-64.
- AC-03 (the new members): `records.test.ts`, the throwing members, one warning each.
- AC-05: above.
- AC-07: `tests/devTap.ts` asks `read`, `readers` and `sources`, shadow roots included, and `afterEach` fails a test when one threw.
- AC-73 (store, router, resource): US1.4 and US1.5.

## Review

`sdd-reviewer` on Opus 5.6: no critical finding. Fixed: a component whose connection threw was never reported; the AC-07 run could not fail on a throwing inspect function; no test of `inspect` inside `attach`; props kept without a tool; no visited set in the two walks; `readers` answered for a source of another copy; the "once" of a warning and the pause and resume of a binding were untested. Recorded and left: `read` inside `change`.

## Deviations from the plan

D246: the module `records.ts`, the tests on a real copy instead of `vi.mock`, and the report at the start of `connectedCallback`.
