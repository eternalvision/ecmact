# US1.1: the preview page and the bridge (#300)

Verified on 2026-12-21, macOS (darwin arm64), Node 22.21.1, Playwright 1.65.2 (Chromium, Firefox, WebKit), on the branch `feature/300-playground-preview`. Implemented on Sonnet 5.5, reviewed by `sdd-reviewer` on Opus 5.5.

## Criteria

| Criterion              | How it is verified                                                                                                                                                                                | Result |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| AC-02                  | `tests/browser/isolation.test.ts`: `/preview` and `/preview.html` at the top level with a `run` posted to them; a page of `127.0.0.1:4318` that frames the preview and posts `run`; three engines | pass   |
| AC-04, the bridge half | `tests/bridge.test.ts`: the warning text of H07 and the return values of `alert`, `confirm`, `prompt`, `print`, `open`; in three engines no second page opens                                     | pass   |
| AC-03, the built page  | `isolation.test.ts`: the served `/preview` has two inline scripts and the policy names exactly their hashes                                                                                       | pass   |
| Edge (H06)             | `bridge.test.ts`: a second `run`, another source than the parent, another run id, another type, no code                                                                                           | pass   |

The framing case sees the protection it stands for: with `frame-ancestors *` in `headers.ts` it fails in Chromium, because the frame of the other origin sends `ready` and runs the posted code. So the refusal of a stranger's frame rests on the header alone (H03); the bridge's checks hold for the page alone and for messages from another source.
