# US3.1: links from the guides and the demo frame (#306)

Measured on 2026-12-22, macOS (darwin arm64), Node 22.21.1, on the branch `feature/306-playground-site-links` from `main` at `67da276`. Implemented on Sonnet 5.5; reviewed by `sdd-reviewer` (Opus). Decision: D219.

## Criteria

| Criterion | How it is verified                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-30     | `tests/content/play.test.ts`: getting-started is rendered with `renderBlocks` in each language, the `.code-play` links lose `hidden`, carry the `lang` of the locale and a fragment `#code=v1.…` that `decode` of `@play/share` turns back into the block's code (removing `play: block.play` from `blocks.ts` fails it). `tests/ui/codeBlock.test.ts`: the rendered link is hidden until its address is ready, then has the label, `lang`, `target="_blank"`, `rel="noopener"`, sits before Copy |
| AC-31     | `tests/ui/demoFrame.test.ts`: every demo of the registry, in both languages, has `.demo-play a` with `href` `https://play.ecmact.dev/?example=<id>&lang=<locale>`, `target="_blank"`, `rel="noopener"` and the label of the language; the paragraph follows the one with the guide                                                                                                                                                                                                                |
| AC-32     | the type `Messages` has `code.play: string` (the typecheck fails when either language lacks it; `messages.test.ts` holds the shape of both equal); `play.test.ts` reads `CONTRIBUTING.md` and finds the row `playground / песочница`                                                                                                                                                                                                                                                              |
| AC-33     | `play.test.ts`: a fixture block that imports `./app` fails `checkPlayable` with `fixture, block 2 (main.ts): imports "./app", only "ecmact" is allowed`; one with a type error fails with `fixture, block 1: Type … is not assignable …`; a block that is not a module, and a syntax error, fail too                                                                                                                                                                                              |
| L05       | `checkPlayable` builds one TypeScript 6.0.3 program of the marked blocks with the options of the starter (`compilerOptions` of `packages/playground/src/editor.ts`: ES2022, `Preserve`, `Bundler`, strict, `noUnused*`, `verbatimModuleSyntax`) and `ecmact` / `@em/*` mapped to `src/` of the library, as the site's `tsconfig.json` does, so it needs no `dist/`                                                                                                                                |
| PG8       | `play.test.ts` reads every file under `packages/site/src` and finds `@play/share` as the only `@play/` import                                                                                                                                                                                                                                                                                                                                                                                     |
| Q1        | the three descriptions and the two guides no longer say "песочница" for the attribute or for security; the glossary row is the only home of the word                                                                                                                                                                                                                                                                                                                                              |
| Coverage  | site 100% (statements, branches, functions, lines)                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Gate (Node 22.21.1)

`npm run lint` (0 errors, 2 warnings in old session scripts), `format:check`, `typecheck` green; site `npm test` 162 files, 2202 tests; `npm run build && npm run llm` changed nothing in `llm/`.

## Links off (D219)

`playLinks.enabled` is `false`, so a merge shows no link on the public site; the tests switch it on and one case per place checks the off state. US4.2 flips it.

## Not verified

- The bar at 375 px: the reviewer saw the label wrap to two lines; nobody has approved it by eye.
- The look of the link in the bar and of the new demo paragraph by eye (no capture; the owner confirms by eye).
- That the addresses open: the playground is not deployed (US4.2, #285). The fragment is checked by decoding, not by opening it.
- A guide link over `maxLinkLength` is removed by design; no guide block comes near it.
