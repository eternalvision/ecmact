# Handoff: the playground at play.ecmact.dev, F1 (2026-12-20)

State: F1 of #288, spec 1.1 written and reviewed, waiting for the owner's approval. Branch `feature/288-playground-spec`. Written on Opus 5.5; review by `sdd-reviewer` (Opus), its findings worked into 1.1.

Done: `docs/plans/2026-12-20-playground-spec.md` (US1 to US8, requirements H/E/P/S/X/L/N, AC-01 to AC-36, Q1 to Q10), `docs/sessions/20122026-Playground/playground.html` (diagrams D-A to D-C, wireframes W1 to W3, the error states), D170 to D179 in `docs/decisions.md`. The review found 22 points, among them one hole (the preview page could run code on the play origin when loaded outside the frame); all are worked in, five became questions for the owner (Q3, Q7 to Q10).

Next step: the owner approves the spec and answers Q1 to Q10 (each has a recommendation). Then F2, the plan, in a new session on Fable. Implementation waits for #285 (the Workers setup).

Open questions: Q1 Russian name ("песочница" collides with the `sandbox` attribute and the security sense), Q2 how an example mounts, Q3 run as you type and the endless loop, Q4 which `ecmact` runs and which the export names, Q5 language of the shell, Q6 phones, Q7 `allow-forms`, Q8 where the browser tests run (D145, D158), Q9 the StackBlitz SDK as a dependency, Q10 whether code from a link runs before a click.

Found, outside the task: `typescript@latest` on npm is 7.x (native, no JavaScript compiler API); anything in the repository that later reads `typescript` at run time must pin 6.x. Monaco 0.58 carries TypeScript 5.9.3 while the declarations are written by 6.0.3 (R3).

Risks: R1 size (about 1.2 MB gzip main thread plus 1.55 MB TypeScript worker, `min` build), R2 an endless loop may freeze the shell, R8 phishing inside the frame, R3 TypeScript versions, R4 `main` ahead of npm, R6 depends on #285.

Decisions (do not reopen once approved): D170 the owner's scope; D171 Monaco bundled; D172 one compiler, Monaco's worker; D173 `/preview.html` sandboxes itself (CSP `sandbox`, `frame-ancestors`, inline hashed bridge); D174 fragment `#code=v1.`, drafts survive a reload; D175 runtime and types under `/runtime/<hash>/`; D176 export to stackblitz.com; D177 examples from the gallery registry; D178 code blocks opt in with `play`; D179 the share format lives in the playground, the site gives it data only.

Materials: the spec above, PR for #288.

Prompt for the new session:
We continue ECMact. Read docs/handoff-playground.md and the spec docs/plans/2026-12-20-playground-spec.md. I write the plan (F2) for #288.
