# US2.3 (#372): the panel - open, close, focus, tabs and state

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 28 December 2026. macOS (arm64), Node 22.21.1, Vite 8.4.2, Vitest 5.1.2, Playwright 1.65.2.

## What it is

The click and the shortcut open `panel.js`, loaded on first use, which takes the copy of ECMact of `ui.js`. It is one element `<ecmact-devtools-panel>` in the shadow root of the overlay: header, the tabs Components, Signals and Errors with their empty states, footer with the copy, two links and the theme switch.

## Criteria

Browser cases are in `tests/browser/panel.test.ts`, run in Chromium, Firefox and WebKit.

| Item  | Verified by                                                                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-34 | browser: Alt+Shift+E gives the selected tab focus, Esc gives the text field its focus back; `У`, `´` and `Dead` with `KeyE` are cancelled and open; with Ctrl nothing happens; arrows, Home and End. Unit: the matcher, Dvorak by the key |
| AC-36 | browser: open on Signals, a saved `.ts` file reloads, the panel is on Signals and focus is on `body`                                                                                                                                      |
| AC-21 | browser: a drag of 3 px opens the panel and the button does not move                                                                                                                                                                      |
| AC-22 | browser: both storages throw, the panel opens                                                                                                                                                                                             |
| AC-23 | browser: "Hide until restart" closes an open panel, also after a reload; the shortcut then opens it                                                                                                                                       |
| AC-70 | browser, on `ecmact` 3.1.2: the sentence on Components and Signals; Errors shows its empty state. "Errors lists an uncaught error" is US2.5                                                                                               |
| P10   | browser: before the first open no panel element and no request for `panel.js`; unit: closed, the element is gone                                                                                                                          |
| P05   | browser and unit: "ecmact" with the version of the root `package.json`, "+1" for a second copy, the two links, the switch                                                                                                                 |

The tests of the four findings of the review were seen to fail before their fixes. The other tests were written after the code of the panel, not before it, unlike what the plan asks.

## The review

`sdd-reviewer`: no critical, two important and three minor findings, all agreed and fixed: a click on an empty part or, in Safari, on a button dropped focus and Esc stopped working; "Hide until restart" left an open panel on the page; the ring of focus of a tab was clipped; the shortcut over an open menu drew both; an arrow with Alt or Ctrl moved the tabs.

## Numbers

N04, `npm run size --workspace packages/devtools` (gzip level 9):

| part                           |  bytes |  limit |
| ------------------------------ | -----: | -----: |
| classic script (the agent)     |  2 947 |  5 000 |
| indicator with its ECMact copy | 11 386 | 15 000 |
| panel                          |  2 461 | 30 000 |

N03, `node scripts/bench-hook.mjs --agent` after `npm run build:all` and `npm run build:dev`, at the merge commit `92a6758`, ns more per signal created (limit 1 000) and per write (limit 60), in the order measured:

| load average | create | write |
| ------------ | -----: | ----: |
| 36 to 58     |  2 926 |     1 |
| 36 to 58     |  4 736 |  -107 |
| 36 to 58     |  1 880 |   117 |
| 14 to 39     |    979 |     9 |
| 14 to 39     |  1 261 |     3 |
| 7            |    877 |     8 |
| 7            |  1 013 |    16 |
| 7            |  1 127 |   -13 |

The limit of creation was passed twice in a row, which by AC-59 goes to the owner. The agent, `src` and the script are unchanged since 25 December, when US2.2 measured 637 and 549 ns, and this story touches none of them; other sessions ran on the machine. The owner decided on 28 December 2026 to merge and to measure N03 again where the agent changes (US2.7, US2.9) or at the closing of release 1 (US3.2).

## Look

`captures/us2.3/`: the board `DevPanel.dc.html` (static markup of its empty states, with the fonts of the site) beside the built panel, both palettes; the owner accepted it on 28 December 2026. Differences: three tabs (B22); no pick button (US2.8); "Playground ↗" (Q7); the fonts of the system, the box of the board at the bottom left only (US2.4); "Errors" carries a drawn triangle (B2).

## Not verified

- Real Safari, the dead keys and Option of macOS on a keyboard, Windows and Linux shortcuts (the owner's step 5 of the plan).
- A screen reader; a viewport smaller than the panel (US2.4).
- The indicator's two cases that failed once at load 34 in US2.2 did not fail here, at load 25 to 50.
- Under that load, three runs outside the dev tools failed once and passed alone: the launch of Firefox in the playground's tests (hook of 10 s), one case of its type check, and `proof-clock` of the site.
