# US0.4 (#364): the `frame` service

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2, Vitest 5.1.2.

## The request

`<base>__ecmact-devtools/frame?url=<address of the frame>&line=<n>&column=<n>`, line and column from 1 as the engines give them. The answer is `{ file, path, line, column, first, lines }`: `file` is absolute (for `/__open-in-editor`), `path` is from the root of the project, `first` is the number of the first of `lines`. Anything else is a 404.

## Criteria and requirements

| Item           | Verified by (`tests/plugin/frame.test.ts` unless named)                                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-14, refused | `/etc/passwd`, `../../package.json` and their encoded forms; served modules outside `fs.allow`, in `fs.deny`, behind a link to outside; over HTTP `/@fs/etc/passwd` is a 404           |
| AC-14, mapped  | a `.ts` file with types removed above the line; a linked package outside the root; `base: '/app/'`                                                                                     |
| G05            | only served modules (nothing is transformed for a request); `server.fs` on the module and on the source of its map; a foreign `Host` is 403 and a foreign `Origin` gets no CORS header |
| PO10           | a stale `t` against `lastHMRTimestamp`, an inline script, the look-up by file without a query                                                                                          |
| `sourceMap.ts` | `tests/plugin/sourceMap.test.ts`                                                                                                                                                       |
| N07            | coverage 100% of `packages/devtools/src`                                                                                                                                               |

Tests first: 16 tests failed on the empty `readFrame` before the code. The limits on modules, sources, `server.fs`, `?` and `#`, inline scripts, the stale stamp, `base`, served code and addresses with a scheme were each removed once by hand, and a test failed each time.

## Choices inside the story

- A module without a source map is its own source: the lines are read from its file, after `server.fs`, because the served code has rewritten imports. A file with another number of lines than the code is refused. A map without sources (`{ mappings: '' }`) is refused.
- The look-up by file answers only when exactly one served module matches.
- A `?` or `#` in a resolved path is refused: Vite's check would cut the path there.
- A map or a plugin that makes the reader throw gives a 404, not a 500.
- `base` was encoded twice in `plugin.ts` (US0.1) and in the first version of `frame.ts`. US0.3, merged first, fixed `plugin.ts` the same way; `frame.test.ts` asks a marked file over HTTP under a plain `base`, one with a space and a Cyrillic one, with the foreign `Host` and `Origin` under each.

## Known limits

- After a hot update, a module above the changed one (for a change of a style sheet, its importer) is stamped by Vite although its file did not change. Its frames are 404 until the page reloads, and show as the browser gave them (E04). This follows PO10; a rule by the file's own change would need a record of changes in the plugin.
- With `server.hmr: false` Vite stamps nothing, so a tab that was not reloaded can get a line of the new code.
- The host of the address plays no part. The page must ask only for frames of the dev server's own origin (US2.5).
- A file name with a literal `%` is refused.
- A plugin of the project that moves lines and gives no map goes unnoticed in a marked file, which has the map of the transform: the line is then wrong. The count of lines guards only an unmarked file.
- In a `.js` file the column of code on the same line as an import is off, because Vite rewrites the address without a map.

## Not verified

- Windows paths (the drive in `/@fs/C:/` and network shares).
- Vite 8.3.6 (`floor.test.ts`, US0.2); the addresses of real stacks in the three engines (US2.5).

## Review

One review, on the diff and the path from the request to `readFrame`: no way found to read what Vite does not already serve. Twelve findings. Fixed: lines of a module without a map, the 500 on broken maps, a line too large, `html-proxy` in a file name, an encoded query, the missing tests, two modules of one file, a URL in `sourceRoot`, the AC-14 request over HTTP. Left as known limits: the stale rule (above), the origin of the address, `hmr: false`, a literal `%`.

A second review by Opus 5.6 after `main` (US0.3) was merged in, on `plugin.ts` with `frame`: nothing of US0.3 lost, no Critical or Important finding. Two Minor ones are known limits above; the third is in the handoff.
