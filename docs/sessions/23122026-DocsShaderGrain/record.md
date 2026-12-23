# Record: the grain and the flash of the docs back (#347, D224)

Measured on 2026-12-23 on the machine of the session (macOS, Node 26 for the scripts, Playwright Chromium, Firefox and WebKit, headless; WebGL in Chromium through SwiftShader, so the timings are software ones). The scripts are in `measure/scripts/` and run by hand from the root of the repository against the dev server of `packages/site` on port 4391.

| AC    | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | The grain is a layer over the canvas at the resolution of the screen. The noise after a 5 by 5 mean, dark, Chromium: docs 0.0079, home page 0.0081 at 1x; docs 0.0069, home page 0.0054 at 2x. Light docs alone 0.0077 (1x), 0.0076 (2x) (`measure/grain-chromium-docs-light.json`; the home page is dark only). At 2x the docs grain is about a quarter stronger than the home page; its cell is no coarser (autocorrelation at one device pixel 0.31 against 0.48). Captures: `captures/grain-*`. |
| AC-02 | Cause: the canvas was shown (`has-gl`) before its first frame and is black until then, for 1 to 3 frames (20 to 52 ms). Fixed: the first frame is drawn before `has-gl`. `flash2.mjs` shows no empty state in Chromium, Firefox and WebKit.                                                                                                                                                                                                                                                         |
| AC-03 | Lowest contrast with `docsContrast` 5.1: `routing` 4.79 (Chromium, Firefox), 4.85 (WebKit) at 1280 and 5.19 to 5.36 at 360; `signals` (callouts) 4.63 (Chromium, dark 1280). Cost: running band 10.3 ms/s idle, 12.7 ms/s scrolling, against 5.9 and 11.6 of the CSS lights.                                                                                                                                                                                                                        |

## The flash

`measure/scripts/flash2.mjs` logs, on every frame, the state of `.docs` (`has-gl` or not), the draw count of its canvas and a tag of the canvas across a click in the sidebar. Before the fix every engine showed a run `gl` with `EMPTY` (no draw yet) between the click and the first draw: Chromium 32 ms, Firefox 20 ms, WebKit 52 ms. The page is black there because the context is made with no alpha. After the fix the log goes from `routing|gl|drawn` straight to `state|gl|drawn`.

## The grain

Before, the grain was `fract(sin(dot(gl_FragCoord.xy, ...)))` in the shader of a canvas drawn at half of the window: on a 2x screen a cell was 4 by 4 device pixels (the home page: one to two, `pixelRatio` at most 1.5). It is now `.docs-back::after` (`styles/grain.css`): `background: var(--text)` cut by a mask of fine `feTurbulence` noise, alpha `0.08 * noise - 0.025`. The mask is a 160 px tile that is not scaled. The noise figures are in the table above and in `measure/grain-chromium-dark.json`.

## Contrast, per run (lowest ratio, `docsContrast` 5.1)

| Engine / page       | dark 1280 | dark 360 | light 1280 | light 360 |
| ------------------- | --------- | -------- | ---------- | --------- |
| Chromium, `routing` | 4.79      | 5.20     | 4.79       | 5.36      |
| Firefox, `routing`  | 4.79      | 5.19     | 4.79       | 5.36      |
| WebKit, `routing`   | 4.85      | 5.20     | 4.85       | 5.36      |
| Chromium, `signals` | 4.63      | 4.91     | 4.72       | 4.91      |

With `docsContrast` 4.6 and the layer, `signals` gave 4.17 (dark) and 4.26 (light) for the link `Lifecycle`; that is why the floor went up.

## Notes

- CSS lights with the new layer (no WebGL), `signals`, Chromium: 4.86 to 4.91 (review run).
- The strongest pixel of the layer (alpha 0.047) over a band exactly on its bound takes the dimmest link to 4.52 (dark) and 4.65 (light), so the mask must not be strengthened without raising `docsContrast`.
- A resize cleared the canvas for one painted frame (a defect of D221, found by the review); the observer now draws at once.

- The captures of `22122026-DocsShader` (`docs-*`, `fallback-*`, `rise-*`, `code-grain-*`) were taken again after the change.
- The grain of the code blocks (D221) is unchanged.
- The home page is drawn at 1.5 on a 2x screen and scaled up, so its grain there is softer than at 1x; the docs grain keeps one size at both ratios.
