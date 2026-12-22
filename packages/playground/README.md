# ECMact playground

The playground at `play.ecmact.dev`: the specification is `docs/plans/2026-12-20-playground-spec.md`, the plan
`docs/plans/2026-12-20-playground-plan.md`. Private workspace; not published to npm.

## Build

`npm run build` in the root first (the playground takes the library from `dist/`), then
`npm run build --workspace packages/playground`. The build writes `dist/` with the shell, `preview.html`, the runtime
and the declarations under `runtime/<hash>/`, and `_headers`. `PLAY_ORIGIN` (default `https://play.ecmact.dev`) is the
origin of the policies.

## The preview

`preview.html` is served at `/preview` (D198). It carries the importmap and, inline, the bridge of `src/bridge.ts`,
which the build bundles; `_headers` allows both by their hashes. The bridge runs one `run` message of the page that
frames it and posts the console and the errors back.

## The examples

`virtual:examples` is made at build time by the plugin of `vite.config.ts` from `packages/site/src/demos/playable.ts`
(the thirteen examples, their groups, answers and titles in both languages; it imports no library code). The menu in the
toolbar opens one: the source of a demo and the two lines that mount it, or `estimate` as it is, then runs it.
`?example=<id>` opens one at load, an old id opens the demo that answers for it, an unknown id shows a notice.

## Tests

- `npm test --workspace packages/playground`: the unit tests, 100% coverage of `src`.
- `npm run test:chromium`, `test:firefox`, `test:webkit` in the root: they also run `tests/browser/` against a build
  served on `localhost:4317` with its `_headers`, and a second origin on `127.0.0.1:4318`. The files of
  `tests/browser/` are a closed list checked by `npm run test:structure`.
