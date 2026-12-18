# US3.1 record: the four blocks on the still cast panel

Measured on 2026-12-19 with `build/home.mjs` (Chromium, Firefox, WebKit; Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`c79ea82` with the starter dialog)

Site script: 675858 to 661034 bytes (-14824), gzip 200.78 to 194.94 kB (-5.84). Site CSS: 23783 to 24566 bytes (+783), gzip 5712 to 6053 (+341). The library is not touched.

## Browser check (`home.mjs`, all ok in the three engines)

English and Russian, dark and light, 1280 and 360 px: the bar lies inside the cast panel; the order is header, content, footer; the bar has the dark set in the light theme (`--text`, `--panel`, `color-scheme`); no sideways overflow (also at 375 px); at 360 px the code card is flat and the install line is visible; "Add an hour" changes the output; the page asks no origin but `img.shields.io` (answered from a fixture) and no widget bundle, host frame or starter; no page error; with `img.shields.io` refused the blocks of the closing call do not move; the open menu at 360 px takes the dark set; the focus ring has its two tones. Worst-case contrast behind each text over the lights (the text made transparent, the brightest and darkest pixel of its box read from the composited page): the lowest is the label of the solid pill, 6.02:1; the H1, the lead, the install line and the bar are above it (`captures/us3.1/home.json`).

## Captures (`captures/us3.1/`)

`home-<lang>-<theme>-<width>-first` and `-full`, `closing-...`, `menu-...` (360 px), `focus-<theme>`.

## Differences from the sheet and decisions

- The skip links exist on the guide pages only, so on the home page the header is first in the document, as on every page without them.
- The bar on the home page is `data-home` on the header: it is laid over the top of the panel by CSS (`position: absolute`), so the document order is unchanged and `app.ts` and the router are not touched. On the home page it scrolls away with the panel instead of staying sticky. Its background is the panel colour at 78% over a blur, not the sheet's black at 28%.
- The cast tokens of section 7.1 (`--cast-*`) are new tokens in the three token blocks; the dark scope list gains the bar on the home page.
- The lights are three static blobs in the lower part of the panel with a mask that fades them out above the code card, so no text without a background of its own stands on them (A01). The drift, the pause control and the pointer light are US3.2 and US3.3.
- The cards of the fan are plain cards with the tag, laid open as W03; their drawings are US3.2. A later card covers the right of the one before it, as the sheet draws; the rule that a covered card is not a target of its own is US3.2 AC-07.
- The Russian H1 is written "Реактивный UI прямо на DOM" as section 7.4 proposes; the English H1 drops the full stop of today.
- The Russian card keeps `Add an hour` in the source and on the button (W16 shows `Добавить час`): the source is the one of `demos/estimate.ts` (H03), and the guides keep code in English.
- `--cast-glow` and `--cast-light` are declared ahead of use: the CSS lights use `deep`, `mid` and `vein`; the shader of US3.3 reads the other two.
- The fan steps by `min(128px, 11vw)` and `.fan` clips sideways, so there is no sideways scroll between 861 and 960 px (found by review; checked at 861, 880, 900, 920, 960). A refused badge shows its text on one line (the script asserts it in three engines). The unused `icon` helper of `lib/dom.ts` is gone.
- Exception to AC-04: `demos/estimate.ts` keeps `markup`, `markupName` and `entryPath`: no page reads them now, but `estimate.test.ts` checks with them that the source runs in a starter.
- `external.widget` has no reader on the home page any more; it stays for the header test and the gallery.
