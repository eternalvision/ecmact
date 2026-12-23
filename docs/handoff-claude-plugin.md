# Handoff: the Claude Code plugin, US2 in review (2026-12-23)

US2 (#296, D231): the build of the site serves `llm/`, the guide `tooling` and the README link `llms.txt`, and the docs Worker answers 404 for a missing file of `/llm/`. AC-01 to AC-05 are verified (`npm run test:llm` under the bases `/` and `/ecmact/`, the dev server by hand). AC-06 is verified in `wrangler dev` only; after the merge and the deploy of `ecmact-docs` run:

```bash
for f in llms.txt llms-full.txt llm/signals.md llm/x.md; do curl -sS -o /dev/null -w "$f %{http_code} %{content_type}\n" https://ecmact.dev/$f; done
```

Expected: the first three 200 with a `text/` type, `llm/x.md` 404 `text/plain`.

State: F4 of #283. Done: US0, US1, US3, US8 here (D230), US4, US5, US6, US7 in `ecmact-claude` (plugin 0.4.0). Next: US9 (ecmact-claude#5): E7 grades US5 AC-03, E9 and E10 use the fixtures of US6 (`fixtures/review-rules.expected.json`). Keys: section 7 of the plan.

Not verified: a real Claude Code session with the installed plugin (server start, the skill calling `get_api`); US6 AC-01 to AC-05, which need a model call and run in US9 (`docs/records/commands-2026-12-22.md` there).

A change of `src`, `content/`, `demos/` or of the `version` or `description` of the root `package.json` needs `npm run build && npm run llm` (`AGENTS.md`).

Owner (D181): sessions merge story PRs in both repositories once CI is green and the review is done; the eval pins `claude-sonnet-5-5`; its ceiling is the cost of one run times sixty plus half, more is a question to the owner; paid eval runs need the owner's yes.

The owner's steps in `ecmact-claude`: a ruleset on `main` (`check (22)`, `check (24)`, `validate`); on each push to `sync/reference` "Approve workflows to run", then merge.

Risks: no published version carries `llm/` until the owner releases one (then start the plugin sync, `CONTRIBUTING.md`, "Release"); the manifest lists `llms-full.txt`, which the package does not carry (PL7). Outside the epic: the links `/examples#<id>` point at anchors the page does not render.

Decisions (do not reopen): D162 to D169, D181, D197, D207, D211, D212, D230, D231, PL1 to PL27.

Prompt for the new session:
We continue ECMact. Read docs/handoff-claude-plugin.md and the plan docs/plans/2026-12-20-claude-plugin-plan.md. I work on US9 of #283.
