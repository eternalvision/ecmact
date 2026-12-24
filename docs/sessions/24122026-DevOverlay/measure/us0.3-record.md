# US0.3 (#363): the transform that names and places

Model: Sonnet 5.6 (`claude-sonnet-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2, Vitest 5.1.2.

## Criteria and requirements

| Item                       | Verified by                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G07, AC-15 (names, places) | `tests/plugin/transform.test.ts`, "the table of G07": every row is run with a hook on the global, which records name, file, line and column                          |
| AC-15 (map)                | every token of the source has a segment that points at it from the same token; CRLF and a surrogate pair; the composed map of a real dev server (`transformRequest`) |
| AC-15 (no hook)            | the marked fixture and the original give equal values, also with a hook that has no `mark`                                                                           |
| AC-15 (`vite build`)       | a real build of the same fixture holds no `__em_mark__`; `test:build` of US0.2 repeats it on its app                                                                 |
| Edge: parameter `signal`   | marked, without a name                                                                                                                                               |
| Edge: does not parse       | returns nothing, also for a tree too deep to walk                                                                                                                    |
| N07                        | coverage 100% of `packages/devtools/src`                                                                                                                             |

A check outside the tests: 235 files of `packages/site`, `packages/playground` and the templates, 68 of them marked (555 calls), every result parses again, 0.66 ms a file.

## Choices inside the story

- The mark is D240.
- `signal?.(0)` is marked as a whole; a call in the middle of an optional chain is left alone, or the mark would break the short circuit.
- The map has a segment at every word and every other character, written by the module itself (no dependency).
- The transform hook has `order: 'pre'`, so an earlier `pre` plugin cannot move the lines first; files in `cacheDir` are left out (`plugin.ts`).

## Review

`sdd-reviewer` on Opus 5.6, over this story and the merged US0.1.

| Finding                                                               | Verdict and what was done                                               |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1: the mark fused with a keyword (`return(signal)(0)`)                | Agree, a space is put in                                                |
| 2: a file from the root is not enough for `/__open-in-editor`         | Adjust: the mark keeps it, US2.1 adds the root (D240)                   |
| 3: the plugin listed twice declared the helper twice                  | Agree, a marked file is left alone                                      |
| 4: a very deep tree threw out of the transform                        | Agree, inside the `try`                                                 |
| 5: an earlier `pre` plugin moved the lines                            | Agree, `order: 'pre'`                                                   |
| 6: defaults and `??=` were named, the table gives none                | Adjust: the table is followed, no name                                  |
| 7a: the build case built another file                                 | Agree, the fixture is built                                             |
| 7b: virtual ids and a `cacheDir` outside `node_modules`               | Adjust: `cacheDir` is left out; other virtual ids stay marked, harmless |
| 7c: `parseAst` is deprecated in Vite 8.4                              | Reject: the plan names it and Vite exports it                           |
| 8 (US0.1): the host services were unreachable under an encoded `base` | Agree, fixed with a test                                                |

## Not verified

- A browser with the marks (US2.2), Vite 8.3.6 (`floor.test.ts`), Windows paths.
