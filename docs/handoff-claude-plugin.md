# Handoff: the Claude Code plugin, F2 written (2026-12-20)

State: F2 of #283. Plan 1.1 `docs/plans/2026-12-20-claude-plugin-plan.md` is written and waits for the owner's approval. Written on Fable 5.2 (`sdd-architect`); version 1.0 reviewed by `sdd-reviewer` (Opus 5.5), its 17 findings worked into 1.1. Branch `feature/283-claude-plugin-plan`, PR with a title only, not merged.

Done: F1 (spec 1.1, PR #287, D162 to D169); F2 plan 1.1: ten stories in five phases. In `eternalvision/ecmact`: US0 `@since 3.2.0` tags (S), US1 the generator and `llm/` (L), US3 `llm/` in the package (S), US2 `llms.txt` on the site (M), US8 `AGENTS.md` in the templates (M). In `eternalvision/ecmact-claude`: US4 the repository, marketplace and reference sync with the env probe first (L), US7 the MCP server (L), US5 the skill (M), US6 the command skills (M), US9 the eval and the closing review (L). Plan decisions PL1 to PL27; section 7 proposes the issues, section 10 covers all 39 requirements.

Next step: the owner approves the plan and answers QP1 (who merges in this epic, both repositories), QP2 (the eval model), later QP3 (the cost ceiling after the measuring run). Then F3: the owner's "create" for the issues of `ecmact`; he creates `eternalvision/ecmact-claude` before its issues. F4 starts with US0 in a new session.

Depends on #285 (the site on `ecmact.dev`): US2 and US8 may be built before it but merge only after #285 is deployed (PL26); US8 also waits for the first install record of US4 AC-01.

Found, outside the task: none beyond the spec's notes; the plan's section 4 lists what is not verified and the story that checks each.

Risks: no published version carries `llm/` until the owner releases one; `CLAUDE_PROJECT_DIR` is proven only by the probe of US4; a pull request opened by the sync workflow may not start CI without a token (owner step in section 6); paid eval runs need the owner's yes.

Decisions (do not reopen): D162 to D169 (spec), PL1 to PL27 (plan). New decisions in `docs/decisions.md` number from D181 (D170 to D180 are the playground spec).

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US0 of #283.
