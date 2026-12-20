# Handoff: the playground at play.ecmact.dev, F1 done (2026-12-20)

State: F1 of #288 is done. Spec 1.1 approved by the owner on 20 December 2026 (every recommendation; Q7 `allow-forms`, Q8 own browser project), merged with PR #290. Written on Opus 5.5; review by `sdd-reviewer` (Opus 5.5), its 22 findings worked into 1.1.

Done: `docs/plans/2026-12-20-playground-spec.md` (US1 to US8, requirements H/E/P/S/X/L/N, AC-01 to AC-36, Q1 to Q10), `docs/sessions/20122026-Playground/playground.html` (diagrams D-A to D-C, wireframes W1 to W3, the error states), D170 to D180 in `docs/decisions.md`. The review found 22 points, among them one hole (the preview page could run code on the play origin when loaded outside the frame); all are worked in, five became questions for the owner (Q3, Q7 to Q10).

Next step: F2, the plan, in a new session on Fable; the coordinating session starts it. Implementation waits for #285 (the Workers setup).

Answers (D180): Q1 "песочница" (the attribute named by its code, "изоляция" in the security sense), Q2 source plus two `mount` lines, Q3 run on `Ctrl/⌘ + Enter`, run-as-you-type off by default, Q4 own build, version and commit shown, Q5 en and ru by `?lang`, Q6 Monaco everywhere, Q7 `allow-forms`, Q8 own browser project for `packages/playground` (exception to D145, D158; line in `AGENTS.md`), Q9 `@stackblitz/sdk`, Q10 `#code` waits for a click.

Found, outside the task: `typescript@latest` on npm is 7.x (native, no JavaScript compiler API); anything in the repository that later reads `typescript` at run time must pin 6.x. Monaco 0.58 carries TypeScript 5.9.3 while the declarations are written by 6.0.3 (R3).

Risks: R1 size (about 1.2 MB gzip main thread plus 1.55 MB TypeScript worker, `min` build), R2 an endless loop may freeze the shell, R8 phishing inside the frame, R3 TypeScript versions, R4 `main` ahead of npm, R6 depends on #285.

Decisions (do not reopen): D170 the owner's scope; D171 Monaco bundled; D172 one compiler, Monaco's worker; D173 `/preview.html` sandboxes itself (CSP `sandbox`, `frame-ancestors`, inline hashed bridge); D174 fragment `#code=v1.`, drafts survive a reload; D175 runtime and types under `/runtime/<hash>/`; D176 export to stackblitz.com; D177 examples from the gallery registry; D178 code blocks opt in with `play`; D179 the share format lives in the playground, the site gives it data only; D180 the approval and the answers.

Materials: the spec above, PR for #288.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the spec docs/plans/2026-12-20-playground-spec.md. I write the plan (F2) for #288.
