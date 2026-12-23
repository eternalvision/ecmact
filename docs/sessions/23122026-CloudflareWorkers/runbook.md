# Runbook: the site on Cloudflare Workers (#285, D225)

For the owner, after the PR is merged. The repository part is done and checked in CI (`worker (...)` jobs build every output and dry-run every `wrangler.jsonc`); none of the steps below was run by the session (no deploy, no DNS change, no token).

## What the repository gives

Six static-assets Workers (only `ecmact-docs` has a script, D231), one folder each under `workers/`, built by `node scripts/build-worker.mjs <name>` into `workers/<name>/dist` (ignored by git):

| Worker name (in `wrangler.jsonc`) | Domain               | Serves                                                                                                                       |
| --------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `ecmact-docs`                     | `ecmact.dev`         | the site, `/llm/*`, `/llms.txt`; unknown paths get `index.html`, a missing file of `/llm/` a 404 (D231)                      |
| `ecmact-starter`                  | `starter.ecmact.dev` | the app starter                                                                                                              |
| `ecmact-widget`                   | `widget.ecmact.dev`  | the widget starter, `embed.html`, `price-widget.js`                                                                          |
| `ecmact-embed`                    | `embed.ecmact.dev`   | `ecmact-widgets.js` and `fonts/`; `_headers` sets `Access-Control-Allow-Origin: *`                                           |
| `ecmact-hosts`                    | `hosts.ecmact.dev`   | the seven host pages, their script and links made absolute                                                                   |
| `ecmact-play`                     | `play.ecmact.dev`    | the playground (US4.2, D227); its `_headers` is written by its own build, not by the Worker folder; an unknown path is a 404 |

## 1. Connect the repository (Workers Builds), once per Worker

Cloudflare dashboard, Workers & Pages, Create, Import a repository `eternalvision/ecmact`, branch `main`. Do it after the merge, so `main` holds the files. **Importing deploys at once** ("Save and Deploy"), so the order matters (section 2). The project name must equal the Worker name in the first table: Cloudflare requires the name of the dashboard project to match `name` in `wrangler.jsonc`, or the build fails.

Same for all six: root directory empty (the repository root), preview builds off, Node comes from `.node-version` (22). Workers Builds installs the dependencies itself (`npm ci` for `package-lock.json`).

