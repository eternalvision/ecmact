# Handoff: the Claude Code plugin, US4 done (2026-12-21)

State: F4 of #283 is running. US0 (#293, PR #315), US1 (#294, PR #319) and US3 (#295, PR #322) are done. US4 (eternalvision/ecmact-claude#1, PR #6, #7, #8 and #10 there) is done: the marketplace and the plugin `ecmact` 0.1.0 with a small skill, the copy of `llm/` pinned at `5d4ea27`, the sync and check scripts, CI. Its criteria are verified; `/ecmact:review` of AC-01 comes with US6. AC-07: the CI of a sync pull request waits for "Approve workflows to run" (C1, a third way beside the two of the plan), enforced only once the ruleset below exists. Written on Sonnet 5.5, reviewed by `sdd-reviewer` (Opus 5.5) twice, findings fixed; three minor fixes of the second review were not reviewed again. Its decisions C1 to C5 are in `docs/decisions.md` of the plugin repository.

The probe (PL16): a plugin server gets `CLAUDE_PROJECT_DIR`, the same folder as the first MCP root and its working directory. It is the folder the session started in, not the git root.

Next: US7 (ecmact-claude#2, the MCP server). US2 (#296) may be built but merges only after #285 is deployed (PL26); US8 (#297) waits for #285 (US4 AC-01 is recorded). The keys are in section 7 of the plan `docs/plans/2026-12-20-claude-plugin-plan.md`.

From now on: a change of `src`, `content/`, `demos/` or of the `version` or `description` of the root `package.json` needs `npm run build && npm run llm` (`AGENTS.md`). This also holds for the sessions of #240, #285 and #288.

Owner's answers (D181): sessions push and merge story PRs in both repositories once CI is green and the review is done (QP1); the eval pins `claude-sonnet-5-5` (QP2); the eval ceiling is the measured cost of one run times sixty plus half, going over it is a question to the owner (QP3).

The owner's steps in `ecmact-claude`: a ruleset on `main` with `check (22)`, `check (24)`, `validate`; on each push to `sync/reference` press "Approve workflows to run", then merge (GitHub Actions may already create pull requests).

Risks: no published version carries `llm/` until the owner releases one (after it: start the sync of the plugin, `CONTRIBUTING.md`, "Release"); the manifest lists `llms-full.txt`, which the package does not carry (PL7); paid eval runs need the owner's yes. Outside the epic: the links `/examples#<id>` of the guides and of `llm/examples.md` point at anchors the examples page does not render.

Decisions (do not reopen): D162 to D169 (spec), D181 (plan), D197 (US1), PL1 to PL27.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US7 of #283.
