# ECMact playground

The playground at `play.ecmact.dev`: the specification is `docs/plans/2026-12-20-playground-spec.md`, the plan
`docs/plans/2026-12-20-playground-plan.md`. Private workspace; not published to npm.

## Build

`npm run build` in the root first (the playground takes the library from `dist/`), then
`npm run build --workspace packages/playground`. The build writes `dist/` with the shell, `preview.html`, the runtime
and the declarations under `runtime/<hash>/`, and `_headers`. `PLAY_ORIGIN` (default `https://play.ecmact.dev`) is the
origin of the policies; `PLAY_LIBRARY` (default the root `dist/`) is the folder of the library's build.

## The preview

`preview.html` is served at `/preview` (D198). It carries the importmap and, inline, the bridge of `src/bridge.ts`,
which the build bundles; `_headers` allows both by their hashes. The bridge runs one `run` message of the page that
frames it and posts the console and the errors back.

## The examples

`virtual:examples` is made at build time by the plugin of `vite.config.ts` from `packages/site/src/demos/playable.ts`
(the thirteen examples, their groups, answers and titles in both languages; it imports no library code). The menu in the
toolbar opens one: the source of a demo and the two lines that mount it, or `estimate` as it is, then runs it.
`?example=<id>` opens one at load, an old id opens the demo that answers for it, an unknown id shows a notice.

## Share links, the draft and the address

The format is D174, written in `src/share.ts`, which imports nothing, so another tool can read this and write links
(the plugin of #283, the guides of the site):

```
https://play.ecmact.dev/#code=v1.<base64url of deflate-raw of the UTF-8 code>
```

- `v1.` names the format. Anything else after `#code=` is refused.
- The value is base64url without padding (`A-Z a-z 0-9 - _`) of the raw deflate (RFC 1951, no zlib or gzip header) of
  the UTF-8 bytes of the code. `decode` keeps a byte order mark; the editor does not, so a link that starts with one opens without it.
- At most 1 MiB (1 048 576 bytes) once inflated (`maxCodeBytes`). `decode` reads the output chunk by chunk and stops
  at the cap, and refuses an encoded value longer than 16 000 characters (`maxEncodedLength`) before it decodes it, so a
  deflate of zeros costs no more than a few kilobytes of work.
- Share refuses a link whose whole address is longer than 8 000 characters (`maxLinkLength`, S03). A tool that writes
  links should keep to that too; a value up to `maxEncodedLength` still opens.
- A link that cannot be read (unknown version, bad base64url, failed inflate, over the cap, not UTF-8) opens the
  default example with a bar, and the address stays as it was.
- The code of a link is shown and never runs on its own: the preview waits for a click on "Run the code of this
  link" (Q10). Examples (`?example=<id>`) and the default example run at once.

What opens, in order (S02): `#code`, then `?example`, then the draft, then the default example `estimate`. The draft
is one slot, `ecmact-play:draft` in the `localStorage` of the shell, written 500 ms after the last key and before a run
of code that is not an example or an unedited link. The first edit drops `#code` and `?example` from the address.
Reset and the choice of an example ask before they replace code that is not recoverable (D215).

## Export and Copy code

"Open in StackBlitz" (D176, D218) sends the code of the editor as `src/main.ts` of a Vite project of four files
(`index.html`, `package.json`, `src/main.ts`, `tsconfig.json`, the options of the `create-ecmact` template) to
stackblitz.com with `openProject` of `@stackblitz/sdk`, `{ newWindow: true }`: the SDK submits a hidden form with
`target="_blank"`, so no frame and no WebContainer runs on the play origin. The project is called after the open
example, or "ECMact playground", and asks for `ecmact@^<version of the build>`. "Copy code" always copies the code,
because a blocked tab cannot be seen. The bar that refuses a long link has the export button too.

## Sizes

`npm run size --workspace packages/playground` (after a build) prints the gzip size, level 9, of the shell without
Monaco, of the first load on the main thread, of the editor worker, of the TypeScript worker and of the runtime, and
exits with 1 when one of the four budgets of `scripts/size.mjs` (PG15) is over. `npm test` runs it after the unit
tests when a build in `dist` exists and says so when none does. A breach goes to the owner with
options: delay the worker until idle, drop languages of Monaco, or accept it.

## Accessibility

`tests/browser/access.test.ts` runs `axe-core` (a development dependency, injected with `evaluate` because the policy
of the shell refuses a script tag) on the shell in both languages and both colour schemes, on the folded toolbar of
the narrow layout and walks the toolbar with Tab. Monaco's own DOM and the preview frame are left out of the run; the
findings in Monaco are listed in `docs/sessions/20122026-Playground/measure/us4.1-record.md`.

## Tests

- `npm test --workspace packages/playground`: the unit tests, 100% coverage of `src`.
- `npm run test:chromium`, `test:firefox`, `test:webkit` in the root: they also run `tests/browser/` against a build
  served on `localhost` with its `_headers`, and a second origin on `127.0.0.1`, both on free ports. The files
  of `tests/browser/` are a closed list checked by `npm run test:structure`.
