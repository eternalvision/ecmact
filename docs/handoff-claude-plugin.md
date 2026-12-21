# Handoff: the Claude Code plugin, US3 done (2026-12-21)

State: F4 of #283 is running. US0 (#293, PR #315), US1 (#294, PR #319) and US3 (#295) are done. US3: the package ships `llm/` without `llms-full.txt`; `tests/llm/reference.test.ts` guards the pack list and the version of the manifest; `release.yml` builds and runs `test:llm` before the publish. Written on Sonnet 5.5, reviewed by `sdd-reviewer` (Opus 5.5). US1: the generator in `packages/site/src/llm/`, the committed `llm/`, `npm run llm` and `npm run test:llm` (also a step of CI after `build:all`). Written on Sonnet 5.5, reviewed by `sdd-reviewer` (Opus 5.5): its six findings are fixed; the fixes were not reviewed again. D197: a block of `types.md` also shows what its declarations refer to.

Next: US4 (eternalvision/ecmact-claude#1, the plugin repository). US2 (#296) may be built but merges only after #285 is deployed (PL26); US8 (#297) waits for #285 and for US4 AC-01. The keys are in section 7 of the plan `docs/plans/2026-12-20-claude-plugin-plan.md`.

From now on: a change of `src`, `content/`, `demos/` or of the `version` or `description` of the root `package.json` needs `npm run build && npm run llm` (`AGENTS.md`). This also holds for the sessions of #240, #285 and #288.

Owner's answers (D181): sessions push and merge story PRs in both repositories once CI is green and the review is done (QP1); the eval pins `claude-sonnet-5-5` (QP2); the eval ceiling is the measured cost of one run times sixty plus half, going over it is a question to the owner (QP3).

Risks: no published version carries `llm/` until the owner releases one (after it: start the sync of the plugin, `CONTRIBUTING.md`, "Release"); the manifest lists `llms-full.txt`, which the package does not carry (PL7); `CLAUDE_PROJECT_DIR` is proven only by the probe of US4; a pull request opened by the sync workflow may not start CI without a token (owner step in section 6); paid eval runs need the owner's yes. Outside the epic: the links `/examples#<id>` of the guides and of `llm/examples.md` point at anchors the examples page does not render.

Decisions (do not reopen): D162 to D169 (spec), D181 (plan), D197 (US1), PL1 to PL27.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US4 of #283.
