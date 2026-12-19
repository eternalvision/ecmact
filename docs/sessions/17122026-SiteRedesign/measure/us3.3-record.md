# US3.3 record: the light of the cast panel (shader)

Measured on 2026-12-19 with `build/hero.mjs` (Chromium, Firefox and WebKit of the installed Playwright; Node 22 for the gate and the scripts, as CI does), written on Sonnet 5.5. The machine is the owner's Mac, headless engines; WebGL there is software or the machine GPU, so the frame numbers are a floor, not a phone (specification 8). Raw numbers: `captures/us3.3/trace.json`, `report-checks.json`, `report-contrast.json`.

## Size against `redesign` (`ca1d562`, built from the same sources without the change)

| file            | `redesign` min / gzip | this branch min / gzip | change        |
| --------------- | --------------------- | ---------------------- | ------------- |
| site script     | 704.62 kB / 208.05 kB | 712.37 kB / 211.59 kB  | +7.75 / +3.54 |
| site stylesheet | 29.34 kB / 7.30 kB    | 29.51 kB / 7.33 kB     | +0.17 / +0.03 |

The shader sources and the program count as JavaScript (D115): 211.59 kB gzip against the limit of 225, CSS 7.33 against 15. The library is not touched; no dependency is added.

## Trace by section 7.7 against D115 (five runs each; the median, and the worst run)

The pointer crosses the band for the whole trace: five seconds on the panel first (the shader at its busiest), then ten seconds down and five back while the page scrolls under the pointer. Profiles: 1280 by 800, and 360 by 760 with the CPU slowed four times (it decides).

| profile / mode        | frames over 20 ms: median (worst) | p95 of the frame interval: median (worst) | longest task while scrolling | layout shift, first load |
| --------------------- | --------------------------------- | ----------------------------------------- | ---------------------------- | ------------------------ |
| 360 px CPU x4, shader | 0.00% (0.11%)                     | 16.7 ms (16.8 ms)                         | none                         | 0.0184                   |
| 360 px CPU x4, CSS    | 0.00% (0.00%)                     | 16.8 ms (16.8 ms)                         | none                         | 0.0184                   |
| 1280 px, shader       | 0.11% (0.11%)                     | 16.8 ms (16.8 ms)                         | none                         | 0.0109                   |
| 1280 px, CSS          | 0.00% (0.11%)                     | 16.7 ms (16.8 ms)                         | none                         | 0.0109                   |

Limits of D115: frames over 20 ms at most 5%, p95 at most 25 ms, no task over 50 ms while scrolling, shift at most 0.05: all held. One of the five runs at 1280 px with the shader had one task of 71 ms while the page rested on the panel (the start of the hold phase, not while scrolling); no other run had a long task in either phase. Headless Chromium paces frames at 60 Hz, so p95 16.7 ms is the floor of the method.

## Worst-case contrast by section 7.7 (A01)

The text is made transparent; a screenshot of the whole panel is taken every half second for 60 seconds (120 shots) while the pointer sweeps the panel, so the band is lifted and the light is at full strength under every text; the ratio is the lowest found behind the glyphs over all shots. English and Russian, 1280 and 360 px, with the shader and with WebGL disabled (the CSS lights, drifting).

| language, width, mode | lowest of all | the lead | H1    | header links | install line | pause control  | solid pill |
| --------------------- | ------------- | -------- | ----- | ------------ | ------------ | -------------- | ---------- |
| en 1280 shader        | 4.96          | 4.96     | 6.83  | 6.64         | 15.52        | 15.39          | 6.02       |
| en 360 shader         | 4.96          | 4.96     | 11.14 | -            | 15.52        | 14.79          | 6.02       |
| ru 1280 shader        | 4.96          | 4.96     | 6.83  | 6.64         | 15.52        | 15.35          | 6.02       |
| ru 360 shader         | 4.96          | 4.96     | 11.25 | -            | 15.52        | 14.60          | 6.02       |
| all four, CSS lights  | 6.02 (pill)   | 12.30    | 16.91 | 6.94         | 15.52        | 16.16 to 16.67 | 6.02       |

All at or above 4.5:1. The lowest is the lead (4.96: the cap of 0.0793 gives the secondary text 5.0:1 by the formula; the grain and the 8-bit rounding take 0.04). The measuring box of the pause control is now cut to its pill shape (the first run took a square box and counted bare band pixels at the corners, which read 4.74; the reviewer found it); behind its glyphs the ratio is 14.6 to 15.4:1.

## Browser check (`hero.mjs --checks`, 141 checks, all ok in the three engines at 1280 and 360 px)

Every check and note, with its detail, is in `captures/us3.3/report-checks.json` under `results`.

The program links and a drawn frame is not empty (thousands of colours and a luminance range of more than 200 of 255 on the panel); two frames three seconds apart differ; the canvas is behind the content, takes no pointer event, is `aria-hidden` and is drawn at `min(devicePixelRatio, 1.5)`; the hit test finds every control; a fine pointer reaches the shader (strength 1.0); no frame is drawn while the panel is outside the window and drawing goes on when it comes back; the pause control gives one still frame at rest and the pointer changes nothing; with reduced motion one frame is drawn and one more when the width changes; with `getContext` returning nothing the CSS lights show with no error and nothing logged; a lost context shows the CSS lights and a restored one builds the program again and draws (`WEBGL_lose_context`, in all three engines); with a touch profile (Chromium, `pointer: coarse`) taps and drags change nothing in the band. In Firefox with reduced motion the still frame is drawn twice: a late font moves the text and the line of the cap is measured again (PL5), which the script prints with the two lines it saw (0.4912 and 0.5046).

## Captures and recordings (`captures/us3.3/`)

`hero-<theme>-<width>.mp4` (dark and light, 1280 and 360 px: the idle band for 3.5 s, the pointer across it, resting on it, back, away, settling), `sketch-dark-1280.mp4` (the sketch `cast.js` with the same moves, on the Russian hero of `screens-1.html`), `hero-<theme>-<width>-live.png` and `-still.png` (the still state of reduced motion).
