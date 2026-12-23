# US2.2 record: repo-pulse and local-price (2026-12-22)

Model: Sonnet 5.5; review: Opus (`sdd-reviewer`). Node 22.21.1, darwin arm64. Branch `feature/251-repo-pulse-local-price`.

## Board match (D226, 2026-12-23, #251 reopened)

Model: Sonnet 5.5; review: `sdd-reviewer`. Node 22.21.1, darwin arm64. Branch `feature/251-board-match`. D226 replaces D209 for both cards.

- `repo-pulse` and `local-price` equal their cards on `canvas/Main.dc.html`: see D226 for the layout, the colours, the copy and the states the board does not show (unavailable, long values).
- The board has no "STAR IT" button and no convert button; they are not built (D226).
- Captures: `captures/us2.2/board-vs-widget-repo-pulse.png`, `captures/us2.2/board-vs-widget-local-price.png` (`build/compareBoard.mjs repo-pulse local-price`; board left, widget right, Chromium, 2x). The boxes agree within 2 px; the heat pattern is the board's own formula against the widget's sample, and the star glyph comes from the fallback font of each page.
- Session checks, all three engines (the earlier table below is from before this fix):

| Check                                      | Result                                                                                                                                                                                                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clip.mjs --target set`                    | 0 cut texts in 108 cases per engine. Findings on the way, all fixed: the star count at 240 px (the row wraps now), the footer band under raised spacing (a div of the widget, not the shell caption), a third clamped line in the band padding. |
| `contrast.mjs --target set`                | 106 checked per engine, 0 under the limit; no relaxation. `pageTools.mjs` now clips a text that its own box shortens vertically too, since a clamped line is not drawn. `--target planted` still finds its 2 planted failures.                  |
| `contrast.mjs --target session`            | 12 under the limit in each engine, the same 12 as on `main` (old widgets).                                                                                                                                                                      |
| `hostile.mjs`, `controls.mjs`, `press.mjs` | 0 problems.                                                                                                                                                                                                                                     |
| `requests.mjs --target set` (+ scroll)     | 17 requests, all local; with `--scroll` 21 (18 local, 2 GitHub, 1 Frankfurter, fixtures). Refused with `--scroll`: the two origins are asked and refused, no `pageerror`. The review fixes of `sdd-reviewer` (Opus 5.6) are in D226.            |
| `requests.mjs --target services`           | 0 problems (the script reads the footer of `repo-pulse` and the line of `local-price` now).                                                                                                                                                     |

## Departures and decisions (superseded for both cards by D226; the AC table and the captures `captures/us2.2/*-240|260|360-*.png` below are from 22 December, before the board match)

- D209 holds them. In short:
  - `repo-pulse` has no "STAR IT" button (the spec has no event or link for it, and the word scan forbids an address literal).
  - `local-price` uses `#C73E28` where the board has `#E9513A`: the board colour fails 4.5 to 1; label and note are at opacity 1 for the same reason.
  - `local-price` numbers follow the language of the page (English shows "CZK 588" with a non-breaking space).
  - `press.mjs` hides `.deck-hero` (it covered the chart of `uptime-bar` and the press point could not reach it) and picks the bare-card press point from three corners, inside the slot and more than 12 px above the window bottom.
- `net.ts` holds `https://api.github.com` and `https://api.frankfurter.dev` with their `connect-src` policies (PL18). The services loop of `widgets.test.ts` is narrowed to the four old network tags, with a comment naming US6.2 (AC-10).
- GitHub `stats/commit_activity` answered 202 with the body `{}` when it was checked on 22 December 2026, so the fixture has a `pending` option; a 202 is read as a failure of shape (sample stays, retry offered).
- Frankfurter `/v1/currencies` listed 30 currencies on 22 December 2026 (`offered` in `localPrice.ts` has the same 30). `/v1/latest?base=EUR&symbols=CZK` answers 200 `{amount, base, date, rates}`; an unknown symbol gives 404; the response has `cache-control: public, max-age=86400` and CORS `*`. Its home page says free, open source, no API key, caching encouraged, commercial use allowed. Partly checked: that was read from one fetched page; the terms of the providers behind the rates were not checked.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `brutal.ts` holds the rules once (`brutal.test.ts`); `repoPulse.test.ts` checks that the widget takes them; the family guard of `widgetGuards.ts` passes.                                                                                                                                                             |
| AC-02 | `repoPulse.test.ts`: sample label "OWNER/REPO · SAMPLE DATA" (the shared word of D203, see D209), 14 weeks of 7 cells, whole-answer rule (a bad count or week gives a failure, not a half card), the repo regex (39 and 100 characters, `.`, `..`).                                                                   |
| AC-03 | `localPrice.test.ts`: the price as given at once, a currency the service does not offer shown as given with no request and no line, the rate and the line with the day of the rate, decimals of the currency.                                                                                                         |
| AC-04 | `localPrice.test.ts`: the target from `to` or from the region of the browser language (`navigator.language`), no target gives no request, the pair `from>to` keys the feed; the `convert` event `{from,to,amount,result,rate,date}` once for each change of result, not for a result that is not finite (rate 1e308). |
| AC-05 | Both test files: an equal value written another way keeps the live data and asks nothing again; the request only when the host is near the window and the tab is visible, once, again only on a retry; `guarded` fetch options.                                                                                       |
| AC-06 | Unit tests for 404, 429, 202, bad shape, timeout, refused, and the focus kept on the chart or price after a retry; `requests-services.json`: both widgets keep their first state with one line and a retry, no page error, in 3 engines.                                                                              |
| AC-07 | Unit tests for the star classes and long amounts; `clip-set.json`: 0 cut texts and no overlap in 63 cases per engine with a 39 and 100 character repo and an amount of 1234567890.                                                                                                                                    |
| AC-08 | `requests-set.json`: 10 requests, all local, none to the two origins before the widgets are near; with scrolling 13 (10 local, 2 GitHub, 1 Frankfurter, fixtures). `requests-set-refused.json` for refused origins.                                                                                                   |
| AC-09 | Unit tests stub `fetch`; no test reaches the network.                                                                                                                                                                                                                                                                 |
| AC-10 | `widgets.test.ts` (narrowed loop and "holds the two services of the new set to their origins") and `net.test.ts` (origins, policies, `isListed`).                                                                                                                                                                     |

## Session checks (Chromium, Firefox, WebKit)

| Check                            | Result                                                                                                                                                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clip.mjs --target set`          | 0 cut texts in 45 cases in each engine.                                                                                                                                                                                                                                                   |
| `contrast.mjs --target set`      | 15 texts checked, 0 under the limit in each engine.                                                                                                                                                                                                                                       |
| `hostile.mjs`                    | 0 problems, services from fixtures.                                                                                                                                                                                                                                                       |
| `press.mjs`                      | 0 problems in 3 engines: the retry buttons are 44 by 44 and hold no card, the bare card holds and lets go, the grip corner is free.                                                                                                                                                       |
| `requests.mjs --target set`      | 10 requests, all local; the script fails when a request leaves before the scroll or the spacer is missing. With `--scroll`: 13 (`requests-set-scrolled.json`). With `--refuse --scroll`: the two origins are asked and refused (`requests-set-refused-scrolled.json`, the "LEFT:" lines). |
| `requests.mjs --target services` | 0 problems: fixtures, refused, pending 202, limited 429 and `connect-src 'self'` under `cs-CZ`.                                                                                                                                                                                           |

## Not verified

- No screen reader pass; no device; touch outside Chromium. The cost of the stage with the widgets is US6.1.
- The live services were not reached from a browser page (the fixtures answer in the session scripts); the answers were checked with curl on 22 December 2026.
- Captures: `captures/us2.2/` (240, 260 and 360 px, start, middle and end, Chromium, and the stage). The owner confirms the looks by eye (V07).
