# Handoff: the Claude Code plugin, US2 in review (2026-12-23)

US2 (#296, D231): the build of the site serves `llm/`, the guide `tooling` and the README link `llms.txt`, and the docs Worker answers 404 for a missing file of `/llm/`. AC-01 to AC-05 are verified (`npm run test:llm` under the bases `/` and `/ecmact/`, the dev server by hand). AC-06 is verified in `wrangler dev` only; after the merge and the deploy of `ecmact-docs` run:

```bash
for f in llms.txt llms-full.txt llm/signals.md llm/x.md; do curl -sS -o /dev/null -w "$f %{http_code} %{content_type}\n" https://ecmact.dev/$f; done
```

Expected: the first three 200 with a `text/` type, `llm/x.md` 404 `text/plain`. The paragraphs below are from US6 and earlier.

State: F4 of #283 is running. US0 (#293, PR #315), US1 (#294, PR #319), US3 (#295, PR #322), US4 (eternalvision/ecmact-claude#1) US7 (ecmact-claude#2, PR 11 there) US5 (ecmact-claude#3, PR 12 there, merge commit `9492860`) are done, and US6 (ecmact-claude#4, PR 13 there, merge commit `7768947`) is done. The plugin `ecmact` is 0.4.0 with the commands `new`, `component`, `widget` and `review` (D212) and: the skill `ecmact` (121 lines, R01 to R06 with their guides, the rule of the installed version, the three tools; D211) with the copy of `llm/` pinned at `5d4ea27`, and a stdio server with `search_docs`, `get_api` and `list_examples` as a committed bundle (`plugins/ecmact/mcp/server.mjs`, 960 kB, start 78 ms on CI). US7 criteria AC-01 to AC-09 are verified by tests of the plugin repository; its record is `docs/records/server-2026-12-22.md` there, and D207 here says where it differs from the plan. Written on Sonnet 5.5; reviewed by `sdd-reviewer` (Opus 5.6) once, five Important findings fixed; the fixes were not reviewed again. Not verified: a Claude Code session that starts the server from the installed plugin.

The probe (PL16): a plugin server gets `CLAUDE_PROJECT_DIR`, the same folder as the first MCP root and its working directory. It is the folder the session started in, not the git root.

Next: US9 (#5; E7 grades US5 AC-03, E9 and E10 use the fixtures of US6, whose expected list is `fixtures/review-rules.expected.json`). #285 is deployed (D225), so US2 and US8 are not blocked by it; US8 (#297) waits for #285. The keys are in section 7 of the plan `docs/plans/2026-12-20-claude-plugin-plan.md`.

From now on: a change of `src`, `content/`, `demos/` or of the `version` or `description` of the root `package.json` needs `npm run build && npm run llm` (`AGENTS.md`). This also holds for the sessions of #240, #285 and #288.

Owner's answers (D181): sessions push and merge story PRs in both repositories once CI is green and the review is done (QP1); the eval pins `claude-sonnet-5-5` (QP2); the eval ceiling is the measured cost of one run times sixty plus half, going over it is a question to the owner (QP3).

The owner's steps in `ecmact-claude`: a ruleset on `main` with `check (22)`, `check (24)`, `validate`; on each push to `sync/reference` press "Approve workflows to run", then merge (GitHub Actions may already create pull requests).

Risks: no published version carries `llm/` until the owner releases one (after it: start the sync of the plugin, `CONTRIBUTING.md`, "Release"); the manifest lists `llms-full.txt`, which the package does not carry (PL7); paid eval runs need the owner's yes. Outside the epic: the links `/examples#<id>` of the guides and of `llm/examples.md` point at anchors the examples page does not render.

Decisions (do not reopen): D162 to D169 (spec), D181 (plan), D197 (US1), PL1 to PL27.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US9 of #283.

US5: AC-01, AC-02, AC-04 and AC-05 are verified by `tests/plugin/skills.test.ts` and CI (`check (22)`, `check (24)`, `validate`). `sdd-reviewer` (Opus 5.6) found six Important points, all fixed; the fixes were not reviewed again. Not verified: a real Claude Code session that triggers the skill and calls `get_api` (the full tool name is `mcp__plugin_ecmact_ecmact__get_api`; US6 needs it for `allowed-tools`).

US6: AC-06 is verified by `tests/plugin/commands.test.ts` and CI. AC-01 to AC-05 need a model call and are not verified; they run with the model in US9 (E9 for AC-01, E10 for AC-02, the manual checks AC-03 to AC-05 with the same fixtures); the commands are in `docs/records/commands-2026-12-22.md` of the plugin repository (the owner's yes, plan section 6). `sdd-reviewer` (Opus 5.6) found five Important points and seven minor ones, all fixed; the fixes were not reviewed again. The full tool name `mcp__plugin_ecmact_ecmact__<tool>` is checked against the current documentation.
