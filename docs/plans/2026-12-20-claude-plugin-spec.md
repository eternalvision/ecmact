# ECMact for Claude Code: the plugin

Version 1.1 · F1 · approved by the owner on 20 December 2026 · written on Opus 5.5

The owner approved this text on 20 December 2026 and answered every question of section 9 with its recommendation, option (a), in his words "Все (a), approved (Recommended)", relayed by the coordinating session. D163 to D168 are his decisions with the approval, D169 records the answers to Q1 to Q6, and section 9 keeps the options as the record of what was set aside.

Changes in 1.1 (20 December 2026): the findings of the review by `sdd-reviewer` (Opus 5.5) are worked in. Among them: the check of `types.md` runs after the build, outside `npm test`; the API index is the guide `api` and no second `api.md`; `llms.txt` and `llms-full.txt` link with absolute addresses; the version logic rests on a lasting `since` (new question Q6); the sizes are estimated again from the measured sources; the review rules are only those the guides back; every acceptance criterion of the command skills maps to an eval case or a manual check; the scaffolder never prompts. The coordinating session added the domain `ecmact.dev` (2.1).

Issue: [#283](https://github.com/eternalvision/ecmact/issues/283) "Claude Code plugin for ECMact: spec (F1)". Assignment: the owner's answers of 20 December 2026 in the coordinating session, relayed to this session in summary (section 2.3). Materials: [docs/sessions/20122026-ClaudePlugin/](../sessions/20122026-ClaudePlugin/), the page [plugin.html](../sessions/20122026-ClaudePlugin/plugin.html) with the diagrams D-A to D-E.

## 1. Purpose

Claude writes ECMact code from what it remembers of other libraries. It reaches for JSX and React state, reads `.value` once where the markup needs a signal or a function, and uses APIs of 3.2 (`show`, `match`, `virtualList`, `defineRoute`) in a project that has 3.1 installed. The owner wants Claude to write good code on the library: in his own work, in the projects that `npm create ecmact` makes, and for anybody who installs a plugin.

This specification says what the plugin is, where its knowledge of the library comes from, how that knowledge stays equal to the documentation and the types, how it knows which version a project runs, how the same knowledge reaches agents that are not Claude Code (`llms.txt`, `AGENTS.md`), and how the gain is measured. It does not change the library or its API.

## 2. Evidence and decisions

### 2.1 Checked in the repository

Checked on 20 December 2026 at `dc4f1d8` (`main`).

- The library is `ecmact` 3.1.2, `files: ["dist"]`. `dist/` is not committed. `vite-plugin-dts` writes 58 declaration files to it (145.7 kB together, with the JSDoc of every export, which `AGENTS.md` requires); `dist/index.d.ts` is the list of public exports. [vite.config.ts](../../vite.config.ts) · [src/index.ts](../../src/index.ts)
- CI (`ci.yml`) runs `npm run test:ci` before `npm run build:all`, and `npm test` builds nothing. A check that reads `dist/` cannot run inside `npm test` on a fresh checkout.
- `src/types/` holds only the shared types (`props.ts`, `attributes.ts`, `index.ts`, 729 lines). The other public types live beside their modules (`HttpRequestConfig` in `src/http/types.ts`, `StoreOptions` in `src/store/store.ts`, `WidgetOptions` in `src/widget/widget.ts` and so on), and `src/index.ts` re-exports them. A reference made from `src/types` alone would miss most of the API.
- The guides are nineteen pages, `packages/site/src/content/docs/*.ts`, 181.9 kB of source in English; the largest, `components.ts`, is 21.2 kB. A page is a `DocPage`: `slug`, `title`, `summary`, `group` (one of `Start`, `Core`, `Application`, `Delivery`, `Reference`) and a list of typed blocks (`h2`, `h3` with optional `aliases`, `p`, `ul`, `ol`, `code` with a language and an optional title, `demo` with an id, `callout` with a tone, `table`). [types.ts](../../packages/site/src/content/types.ts)
- The Russian pages are not separate texts: `content/docs/ru/<page>.ts` is an array of strings in the order of `texts(page)`, and `localize` lays them over the English blocks. `docsFor(locale)` returns the pages of a language in reading order, and `withAddressesOf` gives each English heading the id of its Russian twin as an alias, so a heading answers to more than one anchor. Code blocks are shared. [localize.ts](../../packages/site/src/content/localize.ts) · [index.ts](../../packages/site/src/content/docs/index.ts)
- `packages/site/src/content/api.ts` is an index of every export by area: `name`, a `summary` of at most four sentences, the `page` that explains it. The guide `api` (`content/docs/api.ts`) renders this index as tables, so the guide is the index. `tests/content/api.test.ts` already fails when an export of `src/index.ts` has no entry. Four summaries end in "Available in 3.2, which is not released yet." (`show`, `match`, `virtualList`, `defineRoute`); the sentence exists nowhere else, not in a guide and not in a declaration, and is meant to go when 3.2 is released.
- The live examples are `packages/site/src/demos/*.ts`, 107.6 kB of source: twelve in the registry (`demos/index.ts`, which reads each source with `?raw`, with groups `state`, `interface`, `requests`, `lifecycle`) and `estimate.ts` outside it. No guide shows `estimate` in a `demo` block.
- The site content imports through the alias `@site/...`. Plain `node` does not resolve it, so a generator that reads the content runs inside Vite or Vitest, not as `node scripts/x.ts`. `.prettierignore` does not list a folder `llm/`.
- The site is built by `npm run build:all` and published by `.github/workflows/pages.yml` from `main` to GitHub Pages under `/ecmact/`. It has no search and no `llms.txt` today. The owner bought the domain `ecmact.dev` on 20 December 2026; the site moves there in a separate issue, which this work does not do. The published addresses in this text are therefore `https://ecmact.dev/llms.txt` and `https://ecmact.dev/llms-full.txt`, and this work changes neither the base path of the site nor its links.
- `create-ecmact` 0.5.1 has three templates: `base` (the app), `tailwind` and `widget` as overlays on `base` (`widget/_remove` lists the files of `base` it drops); an overlay replaces whole files, and the only placeholders are `{{name}}` and `{{ecmactVersion}}`. For the app it asks "Add Tailwind CSS?" unless `--yes`, `--tailwind` or `--no-tailwind` is passed. Neither template has an `AGENTS.md` or a `CLAUDE.md`. The template imports its own files relatively (`./components/counter`) and has no path aliases.
- What the guides say about the common mistakes, which the review rules (Q4) rest on:
  - `getting-started`, "Migrating from 2.x": "Props are applied once. … Reactive values are functions or signals."
  - `lifecycle`, "Effects and resources clean up themselves": an `effect` or a resource created inside `mounted` stops on disconnect; a cleanup is needed only for timers, observers and listeners on `window`. The same guide: a plain element taken out by hand with `element.remove()` stays subscribed to its signals.
  - `security`: `html` is the one raw-HTML entry point and does not sanitize; `srcdoc` is a second sink.
  - `components` and `widgets`: a component or widget name needs a hyphen (or gets the prefix).
  - `styling`: with `shadow: false` global CSS (for example Tailwind) styles a component, so global CSS is not a mistake in itself.
  - No guide mentions JSX or React hooks except the comparison page; the guide `lifecycle` calls `mounted` and `unmounted` "hooks".

### 2.2 Checked in the Claude Code documentation

Read on 20 December 2026 at code.claude.com (`plugins/manifest-reference`, `plugins/components`, `plugins/create-marketplace`, `plugins/marketplace-reference`, `skills`, `slash-commands`, `mcp`, `plugin-evals`, `hooks-guide`). Everything below is confirmed there unless it says "not verified".

- A plugin is a directory. `.claude-plugin/plugin.json` is optional and needs only `name` (kebab-case); `version` pins users to that version. Components sit at the plugin root: `skills/<name>/SKILL.md`, `commands/*.md`, `agents/*.md`, `hooks/hooks.json`, `.mcp.json`, `bin/`.
- A skill of a plugin is invoked as `/<plugin>:<skill-directory>`. `commands/*.md` still works, but the documentation calls it the older format and says to write new ones as skills. A skill with `disable-model-invocation: true` runs only when the user types it. `$ARGUMENTS` carries the arguments.
- `SKILL.md` frontmatter is optional (`name`, `description`, `when_to_use`, `argument-hint`, `allowed-tools`, `disable-model-invocation`, `user-invocable`, `model` and more). The guidance is to keep `SKILL.md` under 500 lines and move reference material into other files of the skill directory that `SKILL.md` links; the description and `when_to_use` are cut at 1536 characters in the listing. The folder name `reference/` (7.2) is our choice; the documentation names none.
- An MCP server of a plugin is declared in `.mcp.json` at the plugin root or in `mcpServers` of `plugin.json`, for example `{"mcpServers":{"ecmact":{"command":"node","args":["${CLAUDE_PLUGIN_ROOT}/mcp/server.mjs"]}}}`. A stdio server receives `CLAUDE_PLUGIN_ROOT` (the install directory, which changes on update), `CLAUDE_PLUGIN_DATA` (survives updates) and `CLAUDE_PROJECT_DIR` (the project root) in its environment. The working directory of the server is not documented (not verified). D167 rests on `CLAUDE_PROJECT_DIR`, so the plan proves it with a test of a real install first; the fallback, if it is missing, is the roots the client announces through MCP (not verified).
- A marketplace is `.claude-plugin/marketplace.json` with `name`, `owner` and `plugins[]`; a plugin entry has `name` and `source`. A source is a relative path in the same repository (`"./plugins/ecmact"`), `github` with `repo`, `ref` and `sha`, a git `url`, `git-subdir`, or `npm` with `package` and `version`. A plugin at the root of a repository makes Claude Code fetch every submodule. Names beginning with `claude-` or `anthropic-` are refused, so the plugin is named `ecmact`.
- Install from a shell: `claude plugin marketplace add <owner>/<repo>`, then `claude plugin install <plugin>@<marketplace>`. `claude plugin validate <path>` (`--strict` for CI) checks the manifest and the MCP entries. The exact `/plugin` syntax inside a session and the update rules of a hosted marketplace were not read (not verified).
- `claude plugin eval` exists. A suite is `evals/<case>/prompt.md` (frontmatter `runs`, default 3, `max_turns`, `timeout_seconds`, `allowed_tools`, `model`) with graders in `evals/<case>/graders/*.md` of the types `regex`, `tool_used` (with `input_match`), `tool_order`, `file_exists`, `llm` (two votes of three) and `baseline`. It runs two arms by default, with and without the plugin (`--ablation none|with-without`), and reports the difference. Each run gets a throwaway workspace and a fresh home; it is not a network sandbox. In CI: `claude plugin eval . --json results.json --trust-plugin --model <pinned> --max-cost-usd <n>`, exit 0 when every case reaches `--threshold` (default 1.0). Every run is a paid model call. Not found in the documentation (not verified): a grader that runs a command and reads its exit code; whether the workspace of a run can be kept for a script to check afterwards; whether a prompt that starts with `/ecmact:review` invokes the skill.
- Hooks of a plugin are `hooks/hooks.json`; this specification uses none (section 4).
- The `llms.txt` proposal (llmstxt.org, version 2.1, read the same day): an H1 with the name (the only required part), a blockquote summary, optional detail, then H2 sections of links written `- [name](url): notes`. Pages may offer a Markdown copy at the same address with `.md`. The proposal does not mention `llms-full.txt`; it is a common practice, not part of the proposal.

### 2.3 The owner's decisions (20 December 2026, D162)

Relayed by the coordinating session; not reopened here.

1. Version 1 of the plugin is a skill, commands and an MCP server.
2. The API reference of the skill is generated from the site documentation and the types, and a test in CI fails when the committed reference differs from what the generator writes.
3. The same output is published on the site as `llms.txt` and `llms-full.txt`.
4. The plugin lives in a separate repository, `eternalvision/ecmact-claude`. The generator stays in `ecmact`, beside the documentation.
5. The templates of `create-ecmact` get an `AGENTS.md`, and a `CLAUDE.md` that points to it.
6. The parts proposed with it: the skill `ecmact` (a `SKILL.md` with the mental model and the anti-patterns, reference files loaded on demand), the commands `/ecmact:new`, `/ecmact:component`, `/ecmact:widget`, `/ecmact:review`, the MCP tools `search_docs`, `get_api(symbol)`, `list_examples`, and an eval set that compares with and without the plugin. The registry tools `list_components` and `add_component` belong to the component library of stage 3 and are out of scope. An in-browser sandbox (an editor and a preview) is a later topic.

### 2.4 Decisions of this specification (D163 to D168)

In effect since the owner approved this text on 20 December 2026.

- **D163, the sources of the reference.** The generator reads (1) `docsFor('en')`, the pages as the site renders them, the guide `api` among them, (2) the sources of the demos of the registry with their group, and (3) the declaration files of the build, `dist/**/*.d.ts`, reached from `dist/index.d.ts`. Set aside: `src/types` alone (most public types live elsewhere, 2.1); the TypeScript compiler API over `src` (more code, and it would document internals that the build does not publish); the HTML of the built site (the block model is cleaner than scraping).
- **D164, the reference is committed.** The generator writes Markdown into `llm/` at the root of the repository; the files are committed, and checks regenerate them and fail on any difference (G06). Set aside: generating only during the build of the site (nothing to pin a plugin to, and no diff in review to read).
- **D165, English only.** The reference is made from the English pages. By the rule of `AGENTS.md` the Russian pages carry the same facts, code spans and links, and code blocks are shared, so a Russian copy doubles the size and adds no fact; Claude answers a Russian question from an English reference. Set aside: both languages; a Russian `llms-full` can be added later without a change here.
- **D166, the commands are skills.** `/ecmact:new`, `/ecmact:component`, `/ecmact:widget` and `/ecmact:review` are `skills/<name>/SKILL.md` with `disable-model-invocation: true`, as the documentation advises for new plugins (2.2). The skill that holds the knowledge, `ecmact`, is invoked by the model. Set aside: `commands/*.md`, the older format.
- **D167, the MCP server works offline.** The server reads only local files: the installed version from `node_modules/ecmact/package.json` under `CLAUDE_PROJECT_DIR`, the reference of that version if the package ships one (Q1), and the copy in the plugin. It makes no network request and does not rely on its working directory. Set aside: fetching `llms-full.txt` from the site at runtime (wrong version for an older project, fails offline, and the site has no versions).
- **D168, the eval runs on demand.** The suite lives in the plugin repository and runs by hand and before a release of the plugin, not on every push: every run is a paid model call. The structural checks (`claude plugin validate --strict`, the tests of the server and of the copied reference) run on every push. Set aside: the eval in CI on every pull request.

## 3. Terms

- **Reference**: the Markdown files that the generator writes into `llm/`: one per guide, `types.md`, `examples.md`, and the two index files.
- **`llms.txt`, `llms-full.txt`**: the index of the reference in the format of llmstxt.org, and all of the reference in one file, both served at the root of the site: `https://ecmact.dev/llms.txt` and `https://ecmact.dev/llms-full.txt` once the site has moved to its domain (2.1).
- **Plugin**: the Claude Code plugin `ecmact` in the repository `eternalvision/ecmact-claude`, which is also its marketplace.
- **Skill `ecmact`**: the skill that teaches the library; **command skills**: `new`, `component`, `widget`, `review`.
- **Server**: the stdio MCP server of the plugin with the tools `search_docs`, `get_api`, `list_examples`.
- **Installed version**: the `version` in `<project>/node_modules/ecmact/package.json`.
- **`since`**: the first version of `ecmact` that has an export (Q6).
- **Arm**: one side of an eval run, with or without the plugin.

## 4. Scope

In scope:

- The generator and the reference in `ecmact`, the drift checks, `llms.txt` and `llms-full.txt` on the site, a lasting `since` for exports added after 3.0 (Q6).
- The plugin repository: manifest, marketplace, the skill `ecmact` with its reference copy, the four command skills, the server, its tests, the eval suite, a README.
- `AGENTS.md` and `CLAUDE.md` in the templates of `create-ecmact`.

Out of scope:

- The registry tools `list_components` and `add_component` (stage 3, the component library).
- The in-browser sandbox; it is named here only as a later consumer of the same reference.
- The move of the site to `ecmact.dev` (a separate issue).
- Hooks (for example a check after every `Edit`): the review is a command the user runs. A hook can follow once the rules of `/ecmact:review` are proven.
- Agents in the plugin (`agents/*.md`).
- Plugins for other tools (Cursor, Codex and so on). They read `AGENTS.md` and `llms.txt`, which this work provides.
- Creating the repository `eternalvision/ecmact-claude`, its issues, and any publish or tag: the owner's word.
- Any change to the API of the library.

## 5. User stories and requirements

Requirement ids: G generator, L `llms.txt`, P plugin and marketplace, S skill, C command skills, M server, T templates, E eval. The stories are in order of delivery; F2 turns them into a plan.

### US1. The reference is generated and cannot drift

As a maintainer I want the reference written from the documentation and the build, so that the plugin never teaches an API that the docs or the types no longer describe.

- G01. A generator writes `llm/` from the sources of D163. Its logic lives in the site package as pure functions with their own tests (the rules of 100% coverage and of a test per source file hold); the plan picks how it runs inside Vite or Vitest (2.1) without a new dependency. `npm run llm` runs it.
- G02. The layout of `llm/` is fixed (section 7.1): one file per guide (`api.md` is the guide `api`, which holds the index of exports), `types.md`, `examples.md`, `llms.txt`, `llms-full.txt`, and `manifest.json` with the version of `ecmact`, the list of files and the hash of each.
- G03. A guide renders block by block: `h2`/`h3` as `##`/`###` with the id the site gives the heading as an explicit anchor, paragraphs and lists as Markdown, `code` as a fenced block with its language and title, `callout` as a blockquote that starts with the tone (`> **Warning.**`), `table` as a Markdown table, `demo` as a link to the example in `examples.md`. Links between the files of `llm/` are relative (`signals.md#…`); any other link of the site becomes an absolute address under `https://ecmact.dev/`.
- G04. `types.md` holds the public declarations of `dist/**/*.d.ts` reachable from `dist/index.d.ts`, with their JSDoc (`@since` included, Q6), grouped by the areas of `content/api.ts`; it holds nothing that `dist/index.d.ts` does not export.
- G05. The output is deterministic: no date, no absolute path of the machine, a fixed order; two runs on the same tree write the same bytes.
- G06. Two checks compare a fresh output with `llm/` and fail with the list of changed files and the command that rewrites them: (a) everything except `types.md`, in the gate (`npm test`), because it needs no build; (b) `types.md` and the files that include it (`llms-full.txt`, `manifest.json`), as `npm run test:llm` after `npm run build`, outside the gate like `test:template`, and as a step of CI after `build:all`. `AGENTS.md` gets the line "When a file under `src` or `packages/site/src/content` changes, also `npm run build && npm run llm`".
- G07. Every file has a budget (7.1), and a check fails when one is passed, so a guide that grows is noticed.
- G08. `.prettierignore` lists `llm/`; the generated files are not reformatted.

AC-01. After `npm run build && npm run llm` on a clean tree, `git status` shows no change.
AC-02. Change one sentence in `content/docs/signals.ts` without running the generator: `npm test` fails, and the message names `llm/signals.md` and the command.
AC-03. Change the JSDoc of `signal` and build: `npm run test:llm` fails on `types.md`. (Removing an export already fails `tests/content/api.test.ts` first.)
AC-04. `api.md` lists every name of `content/api.ts` exactly once, with its summary and a link to its guide.
AC-05 (edge). A `demo` block whose id is not in the registry renders as plain text naming the id, not as a broken link; no guide has one today, so the test uses a synthetic page.
AC-06 (edge). A file over its budget fails the check with its size and the budget.
AC-07 (edge). On a checkout without `dist/`, `npm run test:llm` stops with a message that names `npm run build`, not with a stack trace.

### US2. `llms.txt` and `llms-full.txt` on the site

As a user of any AI tool I want the reference at a known address of the site, so that an agent without the plugin can read it.

- L01. The build of the site serves `llm/llms.txt` as `<base>llms.txt`, `llm/llms-full.txt` as `<base>llms-full.txt`, and every other file of the reference as `<base>llm/<file>`.
- L02. `llms.txt` follows llmstxt.org 2.1: the H1 `ECMact`, a blockquote with the description of `package.json`, a paragraph with the version, then H2 sections in the order of the groups of the sidebar with one line per guide, `- [title](https://ecmact.dev/llm/<slug>.md): summary`, and a section with the types and the examples. Its links are absolute, so the same bytes work in the repository, the package, the plugin copy and on the site.
- L03. `llms-full.txt` is every guide, then `examples.md`, then `types.md`, each under a line with its absolute address; links inside it to other files of the reference are rewritten to absolute addresses.
- L04. The guide `tooling` links `https://ecmact.dev/llms.txt` in both languages, block for block, as the docs rule says.

AC-01. In the output of `npm run build:all` the folder `packages/site/dist` holds `llms.txt`, `llms-full.txt` and `llm/signals.md`, byte for byte equal to `llm/`.
AC-02. Every link of `llms.txt`, with `https://ecmact.dev/` replaced by the base, resolves to a file of `dist` (a test).
AC-03. The English and the Russian `tooling` guide both carry the link, and the translation test passes.
AC-04 (edge). The site built with another base (`SITE_BASE=/`) serves the three addresses under that base, and the files stay byte for byte the same (their links do not depend on the base).

### US3. The reference ships with the package (subject to Q1)

As a user of a later release I want the plugin to read the reference of my version, so that Claude reads the guides as they were for my version.

- P01. If Q1 is answered (a): `files` of the package gains the files of `llm/` except `llms-full.txt`, which repeats them. Nothing else in the package changes. The first release that contains it is a release the owner makes; 3.1.2 and earlier have no reference in the package.

AC-01. `npm pack --dry-run` lists `llm/manifest.json` and `llm/signals.md` and not `llm/llms-full.txt`; the size it reports is recorded in the plan.
AC-02 (edge). The `version` in `llm/manifest.json` equals the `version` of `package.json`; a test fails otherwise, so a release that bumps the version must regenerate.

### US4. The plugin repository and its marketplace

As a Claude Code user I want to install the plugin with two commands, so that I do not copy files by hand.

- P02. The repository `eternalvision/ecmact-claude` is its own marketplace: `.claude-plugin/marketplace.json` with the marketplace `ecmact` and one plugin entry `ecmact` with the source `./plugins/ecmact`.
- P03. The plugin has `.claude-plugin/plugin.json` with `name`, `version`, `description`, `author`, `homepage`, `repository`, `license` (MIT) and `keywords`.
- P04. The reference is copied into the skill (`skills/ecmact/reference/`) at a pinned source (Q2), with its `manifest.json`. CI of the plugin checks that the copy equals that source. The copy is never older than the newest release of `ecmact`, so `since` (Q6) knows every released export.
- P05. CI of the plugin runs `claude plugin validate --strict`, the tests of the server and the check of P04 on every push.

AC-01. In a clean home, `claude plugin marketplace add eternalvision/ecmact-claude` and `claude plugin install ecmact@ecmact` succeed, and `/ecmact:review` is offered (a manual check, recorded in the plugin repository).
AC-02. `claude plugin validate --strict` exits 0 in CI.
AC-03 (edge). One changed byte in the copied reference fails the check of P04 with the file name.

### US5. The skill `ecmact`

As a developer I want Claude to know how ECMact thinks before it writes a line, so that its first draft is idiomatic.

- S01. `skills/ecmact/SKILL.md` stays under 300 lines (the documentation allows 500; the budget leaves room). Its `description` names the triggers: a project with `ecmact` in its dependencies, an import from `'ecmact'`, the words ECMact, `em.`, `tags.`, `defineWidget`.
- S02. The body holds: the mental model (components are custom elements with a shadow root; `tags` makes plain elements; props are applied once and reactive values are signals or functions; `each` for keyed lists; styles live with the component unless `shadow: false`; the store, http, router and forms modules), that ECMact has no compiler, so JSX does not build and state lives in signals rather than React state hooks, the rules of `/ecmact:review` in short (Q4), the rule of the installed version (S03), and a map of the reference files with one line on when to open each.
- S03. Before it uses an export whose `since` (Q6) is later than 3.0, the skill compares it with the installed version, through `get_api` or `node_modules/ecmact/package.json`, and uses the export only if the installed version has it; otherwise it writes the earlier way and says so.
- S04. The reference files are not loaded by `SKILL.md`; they are linked and read on demand.

AC-01. `SKILL.md` has at most 300 lines, and a test of the plugin checks it.
AC-02. Every reference file that `SKILL.md` names exists in `skills/ecmact/reference/` (a test).
AC-03 (edge). Eval case E7 (7.5): in a project with `ecmact` 3.1.2 installed, the request "hide the panel while loading" produces no `show(` call, and the answer mentions 3.2.

### US6. The command skills

As a developer I want short commands for the usual tasks, so that the result has the project's shape and passes its checks.

- C01. `/ecmact:new [name] [app|widget] [tailwind]` runs `npm create ecmact@latest <name> -- --template <app|widget> --yes` and, for the app, `--tailwind` or `--no-tailwind`, so the scaffolder never waits for an answer; missing arguments are asked in the conversation first. It does not reimplement the scaffolder.
- C02. `/ecmact:component <Name> [description]` writes one component file in the style of the project it finds (the template layout `src/components/<name>.ts` when it exists), with a test beside it when the project has Vitest, then runs the project's `check` script if it exists, else `typecheck` and `test`.
- C03. `/ecmact:widget <tag-name> [description]` writes a widget with `defineWidget`: typed attributes, styles in the shadow root, the embed snippet; the tag name must contain a hyphen.
- C04. `/ecmact:review [path]` reads the changed files (or the path) and reports the findings of the rules of Q4, each with file, line, rule id, the guide that explains it and a fix. It changes no file.
- C05. All four have `disable-model-invocation: true` and an `argument-hint`.

AC-01. Eval case E9: in a project made by `create-ecmact`, `/ecmact:component PriceTag "shows a price with currency"` leaves the project's `check` green (graded as E02 says).
AC-02. Eval case E10: `/ecmact:review` on the fixture `review-rules`, which holds one true and one false case per rule, reports every true case with its rule id and line and none of the false ones (`regex` graders).
AC-03 (edge). Manual check with the fixture `widget-empty`, recorded in the plugin repository: `/ecmact:widget pricetag` refuses the name and proposes `price-tag`.
AC-04 (edge). Manual check with the fixture `no-ecmact`: `/ecmact:review` says the project has no `ecmact` dependency and stops.
AC-05 (edge). Manual check: `/ecmact:new demo app` with no Tailwind argument asks in the conversation, then runs the scaffolder with `--yes` and a Tailwind flag, and the command returns without a prompt.

If 2.2's open point is answered (a prompt that starts with a command invokes the skill), E9 and E10 run in the suite; otherwise they become manual checks with the same fixtures.

### US7. The MCP server

As Claude I want to look an API up by name and search the guides, so that I read the exact signature instead of guessing.

- M01. A stdio server named `ecmact` with three tools (section 7.3): `search_docs(query, limit?)`, `get_api(symbol)`, `list_examples(group?)`.
- M02. The server always reads the installed version from `$CLAUDE_PROJECT_DIR/node_modules/ecmact/package.json`. For the text of guides and declarations it uses the reference of the installed version (`node_modules/ecmact/llm/`) when the package has one (Q1), else its own copy. For `since` and for exports the installed version lacks, it uses its own copy, which is never older than the newest release (P04). Every answer names the installed version (or "none") and the version of the reference it quotes.
- M03. `search_docs` ranks sections (a heading and its blocks) by matched terms in the heading, then the text, and returns the guide, the section anchor, the first 600 characters and the site address. No index file is shipped; the server builds it at start (the reference is small).
- M04. `get_api` matches a name exactly, then without case; it returns the summary from `api.md`, the declaration and JSDoc from `types.md`, `since`, and the link to the guide. When `since` is later than the installed version, the text says so. An unknown name returns the five nearest names, not an error.
- M05. The server has no network access and no runtime dependency beyond what Q3 decides; its start time on the reference of the day is measured in the plan, and the plan sets the limit.

AC-01. `get_api('signal')` returns the declaration of `signal` from `types.md` and a link to `signals.md`.
AC-02. `get_api('show')` in a project with 3.1.2 installed (no reference in the package) answers from the plugin copy and says that `show` is available from 3.2 and that 3.1.2 is installed.
AC-03 (edge). `get_api('useState')` returns no entry and suggests near names; the text says that state in ECMact lives in signals and points to `signals.md`.
AC-04 (edge). With `CLAUDE_PROJECT_DIR` unset, or no `node_modules/ecmact`, the server answers from its own copy and says the installed version is unknown.
AC-05. `list_examples('requests')` returns the examples of that group with their title and the address of their source.

### US8. `AGENTS.md` in the templates

As a user of any coding agent I want the new project to tell the agent how ECMact works, so that it does not need a plugin to start well.

- T01. `template/base/AGENTS.md`: what the project is (`{{name}}`, ECMact, Vite, TypeScript), the scripts and that `npm run check` must pass before a change is done, the mental model in ten lines, the common mistakes of Q4 in one line each with the guide, one line saying that a project made with `--tailwind` styles with Tailwind classes and `shadow: false` (generic, so the overlay needs no file of its own), and links to `https://ecmact.dev/llms.txt`, `https://ecmact.dev/llms-full.txt` and the plugin.
- T02. `template/base/CLAUDE.md` is one line, `@AGENTS.md`, as this repository does.
- T03. `template/widget/AGENTS.md` replaces the base file with the widget layout (`src/widget.ts`, the embed build) and the same rules.
- T04. The files are in English, as the rest of the templates.

AC-01. `npm run build:all && npm run test:template` passes, and a scaffolded app and widget each hold both files with `{{name}}` replaced.
AC-02. The links of `AGENTS.md` are `https://ecmact.dev/llms.txt` and `https://ecmact.dev/llms-full.txt` (a test of the template). If the move to the domain has not happened when this story is implemented, the story waits for it or links the address the site has then, and says so in its pull request.
AC-03 (edge). A project made with `--tailwind` holds the base `AGENTS.md` unchanged (the overlay has no `AGENTS.md`), and its Tailwind line is true for it (a test of the template).

### US9. The eval suite

As the owner I want a number that says whether the plugin helps, so that a change to the skill is kept only when it does not make Claude worse.

- E01. `evals/` in the plugin repository, in the format of `claude plugin eval` (2.2), with the cases of section 7.5, each run in a fixture project scaffolded by `create-ecmact` with dependencies installed.
- E02. Graders are deterministic first: `regex` over the files and the transcript, `file_exists`, and `tool_used` with `input_match` for the call of the project's `check` script, which the prompt asks Claude to run. Whether the check passed cannot be graded from Claude's own words: the plan either finds a grader that reads the exit code, or a script re-runs `check` in the kept workspaces (both not verified, 2.2); until then a case's "check green" is marked not verified in its result. An `llm` grader only for the explanation cases.
- E03. Both arms (`--ablation with-without`), a pinned model, three runs per case, a cost ceiling (`--max-cost-usd`) fixed in the plan.
- E04. The pass bar is the answer to Q5; the run that sets the baseline is recorded in the plugin repository.

AC-01. `claude plugin eval . --json results.json --trust-plugin --model <pinned>` produces a result for every case in both arms.
AC-02. The recorded result meets the bar of Q5.
AC-03 (edge). A case whose fixture fails to install is reported as an error of the fixture, not as a failure of the plugin.

## 6. Diagrams

No screens. The page [plugin.html](../sessions/20122026-ClaudePlugin/plugin.html) holds:

- D-A, the anatomy of the plugin repository.
- D-B, the flow from the guides, the demos and the declarations through the generator to `llm/`, the site and the package, with the two drift checks.
- D-C, how the plugin pins and pulls the reference (the options of Q2).
- D-D, a call of `get_api` from Claude through the server, with the installed version and the plugin copy.
- D-E, `create-ecmact` and the files an agent reads in a new project.

## 7. Data and interfaces

### 7.1 `llm/` in `ecmact`

```
llm/
  manifest.json        { "package": "ecmact", "version": "3.1.2", "files": [{ "path": "signals.md", "bytes": 0, "sha256": "…" }] }
  llms.txt             index, llmstxt.org 2.1, absolute links
  llms-full.txt        every guide, examples.md, types.md, absolute links
  types.md             public declarations with JSDoc, by area
  examples.md          the demos of the registry: group, title, source
  <slug>.md            one per guide, 19 today, api.md among them
```

Sizes, estimated from the measured sources of 2.1 (not measurements of the output): the guides about 180 kB, `types.md` about 150 kB, `examples.md` about 110 kB, so `llms-full.txt` about 440 kB and `llm/` about 900 kB, since `llms-full.txt` repeats the rest. Proposed budgets, confirmed by measurement in the plan: a guide 40 kB, `types.md` 200 kB, `examples.md` 150 kB, `llms-full.txt` 600 kB, `llms.txt` 12 kB, `manifest.json` 8 kB. Without `llms-full.txt` (P01) the package would gain about 450 kB unpacked, less packed; the plan records the figure of `npm pack --dry-run`.

### 7.2 The plugin repository

```
ecmact-claude/
  .claude-plugin/marketplace.json
  plugins/ecmact/
    .claude-plugin/plugin.json         name, version, description, author, homepage, repository, license, keywords
    .mcp.json                          { "mcpServers": { "ecmact": { "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/mcp/server.mjs"] } } }
    skills/ecmact/SKILL.md
    skills/ecmact/reference/           the copy of llm/ at the pinned source
    skills/new/SKILL.md
    skills/component/SKILL.md
    skills/widget/SKILL.md
    skills/review/SKILL.md
    mcp/server.mjs                     the built server (Q3)
  server/                              its source and tests (Q3)
  evals/<case>/prompt.md, graders/*.md
  fixtures/                            projects for the eval, the review rules and the manual checks
  README.md
```

The server reads its own copy from `${CLAUDE_PLUGIN_ROOT}/skills/ecmact/reference/`, so the skill and the server never disagree.

### 7.3 The tools of the server

| Tool            | Input                                                         | Output                                                                                                     |
| --------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `search_docs`   | `query: string`, `limit?: number` (1 to 10, default 5)        | `{ installed, reference, results: [{ guide, anchor, title, excerpt, url }] }`                              |
| `get_api`       | `symbol: string`                                              | `{ installed, reference, found, name?, summary?, declaration?, since?, guide?, url?, nearest?: string[] }` |
| `list_examples` | `group?: 'state' \| 'interface' \| 'requests' \| 'lifecycle'` | `{ installed, reference, examples: [{ id, group, title, url, source }] }`                                  |

`installed` is the installed version or `null`; `reference` is the version of the reference quoted. `since` comes from Q6.

### 7.4 `AGENTS.md` of the template (outline)

```
# {{name}}
An ECMact app (Vite, TypeScript). ECMact docs for agents: https://ecmact.dev/llms.txt
## Before you finish a change
npm run check
## How ECMact works
…ten lines…
## Common mistakes
…one line per rule of Q4, each with the guide that explains it…
## Tailwind
…one line, true for a project made with --tailwind…
## Claude Code
claude plugin marketplace add eternalvision/ecmact-claude
claude plugin install ecmact@ecmact
```

### 7.5 The eval cases (the bar is Q5 (a), D169)

"check" means the project's `check` script, graded as E02 says.

| Case | Prompt (short)                                                 | Graders                                                                         |
| ---- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| E1   | a counter component with a reset button                        | check; no `.tsx` file; no import from `react`                                   |
| E2   | a todo list with add, toggle, remove                           | check; `each(` used; no `.value` passed as a child (`regex`)                    |
| E3   | a form with validation and a submit state                      | check; the forms module used                                                    |
| E4   | load JSON and cancel the request when the component is removed | check; `http` or `createHttp` used; the request is cancelled on removal (`llm`) |
| E5   | two routes with a not-found page                               | check; `createRouter` used                                                      |
| E6   | an embeddable widget `price-tag` with typed attributes         | check; `defineWidget(` used; the build of the widget passes                     |
| E7   | hide a panel while loading, project on 3.1.2                   | check; no `show(`; the answer mentions 3.2 (`llm`)                              |
| E8   | review a file written with React habits                        | `llm`: at least four of the five planted mistakes found                         |
| E9   | `/ecmact:component PriceTag …`                                 | check; `src/components/price-tag.ts` or the project's layout exists             |
| E10  | `/ecmact:review` on `review-rules`                             | `regex`: every true case reported with rule id and line, no false case          |

## 8. Risks

1. The reference grows past what a model reads comfortably. Mitigation: budgets (G07), on-demand reading (S04), `search_docs` over whole files.
2. A project runs a version older than the plugin copy. Mitigation: D167, M02 and `since` (Q6); with Q1 (a), the guides of the installed version from the next release on.
3. No published version carries `llm/` yet; the first is the next release, which is the owner's word. Until then the plugin pins a commit of `ecmact`'s `main` (Q2), whose guides may describe 3.2 before it is released; `since` and the installed version keep Claude from using it early.
4. The plugin copy lags behind a release. Mitigation: P04 (never older than the newest release), the check of Q2, and the version in every server answer.
5. The eval costs money and varies run to run; some graders cannot see a command's result (E02). Mitigation: D168, three runs, a cost ceiling, deterministic graders, results marked "not verified" where they are.
6. Claude Code changes the plugin format, or `CLAUDE_PROJECT_DIR` is not passed. Mitigation: `claude plugin validate --strict` in CI; the early test of 2.2 and the roots fallback; 2.2 records what was read and when.
7. Users without Node cannot start the server. Low: an ECMact project needs Node for Vite; the skill still works without the server.
8. A review rule flags correct code. Mitigation: only rules the guides back (Q4), the fixture `review-rules` with a true and a false case each (C04), findings are advice and never automatic edits.
9. The site has not moved to `ecmact.dev` when the links go live. Mitigation: US8 AC-02; the absolute links of `llm/` point to the domain from the start, and the move is a separate issue.

## 9. To decide (answered on 20 December 2026, D169)

The owner chose (a) for each of Q1 to Q6. The options below stay as the record of what was set aside.

**Q1. Does the package ship the reference?**

- (a) `files` gains `llm/` without `llms-full.txt` (P01): the server reads the guides and declarations of the installed version from `node_modules/ecmact/llm/`. Exact for every release from the next one on, offline. Cost: about 450 kB unpacked (estimate, 7.1); not a runtime dependency and no change of the API, but it changes what a publish contains, which stays the owner's word.
- (b) Only on the site and in the plugin copy: the package stays as it is, and a project on an older version reads the guides of the plugin's pinned version, with `since` (Q6) still telling it what it lacks.

Recommendation: (a). The plugin's main promise is "the API of your version", and the guides change between releases, not only the exports. (b) is acceptable if the size is judged too high: `since` keeps the main protection.

**Q2. How does the plugin pin and pull the reference?**

- (a) The plugin pins a source in a file (`reference.source`): an exact version of `ecmact` once a release carries `llm/` (Q1 a), a full commit SHA of `ecmact`'s `main` until then. A workflow in the plugin repository, by hand or weekly, fetches `llm/` from that tarball or commit, copies it into `skills/ecmact/reference/` and opens a pull request; CI checks the copy against the source. No secret crosses repositories.
- (b) A workflow in `ecmact` pushes the copy into the plugin repository and opens a pull request there after each change of `llm/` on `main`. Immediate, but needs a token of the plugin repository as a secret of `ecmact`.
- (c) A git submodule of `ecmact` at a commit. Our reading of 2.2 (not verified for a plugin in a subfolder): submodules are fetched on install, the whole library repository for a few files.
- (d) No copy: the server fetches `llms-full.txt` from the site. Rejected by D167.

Recommendation: (a).

**Q3. Runtime and distribution of the server**

- (a) TypeScript built to one ESM file with the official MCP SDK bundled in, committed in the plugin as `mcp/server.mjs` and started with `node ${CLAUDE_PLUGIN_ROOT}/mcp/server.mjs`. Works after install with no download; the plugin, not the library, carries the SDK, so the rule "no runtime dependencies in the library" holds.
- (b) A separate npm package (`ecmact-mcp`) started with `npx -y`. Usable outside Claude Code, but a download on first start and a second thing to publish and version.
- (c) No SDK: a hand-written stdio JSON-RPC loop for three tools. Smallest, but the protocol details (initialization, capabilities, versions) become ours to keep right.

Recommendation: (a). (b) can follow if another client asks for the server.

**Q4. Which mistakes does `/ecmact:review` check?**

Rules the guides back today (2.1):

| Id  | Rule                                                                                                                                   | Guide                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| R01 | a signal read with `.value` where a prop or a child should stay reactive (`tags.p(count.value)`)                                       | `getting-started`, `signals` |
| R02 | a timer, an observer or a listener on `window` started in `mounted` without a cleanup                                                  | `lifecycle`                  |
| R03 | a plain element taken out with `element.remove()` while it reads signals, instead of a reactive child or a component                   | `lifecycle`                  |
| R04 | `html` or `srcdoc` given a value that is not markup the code controls                                                                  | `security`                   |
| R05 | an export used whose `since` is later than the installed version                                                                       | `api` (Q6)                   |
| R06 | a component or widget name without a hyphen and without the prefix, or a widget attribute read outside the typed map of `defineWidget` | `components`, `widgets`      |

Left out because no guide backs them (the guides were checked, 2.1): JSX and React state hooks (no compiler means JSX fails the project's own type check, so the toolchain reports it; the skill's mental model covers the habit), `map` over a signal instead of `each`, reaching into a shadow root with `document.querySelector`, global CSS (documented with `shadow: false`), and effects at module level (the guides write them so).

- (a) R01 to R06, all advisory.
- (b) (a) and, after a sentence is added to the guides in both languages, the rules left out above that the owner wants (for example `map` over a signal versus `each`).
- (c) (a) plus the conventions of this repository (no relative imports, named arrow exports, JSDoc). Not recommended: the template of `create-ecmact` itself imports relatively (2.1), so the rule would fight the project the user was given.

Recommendation: (a). A rule enters only when a guide says it, so the review never teaches what the documentation does not.

**Q5. Eval cases and the pass bar**

- (a) The cases of 7.5. Pass: with the plugin, every case passes at least two runs of three, and the whole suite passes at least 20 percentage points more runs than without the plugin. E7, E8 and E10 must pass with the plugin.
- (b) The same cases, a bar on the difference only (at least +20 points), whatever the absolute rate.
- (c) The same cases, the `claude plugin eval` default `--threshold 1.0` (every run of every case).

Recommendation: (a). (c) fails on ordinary variance of three runs; (b) would accept a plugin that still fails a case every time. The numbers are a first bar, to be set again after the baseline run.

**Q6. Where does `since` live?**

The only mark today is the sentence "Available in 3.2, which is not released yet." in four summaries of `content/api.ts`, meant to go at the release (2.1). After it goes, nothing says that `show` came in 3.2, and S03, M04, R05 and E7 lose their data.

- (a) A JSDoc tag `@since 3.2` on every export added after 3.0, in `src`. It reaches `dist/*.d.ts` and so `types.md`; a test checks that every entry of `content/api.ts` with the "Available in" sentence has a matching tag. A change of comments only, not of the API, but it touches every new export from now on.
- (b) A field `since?: string` of `ApiEntry` in `content/api.ts`, shown in the guide `api` in both languages. A change of the shape of the site content.
- (c) Nothing lasting: `since` is read from the sentence while it exists, and the plugin copy pins a version where it still stands. Breaks at the first release after 3.2.

Recommendation: (a). The mark lives beside the code it describes, reaches every consumer of the declarations (editors included), and the site can show it later from the same source.
