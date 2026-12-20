# Handoff: the playground at play.ecmact.dev, F2 written (2026-12-20)

State: F2 of #288. Plan 1.1 `docs/plans/2026-12-20-playground-plan.md` is written and waits for the owner's approval and his answers to Q-A to Q-C. Written on Opus 5.5 (the session was started on it, not on Fable); reviewed by `sdd-reviewer` (Opus 5.5): sixteen findings, all accepted and worked into plan 1.1 (section 11). Spec 1.1 approved (D180).

Done: eleven stories in five phases (P0 spike and workspace; P1 preview, editor, run; P2 examples, share, export; P3 links from the site; P4 closing and deployment), the plan's decisions PG1 to PG17, the coverage table of the 47 requirements, the F3 table of eleven issues (not created).

Next step: the owner approves the plan, answers Q-A (who merges), Q-B (parent of the issues), Q-C (the guide link computed at render), and says "create"; then F3, then US0.1 (the spike) in a new session on Sonnet through `sdd-implementer`.

Open questions: Q-A, Q-B, Q-C of section 8 of the plan.

Depends on #285: only US4.2 (the Worker `play.ecmact.dev`, the deployed headers). Everything else builds and tests on a local server that applies `_headers` (PG4, PG6).

Found, outside the task: `typescript@latest` on npm is 7.x; anything that reads `typescript` at run time pins 6.x (US3.1 uses the repository's 6.0.3). Monaco 0.58 carries TypeScript 5.9.3 (R3, checked in the spike).

Risks: R-P1 build time of Monaco in `browsers.yml`, R-P2 `_headers` semantics, R-P3 the spike's gate, R-P4 the endless loop, R-P5 overlap with the widget set flip in `messages.ts`; R1 to R8 of the spec.

Decisions (do not reopen): D170 to D180; PG1 to PG17 are the plan's and stand unless the owner reverses one.

Materials: the spec, the plan, `docs/sessions/20122026-Playground/`, PR of `feature/288-playground-plan`.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US0.1, the spike of D172.
