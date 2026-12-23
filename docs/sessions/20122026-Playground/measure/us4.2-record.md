# US4.2: the Worker and the deployment (#308)

Repository part, 2026-12-23, macOS, Node 22.21 for the gate and the build, Wrangler 4 (`npx wrangler@4`), written on Sonnet 5.5. Nothing was deployed and no DNS or Cloudflare setting was touched (D227).

## What is in the PR

`workers/play/wrangler.jsonc`, the `play` row of `ORIGINS` and the `play` builder in `scripts/build-worker.mjs`, `play` in the matrix of the `worker` CI job, `playLinks.enabled = true`, the `ecmact-play` rows of the runbook, D227.

## Criteria

| Criterion                             | State                                                                                                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H01 (the Worker exists)               | `node scripts/build-worker.mjs play` writes `workers/play/dist` with `_headers`; `wrangler deploy --dry-run -c workers/play/wrangler.jsonc` passes (CI runs the same in `worker (play)` on the PR). |
| AC-03, local half                     | `wrangler dev` on the built output, below. The same rules are tested in `headersFile.test.ts` and `headers.test.ts`.                                                                                |
| AC-03, deployed half                  | **Not verified**: needs the live Worker.                                                                                                                                                            |
| AC-02 on the real origin (by hand)    | **Not verified**: needs the live Worker.                                                                                                                                                            |
| AC-28 on the deployed address         | **Not verified**: needs the live Worker (and stackblitz.com).                                                                                                                                       |
| Look of the links on the site, by eye | **Not verified**: the links exist and are tested (`play.test.ts`, `codeBlock.test.ts`, `demoFrame.test.ts`); they were not looked at on a deployed page.                                            |

## `wrangler dev` against the built output

Local workerd, port 8791 (a stopped session of mine); the host in the policies is rewritten to the local address by workerd, so only the structure counts.

| Path                                   | Answer                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| `/`                                    | 200, shell policy (`default-src 'none'; script-src <origin> ...`)                      |
| `/preview`                             | 200, `sandbox allow-scripts allow-forms; frame-ancestors <origin>; ...`                |
| `/preview.html`                        | 307 to `/preview`, with the preview policy                                             |
| `/%70review`, `//preview`, `/preview/` | 307 to `/preview` (so the page is only served at the address with its policy)          |
| `/runtime/000000000000/index.js`       | 404 with `Cache-Control: public, max-age=31536000, immutable` and CORS `*` (see below) |
| `/nope`                                | 404                                                                                    |

Finding, fixed in this PR: with the rule `/runtime/*` workerd gave `/runtime/000000000000/index.js` (404) the year-long `Cache-Control`. `_headers` now has a rule for each emitted file only (`headers.ts`, `headers.test.ts`: another hash gets no headers), so the row above reads, after the fix, 404 with no `Cache-Control`; the `curl` of the deployed Worker confirms it.

## Steps for the owner after the merge

The dashboard values are in the PR and in the runbook (section 1). Then the deployed checks: `curl -sIL` on `/`, `/preview`, `/preview.html`, one `/runtime/<hash>/index.js`; `curl -sI` on `/runtime/000000000000/index.js`, `/%70review`, `//preview`, `/preview/`; compare with `headersFile.ts`; AC-02 and AC-28 by hand.
