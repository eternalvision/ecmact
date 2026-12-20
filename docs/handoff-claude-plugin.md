# Handoff: the Claude Code plugin, F1 done (2026-12-20)

State: F1 of #283 is done. Spec 1.1 approved by the owner on 20 December 2026 ("Все (a), approved (Recommended)"), merged with PR #287. Written on Opus 5.5; review by `sdd-reviewer` (Opus 5.5), its 18 findings worked into 1.1.

Done: `docs/plans/2026-12-20-claude-plugin-spec.md` (US1 to US9, G/L/P/S/C/M/T/E requirements), `docs/sessions/20122026-ClaudePlugin/plugin.html` (diagrams D-A to D-E), D162 to D169 in `docs/decisions.md`.

Next step: F2, the plan, in a new session on Fable; the coordinating session starts it. Creating `eternalvision/ecmact-claude` and the issues of F3 wait for the owner.

Decisions (do not reopen): D162 the scope; D163 sources (`docsFor('en')`, demos, `dist/**/*.d.ts`); D164 `llm/` committed, two drift checks; D165 English only; D166 commands are skills; D167 the server is offline and reads the installed version through `CLAUDE_PROJECT_DIR`; D168 eval on demand; D169 Q1 to Q6 all (a): `llm/` in the package without `llms-full.txt`, the plugin pulls a pinned tarball or a SHA of `main`, a bundled Node ESM server with the MCP SDK, review rules R01 to R06, the eval bar of Q5 (a), `@since` JSDoc in `src`.

Found, outside the task: `README.md` and the site have no word on AI tools yet (covered by US2 and US8); the site moves to `ecmact.dev` in a separate issue (the spec links there already).

Risks: no published version carries `llm/` until the owner releases one; `CLAUDE_PROJECT_DIR` in the MCP environment is documented but not tested; some eval graders cannot see a command's result (spec E02).

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the spec docs/plans/2026-12-20-claude-plugin-spec.md. I write the plan (F2) for #283.
