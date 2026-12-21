# US1.1: the preview page and the bridge (#300)

Verified on 2026-12-21, macOS (darwin arm64), Node 22.21.1, Playwright 1.65.2 (Chromium, Firefox, WebKit), on the branch `feature/300-playground-preview`. Implemented on Sonnet 5.5, reviewed by `sdd-reviewer` on Opus 5.5.

## Criteria

| Criterion              | How it is verified                                                                                                                                                                                | Result |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| AC-02                  | `tests/browser/isolation.test.ts`: `/preview` and `/preview.html` at the top level with a `run` posted to them; a page of `127.0.0.1:4318` that frames the preview and posts `run`; three engines | pass   |
| AC-04, the bridge half | `tests/bridge.test.ts`: the warning text of H07 and the return values of `alert`, `confirm`, `prompt`, `print`, `open`; in three engines no second page opens                                     | pass   |
| AC-03, the built page  | `isolation.test.ts`: the served `/preview` has two inline scripts and the policy names exactly their hashes                                                                                       | pass   |
| Edge (H06)             | `bridge.test.ts`: a second `run`, another source than the parent, another run id, another type, no code                                                                                           | pass   |

The framing case sees the protection it stands for: with `frame-ancestors *` in `headers.ts` it fails in Chromium, Firefox and WebKit (the last two measured by the review), because the frame of the other origin sends `ready` and runs the posted code. So the refusal of a stranger's frame rests on the header alone (H03); the bridge's checks hold for the page alone and for messages from another source.

Each negative case of AC-02 waits for a control run in a frame of the shell before it looks.

## Errors without a line

In the three engines a syntax error, a missing import binding and a rejection with a value that is not an `Error` carry no line. P08 names the line where the browser gives one.

## Review

`sdd-reviewer` (Opus 5.5): no critical finding, two important and four minor, all fixed: the top-level case of `/preview.html` lost its run id in the redirect of the test server, so it passed without the framed check (Cloudflare keeps the query, read in `asset-worker/src/handler.ts` of `cloudflare/workers-sdk`); a run that reloads its frame was run again by the test helper (D199); fixed sleeps without a control; the bundle of the bridge did not resolve aliases; two lines of this record.
