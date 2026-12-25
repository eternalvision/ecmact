# US2.2 (#371): the indicator

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 25 December 2026. macOS (arm64), Node 22.21.1, Vite 8.4.2, Vitest 5.1.2, Playwright 1.65.2.

## What it is

`dist/ui.js` puts one element `<ecmact-devtools-overlay>` after `<body>` with a shadow root: the button with its five states, the menu and the polite live region. It is built with its own production copy of ECMact from `src` (PO12) and reads the agent through `__ECMACT_DEVTOOLS__.ecmactOverlay.connect`. The plugin writes on the tag the corner, the shortcut and the id of the start of the server (`data-corner`, `data-shortcut`, `data-start`). Hot updates come from `createHotContext` of `/@vite/client`, loaded at run time from beside the services.

## Criteria

The browser cases run in Chromium, Firefox and WebKit on the dev server of the fixture with the development build of this commit's `src` (the first run of the agent against it).

| Item  | Verified by                                                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-10 | `plugin.test.ts`: the indicator is on the page of the app with a component library. The component held by the agent is US2.7                           |
| AC-13 | `plugin.test.ts`: in a frame of another origin no hook on the global and no host element, the counter counts, no error                                 |
| AC-16 | `plugin.test.ts`: every computed property but the custom ones of the button and its drawing equals that of the plain app; one copy and one signal told |
| AC-17 | `plugin.test.ts`: on `ecmact` 3.1.2 the indicator shows and counts an uncaught error, nothing else is thrown. The failure screen is US2.6              |
| AC-19 | `indicator.test.ts`: a saved CSS file ("updated 1 module"), a saved `.ts` file ("updating", then "updated"), a thrown error, the menu (hidden)         |
| AC-20 | `indicator.test.ts`: `scrollWidth`, `scrollHeight` and the rectangle of `#app` equal those of a server without the plugin, at 1440 and 360 px          |
| AC-21 | `indicator.test.ts`: the drag snaps and survives a reload; 3 px move nothing. That they open the panel is US2.3 (`tests/ui/drag.test.ts`: a click)     |
| AC-22 | `indicator.test.ts`: both storages throw; under reduced motion the arrow has no animation. That the panel opens is US2.3                               |
| AC-23 | `indicator.test.ts`: by the keyboard the menu moves the button and hides it. That the shortcut opens the panel is US2.3                                |
| AC-65 | `plugin.test.ts`: a tool set before the agent and the agent both get the attach of the one development copy; see below                                 |
| AC-59 | `node scripts/bench-hook.mjs --agent`, below                                                                                                           |
| G11   | `indicator.test.ts`: under `default-src 'self'; require-trusted-types-for 'script'` the states and the menu raise no violation                         |

AC-65 on the real build: with US1.3 in `main` the development build reports `signal`, `change` and the components (`report` is US1.4), so the case shows both tools taking the copy, the first tool getting the app's signal and its one component and none of the overlay's, and the error reaching the agent through the window, without element or phase. `report` joins this case with US1.4.

## A reload in CI

`browsers / firefox` failed once on AC-20 at 1440 px: the page of the comparison server navigated during the measurement. The tools were not involved. That server watched the same fixture folder as the other; AC-19 saves `src/app.ts`, and Vite keeps a full reload nobody listens to and sends it to the first client. Reproduced with a cold server (two navigations instead of one); the comparison server now watches nothing.

## Numbers

N04, `npm run size --workspace packages/devtools` (gzip level 9):

| part                           |  bytes |  limit |
| ------------------------------ | -----: | -----: |
| classic script (the agent)     |  2 947 |  5 000 |
| indicator with its ECMact copy | 10 528 | 15 000 |

N03 and N02, `node scripts/bench-hook.mjs --agent` after `npm run build:all`, ns per operation as the median of five runs, load average 11.5 (other sessions ran):

| operation | execution | production | with the agent | difference | limit |
| --------- | --------: | ---------: | -------------: | ---------: | ----: |
| create    |         1 |       78.9 |          715.5 |      636.6 | 1 000 |
| write     |         1 |      137.8 |          140.5 |        2.7 |    60 |
| create    |         2 |       82.3 |          630.7 |      548.5 | 1 000 |
| write     |         2 |      127.1 |          121.4 |       -5.7 |    60 |

Not breached. The agent has no `change` member yet, so a write costs nothing more. N02 (the copy without a hook) was not breached either. The row "create" of `npm run bench` is US3.2.

## Look

`captures/us2.2/indicator-beside-board.png`: Rest, Errors, Updating and Updated of `DevStates.dc.html` beside the built button on a dark and a light page. The button is dark on both, as the boards draw it (`DevPanel.dc.html` gives it literal colours). Differences: the badge is set in the system monospace until the panel brings Geist Mono (US2.4); the menu is not on any board (B5) and is drawn with the tokens of the boards, in the palette of the system; in the light palette the focus ring is `#745f44` (B15).

## Review

`sdd-reviewer` found five important and five minor points; all were agreed and fixed: an open menu lost the keyboard after a press on the button; the menu did not cancel `contextmenu`; a drag could stick after `contextmenu`, a lost `pointerup` or a second pointer; the browser assertions of "updating" (a CSS update satisfied it) and of reduced motion proved nothing; the 4 px threshold was not tested; a failed update and a reload by the client itself were announced wrongly; this record said more about G11 than was checked; a comment promised a long press.

## Not verified

- The reload flag under refused storage: the indicator then does not say "updated" after a full reload.
- Touch; the safe-area insets on a device; a screen reader.
- A long press on iOS, which may raise no `contextmenu`, so a phone there may have no menu (US2.4 has the sheet); the menu key on Windows, where the menu of the browser comes on release.
- `vite:error` in a browser (unit only), Windows paths, `NODE_ENV=development vite build`.
- Two Chromium cases (AC-19, the arrow of AC-22) failed once in a run at load average 34 and passed in three full runs after it; the cause is not established.
