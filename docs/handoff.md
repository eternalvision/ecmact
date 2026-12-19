# Handoff: the site redesign is live (2026-12-19)

State: the redesign of the ECMact site (spec 1.6, plan 1.2, 24 stories, D102-D129) is merged into `main` by PR #232 (merge commit `e4c82cf`) and published by Pages at https://eternalvision.github.io/ecmact/. Before the merge the owner added two things: the bottom of the hero dissolves into the page in the shader (D127), and every linked name in code shows a tooltip with its summary (D128). The exceptions of D108, D111 and D113 ended with the merge (D129): stories branch from `main` again, one pull request and CI each. No tag was created.

Checked after the merge: the Pages run passed; `/`, `/docs/signals`, `/widgets`, `/starter-preview`, `/starter/`, `/widget/`, `/widget/embed.html`, `/widget/price-widget.js`, `/hosts/kids.html`, `/hosts/terminal.html` and `/fonts/OFL.txt` answer; the app routes go through `404.html` as before.

Next (the owner chooses):

1. The 3.2 line: #172, #173, then #231 (after #172). Its open questions are in `docs/handoff-3-2-and-pdf-widgets.md`.
2. Follow-ups of the redesign: #233 (table of contents observers), #234 (the 8 s limit for the film of `film-strip`), #235 (tests that time out under load), #236 (contrast of two buttons on the `kids` and `terminal` host pages).
3. Releases #174/#175, the release of `create-ecmact` (the restyled starter) and every tag stay the owner's word.

Found, outside the task: `docs/sessions/17122026-SiteRedesign/build/fonts-check.mjs:265` (`seen`) and `build/hero.mjs:878` (`edge`) hold unused variables (two lint warnings). A pixel-ratio change without a resize is not followed by the shader; Chromium may paint its error page over the `now-playing` panel under a policy that forbids the frame (D121).

How the pages are checked: `npm run build --workspace packages/site`, then `node docs/sessions/17122026-SiteRedesign/build/closing.mjs`; `build/dissolve.mjs` (D127) and `build/tips.mjs` (D128) hold the evidence of the last two changes. `CONTRIBUTING.md`, "The site design", holds the rules for tokens, motion and widgets.

Models: the stories on Sonnet 5.5, the reviews on Opus (`sdd-reviewer`), this session on Opus 5.5.