| Worker           | Build command                           | Deploy command                                          | Build watch paths (include)                                                                                                                                                         |
| ---------------- | --------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ecmact-docs`    | `node scripts/build-worker.mjs docs`    | `npx wrangler deploy -c workers/docs/wrangler.jsonc`    | `src/*, packages/site/*, packages/playground/src/*, llm/*, workers/docs/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version` |
| `ecmact-starter` | `node scripts/build-worker.mjs starter` | `npx wrangler deploy -c workers/starter/wrangler.jsonc` | `src/*, packages/create-ecmact/*, workers/starter/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version`                       |
| `ecmact-widget`  | `node scripts/build-worker.mjs widget`  | `npx wrangler deploy -c workers/widget/wrangler.jsonc`  | `src/*, packages/create-ecmact/*, workers/widget/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version`                        |
| `ecmact-embed`   | `node scripts/build-worker.mjs embed`   | `npx wrangler deploy -c workers/embed/wrangler.jsonc`   | `src/*, packages/site/*, workers/embed/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version`                                  |
| `ecmact-hosts`   | `node scripts/build-worker.mjs hosts`   | `npx wrangler deploy -c workers/hosts/wrangler.jsonc`   | `src/*, packages/site/*, workers/hosts/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version`                                  |
| `ecmact-play`    | `node scripts/build-worker.mjs play`    | `npx wrangler deploy -c workers/play/wrangler.jsonc`    | `src/*, packages/playground/*, packages/site/src/*, workers/play/*, scripts/build-worker.mjs, package.json, package-lock.json, vite.config.ts, tsconfig.json, .node-version`        |

The root directory stays empty on purpose: the build needs the whole workspace, and `-c` points Wrangler at the config of the Worker (assets are resolved against that file). The documented monorepo layout sets the root directory to the folder of `wrangler.jsonc`; if the dashboard insists on it, set it to `workers/<name>` and use `cd ../.. && npm ci && node scripts/build-worker.mjs <name>` as the build command and plain `npx wrangler deploy` as the deploy command, with `SKIP_DEPENDENCY_INSTALL=1` (not verified).

Not verified: six projects on one repository, and that one push starts only the projects whose watch paths match. If every push starts all six, the cost is six builds of about two minutes, not a failure. The free plan runs one build at a time.

## 2. Order, custom domains and the DNS records of the zone

`wrangler deploy` creates each custom domain from `routes` (`custom_domain: true`) and its DNS record. **Wrangler does not replace the old GitHub Pages records of the apex**: the first deploy of `ecmact-docs` failed with code 100117 (the hostname already has a DNS record) until they were deleted by hand (checked on 2026-12-23). So delete them before the docs import (step 2).

1. Import `ecmact-starter`, `ecmact-widget`, `ecmact-embed`, `ecmact-hosts`, `ecmact-play` first, one at a time, and check their addresses (section 4). Their hostnames are new.
2. In the DNS of the zone remove the GitHub Pages records first: the four `A` and four `AAAA` records of the apex and the `CNAME` of `www`, **keeping the `TXT` record of the GitHub verification** (`_github-pages-challenge-...`). Then import `ecmact-docs` last (or retry its failed deploy). `ecmact.dev` is not served by anything else, so there is no downtime to avoid; once it is up, the starter dialog and the host frames of the gallery work, because their Workers already exist. The Worker creates the record of `ecmact.dev` itself.
3. Check the addresses (section 4).
4. GitHub: Settings, Pages, Unpublish site, and remove the custom domain `ecmact.dev` if it is set there. `https://eternalvision.github.io/ecmact/` stops working, as decided on 2026-12-20.
5. `www.ecmact.dev` has no Worker. Done on 2026-12-23: a proxied `A` record `192.0.2.1` for `www` and the Redirect Rule "www to ecmact.dev": `https://www.*` to `https://${1}`, 301, query string preserved (the path is kept). "Always Use HTTPS" is on in the zone, so http on every host redirects to https.

## 3. If something goes wrong

- A build fails: the log is in the project, Deployments. `node scripts/build-worker.mjs <name>` reproduces it locally (Node 22).
- A Worker is broken after a deploy: Deployments, roll back to the earlier version in the dashboard.
- The domain does not attach, code 100117: the hostname has another DNS record (the old GitHub Pages ones for the apex). Delete it and retry the deploy. The zone must also be in the same account as the Worker.

## 4. Check after the deploys

```bash
for u in https://ecmact.dev/ https://ecmact.dev/docs/signals https://ecmact.dev/llms.txt https://ecmact.dev/llms-full.txt https://ecmact.dev/llm/signals.md https://starter.ecmact.dev/ https://widget.ecmact.dev/ https://widget.ecmact.dev/embed.html https://widget.ecmact.dev/price-widget.js https://embed.ecmact.dev/ecmact-widgets.js https://embed.ecmact.dev/fonts/bebas-neue-latin-400.woff2 https://hosts.ecmact.dev/cafe.html https://play.ecmact.dev/ https://play.ecmact.dev/preview; do
  curl -sIL -o /dev/null -w '%{http_code} %{content_type} %{url_effective}\n' "$u"
done
curl -sI https://embed.ecmact.dev/fonts/bebas-neue-latin-400.woff2 | grep -i access-control
```

Then open `https://ecmact.dev/widgets` (the seven host pages load in frames of another origin, get their height from the page, and show their widgets) and the starter dialog of the home page (a frame of `starter.ecmact.dev`). The twelve addresses returned 200 after the deploy (2026-12-23). Not verified by this session in a real browser against the deployed addresses.

## 5. After it

- `npm create ecmact` output and the README already name the new addresses; a release of `create-ecmact` is needed for the template change to reach users (the owner's word, as always).
- Plugin stories US2 and US8 can point at the new addresses.
- The playground (US4.2): import `ecmact-play` with the row above, then run the header checks of `docs/sessions/20122026-Playground/measure/us4.2-record.md` against `https://play.ecmact.dev` (AC-03 deployed, the `307`s, the `404` of a missing runtime file, AC-02 by hand, AC-28 on the real origin). The links of the site to the playground are on in `main` and reach the public site when `ecmact-docs` deploys; if it is already connected, import `ecmact-play` at once, since until it answers the links lead nowhere.curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://ecmact.dev/llm/x.md # 404 text/plain

```

```
