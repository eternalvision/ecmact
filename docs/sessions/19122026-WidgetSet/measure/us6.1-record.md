# US6.1 record: the gallery texts and the builder of the deck page (2026-12-28)

Model: Sonnet 5.6 (implementation). Review: `sdd-reviewer` (Opus). Node 22.21.1, darwin arm64 (Apple M5), Playwright Chromium, Firefox and WebKit, headless. Branch `feature/266-deck-texts-and-builder`, from `main` at `c8227a83`.

Scripts: `build/full.mjs`, `build/press.mjs --page full`, `build/deck.mjs --page full --only trace`. Outputs: `measure/full-set.json`, `measure/press-full.json`, `measure/stage-full-trace.json`. Captures: `captures/us6.1/`. The old host page: `pages/moved.html`.

## Acceptance criteria

| AC    | Verdict                               | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | pass                                  | `tests/content/messages.test.ts`, namespace `deck`: every key of every row in both languages; a missing and an extra sentence fail.                                                                                                                                                                                                                                                                                                   |
| AC-02 | pass, copy to confirm                 | Same file: number in words, no drag, paper or pick in the column texts. The namespace has no key for the hero, pills or code headline of the board (no test asserts it). The prototype copy of the toolbar, grip, leads and sections is not held by a test. New English copy is a proposal.                                                                                                                                           |
| AC-03 | pass, copy to confirm                 | Same file; the Russian copy is for the owner to read.                                                                                                                                                                                                                                                                                                                                                                                 |
| AC-04 | pass                                  | `tests/ui/deckPage.test.ts`: the note names the widgets with a service; entries list origin, directive and fallback; `audio-clip` names `media-src`.                                                                                                                                                                                                                                                                                  |
| AC-05 | pass                                  | Same file: sample instances, tone of the liquid widgets, `qr-share` quotes `longestAddress`, `consent-card`, `local-price`, `ask-dock`. The scan of the QR code with phones is not verified.                                                                                                                                                                                                                                          |
| AC-06 | pass                                  | `tests/content/widgetSet.test.ts`: 28 rows in the order of 7.1, counts by family and section, source files.                                                                                                                                                                                                                                                                                                                           |
| AC-07 | pass                                  | `tests/ui/deckPage.test.ts`: slots, list, note, embed, reference, anchors; the builder imports no registry or route and no other source file calls it.                                                                                                                                                                                                                                                                                |
| AC-08 | pass                                  | `tests/lib/widgetScript.test.ts`: one classic script, once.                                                                                                                                                                                                                                                                                                                                                                           |
| AC-09 | pass                                  | `full.mjs`, three engines, 0 problems: 28 slots, none touching; tiles not cut or covered; no orb animation; grain inline; article and button; no bob under pointer or press; the drags of `before-after` and `audio-clip` move no card; grips 3.34:1 or more (D261, D262). `press.mjs --page full`, three engines, 0 problems: centre of every focusable holds no card, the bare card does, keyboard moves no card, grip corner free. |
| AC-10 | pass                                  | No file of `public/` and no route changes; `widgets` of today is untouched; `columnLine` is optional. The bundle grows by the namespace (AC-11).                                                                                                                                                                                                                                                                                      |
| AC-11 | pass (recorded)                       | Below.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| AC-12 | over the limit, accepted by the owner | Below, D263.                                                                                                                                                                                                                                                                                                                                                                                                                          |

## AC-11: size of the built site, gzip, bytes

| What                | US0.2   | Now                                              |
| ------------------- | ------- | ------------------------------------------------ |
| script `index-*.js` | 212,429 | 227,486 (2,486 over 225,000; H02 binds in US6.2) |
| stylesheet          | 7,877   | 8,412                                            |

Share of the old texts `widgets` in the script (difference of two gzips, a lower bound): English 5,338, Russian 7,461. Share of `deck`: English 4,530, Russian 5,059. Stage sources: `stageMath.ts` 2,434, `stage.ts` with what it imports 11,337, `deck.css` 3,024. The texts of `deck` hold no count or name of the old set (test).

## AC-12: the traces, Chromium

Longest task in ms (share of frames missed). Stage 1440 by 900 with CPU 4x; column 390, phone profile.

| Run                                                            | entrance | pan       | zoom  | drag      | column     |
| -------------------------------------------------------------- | -------- | --------- | ----- | --------- | ---------- |
| US1.4, 28 plain boxes                                          | 76 (0)   | 0 (0.005) | 0 (0) | 0 (0)     | 0 (0.001)  |
| 28 widgets, all at once                                        | 609 (0)  | 0 (0.01)  | 0 (0) | 0 (0)     | 0 (0.001)  |
| in steps, run 1                                                | 129 (0)  | 0 (0.016) | 0 (0) | 0 (0)     | 0 (0)      |
| in steps, run 2                                                | 122 (0)  | 0 (0.016) | 0 (0) | 0 (0.008) | 0 (0.001)  |
| in steps, run 3                                                | 126 (0)  | 0 (0.012) | 0 (0) | 0 (0)     | 71 (0.002) |
| after the review fixes, load average 8 to 16 (the JSON record) | 178 (0)  | 0 (0.034) | 0 (0) | 0 (0)     | 0 (0.002)  |

Only the last row has a JSON (`stage-full-trace.json`); the others were read from the console of the session. The JSON records name the commit they ran on top of (`6f678e38`), with the review fixes not yet committed. The trace page defines all 28 widgets before `DeckPage` runs, so the arrival of the public script was not measured: US6.2 AC-19 has to.

Plain boxes on this machine the same day: entrance 110 and 79. Other runs of the same code under load gave an entrance of 116 to 184 ms and once 50 to 128 ms in a pan, with up to a third of the frames of that pan missed. Without the slowed processor the load had no long task (measured before the last split). No timer or frame of a widget out of view was measured here; the widgets' own tests cover it.

## Captures

`stage-1440.png`, `stage-ru-1440.png`, `stage-zoom-40-1440.png`, `column-390.png`, `column-390-full.png`, `tile-ask-dock.png`, `tile-scroll-badge.png`, `stage-entrance-and-bob.webm`.
