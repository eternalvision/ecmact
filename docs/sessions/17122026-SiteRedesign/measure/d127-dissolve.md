# D127: the shader dissolve at the bottom of the hero

Run on 2026-12-19, Apple M5, Node 22.21.1, Playwright engines. Script: `build/dissolve.mjs` renders the cast shader at 300x800 with `uFade` 0.2 (a strip of 160 rows) and prints, per row, the largest channel difference from the page colour (row 0 is the bottom).

| Engine   | Theme | Row 0 | Row 2 | Row 8 | Row 80 | Row 159 | Row 160 | Row 200 |
| -------- | ----- | ----- | ----- | ----- | ------ | ------- | ------- | ------- |
| Chromium | dark  | 0     | 2     | 14    | 118    | 137     | 137     | 134     |
| Chromium | light | 0     | 0     | 2     | 110    | 225     | 225     | 224     |
| Firefox  | dark  | 0     | 2     | 13    | 118    | 136     | 137     | 133     |
| Firefox  | light | 0     | 0     | 2     | 111    | 225     | 225     | 225     |
| WebKit   | dark  | 0     | 2     | 13    | 118    | 136     | 137     | 133     |
| WebKit   | light | 0     | 0     | 2     | 111    | 225     | 225     | 225     |

The program compiles and links in the three engines. The bottom row is exactly the page colour in both themes, and rows 159 and 160 differ by at most 1, so the top of the strip has no seam. Seen by hand on the dev server in both themes: the edge is a slow, soft wave; a theme switch repaints the strip in the new page colour.
