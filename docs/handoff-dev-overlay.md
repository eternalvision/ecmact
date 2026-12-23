# Handoff: the dev overlay, spec 1.0 waiting for the owner (2026-12-23)

State: F1 of #289 (dev tools, layer 1), branch `feature/289-dev-overlay-spec`, local commit, not pushed. Written on Fable 5.2.

Done: `docs/plans/2026-12-23-dev-overlay-spec.md` 1.0 (a draft until the owner writes "approved"); diagrams and wireframes in `docs/sessions/23122026-DevOverlaySpec/overlay.html`. No product code. A throwaway prototype measured the hook (section 2.3); it is not committed.

Next step: the owner answers Q1 to Q7 and approves, or comments. Then: the decisions DO1 to DO18 get D numbers in `docs/decisions.md`, F2 writes the plan on Fable, starting with a spike on source positions (R4, R5).

Open questions (each with a recommendation in section 9):

- Q1 how the hook stays out of production: a second build under the `development` condition (recommended), one build with the calls in it, or a `NODE_ENV` test.
- Q2 the package: `@ecmact/devtools` (recommended; the npm organization is not verified), `ecmact-devtools`, or a subpath of `ecmact`.
- Q3 the first version and the release that carries the hook: 3.3.0 with Components, Signals and Errors first (recommended).
- Q4 the default corner: bottom left (recommended).
- Q5 a browser test project for the package in the three engines, after D180 (recommended).
- Q6 the hook as a versioned protocol for tools (recommended), frozen 3.x API, or undocumented.
- Q7 "Search the docs", "Open in playground" and "Hide until reload" have nothing behind them: drop, reword and hide until restart (recommended).

Found, outside the task: the boards need `support.js` of the design tool, which is not in the repository; D81 lists component-tree DevTools as not planned, which #289 reverses.

Risks: the transform that names signals must keep source maps exact; Alt + Shift + E may be taken on Windows or in Firefox (option `shortcut`); three releases in a row (`ecmact`, the tools, `create-ecmact`), all the owner's tags.

Not verified: the npm organization, stack addresses to source lines end to end, strict CSP and Trusted Types with the overlay, the shortcut on Windows and Linux, bundlers other than Vite, touch, every engine (no overlay was built).

Decisions (do not reopen): the owner's of 2026-12-20 in #289 (two layers, hook additive in 3.x, Vite plugin, panel in ECMact, Alt + Shift + E, floating panel, full-screen mount failure, the two boards). DO1 to DO18 are provisional until he approves; departures from the boards are B1 to B22 in section 6.2.

Materials: the spec, the page, the boards in `docs/sessions/20122026-DevOverlay/canvas/`.

Prompt for the new session:
We continue ECMact. Read docs/handoff-dev-overlay.md and the spec docs/plans/2026-12-23-dev-overlay-spec.md. The owner approved it with these answers: <answers>. I write the plan (F2).
