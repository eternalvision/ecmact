# US1.1 record: the card shell, the slot and the fan (2026-12-20)

Model: Sonnet 5.5. Node 22.21.1. Branch `feature/247-card-shell-and-fan`. Scripts: `build/deck.mjs` and `build/hostile.mjs`
(records `deck.json` and `hostile.json` in this folder), all three engines, run on darwin arm64. The pages are made by
`build/deckPage.mjs` from the real `fan.ts`, the real `card.ts` and the real stylesheets (`site.css`, `deck.css`);
the body of a card is a placeholder.

## What was built

- `src/widgets/card.ts`: `cardSize`, `cardProperties` (the eight of L05), `cardCss` (the shell: host 260 by 360, laid out
  to 240 by 360 and 360 by 470, the surface, radius, padding and shadow inside the shadow root) and `card(label, body,
caption)`.
- `src/ui/fan.ts`: `Slot` (the card and, under it, the name of its tag as a link to `#<tag>`, D156) and `Fan` (a named
  list of slots). A card is no Tab stop; the only stop of a slot besides the controls of its widget is the link.
- `src/styles/deck.css`: the stage, the fan, the slot, the lift, the row under 1000 pixels, the box of an element that is
  not defined. It reads the tokens of the stage and no colour literal.
- `site.css`: `--paper`, `--paper-ink`, `--paper-muted`, `--paper-line`, `--paper-focus` in the rule that holds no theme.

## Decisions taken inside the plan (report, reversible)

1. **The tilt, the sinking and the overlap are computed, not listed.** The tilt of slot `i` is `(i - (n - 1) / 2) * 5.2deg`
   and its sinking is the square of that offset times 2.6 px, so a fan of five and a fan of six are both symmetric and
   the outer cards of six lean 13 degrees and sink 16 pixels, as the study draws them. The study's six are not exactly
   symmetric (-13, -7, -2, 3, 8, 13); the computed ones are (-13, -7.8, -2.6, 2.6, 7.8, 13).
2. **The fan reads the width of its stage with container units**, not the width of the window: `.deck-stage` is the
   container, so a stage with a margin still fits. The two thresholds are in `deck.css` (`--lean`, the clamp of
   `--overlap`, `@container (max-width: 999px)`).
3. **The slot does not take the pointer, its card and its link do.** The boxes of two slots overlap by the overlap, and an
   empty corner of a neighbour's box covered the name link of the next slot (found by the script at 1024 pixels).
4. **A touch lifts a slot by script (`fan.ts`).** A touch screen has no hover and a card with no control takes no focus;
   WebKit did not lift a slot by a tap. A press of a finger or a pen marks the slot `data-lifted`, which `deck.css` styles
   as the hover; the next press anywhere puts it down. A mouse is left to the hover.
5. **In the row, a focus brings the whole slot into view (`fan.ts`).** Chromium left the link of a card at the edge of the
   row with most of the card out of sight.
6. **The row lifts a slot by 8 pixels** (the fan by 18): the cards are upright, and the lift still shows where the focus is.
7. **Tab in WebKit on macOS** skips links, as Safari does by default; `deck.mjs` uses Option and Tab there. Firefox makes the
   scrolling row a Tab stop of its own; the script skips that stop.

## AC-02: the widths

Fan of six at 1440, 1400, 1399 and 1280 pixels, overlap in pixels and the smallest share of a card that shows (a sample
along the chord of the tilted card, taken by `elementFromPoint`):

| Width | Overlap (6) | Margin of the outer card (6) | Smallest share (6) | Overlap (5) | Smallest share (5) |
| ----- | ----------- | ---------------------------- | ------------------ | ----------- | ------------------ |
| 1440  | 48          | 22.8                         | 80.2 %             | 48          | 80.8 %             |
| 1400  | 48          | 2.8                          | 80.2 %             | 48          | 80.8 %             |
| 1399  | 48          | 2.3                          | 80.9 %             | 48          | 81.1 %             |
| 1280  | 71.2        | 0.8                          | 71.8 %             | 48          | 80.8 %             |
| 1024  | 122.4       | 0.8                          | 51.9 %             | 88          | 65.4 %             |
| 1000  | 127.2       | 0.8                          | 50.4 %             | 94          | 63.1 %             |
| 999   | row         | row                          | row                | row         | row                |

The full table, 13 widths by two fans by three engines, is in `deck.json` (`engines.<engine>.widths`); the three engines
agree to a tenth of a pixel, and the script reports no problem: no card is cut by the stage, none shows under half,
the fans are symmetric, the overlap is 48 pixels from 1400 up, grows evenly to 127.2 at 1000 and the row replaces it
at 999.

