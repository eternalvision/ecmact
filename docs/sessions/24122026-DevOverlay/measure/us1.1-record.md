# US1.1 (#365): the flag, the development build and the types

Node 22.21.1, macOS 27.2.1, Vite 8.4.2, Vitest 5.1.2, merge base `792f56b`.

## Production is unchanged (AC-05, N01)

`npm run build:all && npm run test:hook && node scripts/check-hook.ts --base 792f56b`:

```
dist/index.js: identical to 792f56b
dist/index.cjs: identical to 792f56b
size: every row equals 792f56b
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

`npm run build && npm run llm` leaves `llm/` unchanged. `npm run test:consumer` passes.

## Criteria

- AC-04: true trivially for now, because no file of `src` names `__ECMACT_DEVTOOLS__` before the attach of US1.2. The script was tried with the name in `hook.ts`: guarded it passes, unguarded it fails on both production files. US1.2 makes the check require the name in the hook module and in both development files.
- AC-05: above.
- AC-07: `dom-dev` runs every dom test over the development copy with nothing on the global; `dom` and `dom-dev` together pass with 100% coverage. With the alias broken (`flagg$`) the run fails in `tests/devtools/flag.test.ts`.
- AC-62 (structure check): a file of `src` with `import { signal } from '@em/signals/signals'` gives `src/utils/probe.ts takes signal from the public factories` and exit 1. Also caught: a renamed import, `@em/index`, a namespace import, both forms of `export ... from` and a dynamic import; a type import is allowed.
- PC-01: `tests/devtools/flagOn.test.ts` loads every module of `src` as the first of a fresh graph under `dom-dev`. With `hook.ts` made to read `dev` at its top level the file fails.

## Limit of the engine runs

A real engine keeps evaluated modules, so no browser run loads a fresh graph per module. The engines run the circle of the flag and the signals module (flag off, and through `vi.mock` flag on); `hook.ts` has only a type import today and is not in the circle yet. A green CI therefore does not close "WebKit with the form of PO2" for the hook's edge: US1.2 adds it.

## For US1.2 (D238)

In a browser `vi.mock('@em/devtools/flag', () => vi.importActual('@em/devtools/flagOn'))` never settles: the factory waits for `flagOn`, which imports the signals module, which imports the mocked flag. The Chromium run of the library stood still for 34 minutes on it; happy-dom passed. A factory of a mocked flag imports nothing from the circle.
