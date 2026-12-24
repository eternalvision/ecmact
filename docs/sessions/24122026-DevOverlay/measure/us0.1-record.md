# US0.1 (#361): the dev tools workspace and the plugin's frame

Model: Sonnet 5.6 (`claude-sonnet-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2, Vitest 5.1.2.

## Criteria and requirements

| Item             | Verified by                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| AC-12            | `tests/plugin/plugin.test.ts`: under Vitest, by the mode and by `VITEST`, Vite drops the plugin, so none of its hooks runs        |
| G01 (options)    | `tests/plugin/options.test.ts`, `tests/shared/shortcut.test.ts`                                                                   |
| G02              | `plugin.test.ts`: `resolveConfig` for build, preview and test; a real `vite build` and `vite preview` hold no trace               |
| G03 (tags), G11  | `plugin.test.ts`: the two tags first in `<head>` of a real dev server; with `html.cspNonce` each carries the nonce once           |
| G04              | `tests/shared/top.test.ts`, `tests/{agent,ui}/main.test.ts`; in a browser it is AC-13 (US2.2)                                     |
| G05 (path, base) | `plugin.test.ts`: the scripts under `/` and `/app/`, 404 for everything else under the path, 403 for a foreign `Host`             |
| N07              | aliases, JSDoc, named exports, a test per file (`test:structure`), coverage 100% of `packages/devtools/src`                       |
| Edge: shortcut   | `'Alt+Shift'`, `'E'`, `'Alt+Shift+F1'` stop the server at its start; the same option does not stop `vite build` or `vite preview` |

Tests first: the nine files failed on the missing modules before the code.

## Choices inside the story

- `src/shared/top.ts` (`atTop`) is a file the plan does not list: the top-window guard of both scripts in one place.
- `createPlugin(folder, options)` in `plugin.ts`; `devtools()` in `index.ts` passes the folder of its own build, so the
  tests of the source serve files of their own.
- The path of the host services is `__ecmact-devtools/`. It is served by a middleware registered in `configureServer`
  itself: after Vite's host and CORS checks, before `base` is cut off.
- `transformSource(code, id, root)` and `readFrame(server, url)` are already called by the plugin, so US0.3 and US0.4
  change only their own files.
- `vite` is a peer of the workspace, so `package-lock.json` no longer marks it and its dependencies `"dev": true`, and
  `npm audit --omit=dev` covers them.

## Not verified

- The scripts in a browser (the browser project is US0.2); Vite 8.3.6 (`floor.test.ts`, US0.2).
- A real Vitest run inside an app with the plugin in its config (the fixture of US0.2, PO15).

## Review

No review of its own: the plan reviews US0.1 together with US0.3 and US0.4.
