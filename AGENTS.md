# ECMact

Handoff and state: `docs/handoff.md` · plans: `docs/plans/` · conventions: `CONTRIBUTING.md`

Tracker: GitHub Issues of `eternalvision/ecmact`. Branches: `feature/<issue number>-<slug>` from `main`.

## Autonomy (owner decision 2026-11-13)

This project is an explicit exception to the global rules "commit and push only when the owner asks" and "stop at the end of every phase":

- When a phase ends, write the handoff, commit, push, and start the next phase in a new session without asking.
- Decide every question yourself except the critical ones: a breaking change of the 3.x API, a tag or npm publish, a new runtime dependency, deleting data.
- Widget set epic #240 (owner decision 2026-12-20): sessions merge each story PR into `main` themselves once CI is green and the required review is done, the flip of US6.2 included.
- Claude Code plugin epic #283 (owner decision 2026-12-20, D181): sessions merge each story PR into `main` of `eternalvision/ecmact` and `eternalvision/ecmact-claude` themselves once CI is green and the required review is done.
- Playground epic #288 (owner decision 2026-12-20, D182): sessions merge each story PR into `main` themselves once CI is green and the required review is done, except US4.2, which publishes the playground and waits for the owner.
- Dev overlay #289 (owner decision 2026-12-24, D234): sessions merge each story PR into `main` themselves once CI is green and the required review is done. Tags and npm publications stay the owner's.
- The check `optional / webkit (macos-latest)` of `webkit-macos.yml` is not required: do not wait for it and do not rerun it when macOS gave no runner. Read its log when it ran and failed (D208).
- Commits stay one-line Conventional Commits with no attribution. Tags still need the owner's explicit request (see Boundaries).

## Gate before a commit

```bash
npm run lint && npm run format:check && npm run typecheck && npm test
```

`npm test` runs the structure check, happy-dom, then the library tests and the browser tests of `packages/playground` and `packages/devtools` in Chromium, Firefox and WebKit (headless), then the workspaces. It needs the engines: install them once with `npm run browsers:install` (a missing engine stops its script with that command in the message). Single runs: `test:dom`, `test:chromium`, `test:firefox`, `test:webkit`, `test:browsers`. `npm run test:ci` is `npm test` without the engines; CI runs it in `check` and runs the engines in the reusable `browsers.yml`.

When a file under `packages/create-ecmact/template` changes, also `npm run build:all && npm run test:template`.

When a file under `src`, `packages/site/src/content` or `packages/site/src/demos`, or the `version` or `description` of the root `package.json`, changes, also `npm run build && npm run llm` and commit `llm/`. `npm run test:llm` (after the build; CI runs it) checks all of `llm/`, and the copy in `packages/site/dist` when there is one, so run `npm run build:all` before it; `npm test` checks the files that need no build. A conflict in `llm/` is never solved by hand: take `main` in and run the pair again.

When a file under `workers/` or `scripts/build-worker.mjs` changes, also `node scripts/build-worker.mjs all` (the output is `workers/<name>/dist`; CI runs it per Worker with a Wrangler dry run, D225).

When a file under `packages/devtools` changes, also `npm run test:build --workspace packages/devtools` (CI runs it in `check`, with `size` of the workspace).

When a file under `src` changes, also `npm run build:all && npm run test:hook` (the production files hold no hook of the dev tools); a story of the hook also runs `node scripts/check-hook.ts --base <merge base>`, which compares the production files and the size rows.

When a file under `src/types` changes, also `npm run build && npm run test:consumer` (it needs the network and is outside the gate).

## Boundaries (never cross)

- The API of 3.x is stable: nothing documented is removed or changes its behaviour within 3.x. A breaking change needs the owner's decision and a new major version.
- A tag `v*` or `create-ecmact-v*` publishes to npm. Never create or push a tag without the owner's explicit request.
- No runtime dependencies in the library.
- Local tests run on Node 22, as CI does. On Node 26 six tests of `create-ecmact` fail for a reason that is not in the code.

## Conventions

- Imports only through the aliases (`@em/...`, `@site/...`, `@tests/...`, `ecmact`), never relative.
- Every function, interface and interface member in `src` has a JSDoc block; tests are exempt.
- Tests pass in every engine. In a browser run replace a replaceable global with `vi.stubGlobal` inside the test and restore it with `vi.unstubAllGlobals`; hide a missing element method for one test with `vi.spyOn(..., 'attachInternals', 'get')` or a shadowing subclass, never delete the real one; read `document`, `location`, `HTMLElement` and `trustedTypes` through `src/utils/env.ts` and replace them with `vi.mock('@em/utils/env', ...)`. The files of `tests/browser/` are a closed list checked by `test:structure`; a new browser-only area needs the owner's decision. The owner's two exceptions so far: `packages/playground` (D180) gets its own browser project with its own closed list, run in the three engines by `browsers.yml` against a local server that applies its `_headers`; `packages/devtools` (D233) gets one the same way, against the dev server of a fixture app.
- A test that fails in one engine because of a library defect: propose the issue to the owner and open it after the owner's yes, then add `{ issue, engine, file, test }` to `tests/knownFailures.ts`, then write the test as `it('name', knownFailure(issue), ...)`. While the defect exists the run is green; once the test passes, the run fails on purpose until you remove the mark and the entry. Do not fix the defect in the same change and do not skip the test.
- Every `src/**/x.ts` has `tests/**/x.test.ts`; coverage is 100% in the library and in the site.
- Named arrow function exports, no default exports.
- The site documentation exists in English and Russian block for block: the same blocks in the same order with the same facts, code spans and links, and sentences written for each language (a test checks the code spans and links). A change in `packages/site/src/content/docs/x.ts` needs the matching change in `ru/x.ts`. The writing rules and the glossary are in `CONTRIBUTING.md`, "Writing the documentation".
- A measured number in the documentation comes from `npm run size` or `npm run bench` and says where it was measured.