**The two thresholds hold, as widths of the stage.** The fan reads the width of its stage (container units), not of the
window: the script has no vertical scrollbar. With a classic 15 pixel scrollbar a window of 1400 gives a stage of 1385
and an overlap of about 50 pixels, and the row starts at a window of about 1014. The first rule of G03, no card cut,
holds at every width. A fan of six is 1320 pixels wide at 48 pixels of overlap and its outer cards lean out by
37 pixels each, so it needs 1396 pixels: 1400 is right. The overlap reaches half a card (130) at 986 pixels, so the
fan holds down to 1000 with 14 pixels to spare. Risk 27 of the specification is closed: no threshold moves.

## Other acceptance criteria

- **AC-01** `fan.test.ts`: a slot is a card and a link `#<tag>`, no `tabindex` anywhere. `deck.mjs` Tab walk in the fan
  (1440) and the row (640), three engines: the stops are the control of a card and then its link, in the order of the page
  (a card with no control is reached through its link), and each stop shows its slot upright, lifted and above its
  neighbours, with a focus mark of 2 pixels. The lift is a transition of the transform of 0.28 s (`motion.no-preference`).
- **AC-03** `deck.css` holds no colour literal (`fan.test.ts` scans it for hex, colour functions and colour names) and
  reads only the five tokens of the stage; `theme.test.ts` checks that they are declared once, in the rule that holds no
  theme, and that the inks keep 7:1, 4.5:1 and 3:1 on the paper. `deck.mjs` shows the stage with the same computed
  colours with the dark and the light theme set.
- **AC-04** `hostile.mjs`, three engines, 240 by 360, 260 by 360, 300 by 470 and 360 by 360, on a clean page and on a page
  that sets padding, border, background, colour, font, radius, shadow, filter and text transform with `!important` on every
  element: the card has the same background, radius (28 px), padding (20 px), shadow and font on both and the size it was
  given.
- **AC-05** Reduced motion: the transition is `0s` and a slot is upright the moment the pointer is on it. At 640, 360 and
  320 the page is not wider than the window, the wheel scrolls the row (all three engines), the focus scrolls it (all three), and the arrow keys scroll it in Chromium and
  Firefox; in WebKit (Playwright, macOS) the arrow keys do not move the row, and a keyboard user reaches the cards
  through the focus (Option+Tab for the links). The row is not a Tab stop of its own: making it one (`tabindex="0"`
  on the labelled list) is a decision of the owner and is not taken. A touch
  scrolls it (Chromium, by the protocol; the other two engines cannot script a touch scroll, and the row is plain
  `overflow-x: auto`), and every focus stop is inside the window.
- **AC-06** The name links are at least 44 by 44, no two overlap and no card of a neighbour covers one (1440 and 1024). A
  control that a neighbour covers is reached: the pointer on the visible part lifts the slot, and the control then takes
  the click (pointer at 1440 and 1024, touch at 1024 in Chromium and WebKit; Playwright has no touch screen in Firefox).
  By focus, in the Tab walk.
- **AC-07** An element that is not defined is a box of 260 by 360 with the name of its tag (`::before` with
  `attr(data-tag)`); defining the element does not move any card by a pixel.
- **AC-08** `main` already holds #242 (merged); `theme.test.ts` passes with the tokens of the mark and of the stage.
  Nothing reads the tokens of the stage yet, so the public pages look as before; `deck.css` is loaded by the pages of
  the session only.

## For the owner

The first fan with the name links (section 6 of the plan): `captures/us1.1/`. The paper is `#f1f0ec` and the cards are
white placeholders; the real faces come with the widgets.

- `fan-six-1440-dark.png`, `fan-six-1440-light.png`, with `-lifted` for the slot under the pointer: the stage is the same
  in both themes (G08).
- `fan-five-1440.png`, `fan-six-1200.png`, `fan-six-1000.png`: the overlap grows from 48 to 127 pixels.
- `row-820.png`, `row-360.png`: the row under 1000 pixels.
- `tab-stop-link-1440.png`, `tab-stop-control-1440.png`: the lifted slot and the focus mark.

## Owner's yes (2026-12-20)

The owner saw the first fan with the name links and said "yes, take it on": the fan is accepted as captured, the
symmetric angles of the six included, and so are the decisions taken inside the plan listed above.

## After the review

`sdd-reviewer` (Opus 5.5) found three important things, all fixed: the lift is now drawn by the child of `.deck-card`,
so the box under the pointer never moves and the hover is steady at the lower edge and corners (`steady` in
`deck.json`, three engines, with and without motion); `.card` starts with `all: initial`, so a hostile page cannot
restyle the inherited text of the card (`hostile.mjs` now compares the caption and the body); the arrow keys have
their own case. Also: the two Tab-stop captures had each other's names, the scan of `:root` in `theme.test.ts` and
the colour scan of `deck.css` are stricter, the focus brings the whole card into the row (checked), and the row has a
focus mark. Outside the story: `baseCss` of `kit.ts` does not reset inherited text for the older widgets either.
