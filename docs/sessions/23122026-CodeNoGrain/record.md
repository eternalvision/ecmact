# Record: no grain in the code blocks of the docs (#351, D228)

Measured on 2026-12-23 on the machine of the session (macOS, Node 26 for the scripts, Playwright Chromium, Firefox and WebKit, headless) against the dev server of `packages/site` on port 4391. The scripts are in `measure/scripts/` and run by hand from the root of the repository (`code.mjs <engine> <out.json>`, `shots.mjs <dir>`).

| Check                                        | Result                                                                                                                                                                                                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Background of a code block                   | Flat in all three engines, dark and light, 1x and 2x: the spread of the pixels of the block with its text hidden is 0.000, and `background-image` is `none` (`measure/code-<engine>.json`).                                                                         |
| Contrast of the comments and the punctuation | `#8c8072` over `--code` `#15110d` is 4.87:1 in every engine and theme (the same in all 12 runs). Over `#1a1510`, the other value of `--code` in `site.css`, it is 4.70:1 (computed). Both hold 4.5:1, so the colour of PL18 returns and the departure of D221 goes. |
| Grain of the docs back                       | Untouched (D224): `.docs-back::after` is the one rule left in `grain.css`; the page outside the block still shows it (`captures/`).                                                                                                                                 |

`/docs/routing`, the first measured page, has no `.tok-comment` span, so the script reads the colour a token would have inside the block (a probe span in `pre`). `/docs/security` has 5 real comment spans: measured the same way (`measure/code-security-<engine>.json`), they compute to `rgb(140, 128, 114)` over `rgb(21, 17, 13)`, 4.87:1 in all three engines. `#1a1510` is never the ground of a docs code block (`.code` is in the dark scope in both themes), which is why the light runs show `#15110d` too.

## Captures

`captures/code-{dark,light}-{chromium,firefox,webkit}.png`: the second code block of `/docs/signals`, 2x. The block is flat; the grain is on the page around it.
