# Handoff: the site redesign is closed, waiting for the merge into `main` (2026-12-19)

State: the redesign of the ECMact site (spec 1.6, plan 1.2, 24 stories, D102-D126) is finished on the long branch `redesign`. Every story has landed (D113: pushed after the local gate and a review, no pull request and no CI). US6.1 (#214), the closing pass over every page, is done and #214 is closed; `sdd-reviewer` reviewed the whole feature, and its findings with what was done are in `docs/sessions/17122026-SiteRedesign/measure/us6.1-review.md`. Records of every story are in `docs/sessions/17122026-SiteRedesign/measure/`, the captures W01-W17 of the built site in `captures/us6.1/` (index `w-index.json`).

Next, the owner's word is needed (nothing of this is done without it):

1. The merge of `redesign` into `main`: merge `origin/main` into `redesign` (it was 8fb5386 on 2026-12-19), run the gate, open one pull request `redesign` into `main` (#215, title only, lists the issues), wait for CI in the three engines, merge with a merge commit (PL24). The Pages run then publishes the new site, the seven host pages, `/ecmact/starter/` and `/ecmact/widget/`; if it fails or an address of section 7.3 of the spec does not answer, tell the owner at once and do not revert. After it: delete `redesign`, remove the line about it from `AGENTS.md`, update this file. No tag.
2. A release of `create-ecmact` (the restyled starter, US5.2) and the tags of 3.2 stay the owner's.

How the pages are checked: `npm run build --workspace packages/site`, then `node docs/sessions/17122026-SiteRedesign/build/closing.mjs` (contrast, focus, requests, sideways scroll, calm pages, broken motion; every route, both languages, both themes) and `build/w-captures.mjs` (the captures). `CONTRIBUTING.md`, "The site design", holds the rules for tokens, motion and widgets.

Numbers (D115 holds): site script 209.9 kB gzip against 195.7 on `main` (limit 225), CSS 7.3 against 4.2 (limit 15), the one widget bundle 52.6 kB gzip (limit 80); the rows of the library in `npm run size` equal `main`.

Open, not done (proposed as issues, none created): flaky tests under load (`proofClock`, `router`, `examples`, the `applyStyleSheets` perf test); the 8 s `requestBlob` limit for the 1.08 MiB film of `film-strip`; a change of pixel ratio without a resize is not followed by the shader; Chromium may paint its error page over the `now-playing` panel under a policy that forbids the frame (D121); the restyle of the router app of #172 (S06). The 3.2 line and the PDF widgets line, with their open questions, are in `docs/handoff-3-2-and-pdf-widgets.md`.

Models: US6.1 ran on Sonnet 5.5; the review on Opus (`sdd-reviewer`). Spec and plan were written in one session (exception recorded in the plan).
