# Handoff: the Claude Code plugin, US5 done (2026-12-22)

State: F4 of #283 is running. US0 (#293, PR #315), US1 (#294, PR #319), US3 (#295, PR #322), US4 (eternalvision/ecmact-claude#1) US7 (ecmact-claude#2, PR 11 there) and US5 (ecmact-claude#3, PR 12 there, merge commit `9492860`) are done. The plugin `ecmact` is 0.3.0: the skill `ecmact` (121 lines, R01 to R06 with their guides, the rule of the installed version, the three tools; D211) with the copy of `llm/` pinned at `5d4ea27`, and a stdio server with `search_docs`, `get_api` and `list_examples` as a committed bundle (`plugins/ecmact/mcp/server.mjs`, 960 kB, start 78 ms on CI). US7 criteria AC-01 to AC-09 are verified by tests of the plugin repository; its record is `docs/records/server-2026-12-22.md` there, and D207 here says where it differs from the plan. Written on Sonnet 5.5; reviewed by `sdd-reviewer` (Opus 5.6) once, five Important findings fixed; the fixes were not reviewed again. Not verified: a Claude Code session that starts the server from the installed plugin.

The probe (PL16): a plugin server gets `CLAUDE_PROJECT_DIR`, the same folder as the first MCP root and its working directory. It is the folder the session started in, not the git root.

Next: US6 (#4, the command skills; `review` copies the rule table of the skill, D211), US9 (#5; E7 grades US5 AC-03, which is not verified yet). US2 (#296) may be built but merges only after #285 is deployed (PL26); US8 (#297) waits for #285. The keys are in section 7 of the plan `docs/plans/2026-12-20-claude-plugin-plan.md`.

From now on: a change of `src`, `content/`, `demos/` or of the `version` or `description` of the root `package.json` needs `npm run build && npm run llm` (`AGENTS.md`). This also holds for the sessions of #240, #285 and #288.

Owner's answers (D181): sessions push and merge story PRs in both repositories once CI is green and the review is done (QP1); the eval pins `claude-sonnet-5-5` (QP2); the eval ceiling is the measured cost of one run times sixty plus half, going over it is a question to the owner (QP3).

The owner's steps in `ecmact-claude`: a ruleset on `main` with `check (22)`, `check (24)`, `validate`; on each push to `sync/reference` press "Approve workflows to run", then merge (GitHub Actions may already create pull requests).

Risks: no published version carries `llm/` until the owner releases one (after it: start the sync of the plugin, `CONTRIBUTING.md`, "Release"); the manifest lists `llms-full.txt`, which the package does not carry (PL7); paid eval runs need the owner's yes. Outside the epic: the links `/examples#<id>` of the guides and of `llm/examples.md` point at anchors the examples page does not render.

Decisions (do not reopen): D162 to D169 (spec), D181 (plan), D197 (US1), PL1 to PL27.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US5 of #283.

US5: AC-01, AC-02, AC-04 and AC-05 are verified by `tests/plugin/skills.test.ts` and CI (`check (22)`, `check (24)`, `validate`). `sdd-reviewer` (Opus 5.6) found six Important points, all fixed; the fixes were not reviewed again. Not verified: a real Claude Code session that triggers the skill and calls `get_api` (the full tool name is `mcp__plugin_ecmact_ecmact__get_api`; US6 needs it for `allowed-tools`).
