# US3.2 record: the scroll motion of the home page

Measured on 2026-12-19 with `build/scroll.mjs` (Chromium, Firefox, WebKit; Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`e80a241`, built the same way)

Site script: 696702 to 699218 bytes (+2516), gzip 203684 to 204519 (+835). Site CSS (now two sheets, `site.css` and `fanArt.css`): 25248 to 28721 bytes (+3473), gzip 6161 to 7128 (+967). The library is not touched. Limits of D115: JavaScript 225 kB gzip, CSS 15 kB gzip.

## Browser check (`scroll.mjs`, all ok in the three engines, 1280 and 360 px)

The last word is lit with the top of the paragraph at 22% of the window and not at 22.6% (13 of 14 words); no word is lit while it is below the window; every word is lit at the end of the page; back at the top none is. The fan: a stack at the foot of the window with only the top card hit, open with the centre of every card hitting its own card, focus on a card opens it at once with that card on top, Tab through the cards keeps every focused card hit at its centre (WebKit with Option, as Safari needs); at 360 px a flat snap row. The closing call has risen with every part at opacity 1. The pause control is a named button, Space presses it, no light runs afterwards and the choice survives a reload. With reduced motion: all lit, fan open, closing call in place, `scroll-behavior: auto`, nothing runs. No sideways scroll, no page error.

The review added: a mouse click on the top card of the stack leads to `/widgets#clue-box`; the fan just above the stacked threshold (`--open` 0.76) hits its own card at every centre; with no `IntersectionObserver` and with reduced motion every part of the closing call has opacity 1.

## Trace (`captures/us3.2/trace.json`, five runs per profile, same numbers every run)

| Profile           | Long tasks | p95 frame    | Frames over 20 ms | Layout shift |
| ----------------- | ---------- | ------------ | ----------------- | ------------ |
| 1280 x 800        | 0          | 16.7-16.8 ms | 0%                | 0.0109       |
| 360 x 740, CPU x4 | 0          | 16.7 ms      | 0%                | 0.0184       |

CSS lights only; the pointer is not moved because the band is the shader of US3.3. Headless Chromium paces at 60 Hz, so the frame numbers are a floor, not a measure of headroom.

## Captures (`captures/us3.2/`)

`reveal-half-<w>`, `reveal-lit-<w>`, `fan-stacked-1280`, `fan-half-1280`, `fan-open-1280`, `fan-flat-360`, `closing-<w>`, `pause-<w>`.

## Differences from the sheets

See D123. Not drawn by the sheets and decided there: the unlit marked word, the card width following the step, the drawings as shapes with no text, no breathing card.
