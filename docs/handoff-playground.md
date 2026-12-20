# Handoff: the playground at play.ecmact.dev, F2 approved (2026-12-20)

State: F2 of #288. Plan 1.1 `docs/plans/2026-12-20-playground-plan.md` is approved by the owner (D182): sessions merge story PRs except US4.2, parent #288 with a milestone "Playground", the guide link is computed at render. Written on Opus 5.5 (the session was started on it, not on Fable); reviewed by `sdd-reviewer` (Opus 5.5): sixteen findings, all accepted and worked into plan 1.1 (section 11). Spec 1.1 approved (D180).

Done: eleven stories in five phases (P0 spike and workspace; P1 preview, editor, run; P2 examples, share, export; P3 links from the site; P4 closing and deployment), the plan's decisions PG1 to PG17, the coverage table of the 47 requirements, the F3 table of eleven issues (not created).

Next step: F4, US0.1 (#298, the spike) in a new session on Sonnet through `sdd-implementer`. F3 is done (2026-12-20): issues #298 to #308, milestone "Playground", label `playground`, all sub-issues of #288 (retitled "Playground at play.ecmact.dev"); the keys are in section 7 of the plan.

Open questions: none.

Depends on #285: only US4.2 (the Worker `play.ecmact.dev`, the deployed headers). Everything else builds and tests on a local server that applies `_headers` (PG4, PG6).

Found, outside the task: `typescript@latest` on npm is 7.x; anything that reads `typescript` at run time pins 6.x (US3.1 uses the repository's 6.0.3). Monaco 0.58 carries TypeScript 5.9.3 (R3, checked in the spike).

Risks: R-P1 build time of Monaco in `browsers.yml`, R-P2 `_headers` semantics, R-P3 the spike's gate, R-P4 the endless loop, R-P5 overlap with the widget set flip in `messages.ts`; R1 to R8 of the spec.

Decisions (do not reopen): D170 to D180; PG1 to PG17 are the plan's and stand unless the owner reverses one.

Materials: the spec, the plan, `docs/sessions/20122026-Playground/`, PR of `feature/288-playground-plan`.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the plan docs/plans/2026-12-20-playground-plan.md. I work on US0.1, the spike of D172.
