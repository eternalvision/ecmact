# Handoff: the Claude Code plugin, F1 (2026-12-20)

State: F1 of #283, branch `feature/283-claude-plugin-spec`, spec 1.1 waits for the owner's "approved". Written on Opus 5.5; review by `sdd-reviewer` (Opus 5.5), its 18 findings worked into 1.1.

Done: `docs/plans/2026-12-20-claude-plugin-spec.md` (US1 to US9, G/L/P/S/C/M/T/E requirements), `docs/sessions/20122026-ClaudePlugin/plugin.html` (diagrams D-A to D-E), D162 to D168 in `docs/decisions.md` (D162 is the owner's scope; D163 to D168 are proposed and hold on approval).

Next step: the owner answers Q1 to Q6 of section 9 and approves; then F2, the plan, in a new session on Fable. Creating `eternalvision/ecmact-claude` and its issues waits for the owner.

Open questions (recommendation in brackets): Q1 `llm/` in the npm package (yes, without `llms-full.txt`), Q2 pin and pull (the plugin pulls a pinned tarball, a SHA of `main` until a release carries `llm/`), Q3 server runtime (bundled Node ESM with the MCP SDK), Q4 review rules (R01 to R06, only what the guides back), Q5 eval bar (2 of 3 per case, +20 points, E7, E8, E10 must pass), Q6 where `since` lives (`@since` JSDoc in `src`).

Found, outside the task: `README.md` and the site have no word on AI tools yet (covered by US2 and US8); the site moves to `ecmact.dev` in a separate issue (the spec links there already).

Risks: no published version carries `llm/` until the owner releases one; `CLAUDE_PROJECT_DIR` in the MCP environment is documented but not tested; some eval graders cannot see a command's result (spec E02).

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the spec docs/plans/2026-12-20-claude-plugin-spec.md. I write the plan (F2) for #283.
