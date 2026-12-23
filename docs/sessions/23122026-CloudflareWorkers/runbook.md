# Runbook: the site on Cloudflare Workers (#285, D223)

For the owner, after the PR is merged. The repository part is done and checked in CI (`worker (...)` jobs build every output and dry-run every `wrangler.jsonc`); none of the steps below was run by the session (no deploy, no DNS change, no token).

## What the repository gives

Five assets-only Workers, one folder each under `workers/`, built by `node scripts/build-worker.mjs <name>` into `workers/<name>/dist` (ignored by git):

| Worker name (in `wrangler.jsonc`) | Domain               | Serves                                                                                    |
| --------------------------------- | -------------------- | ----------------------------------------------------------------------------------------- |
| `ecmact-docs`                     | `ecmact.dev`         | the site, `/llm/*`, `/llms.txt`; unknown paths get `index.html` (single page application) |
| `ecmact-starter`                  | `starter.ecmact.dev` | the app starter                                                                           |
| `ecmact-widget`                   | `widget.ecmact.dev`  | the widget starter, `embed.html`, `price-widget.js`                                       |
| `ecmact-embed`                    | `embed.ecmact.dev`   | `ecmact-widgets.js` and `fonts/`; `_headers` sets `Access-Control-Allow-Origin: *`        |
| `ecmact-hosts`                    | `hosts.ecmact.dev`   | the seven host pages, their script and links made absolute                                |

`play.ecmact.dev` is not here: US4.2 adds `workers/play/` and a row to `ORIGINS` in `scripts/build-worker.mjs`.

## 1. Connect the repository (Workers Builds), once per Worker

Cloudflare dashboard, Workers & Pages, Create, Import a repository `eternalvision/ecmact`, branch `main`. Do it after the merge, so `main` holds the files. Create five projects, with the project name equal to the Worker name above (not verified: that a mismatch fails the build; the names are the safe choice).

Same for all five: root directory empty (the repository root), preview builds off, Node comes from `.node-version` (22). Workers Builds installs the dependencies itself (`npm ci` for `package-lock.json`).

| Worker           | Build command                           | Deploy command                                          | Build watch paths (include)                                                                                     |
| ---------------- | --------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `ecmact-docs`    | `node scripts/build-worker.mjs docs`    | `npx wrangler deploy -c workers/docs/wrangler.jsonc`    | `src/*, packages/site/*, llm/*, workers/docs/*, scripts/build-worker.mjs, package.json, package-lock.json`      |
| `ecmact-starter` | `node scripts/build-worker.mjs starter` | `npx wrangler deploy -c workers/starter/wrangler.jsonc` | `src/*, packages/create-ecmact/*, workers/starter/*, scripts/build-worker.mjs, package.json, package-lock.json` |
| `ecmact-widget`  | `node scripts/build-worker.mjs widget`  | `npx wrangler deploy -c workers/widget/wrangler.jsonc`  | `src/*, packages/create-ecmact/*, workers/widget/*, scripts/build-worker.mjs, package.json, package-lock.json`  |
| `ecmact-embed`   | `node scripts/build-worker.mjs embed`   | `npx wrangler deploy -c workers/embed/wrangler.jsonc`   | `src/*, packages/site/*, workers/embed/*, scripts/build-worker.mjs, package.json, package-lock.json`            |
| `ecmact-hosts`   | `node scripts/build-worker.mjs hosts`   | `npx wrangler deploy -c workers/hosts/wrangler.jsonc`   | `src/*, packages/site/*, workers/hosts/*, scripts/build-worker.mjs, package.json, package-lock.json`            |

The root directory stays empty on purpose: the build needs the whole workspace, and `-c` points Wrangler at the config of the Worker (assets are resolved against that file). The documented monorepo layout sets the root directory to the folder of `wrangler.jsonc`; if the dashboard insists on it, set it to `workers/<name>` and use `cd ../.. && npm ci && node scripts/build-worker.mjs <name>` as the build command and plain `npx wrangler deploy` as the deploy command (not verified; the second form installs by hand, so set `SKIP_DEPENDENCY_INSTALL=1`).

Not verified: five projects on one repository, and that one push starts only the projects whose watch paths match. If every push starts all five, the cost is five builds of about two minutes, not a failure.

## 2. Custom domains and the DNS records of the zone

`wrangler deploy` creates each custom domain from `routes` (`custom_domain: true`) and the DNS record with it. It refuses a hostname that still has a record of its own, so the order matters:

1. Deploy `ecmact-starter`, `ecmact-widget`, `ecmact-embed`, `ecmact-hosts` first (Retry deployment, or push a change). Their hostnames are new, so nothing conflicts. Check the four addresses (section 4).
2. In the DNS of the `ecmact.dev` zone delete the nine GitHub Pages records: the four `A` and four `AAAA` records of the apex and the `CNAME` of `www`. **Keep the `TXT` record of the GitHub verification** (`_github-pages-challenge-...`).
3. Deploy `ecmact-docs` at once (the site is down between 2 and 3). Check `https://ecmact.dev/`.
4. GitHub: Settings, Pages, Unpublish site (source "GitHub Actions" off), and remove the custom domain `ecmact.dev` if it is set there. `https://eternalvision.github.io/ecmact/` stops working, as decided on 2026-12-20.
5. `www.ecmact.dev` has no Worker. Add a redirect to the apex (Rules, Redirect Rules) if you want one; this is your decision and not part of the PR.

## 3. If something goes wrong

- A build fails: the log is in the project, Deployments. `node scripts/build-worker.mjs <name>` reproduces it locally (Node 22).
- A Worker is broken after a deploy: Deployments, roll back to the earlier version in the dashboard.
- The domain does not attach: the zone must be in the same account as the Worker, and the hostname must have no other DNS record.

## 4. Check after the deploys

```bash
curl -sI https://ecmact.dev/ | head -1
curl -sI https://ecmact.dev/docs/signals | head -1
curl -s https://ecmact.dev/llms.txt | head -3
curl -sI https://ecmact.dev/llm/signals.md | head -1
curl -sI https://starter.ecmact.dev/ | head -1
curl -sI https://widget.ecmact.dev/price-widget.js | head -1
curl -sI https://widget.ecmact.dev/embed.html | head -1
curl -sI https://embed.ecmact.dev/ecmact-widgets.js | head -1
curl -sI https://embed.ecmact.dev/fonts/geist-latin.woff2 | grep -i access-control
curl -sI https://hosts.ecmact.dev/cafe.html | head -1
```

Then open `https://ecmact.dev/widgets` (the seven host pages load in frames of another origin, get their height from the page, and show their widgets) and the starter dialog of the home page (a frame of `starter.ecmact.dev`). Not verified in a real browser against the deployed addresses: the session had no deploy.

## 5. After it

- `npm create ecmact` output and the README already name the new addresses; a release of `create-ecmact` is needed for the template change to reach users (the owner's word, as always).
- Plugin stories US2 and US8, and US4.2 (`play.ecmact.dev`), can point at the new addresses.
