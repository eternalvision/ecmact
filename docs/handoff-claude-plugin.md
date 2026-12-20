# Handoff: the Claude Code plugin, F2 approved (2026-12-20)

State: F2 of #283 is done. Plan 1.1 `docs/plans/2026-12-20-claude-plugin-plan.md` approved by the owner on 20 December 2026 with QP1 to QP3 answered (D181). Written on Fable 5.2 (`sdd-architect`); version 1.0 reviewed by `sdd-reviewer` (Opus 5.5), its 17 findings worked into 1.1. PR #291.

Done: F1 (spec 1.1, PR #287, D162 to D169); F2 plan 1.1: ten stories in five phases. In `eternalvision/ecmact`: US0 `@since 3.2.0` tags (S), US1 the generator and `llm/` (L), US3 `llm/` in the package (S), US2 `llms.txt` on the site (M), US8 `AGENTS.md` in the templates (M). In `eternalvision/ecmact-claude`: US4 the repository, marketplace and reference sync with the env probe first (L), US7 the MCP server (L), US5 the skill (M), US6 the command skills (M), US9 the eval and the closing review (L). Decisions PL1 to PL27; section 7 proposes the issues, section 10 covers all 39 requirements.

Owner's answers (D181): sessions push and merge story PRs in both repositories once CI is green and the review is done (QP1); the eval pins `claude-sonnet-5-5` (QP2); the eval ceiling is the measured cost of one run times sixty plus half, going over it is a question to the owner (QP3).

Next step: F3. The owner says "create" for the issues, the milestone "Claude plugin" and the label `claude-plugin` in `ecmact`; he creates `eternalvision/ecmact-claude` before its issues. Open: the line in `AGENTS.md` of `ecmact` that extends merge autonomy to #283 (QP1) is not written yet; it needs the owner's direct word. F4 starts with US0 in a new session.

Depends on #285 (the site on `ecmact.dev`): US2 and US8 may be built before it but merge only after #285 is deployed (PL26); US8 also waits for the first install record of US4 AC-01.

Found, outside the task: a stray merge marker in `docs/decisions.md` after D169 (from #290) was removed with this change.

Risks: no published version carries `llm/` until the owner releases one; `CLAUDE_PROJECT_DIR` is proven only by the probe of US4; a pull request opened by the sync workflow may not start CI without a token (owner step in section 6); paid eval runs need the owner's yes.

Decisions (do not reopen): D162 to D169 (spec), D181 (plan approval), PL1 to PL27 (plan). New decisions number from D182.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US0 of #283.
