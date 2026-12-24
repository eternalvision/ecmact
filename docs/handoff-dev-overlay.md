# Handoff: the dev overlay, spec 1.2 approved, F2 next (2026-12-24)

State: #289 (dev tools, layer 1). F1 is done: `docs/plans/2026-12-23-dev-overlay-spec.md` 1.2, approved by the owner on 2026-12-24 (D233). Written on Fable 5.2, reviewed on Opus 5.6. Diagrams and wireframes: `docs/sessions/23122026-DevOverlaySpec/overlay.html`. No product code; a throwaway prototype measured the hook (section 2.3) and is not committed.

Next step: F2, the plan `docs/plans/2026-12-24-dev-overlay-plan.md`, on Fable. Start with a spike on source positions (R4, R5). Review by `sdd-reviewer`, then the owner approves it.

Answers of the owner (D233), all as recommended:

- Q1 a second build under the `development` condition. Q2 `ecmact-devtools`, no npm organization.
- Q3 the hook in 3.3.0; first the indicator, the failure screen, Errors, Components and Signals, then Store and Router, then Network.
- Q4 bottom left. Q5 a browser project of the package in the three engines. Q6 a versioned protocol.
- Q7 no "Search the docs", the link "Playground", "Hide until restart".

For the plan:

- The members of section 7.2 are final; adding one needs the owner.
- The starters can use the tools only once the library with the hook is on npm (R11). Tags and publications are the owner's.
- Other sessions work in parallel: the widget set (#240) changes the starter (#270, #271) and takes D numbers; check `main` for the next free one.

Found, outside the task: the boards need `support.js` of the design tool, which is not in the repository.

Risks: the transform that names signals must keep source maps exact; `NODE_ENV=development vite build` ships the hook (R2); Alt + Shift + E may be taken on Windows or in Firefox.

Not verified: stack addresses to source lines end to end, strict CSP and Trusted Types, the shortcut on real systems, Vite 8.3.6 and other bundlers, touch, every engine; the limits of N03 and N04 are estimates.

Decisions (do not reopen): the owner's of 2026-12-20 in #289, D233, DO1 to DO21, B1 to B26 (section 6.2).

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the spec docs/plans/2026-12-23-dev-overlay-spec.md. I write the plan (F2).
