# Plan: ECMact for Claude Code, the plugin

- Version: 1.1 (2026-12-20)
- State: approved by the owner on 20 December 2026 ("Да, approved (Recommended)"); QP1 to QP3 answered, D181
- Phase: F2. Written on Fable 5.2 (`claude-fable-5-2`) by the subagent `sdd-architect` of the F2 session for #283. No code is written in this phase
- Specification: [2026-12-20-claude-plugin-spec.md](2026-12-20-claude-plugin-spec.md), version 1.1, approved by the owner on 20 December 2026 (D169)
- Tracker: GitHub Issues. The epic is [#283](https://github.com/eternalvision/ecmact/issues/283) in `eternalvision/ecmact`. The stories of the plugin go to `eternalvision/ecmact-claude`, which does not exist yet. Nothing is created before the owner's "create" (section 7)
- Materials: [docs/sessions/20122026-ClaudePlugin/](../sessions/20122026-ClaudePlugin/), the page [plugin.html](../sessions/20122026-ClaudePlugin/plugin.html) with the diagrams D-A to D-E
- Review: version 1.0 was read by `sdd-reviewer` (Opus 5.5). Its 17 findings were accepted and are worked into this version (section 11 lists them). Version 1.1 was not read again

The specification says why, this plan says how, in which order and how each step is verified. The requirement ids (G01, L02, ...), the story numbers US1 to US9, their acceptance criteria and the decisions D162 to D169 are the specification's and are not reopened. This plan adds one story, US0, for the answer to Q6, its own decisions PL1 to PL27 (section 3) and its own questions QP1 to QP3 (section 8). A criterion that this plan adds to a story of the specification is numbered after the specification's last one and marked "(plan)". Criteria are quoted as "US7 AC-03".

## 1. Order of delivery

Ten stories in five phases and two repositories. A story is one issue, one branch from `main` and one pull request into `main` of its repository.

| Phase | What ships                                                          | Repository      | Stories            | Starts after                                     |
| ----- | ------------------------------------------------------------------- | --------------- | ------------------ | ------------------------------------------------ |
| P0    | `@since` on the exports added after 3.0                             | `ecmact`        | US0                | the issues exist                                 |
| P1    | The generator and `llm/`, the reference in the package, on the site | `ecmact`        | US1, US3, US2      | US0                                              |
| P2    | `AGENTS.md` and `CLAUDE.md` in the templates                        | `ecmact`        | US8                | the issues exist                                 |
| P3    | The plugin: repository and copy, the server, the skills             | `ecmact-claude` | US4, US7, US5, US6 | US1 merged; the owner has created the repository |
| P4    | The eval suite, the baseline, the closing review and handoff        | `ecmact-claude` | US9                | P3                                               |

```
US0 ──► US1 ──┬─► US3
              ├─► US2 ──(merge waits for #285 deployed, PL26)
              └─► US4 ──► US7 ──► US5 ──► US6 ──► US9
US8 (no code dependency; its merge waits for #285 deployed and for US4 AC-01, PL26)
repository created by the owner ──► US4
release of ecmact with llm/ (the owner) ──► the plugin pins a version instead of a commit
```

- Two lines run side by side once US1 is merged: `ecmact` (US3, US2, US8) and `ecmact-claude` (US4 onward). Inside a line the stories are sequential.
- US4 pins a commit of `ecmact`'s `main` that already holds `llm/` and the `@since` tags, so it waits for US0 and US1, not for a release.
- US2 and US8 can be written at any time. Their links point to `https://ecmact.dev/`, which answers only after issue #285 is deployed, so both merge after it (PL26). US8 also names the install commands of the plugin, so its merge waits for the first record of US4 AC-01 as well.
- The order inside P3 is US4, US7, US5, US6: the skill names the tools of the server, and the command skills quote the skill.
- US9 ends the epic: its last task is the review of the whole epic in both repositories and the handoffs.
- Reviews by `sdd-reviewer` (Opus): one of the whole epic in US9; one right after US7, because the server reads files of the user's project; one inside US4 after the sync workflow, because it writes fetched files into the repository. This plan is read by `sdd-reviewer` before the owner approves it.
- Merges (QP1, D181): a session merges the pull request of every story into `main` of its repository once CI is green and the review the story requires is done with its "Agree" findings fixed. US4 writes the same autonomy lines into the `AGENTS.md` of the plugin repository; the line for `ecmact` is added to its `AGENTS.md` by the owner or with his direct word.

## 2. Common rules for every story

Both repositories:

- Branch `feature/<issue number>-<slug>` from `main`, one story per branch, one pull request with a title only. No long branch, no worktree.
- Commits: one-line Conventional Commits in English, lowercase, a hyphen instead of a dash, no body, no attribution.
- Node 22 for every local run, as CI uses. The machine of the planning session has Node 26.14.0, on which six tests of `create-ecmact` fail for a reason that is not in the code (`AGENTS.md`). A record names its Node version.
- Tests first where the task allows it: the tasks of section 5 name the test before the code it drives.
- Facts about Claude Code, the MCP SDK and `claude plugin eval` are checked in the current documentation (skill `find-docs`) in the story that uses them. What the documentation does not say is marked "not verified" in the record of the story and is not assumed.
- No secret is read, printed or written by a session. The credentials of a paid run are set by the owner (section 6).
- Sessions and models: implementation through `sdd-implementer` (Sonnet) in a new session, review through `sdd-reviewer` (Opus), searches through `sdd-scout` (Haiku). After two failed attempts a task goes one tier up. Every report names its model.
- A deviation from this plan is recorded in `docs/decisions.md` of the repository it happens in and reported. A gap inside a story is closed in the story. The implementer stops and reports when the plan does not cover a new dependency, a changed shape of section 7 of the specification, a change of scope or a contradiction.
- At the end of a phase the handoff is updated (`docs/handoff-claude-plugin.md` in `ecmact`, `docs/handoff.md` in the plugin repository, at most 3 kB each) and the folder of the project in the Obsidian vault.

`ecmact`:

- The gate before a commit is the one of `AGENTS.md`: `npm run lint && npm run format:check && npm run typecheck && npm test`. From US1 on a change under `src`, `packages/site/src/content` or `packages/site/src/demos`, or of the `version` or `description` of the root `package.json`, also runs `npm run build && npm run llm` (G06, PL25). A change under `packages/create-ecmact/template` also runs `npm run build:all && npm run test:template` (it needs the network).
- The API of 3.x does not change. US0 changes comments only; no other story touches `src/` of the library. No runtime dependency is added anywhere, and no development dependency either: the generator uses what is installed (PL2, PL4).
- Site code: imports through the aliases only, named arrow function exports, a JSDoc block on every function, interface and interface member in `src`, a test file for every source file, coverage at 100%.
- The guides exist in English and Russian block for block. A change in `content/docs/x.ts` has the matching change in `ru/x.ts`, written by the rules of `CONTRIBUTING.md`.
- A conflict in a generated file of `llm/` is never solved by hand: take `main` in, then run `npm run build && npm run llm`.
- No tag is created. The release that first carries `llm/` is the owner's (section 6).

`ecmact-claude` (from US4 on, written into its `AGENTS.md` by US4):

- The gate: `npm run lint && npm run format:check && npm run typecheck && npm test`. `npm test` runs the tests of the server at 100% coverage and the tests of the plugin files; it needs no network and no model call.
- The server makes no network request (D167). Only the scripts of the reference (`sync`, `check`) use the network, and only in CI or by hand.
- A merge into `main` of this repository is what users install (section 9). The eval never runs in CI on a push (D168).

## 3. Decisions of this plan

Choices inside the approved specification, with what was considered. The owner may reverse any of them; the questions that are his alone are in section 8. File names of new files are proposals: the implementer may adjust a name and reports it.

- **PL1, the stories.** Ten stories: US1 to US9 of the specification with their numbers and criteria, and US0 before them for Q6 (a). `ecmact` gets US0, US1, US2, US3 and US8; `ecmact-claude` gets US4, US7, US5, US6 and US9. Set aside: folding the `@since` tags into US1 (a change of `src` comments deserves its own small diff).
- **PL2, how the generator runs (G01).** The logic is pure functions in `packages/site/src/llm/*.ts`, each with a test in `packages/site/tests/llm/`. It runs inside the Vitest of the site, where the aliases, `?raw` and a DOM already work and where the tests of the site already import the demo registry. One test file, `tests/llm/reference.test.ts`, is the runner, steered by the variable `ECMACT_LLM`: unset, it compares the files of G06 (a) with `llm/` and so is part of `npm test`; `full`, it also compares `types.md`, `llms-full.txt` and `manifest.json` and needs `dist/`; `write`, it writes `llm/` and removes files the generator no longer makes. File reading, writing and hashing stay in a helper of the tests; the functions of `src/llm` take texts and return texts. Set aside: a script that loads the content through Vite's server API (the demo modules are imported with the registry, and whether they load without a DOM is not verified); `jiti` (no `?raw`, no alias of the site); generating during the site build (D164 set it aside).
- **PL3, the scripts.** Root `npm run llm` and `npm run test:llm` call the site scripts of the same names behind a guard, `scripts/check-dist.ts`, written like `scripts/check-browsers.ts`: when `dist/index.d.ts` is missing it prints one line that names `npm run build` and exits with 1 (US1 AC-07). `npm run llm` does not build by itself, as the specification writes the pair `npm run build && npm run llm`.
- **PL4, reading the declarations (G04).** The text of `dist/**/*.d.ts` is parsed with the parser of the `typescript` package that is already a development dependency (`ts.createSourceFile`), following the re-exports of `dist/index.d.ts`. No program and no type checker are created. D163 set aside the compiler API over `src`; this parses the published declarations, which D163 names as the source. Set aside: cutting declarations with regular expressions (overloads and nested braces make it fragile).
- **PL5, the layout of `types.md`.** The areas of `content/api.ts` in their order, each with its runtime exports; then one section `Types` with the type-only exports by name. One `###` heading per exported name, followed by one fenced block with the JSDoc and the declaration as the build wrote them.
- **PL6, the format the server reads.** The line formats of section 4.2 are a contract between the generator (US1) and the server (US7). After US4 a change of them is a change of the plugin too: the plugin has a test over its real copy that fails on the sync pull request (US7 AC-08).
- **PL7, the manifest.** `manifest.json` lists every generated file except itself, `llms-full.txt` included. The package and the plugin copy do not carry `llms-full.txt` (Q1 a), so their checks treat that one entry as allowed to be absent. The specification does not say this; the shape of 7.1 is unchanged.
- **PL8, the budgets (G07).** They start at the numbers of section 7.1 of the specification. No output exists before US1, so US1 measures and writes the sizes into section 4.3. A file that is over its proposed budget on the first run gets the budget "its size plus a fifth, rounded up to a whole kB"; the number goes into section 4.3 and `docs/decisions.md` and is named in the report of the story. After the first run a budget changes only with a recorded reason. Set aside: splitting a file (for example `types.md` by area) and leaving content out (for example the `@example` blocks), because both change what the server and the skill read. The owner may reverse this (section 8).
- **PL9, CI of `ecmact`.** `npm run test:llm` is a step of the job `check` right after `npm run build:all`, with the same condition, `if: needs.changes.outputs.code == 'true'`: a pull request that changes only documentation builds nothing, has no `dist/`, and must leave the required checks `check (22)` and `check (24)` green. It runs in both rows (Node 22 and 24): it needs no network, it costs seconds, and a difference between the rows would be a defect of G05. In CI the step sets `ECMACT_LLM_SITE=required`, so a missing `packages/site/dist` fails instead of being skipped (US2). `release.yml` builds and runs `test:llm` before it publishes. `pages.yml` is left alone: US2 merges after #285 (PL26), which removes the file.
- **PL10, the site (L01).** A third plugin in `packages/site/vite.config.ts`, beside `widgetsBundle` and `starterPreview`: in a build it emits the committed files of `llm/` (`llms.txt` and `llms-full.txt` at the root of the output, the rest under `llm/`), in development it answers the same addresses under the base. It reads the committed files and never generates. Like the two plugins there it is outside the coverage of `src`; it is verified by comparing the built `dist` with `llm/`.
- **PL11, `files` of the package (P01).** Positive patterns: `"llm/*.md"`, `"llm/llms.txt"`, `"llm/manifest.json"`. Set aside: `"llm"` with a negated `llms-full.txt` (negation inside `files` is not verified).
- **PL12, `@since` (Q6 a).** The tag goes on the eight exports that `main` has and 3.1.2 lacks: `show`, `match`, `virtualList`, `defineRoute` and the types `VirtualListOptions`, `DataRoute`, `DataContext`, `LoadContext`. The value is written as a full version, `@since 3.2.0`: the lint of the repository (`jsdoc/check-values` of `flat/recommended-typescript-error`) rejects `@since 3.2` and accepts `@since 3.2.0`, checked with `eslint --stdin` on 20 December 2026. Q6 of the specification wrote "`@since 3.2`" and D169 says only "a JSDoc tag `@since`"; the full form is how the lint takes the tag, not a reopening, and the sentence "Available in 3.2" maps to `3.2.0`. Two checks live in `packages/site/tests/content/api.test.ts` and run in the gate without a build: the one of Q6 (an entry with the "Available in" sentence has the matching tag), and a lasting one (an export that is not among the 111 names of 3.0.0 has a tag), because the sentences go at the release of 3.2 and the first check then has nothing to read. US0 comes before the generator, so it writes its own small reader as a helper of the tests, with `ts.createSourceFile`: it resolves `@em/*` to `src/*`, follows the files that only pass exports on (`src/router/index.ts`, `src/types/index.ts`) and returns the JSDoc tags of a declaration. US1 may reuse it.
- **PL13, the test of the template files.** In `packages/create-ecmact/tests/project/scaffold.test.ts`, which already checks the file lists. `tests/template/` is a closed list (D118) and stays as it is.
- **PL14, the plugin repository is a project of its own.** US4 does its F0: `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), `docs/handoff.md`, `docs/decisions.md`, `docs/records/` for the probe, the manual checks, the measurements and the eval results. The specification and this plan stay in `ecmact` and are linked. Its tools mirror `ecmact`: TypeScript, Vite, Vitest, ESLint, Prettier, all development dependencies; Node 22; MIT.
- **PL15, the pin and the sync (P04, Q2 a).** `plugins/ecmact/reference.source` is one line: `npm:ecmact@<exact version>`, or `github:eternalvision/ecmact#<full sha>` until a release carries `llm/`. `npm run sync` fetches `llm/manifest.json` and the files it lists from that source, checks every file against its `sha256` and `bytes`, and writes `plugins/ecmact/skills/ecmact/reference/`. The copy is the set the package ships: everything but `llms-full.txt`, `llms.txt` included. Three checks: a test in the gate compares the copy with its own manifest, offline (US4 AC-03); `npm run check:reference` in CI compares the copy with the source over the network; the same script fails when `manifest.version` is lower than `npm view ecmact version`, and for a commit source when the tag of that release is not contained in the commit.
- **PL16, the project directory (D167).** The first task of US4 is a probe that records what a plugin's stdio server really receives. The probe lives in a local branch that is never pushed; only its record enters the repository. The server then resolves the project in this order: `CLAUDE_PROJECT_DIR`; the first root the client announces through MCP; none. It never uses its working directory. If the probe shows that neither exists, US7 stops and reports.
- **PL17, the build of the server (Q3 a).** TypeScript in `server/src`, built by Vite in library mode for Node into `plugins/ecmact/mcp/server.mjs` with the MCP SDK inlined; the file is committed, and CI fails when a fresh build differs from it. The build also writes the licence notices of the bundled packages beside the bundle. The SDK and what it needs are development dependencies of the plugin repository; the rule "no runtime dependencies in the library" is untouched. The comparison of versions is hand-written.
- **PL18, what the server may read in a project.** Two places only: `node_modules/ecmact/package.json` and the files of `node_modules/ecmact/llm/` that its manifest lists. A listed path must be a plain file name of the reference (lowercase letters, digits, hyphens, one of `.md`, `.txt`, `.json`), must resolve inside the real directory of the package, must match its `sha256`, and must be at most 1 048 576 bytes, a fixed ceiling of the server that is part of the contract of section 4.2 (the budgets of G07 are a matter of the generator and are not in the manifest). Anything else makes the server use its own copy and say so. The specification is silent on this; the review after US7 reads it first.
- **PL19, the `reference` field for a commit pin.** A copy taken from a commit of `main` has the `version` of the last release in its manifest and guides that already describe the next one. The server then reports `reference` as `<version>+main.<first seven of the sha>`, so an answer never presents unreleased guides as those of a release. The shape of 7.3 is unchanged.
- **PL20, the start limit (M05).** From the start of the process to the answer to `initialize`: at most 1000 ms on the CI runner, as the median of five starts of the built bundle. US7 measures it and records the number; a result over the limit stops the story.
- **PL21, `list_examples`.** `url` is the address of the running example on the site; `source` is the address of its source in the reference, `https://ecmact.dev/llm/examples.md#<id>`, and the text of the answer names the local file. The specification says "the address of their source" in US7 AC-05 and lists a field `source` in 7.3; returning the code of every example of a group in one answer would be tens of kilobytes.
- **PL22, the eval (US9).** Three runs per case, two arms, a pinned model (QP2). The fixtures are scaffolded by a script with pinned versions of `create-ecmact` and `ecmact` and are not committed. The first task reads the open points of `claude plugin eval` in the current documentation; the second runs one case once per arm to measure the cost of a run. No sum is fixed before that (QP3).
- **PL23, the reviews.** As section 1 says: after the sync workflow in US4, after US7, and the whole epic in US9.
- **PL24, the version of the plugin.** `plugin.json` starts at `0.1.0`. The first version that is announced (in the README of `ecmact`, the guide `tooling` and the template) is the owner's word. US4 ships a small true `SKILL.md` for the skill `ecmact` (its description and the map of the reference), so the plugin validates before US5 writes the real one.
- **PL25, when to regenerate.** The line that G06 puts into `AGENTS.md` names every source of the reference, which is more than the specification wrote: `src`, `packages/site/src/content`, `packages/site/src/demos`, and the `version` and `description` of the root `package.json` (both stand in `llms.txt` and the manifest).
- **PL26, what waits for what outside the code.** US2 and US8 merge after #285 is deployed, so nothing public points to an address that does not answer; the plugin does not wait, it needs US1 only. US8 also waits for the first record of US4 AC-01 (the repository exists and the plugin installs), because its `AGENTS.md` names the install commands. Set aside: merging at once with dead links; linking the address under `eternalvision.github.io/ecmact`, which US8 AC-02 allows, and letting #285 change it; keeping the plugin lines out of the template until the plugin exists (a second change of the same files). The owner may reverse this (section 8).
- **PL27, the grader of E3.** Section 7.5 grades E3 by "the forms module used", and the library exports no forms module: forms work through the `bind` prop and through components made with `field: true` (the guide `forms`). US9 grades E3 with a `regex` grader for a `bind` prop in the written files, and names the pattern in its record.

## 4. Facts this plan relies on

### 4.1 Checked for this plan

In the clone at `0d2747b` (`main`, 20 December 2026), without an install: nothing was built or measured. Section 2 of the specification holds the facts it checked; this list is what the plan adds or checked again.

- The lint rejects `@since 3.2` (`jsdoc/check-values`: "Invalid JSDoc @since") and accepts `@since 3.2.0` (PL12).
- `ecmact` is 3.1.2 with `files: ["dist"]`; `npm view ecmact version` answers 3.1.2. The lock file has vite 8.4.2, vitest 5.1.2, typescript 6.0.3, jiti 2.7.0, vite-plugin-dts 5.1.2. There is no script `llm`, no folder `llm/`, no `.gitattributes`; `.prettierignore` does not list `llm/`.
- The exports of `src/index.ts` at the tags `v3.0.0`, `v3.0.2`, `v3.1.0` and `v3.1.2` are the same 111 names (31 of them values). `main` has 119: it adds `match`, `show`, `virtualList`, `defineRoute` and the types `VirtualListOptions`, `DataContext`, `DataRoute`, `LoadContext`. No file of `src` has an `@since` tag. The four sentences "Available in 3.2, which is not released yet." are at lines 35, 41, 47 and 129 of `packages/site/src/content/api.ts`.
- `packages/site/vite.config.ts` is also the Vitest configuration of the site: happy-dom, `tests/**/*.test.ts`, coverage of `src/**/*.ts` at 100%, base `process.env.SITE_BASE ?? '/ecmact/'`. Tests of the site already import `node:` modules. `scripts/check-tests.ts` fails on a test without a source file in every package, so the runner of PL2 is the test file of `src/llm/reference.ts`; helpers without the suffix `.test.ts` exist already (`tests/content/translation.ts`).
- Heading ids come from `anchorIds` in `packages/site/src/lib/anchors.ts`. Links inside the guides are written `/docs/<slug>#<id>`; the absolute links go to `github.com` and, in four places, to `eternalvision.github.io/ecmact` (the two starters), which #285 changes.
- The guide `api` (`content/docs/api.ts`) is: three paragraphs and a `ts` code block, then per area a heading and a table (`Export`, `What it is`, `Read`), then `Exported types` with one table (`Area`, `Types`, `Read`) whose second cell holds the type names of an area in backticks, joined by commas, then `Next step` with one paragraph. A demo of the registry has `id`, `title`, `description`, `page`, `group` and `files` (name and source).
- CI: the job `check` (Node 22 and 24) runs `format:check`, `lint`, `typecheck`, `test:ci`, `build:all`, `test:consumer` (22 only), `npm audit`. The ruleset "Require CI on main" asks for `check (22)`, `check (24)` and the three `browsers` jobs. `release.yml` runs `format:check`, `lint`, `typecheck` and `test:ci` before it publishes. `pages.yml` has a `paths` filter without `llm/**`.
- `create-ecmact` 0.5.1: `scaffold.ts` fills `{{name}}` and `{{ecmactVersion}}` in the written files; `tests/project/scaffold.test.ts` holds the exact file list of each variant; the `check` script of a generated project runs `prettier --check .`, so the new Markdown files must be formatted. The widget overlay has `src/main.ts`, `src/widget.ts` and `src/widget.test.ts`. The guide `tooling` has a section "What the generated project has".
- GitHub: #283 and #285 are open; open issues reach #289. `eternalvision` is a user account, and the issues of the repository have no issue type (`type` is empty). The labels `P0` to `P9`, `site`, `documentation`, `enhancement` exist; no label names this topic. Milestones 1 to 7 exist, none for this epic. `eternalvision/ecmact` is public; `eternalvision/ecmact-claude` does not exist.
- The MCP SDK on npm is `@modelcontextprotocol/sdk` 1.32.3 (MIT, Node 18 or newer). It has `zod` as a required peer and seventeen dependencies, among them `express` and `hono` for the HTTP transports. Which of them a stdio server pulls into a bundle, and the size of that bundle, are not verified; US7 measures.
- Claude Code 2.1.350 is installed on the machine of the session, so a session can run the probe and the manual checks.
- Model ids, from the models overview of platform.claude.com read on 20 December 2026: `claude-sonnet-5-5` (2 USD per million input tokens, 10 per million output tokens) and `claude-opus-5-5` (4 and 20). Both ids are pinned snapshots. Whether `claude plugin eval --model` takes these ids as written is not verified.

Not verified, and checked in the story named: whether a pull request opened by a workflow with the default `GITHUB_TOKEN` starts the `pull_request` workflows (it likely does not) and whether the repository setting lets a workflow open one (US4 AC-07); how `claude plugin validate` is installed and whether it needs a login in CI (US4); how an eval case puts a fixture into its workspace, whether `evals/` at the root of the repository is found by `claude plugin eval .`, a grader that reads an exit code, kept workspaces, and whether a prompt that starts with `/ecmact:review` invokes the skill (US9); the content type that the host gives `.md` files and what it answers for a missing file under `llm/` (US2 AC-06).

### 4.2 The format the server reads (PL6)

- A guide `<slug>.md`: `# <title>`, the summary as a blockquote, then the blocks. Every `h2` and `h3` has the line `<a id="<id>"></a>` before it, with the id of `anchorIds`. A section is a heading and the blocks up to the next heading of the same or a higher level.
- `api.md`, the guide `api` as section 4.1 describes it. The server reads two things from it. The area tables: every `##` section before `Exported types` whose table has the head `Export`, `What it is`, `Read`; the first cell is the name in backticks, the second the summary, the third `[docs](<slug>.md)`. The table of `## Exported types` (`Area`, `Types`, `Read`): every name in backticks in the second cell is a type of that area, and the third cell is its guide; a type has no summary. The server skips the paragraphs and the code block before the first area and the section `Next step`.
- `types.md`: `## <Area>` in the order of `content/api.ts`, then `## Types`. Per export: `### <name in backticks>` and one fenced `ts` block. `since` is the `@since` tag inside that block, a full version such as `3.2.0`.
- A block of `types.md` holds the declarations of the export and, after them, those of the build that they refer to and that have no entry of their own (D197); a path written as `import('...').Name` is shortened to `Name`.
- `examples.md`: `## <group>` in the order of the registry. Per example: `<a id="<id>"></a>`, `### <title>`, one line with the description, the guide and the address of the running example, then one fenced block per file.
- In a table cell a `|` is written `\|`. A code block with a title has the info string `<language> title="<title>"`. A `demo` block is `[Example: <title>](examples.md#<id>)`.
- `manifest.json`: `{ "package", "version", "files": [{ "path", "bytes", "sha256" }] }`, the files sorted by path.
- No file of a reference that the server reads is larger than 1 048 576 bytes (PL18). The largest budget of a shipped file is 200 kB (`types.md`).

US1 may adjust a detail and then updates this block in the same pull request.

### 4.3 Numbers that are measured later

Four numbers that the specification expects from the plan need code which does not exist yet. Each is written back into this section by the story that measures it.

| Number                                                         | Asked by         | Measured in    |
| -------------------------------------------------------------- | ---------------- | -------------- |
| The size of every file of `llm/` against its budget            | G07, section 7.1 | US1: see below |
| The packed and unpacked size that `npm pack --dry-run` reports | US3 AC-01        | US3            |
| The start time of the server and the size of `server.mjs`      | M05              | US7            |
| The cost of one eval run, and from it the ceiling              | E03              | US9            |

Sizes measured in US1 (21 December 2026, version 3.1.2), in bytes, all within the budgets of 7.1 of the specification (1 kB = 1024 bytes): guides 3279 (`context.md`) to 19155 (`components.md`) of 40960; `types.md` 106274 of 204800; `examples.md` 94511 of 153600; `llms-full.txt` 370029 of 614400; `llms.txt` 3577 of 12288; `manifest.json` 3419 of 8192; `llm/` 742132 in all.

The package measured in US3 (21 December 2026, version 3.1.2, `npm pack --dry-run --json`, after `npm run build`), in bytes: before 276202 packed and 1052696 unpacked in 65 files; with `llm/` 385708 packed and 1424860 unpacked in 88 files. npm 11.11.0 and 12.2.3 gave the same numbers.

Measured in US7 (22 December 2026, `ecmact-claude` PR 11): `server.mjs` 960 299 bytes, not minified, with the MCP SDK, zod and ajv inside (`NOTICES.md` lists eight packages); the median of five starts to the answer of `initialize` is 127 ms on the machine of the session and 78 ms (Node 22) and 114 ms (Node 24) on the CI runner, against the limit of 1000 ms (PL20). A build on Node 22 and one on Node 24 give the same bytes.

## 5. Stories

Every story also passes the gate of its repository and keeps the rules of section 2; that is not repeated as a criterion. A file marked "new" does not exist today. The acceptance criteria of US1 to US9 are the specification's and are named here in short; its text binds.

### P0. Ground

### US0. `@since` on the exports added after 3.0

As a maintainer I want the first version of a new export written beside its code, so that the reference, the server and the review rule R05 still know it after the "Available in" sentences are gone.

- Changes: comments only, in `src/core/show.ts`, `src/core/match.ts`, `src/core/virtualList.ts`, `src/router/data.ts` and where the four types are declared; `packages/site/tests/content/api.test.ts` and a new helper beside it, the reader of PL12 (for example `tests/content/exports.ts`); one line in `CONTRIBUTING.md`, "Documentation comments", with the full form of the version.
- Requirements: Q6 (a) of D169; it feeds G04, S03, M04 and R05.
- Tasks: 1. the reader and the two checks of PL12, failing; 2. the eight tags; 3. `npm run build`, the tags found in `dist`, `npm run size` compared with `main`; 4. the line in `CONTRIBUTING.md`.
- AC-01 The eight names of PL12 carry `@since 3.2.0`, and `npm run lint` passes. After `npm run build` the tag stands at each of the eight declarations in `dist/**/*.d.ts` (checked by hand here, held by `types.md` from US1 on). `npm run size` shows the rows of `main`.
- AC-02 (error) An entry of `content/api.ts` with the sentence "Available in X.Y" whose export has no `@since X.Y.0`, or another version, fails the test with the name of the export.
- AC-03 (edge) An export of `src/index.ts` that is not among the 111 names of 3.0.0 and has no `@since` fails the test with its name. A tag whose value is not `<major>.<minor>.<patch>` fails too.
- Tests: `packages/site/tests/content/api.test.ts`; `npm run lint`.
- Estimate S. Depends on: nothing.

### P1. The reference

### US1. The reference is generated and cannot drift

- Changes: new `packages/site/src/llm/page.ts` (a guide to Markdown), `links.ts` (the links of G03 and L03), `examples.ts`, `types.ts`, `llms.ts` (`llms.txt`, `llms-full.txt`), `manifest.ts` (the manifest and the budgets), `reference.ts` (the whole set from its inputs), each with its test in `packages/site/tests/llm/`; new helper `tests/llm/disk.ts`; scripts `llm` and `test:llm` in `packages/site/package.json` and in the root `package.json`; new `scripts/check-dist.ts`; new `llm/` with the committed output; `.prettierignore`; new `.gitattributes` (`llm/** text eol=lf`, so a checkout cannot change the bytes); `.github/workflows/ci.yml`; `AGENTS.md` (the line of G06 as PL25 widens it, and `test:llm`); `CONTRIBUTING.md` (the scripts table, the layout, a short section on the reference).
- Requirements: G01 to G08; L02 and L03 as far as the two files are generated.
- Tasks: 1. `page.ts` and `links.ts`; 2. `examples.ts`; 3. `types.ts`, tested with short declaration texts written in the test; 4. `llms.ts`; 5. `manifest.ts` and `reference.ts`; 6. the runner, the scripts and the guard, the first `npm run build && npm run llm`, the sizes into section 4.3, `llm/` committed; 7. the step of CI, after `build:all` and with its condition (PL9), and the lines of the two rule files (PL25).
- AC-01 to AC-07 as in the specification: a clean tree after the pair of commands; a changed guide sentence fails `npm test` and names `llm/signals.md` and the command; a changed JSDoc of `signal` fails `npm run test:llm` on `types.md`; `api.md` lists every name once; a `demo` block with an unknown id (edge); a file over its budget (edge); no `dist/` (edge).
- AC-08 (plan, edge) A file in `llm/` that the generator does not write, or a generated file that is missing, fails the check with its name; the write mode removes the first and writes the second.
- AC-09 (plan) `types.md` has one entry for every name that `dist/index.d.ts` exports and no other, the eight names of PL12 show `@since 3.2.0`, and the files keep the format of section 4.2 (checked in the mode `full`).
- AC-10 (plan) The output holds no date and no path of the machine, and two calls on the same inputs return the same bytes (G05).
- Tests: unit, in happy-dom: the seven test files of `tests/llm/`, at 100% coverage of `src/llm`. `npm run test:llm` locally after `npm run build`, and in CI.
- Estimate L. Depends on: US0.

### US3. The reference ships with the package

- Changes: `files` in the root `package.json` (PL11); `packages/site/tests/llm/reference.test.ts` (the version of the manifest, in the gate; the list of `npm pack --dry-run --json`, in the mode `full`); `.github/workflows/release.yml` (build and `npm run test:llm` before the publish); `CONTRIBUTING.md`, "Release" (after `npm version`: `npm run build && npm run llm`; after a release: start the sync of the plugin).
- Requirements: P01.
- Tasks: 1. the two tests, failing; 2. `files`; 3. the release workflow and the release text; 4. the sizes into section 4.3.
- AC-01 and AC-02 (edge) as in the specification: the pack list has `llm/manifest.json` and `llm/signals.md` and not `llm/llms-full.txt`; the version of the manifest equals the version of `package.json`.
- AC-03 (plan, edge) Every entry of the pack list outside `llm/` is `package.json`, `README.md`, `LICENSE` or a file under `dist/`. The lists before and after the change are recorded once, in the pull request.
- Tests: `tests/llm/reference.test.ts`; `npm run test:llm`.
- Estimate S. Depends on: US1. The release itself is the owner's (section 6).

### US2. `llms.txt` and `llms-full.txt` on the site

- Changes: `packages/site/vite.config.ts` (the plugin of PL10); `packages/site/src/content/docs/tooling.ts` and `ru/tooling.ts` (L04, one paragraph with the link, block for block); `llm/` regenerated; `tests/llm/llms.test.ts` (every link of `llms.txt` names a generated file); `tests/llm/reference.test.ts` (in the mode `full`: the `llms.txt`, `llms-full.txt` and `llm/` files of `packages/site/dist` equal `llm/` of the repository byte for byte, and every link of `llms.txt` resolves in it; a missing `dist` of the site prints a notice locally and fails when `ECMACT_LLM_SITE=required`, which CI sets; the test reads `SITE_BASE`, default `/ecmact/`, and first checks that the built `index.html` uses that base, so a run proves which build it read); one line in the root `README.md` that links `llms.txt`, the gap the handoff of F1 names.
- Requirements: L01 to L04.
- Tasks: 1. the tests; 2. the plugin, build and development; 3. the guide in both languages and `npm run llm`; 4. the README; 5. after the merge and the deploy, the check of AC-06.
- AC-01 to AC-04 as in the specification. AC-04 (edge, another base) is verified by `SITE_BASE=/ npm run build --workspace packages/site && SITE_BASE=/ npm run test:llm` beside the run under the default base; both runs are in the pull request.
- AC-05 (plan, edge) In development the three addresses answer under the base and an unknown file under `llm/` answers 404, not the page of the app (checked by hand with the dev server, in the pull request, as the two plugins beside it are).
- AC-06 (plan, edge) After #285 and this story are deployed, a recorded check of `https://ecmact.dev/llms.txt`, `https://ecmact.dev/llms-full.txt` and `https://ecmact.dev/llm/signals.md` shows status 200 and a text content type for each, and `https://ecmact.dev/llm/x.md`, which does not exist, answers 404 and not the page of the app (the fallback of a single-page host could answer 200 with HTML). A wrong answer becomes an issue proposal for the configuration of the host; the record goes into the pull request.
- Tests: unit `tests/llm/llms.test.ts`, `tests/content/docs/tooling.test.ts` and the translation test; `npm run test:llm` after `npm run build:all`.
- Estimate M. Depends on: US1; the merge on #285 deployed (PL26).

### P2. The templates

### US8. `AGENTS.md` in the templates

- Changes: new `packages/create-ecmact/template/base/AGENTS.md` and `base/CLAUDE.md`; new `template/widget/AGENTS.md`; `packages/create-ecmact/tests/project/scaffold.test.ts` (PL13); the section "What the generated project has" of the guide `tooling` in both languages, one sentence on the two files, and `llm/` regenerated when US1 has landed.
- Requirements: T01 to T04.
- Tasks: 1. the tests: the file lists of the three variants, `{{name}}` filled, the two addresses, the six rules each with its guide, the Tailwind line; 2. the three files, following the outline of 7.4; 3. the guide; 4. `npm run build:all && npm run test:template`.
- AC-01 to AC-03 as in the specification. The `check` of a generated project formats Markdown, so AC-01 also proves that the files are formatted.
- AC-04 (plan, edge) A widget project holds the widget `AGENTS.md` and the base `CLAUDE.md`, and every path and script that a scaffolded `AGENTS.md` names in backticks exists in that project, in all three variants.
- Tests: `tests/project/scaffold.test.ts`; `npm run test:template`.
- Estimate M. Depends on: nothing in code; the merge on #285 deployed and on the first record of US4 AC-01 (PL26). The release of `create-ecmact` that ships the files is the owner's.

### P3. The plugin

### US4. The plugin repository, its marketplace and the copy of the reference

- Changes, all new, in `eternalvision/ecmact-claude`: the files of PL14; `package.json` (private) with the gate scripts; `.github/workflows/ci.yml`; `.claude-plugin/marketplace.json` (P02); `plugins/ecmact/.claude-plugin/plugin.json` (P03); `plugins/ecmact/skills/ecmact/SKILL.md` (PL24) and `reference/`; `plugins/ecmact/reference.source`; `scripts/sync-reference.ts` and `scripts/check-reference.ts`, with their logic (the source line, the manifest check, the file name rule, the version compare) as tested functions under `server/src`; `.github/workflows/sync-reference.yml` (by hand and weekly, opens a pull request); `tests/plugin/manifests.test.ts` and `tests/plugin/reference.test.ts`; `README.md`; `docs/records/probe-<date>.md` and `install-<date>.md`.
- Requirements: P02 to P05.
- Tasks: 1. the probe: a stdio server of a few dozen lines in a local branch that is never pushed, installed from a local path with `claude plugin marketplace add`; it writes to a file whether `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` are set, whether the first equals the root of the test project, how its working directory relates to that root, and the roots the client announces. Only the record enters the repository, with the F0 of task 2, and it holds no path of the machine. 2. F0 and the tools. 3. the manifests with their tests, and `claude plugin validate --strict` in CI. 4. the sync, tests first, and the first copy at a commit of `ecmact` that holds `llm/`. 5. the two workflows; the review by `sdd-reviewer` of tasks 4 and 5. 6. the manual check of AC-01.
- AC-01 to AC-03 (edge) as in the specification. AC-01 names `/ecmact:review`, which US6 adds: the install is recorded here with the skills that exist, and again at the end of US6 with the command offered.
- AC-04 (plan, error) The sync writes nothing and exits with an error when a fetched file does not match the manifest, when a listed path is not a plain file name of the reference, or when the source line is neither of the two forms.
- AC-05 (plan, edge) A copy older than the newest release of `ecmact` fails `npm run check:reference` with both versions in the message; so does a commit source that does not contain the tag of that release.
- AC-06 (plan) The record of the probe exists and says which of the three sources of PL16 a server can rely on.
- AC-07 (plan) The pull request that the sync workflow opens gets a CI run before it can merge. A pull request opened with the default `GITHUB_TOKEN` likely does not start `pull_request` workflows (not verified; task 5 checks the current documentation and one real run). The story then takes one of two ways and records which: the sync workflow starts CI on its branch itself (a `workflow_dispatch` of the CI workflow, whose result the pull request must show), or the workflow opens the pull request with a token of a GitHub App or a personal token stored as a secret of the plugin repository. The second needs the owner: no session creates or sets a secret (section 6). US4 took neither (section 11): the run is approved by hand.
- Tests: `tests/plugin/*.test.ts` and the tests of the shared functions, offline; `check:reference` in CI; the manual check in `docs/records/`.
- Estimate L (the proposal of the F2 session said M; the probe, the F0 of a new project and the reviewed sync make it L). Depends on: US1 merged; the repository exists; QP1 answered.

### US7. The MCP server

- Changes: new `server/src/main.ts` (the stdio wiring), `tools.ts` (the three tools of 7.3), `project.ts` (PL16, the installed version), `reference.ts` (which reference answers, PL18, PL19), `sections.ts`, `search.ts`, `api.ts`, `examples.ts`, `nearest.ts`, `semver.ts`, each with `server/tests/<name>.test.ts`; `vite.config.ts` of the repository (PL17); `plugins/ecmact/mcp/server.mjs` and the notices file; `plugins/ecmact/.mcp.json`; `scripts/check-bundle.ts`; `tests/plugin/bundle.test.ts`; `docs/records/server-<date>.md`.
- Requirements: M01 to M05; P05 (the tests of the server in CI).
- Tasks: 1. the SDK in the current documentation: the package, the imports for a stdio server and a tool, the peer `zod`, the versions; recorded before any code. 2. the pure modules, tests first, with small references written in the tests. 3. `tools.ts` and `main.ts`. 4. the build, the committed bundle, the notices, the equality check in CI. 5. the start time by PL20 and the size of the bundle, recorded here and in section 4.3. 6. the review by `sdd-reviewer`.
- AC-01 to AC-05 as in the specification: `get_api('signal')`; `get_api('show')` with 3.1.2 installed; `get_api('useState')` (edge); no `CLAUDE_PROJECT_DIR` or no `node_modules/ecmact` (edge); `list_examples('requests')`.
- AC-06 (plan, error) An installed reference whose manifest lists `../../x`, an absolute path, a file over the ceiling of PL18 or a file with another hash is not read: the answer comes from the plugin copy and says so. A `node_modules/ecmact` that is a link (pnpm) is followed, and its files must stay inside the real directory.
- AC-07 (plan) The built bundle answers `initialize` and lists exactly the three tools, within the limit of PL20; a fresh build equals the committed file. The bundle has no network access, checked by a scan of its syntax tree and not by a text search: no `import`, `import()` or `require` of `http`, `https`, `http2`, `net`, `tls`, `dns`, `dgram` or `undici`, with or without the prefix `node:`, and no identifier `fetch` that refers to the global (a property name or a local binding of that name does not count). If the SDK itself brings one in, the story stops and reports.
- AC-08 (plan) Over the real copy of the plugin: `get_api` finds every `###` entry of `types.md` with its declaration; a name of an area table of `api.md` also has its summary and its guide; a name of the table `Exported types` also has its guide and no summary; no name of either table is missing in `types.md`. `search_docs('signal')` returns a section of `signals.md` first, and every example of `examples.md` is listed.
- AC-09 (plan, edge) `since` is a full version. The comparison takes major, minor and patch and leaves a pre-release part out, so an installed `3.2.0-beta.1` has an export with `since` `3.2.0` (a pre-release of the version that adds an export carries it), and `3.1.2` does not. A version that cannot be read counts as unknown.
- Tests: `server/tests/*.test.ts` at 100% coverage; `tests/plugin/bundle.test.ts` against the built file on Node 22 and 24.
- Estimate L. Depends on: US4.

### US5. The skill `ecmact`

- Changes: `plugins/ecmact/skills/ecmact/SKILL.md` (rewritten); `tests/plugin/skills.test.ts`.
- Requirements: S01 to S04.
- Tasks: 1. the tests; 2. the text, from the guides of the copied reference and from Q4, with every statement traceable to a guide; 3. a read of the result against section 2.1 of the specification.
- AC-01, AC-02 and AC-03 (edge, eval case E7, run in US9) as in the specification.
- AC-04 (plan) The description with `when_to_use` is at most 1536 characters and names the triggers of S01; the body has the parts of S02, the six rule ids R01 to R06 each with its guide, and the rule of S03 with the names of the tools of US7; no reference file is loaded by the skill, only linked (S04).
- AC-05 (plan, edge) The checks of `skills.test.ts` are functions over a text, and the test proves that they fail: a made-up `SKILL.md` that names a reference file which does not exist fails with the name of the file, one with a description of 1537 characters fails with the length, and one with 301 lines fails with the count.
- Tests: `tests/plugin/skills.test.ts`; E7 in US9.
- Estimate M. Depends on: US4, US7.

### US6. The command skills

- Changes: new `plugins/ecmact/skills/new/SKILL.md`, `component/SKILL.md`, `widget/SKILL.md`, `review/SKILL.md`; new `fixtures/review-rules/` (one true and one false case per rule, with the expected findings as a list beside it), `fixtures/widget-empty/`, `fixtures/no-ecmact/`; `tests/plugin/skills.test.ts`; `docs/records/commands-<date>.md`.
- Requirements: C01 to C05.
- Tasks: 1. the tests of the frontmatter and of the fixture list (every rule has both cases); 2. the fixtures; 3. the four skills; 4. the manual checks, recorded; 5. the install check of US4 AC-01 again.
- AC-01 to AC-05 as in the specification. E9 and E10 run in the suite or by hand, as the first task of US9 finds; in both cases with the fixtures of this story.
- AC-06 (plan) All four skills have `disable-model-invocation: true` and an `argument-hint`; the rule ids and guides of `review` equal those of the skill `ecmact`; `new` holds the command line of C01 with `--yes` and a Tailwind flag.
- Tests: `tests/plugin/skills.test.ts`; the manual checks in `docs/records/`; E9 and E10 in US9.
- Estimate M. Depends on: US5, US7.

### P4. The measure

### US9. The eval suite, the baseline and the closing

- Changes: new `evals/<case>/prompt.md` and `graders/*.md` for E1 to E10 of section 7.5; new `scripts/fixtures.ts` with its test; a script `eval` in `package.json` with the pinned model, the runs and the ceiling; `docs/records/eval-<date>.md`; the README; the handoffs of both repositories.
- Requirements: E01 to E04; it verifies US5 AC-03 and US6 AC-01, AC-02.
- Tasks: 1. the open points in the current documentation (section 4.1); from them: where `evals/` lives, how a case gets its fixture, whether E9 and E10 run in the suite, and how "check green" is graded (E02). Recorded before any case is written. 2. the fixtures script. 3. one case, once per arm: the measuring run, on the owner's yes; its cost into section 4.3 and QP3 to the owner. 4. the ten cases and their graders, E3 by PL27. 5. the full run, on the owner's yes; the record with the result of every case in both arms against the bar of Q5 (a). 6. the review of the whole epic by `sdd-reviewer`, the fixes, the handoffs.
- AC-01, AC-02 and AC-03 (edge) as in the specification. If the recorded result does not meet the bar, the story reports it with the numbers; D169 lets the owner set the bar again after the baseline.
- AC-04 (plan, edge) A run that reaches the ceiling stops and is recorded as incomplete, not as a result; a case whose "check green" cannot be graded is marked "not verified" in the record (E02).
- Tests: the test of `scripts/fixtures.ts` (a failed install is reported as an error of the fixture); the suite itself; the record.
- Estimate L. Depends on: US5, US6, US7; the owner's credentials and yes.

## 6. Manual steps of the owner

| Step                                                                                                                                                | When                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Approve this plan and answer QP1 and QP2                                                                                                            | F2                           |
| Say "create" for the milestone, the labels and the five issues in `ecmact` (section 7)                                                              | F3                           |
| Create `eternalvision/ecmact-claude` (public, MIT), allow its workflows to open pull requests, then say "create" for its issues                     | before US4                   |
| Only if US4 AC-07 finds that the sync pull request needs it: create the token for the sync workflow and set it as a secret of the plugin repository | US4, task 5                  |
| Say yes to the model calls of the probe and of the manual checks, which run under his Claude Code login, or run them                                | US4, US6                     |
| Confirm the records of the manual checks: US4 AC-01, US6 AC-03 to AC-05                                                                             | US4, US6                     |
| Deploy #285, or say when: the merges of US2 and US8 wait for it (PL26)                                                                              | before the merge of US2, US8 |
| Release `ecmact` with `llm/` (a tag `v*`); after it the plugin pins the version                                                                     | after US3, when he chooses   |
| Set the credentials for the eval in his own shell; say yes to the measuring run and to the full run; answer QP3                                     | US9                          |
| Name the first announced version of the plugin; release `create-ecmact` with the new files (a tag `create-ecmact-v*`)                               | after US9 and US8            |
| Set the eval bar again if the baseline asks for it (Q5, D169)                                                                                       | US9                          |

## 7. F3 proposal: the issues

Nothing is created before the owner's "create". The issues of `ecmact-claude` can be created only after the repository exists.

- Parent: the epic #283. Its title still says "spec (F1)"; it changes only on the owner's word. For the issues of the other repository the link to the epic is a sub-issue if GitHub allows it across repositories (not verified), else a line in the description.
- Milestone (new, in each repository): "Claude plugin".
- Labels in `ecmact`: the phase labels `P0` to `P2`, `site`, `documentation` and `enhancement` exist; `claude-plugin` is new. Labels in `ecmact-claude`: `P3`, `P4`, `reference`, `server`, `skills` and `eval` are new; whether the new repository has `enhancement` and `documentation` is not verified.
- Type: `eternalvision` is a user account, so GitHub issue types are not available, and the issues of the repository have none. The type of the table is the first line of the description ("Story" or "Task") and chooses the template of the skill; no label is added for it, as in the epics before.
- Each description follows that template, with the story number, the requirement ids, the acceptance criteria as a checklist and "is blocked by" links; a dependency in the other repository is a line of the description. The issue numbers and the branch names are written back into this table in F3.

| Story                 | Repository      | Type  | Title                                                            | Labels                               | Estimate | Depends on    | Branch                             |
| --------------------- | --------------- | ----- | ---------------------------------------------------------------- | ------------------------------------ | -------- | ------------- | ---------------------------------- |
| US0 (#293)            | `ecmact`        | Task  | Mark the exports added after 3.0 with `@since`                   | `P0`, `claude-plugin`                | S        | -             | `feature/293-since-tags`           |
| US1 (#294)            | `ecmact`        | Story | Generate the reference for AI tools into `llm/` and guard it     | `P1`, `claude-plugin`, `enhancement` | L        | US0           | `feature/294-llm-reference`        |
| US3 (#295)            | `ecmact`        | Story | Ship the reference with the npm package                          | `P1`, `claude-plugin`, `enhancement` | S        | US1           | `feature/295-reference-in-package` |
| US2 (#296)            | `ecmact`        | Story | Serve `llms.txt` and `llms-full.txt` from the site               | `P1`, `claude-plugin`, `site`        | M        | US1, #285     | `feature/296-llms-txt`             |
| US8 (#297)            | `ecmact`        | Story | Add `AGENTS.md` and `CLAUDE.md` to the starter templates         | `P2`, `claude-plugin`, `enhancement` | M        | #285, US4     | `feature/297-template-agents`      |
| US4 (ecmact-claude#1) | `ecmact-claude` | Story | Set up the plugin, its marketplace and the copy of the reference | `P3`, `reference`                    | L        | US1           | `feature/1-plugin-and-reference`   |
| US7 (ecmact-claude#2) | `ecmact-claude` | Story | Build the MCP server with the three lookup tools                 | `P3`, `server`                       | L        | US4           | `feature/2-mcp-server`             |
| US5 (ecmact-claude#3) | `ecmact-claude` | Story | Write the skill that teaches ECMact                              | `P3`, `skills`                       | M        | US4, US7      | `feature/3-ecmact-skill`           |
| US6 (ecmact-claude#4) | `ecmact-claude` | Story | Add the commands new, component, widget and review               | `P3`, `skills`                       | M        | US5, US7      | `feature/4-command-skills`         |
| US9 (ecmact-claude#5) | `ecmact-claude` | Story | Measure the plugin with an eval suite and close the epic         | `P4`, `eval`                         | L        | US5, US6, US7 | `feature/5-eval-suite`             |

Two stories S, four M, four L. The dependencies on #285, and of US8 on US4, are the merge order of PL26.

## 8. To decide

Q1 to Q6 of the specification are answered (D169). Planning left three questions to the owner. He answered them on 20 December 2026 with the recommendations, (a) each, recorded in D181: QP1 "Сессии в обоих (Recommended)", QP2 "Sonnet 5.5 (Recommended)", QP3 "По замеру (Recommended)"; a run over the ceiling of QP3 is a question to him. The options below stay as the record of what was set aside.

### QP1. Who pushes and merges in this epic, in both repositories?

`AGENTS.md` of `ecmact` lets sessions commit, push and start the next phase, and lets them merge for the epic #240 only. The plugin repository has no rule file, so the global rule holds there: a push needs the owner's word. One fact to weigh: the marketplace entry points at `./plugins/ecmact` (P02), so a merge into `main` of the plugin repository is what a user installs.

- (a) As for #240, in both repositories: a session pushes, and merges the pull request of a story once CI is green and the review that the story requires is done with its "Agree" findings fixed. US4 writes the same autonomy lines into the `AGENTS.md` of the plugin repository.
- (b) Sessions push in both repositories; the owner merges every story.
- (c) (a) in `ecmact`; in the plugin repository the owner merges.

Recommendation: (a). Until the owner names the first announced version (section 6) nothing links to the plugin, so an early merge reaches nobody; the question returns for the upkeep after the epic.

### QP2. Which model does the eval pin (E03)?

The choice sets what a run costs, and every run is paid.

- (a) `claude-sonnet-5-5`. Half the price of (b) per token (section 4.1), and the model that implements by the owner's own rules, so the number describes the work the plugin is for.
- (b) `claude-opus-5-5`.
- (c) Both, at twice the runs or more.

Recommendation: (a). The baseline can be repeated on (b) once, later, if the owner wants the comparison.

### QP3. The cost ceiling of a full eval run (after the measuring run)

A full run is ten cases, three runs, two arms: sixty runs. No sum is named before one run has been measured (PL22).

- (a) The measured cost of a run times sixty, plus a half, rounded up; recorded with the measurement.
- (b) A sum the owner names.

Recommendation: (a).

### Decided by this plan, reversible

`AGENTS.md` leaves these two to the session, so they are decisions of the plan and not questions. The owner may reverse either.

- When US2 and US8 merge (PL26): after #285 is deployed, and US8 also after the first record of US4 AC-01. Set aside: merging at once with dead links; linking the address under `eternalvision.github.io/ecmact`; keeping the plugin lines out of the template for now.
- A file of `llm/` over its proposed budget on the first run (PL8): the budget becomes its size plus a fifth, recorded and reported. Set aside: splitting the file; leaving content out.

## 9. Risks of the plan

The specification has nine risks (its section 8). These are the ones the plan adds or sharpens.

- The gate watches `llm/` from US1 on. Every session that changes a guide, a demo of the registry, `content/api.ts` or a comment of `src` must regenerate, also the sessions of the widget set (#240) and of #285, which run beside this epic. The line of `AGENTS.md` says it, and the failing check names the command. `manifest.json` and `llms-full.txt` conflict between any two open pull requests that touch the documentation; the rule of section 2 solves it.
- #285 is not done. By PL26 two stories of `ecmact` are finished and wait for it, and US8 waits for the plugin repository too.
- A merge into `main` of the plugin repository is published at once (QP1). The reviews of PL23 come before the merge of the stories that carry risk.
- Several facts of Claude Code are not verified (section 4.1). Each is checked first in its story; a negative answer changes that story (the roots fallback, manual checks in place of E9 and E10, results marked "not verified") and no requirement.
- The MCP SDK has many dependencies. If a stdio bundle pulls in the HTTP parts, the bundle is large and the scan of US7 AC-07 fails; the story then reports. An advisory against a bundled package needs a new build of the committed file; CI of the plugin runs `npm audit` over the packages that enter the bundle.
- A copy pinned at a commit of `main` describes an API that is not released (PL19). `since` and the installed version keep Claude from using it; the first release with `llm/` ends the state.
- The check "never older than the newest release" depends on the time and on the network: after a release of `ecmact` every pull request of the plugin fails until the sync pull request is merged. That is the signal P04 asks for; the release text of US3 tells the owner to start the sync.
- The server finds the installed version only in `node_modules/ecmact` under the project root. A monorepo that installs it in a package folder, or Yarn Plug'n'Play, gives "unknown" and the plugin copy. The specification does not cover these; the README of the plugin says it.
- The eval may not reach the bar of Q5 (a) on the first run, and three runs vary. The story reports the numbers; changing the skill or the bar is decided after the baseline.
- The session machine has Node 26; the gate and every measurement need Node 22.
- The estimates are relative sizes, not days. Four of ten stories are L.

## 10. Coverage of the requirements

Every requirement of the specification 1.1 (39) and the answer to Q6, with its story, its criteria and what verifies it. Test files are named without their folder: those of US0 to US3 are under `packages/site/tests/`, the one of US8 under `packages/create-ecmact/tests/`, those of US4 to US9 in the plugin repository.

| Requirement | Story    | Criteria                           | Verified by                                                            |
| ----------- | -------- | ---------------------------------- | ---------------------------------------------------------------------- |
| G01         | US1      | AC-01                              | `llm/*.test.ts` at 100% coverage; `npm run llm`                        |
| G02         | US1      | AC-01, AC-04, AC-08                | `llm/manifest.test.ts`, `llm/reference.test.ts`                        |
| G03         | US1      | AC-04, AC-05                       | `llm/page.test.ts`, `llm/links.test.ts`                                |
| G04         | US1      | AC-03, AC-09                       | `llm/types.test.ts`; `npm run test:llm`                                |
| G05         | US1      | AC-01, AC-10                       | `llm/reference.test.ts`                                                |
| G06         | US1      | AC-02, AC-03, AC-07                | `npm test`; `npm run test:llm`; the step of CI                         |
| G07         | US1      | AC-06                              | `llm/manifest.test.ts`, `llm/reference.test.ts`                        |
| G08         | US1      | AC-01                              | `npm run format:check` with `llm/` present                             |
| L01         | US2      | AC-01, AC-04 to AC-06              | `npm run test:llm` after `build:all`, two bases; manual (dev, live)    |
| L02         | US1, US2 | US2 AC-02                          | `llm/llms.test.ts`; `npm run test:llm`                                 |
| L03         | US1      | AC-01                              | `llm/llms.test.ts`, `llm/links.test.ts`                                |
| L04         | US2      | AC-03                              | `content/docs/tooling.test.ts`, the translation test                   |
| P01         | US3      | AC-01 to AC-03                     | `llm/reference.test.ts`; `npm run test:llm`                            |
| P02         | US4      | AC-01, AC-02                       | `manifests.test.ts`; `claude plugin validate --strict`; manual, record |
| P03         | US4      | AC-02                              | `manifests.test.ts`; `claude plugin validate --strict`                 |
| P04         | US4      | AC-03 to AC-05                     | `reference.test.ts`; `npm run check:reference` in CI                   |
| P05         | US4, US7 | US4 AC-02, AC-07                   | the CI workflow of the plugin                                          |
| S01         | US5      | AC-01, AC-04, AC-05                | `skills.test.ts`                                                       |
| S02         | US5      | AC-04                              | `skills.test.ts`; E1 to E8                                             |
| S03         | US5      | AC-03, AC-04                       | E7; `skills.test.ts`                                                   |
| S04         | US5      | AC-02, AC-04, AC-05                | `skills.test.ts`                                                       |
| C01         | US6      | AC-05, AC-06                       | manual, record; `skills.test.ts`                                       |
| C02         | US6      | AC-01                              | E9, or manual with the same fixture                                    |
| C03         | US6      | AC-03                              | manual, record                                                         |
| C04         | US6      | AC-02, AC-04                       | E10, or manual with the same fixture; manual, record                   |
| C05         | US6      | AC-06                              | `skills.test.ts`                                                       |
| M01         | US7      | AC-01, AC-05, AC-07                | `tools.test.ts`, `bundle.test.ts`                                      |
| M02         | US4, US7 | US4 AC-06; US7 AC-02, AC-04, AC-06 | the probe record; `project.test.ts`, server `reference.test.ts`        |
| M03         | US7      | AC-08                              | `sections.test.ts`, `search.test.ts`                                   |
| M04         | US7      | AC-01 to AC-03, AC-09              | `api.test.ts`, `nearest.test.ts`, `semver.test.ts`                     |
| M05         | US7      | AC-07                              | `bundle.test.ts`; the record of the start time                         |
| T01         | US8      | AC-01 to AC-03                     | `project/scaffold.test.ts`; `npm run test:template`                    |
| T02         | US8      | AC-01, AC-04                       | `project/scaffold.test.ts`                                             |
| T03         | US8      | AC-04                              | `project/scaffold.test.ts`                                             |
| T04         | US8      | AC-01                              | `project/scaffold.test.ts` (no letter outside Latin in the files)      |
| E01         | US9      | AC-01, AC-03                       | the suite; the test of `scripts/fixtures.ts`                           |
| E02         | US9      | AC-01, AC-04                       | the graders; the record                                                |
| E03         | US9      | AC-01, AC-04                       | the script `eval`; the record                                          |
| E04         | US9      | AC-02                              | `docs/records/eval-<date>.md`                                          |
| Q6 (a)      | US0, US1 | US0 AC-01 to AC-03; US1 AC-09      | `content/api.test.ts`; `npm run lint`; `npm run test:llm`              |

Every story has a criterion for an error or an edge case: US0 AC-02 and AC-03; US1 AC-05 to AC-08; US2 AC-04 to AC-06; US3 AC-02 and AC-03; US4 AC-03 to AC-05; US5 AC-03 and AC-05 (the second is checked inside the story, the first by the eval of US9); US6 AC-03 to AC-05; US7 AC-03, AC-04, AC-06 and AC-09; US8 AC-03 and AC-04; US9 AC-03 and AC-04.

## 11. Changes

- US4 (2026-12-21): AC-07 is met a third way. The dispatched run passed on the head of the sync pull request and the pull request showed no check; after "Approve workflows to run" it showed all three. The sync no longer dispatches, and no secret is needed (decision C1 of the plugin repository).
- 1.1 (2026-12-20): the 17 findings of the review of 1.0 by `sdd-reviewer` (Opus 5.5), all accepted.
  1. `@since 3.2.0`, the form the lint accepts, everywhere (PL12, US0, US1 AC-09, section 4.2, US7 AC-09).
  2. US5 has an edge criterion that is checked inside the story (AC-05).
  3. The step `test:llm` of CI carries the condition of `build:all` and follows it (PL9, US1).
  4. The format contract describes the real guide `api`, with the table of the exported types and what the server skips; US7 AC-08 says what a type returns; the size limit of the server is a fixed ceiling of 1 048 576 bytes, not "twice the budget" (section 4.2, PL18).
  5. US3 AC-03 names the allowed entries of the pack list instead of comparing with `main`.
  6. US0 writes its own reader of `src` and does not wait for the parser of US1 (PL12).
  7. The merge of US8 also waits for US4 AC-01 (PL26, sections 1 and 7).
  8. US4 AC-07 names both ways to get CI on the sync pull request, and section 6 has the conditional step of the token.
  9. The coverage table maps US1 AC-04 to G02 and G03 and US4 AC-06 to M02; section 4.3 says four numbers.
  10. The type of an issue is the first line of its description: the account has no issue types (section 7).
  11. The rule "when to regenerate" also names the demos and the root `package.json` (PL25, section 2).
  12. E3 is graded by a `bind` prop: there is no forms module (PL27).
  13. `pages.yml` is left alone; US2 records a check of the live addresses and of a missing file (PL9, US2 AC-06).
  14. The comparison with the built site cannot be skipped in CI, and `test:llm` reads `SITE_BASE` (PL9, US2).
  15. The wait for #285 and the handling of a file over its budget are decisions of the plan (PL26, PL8); the questions are three, QP1 to QP3.
  16. The check for network access is a scan of imports and identifiers of the bundle (US7 AC-07).
  17. The probe stays in a local branch that is never pushed (PL16, US4).
- 1.0 (2026-12-20): the first version, written after the owner approved the specification 1.1. The structural proposals of the F2 session were adopted. Changed against them: US4 is estimated L, not M; the `@since` tag also goes on the four types added with the four functions, and its test gains a lasting second check (PL12). Added by planning: the guard script before the two commands (PL3), the layout of `types.md` (PL5), the format contract (PL6, section 4.2), the reading of the manifest (PL7), positive patterns in `files` (PL11), `test:llm` in `release.yml` (PL9), the rules for what the server reads in a project (PL18), the `reference` field of a commit pin (PL19), the reading of `list_examples` (PL21), the licence notices of the bundle (PL17).
