# US6.2 record: the flip (2026-12-29)

Model: Sonnet 5.6 (implementation). Review: not done yet. Node 22.21.1, darwin arm64 (Apple M5), Playwright Chromium, headless. Branch `feature/267-gallery-flip`.

Not finished: the evidence phase stopped because the Mac was on battery with its lid closed and went to sleep every few minutes (`pmset -g log`), so runs stalled or timed out. No trace, frame rate, recording or Firefox/WebKit run exists.

Scripts: `build/public.mjs` (modes `layout walk anchors failures noscript services requests fonts pause captures trace grain`), `../17122026-SiteRedesign/build/closing.mjs`. Both read a production build served by `vite preview` (`--origin`, `SITE_ORIGIN`). Records: `measure/us6.2-*.json`, `captures/us6.2/closing.json` (it holds only the modes that ran to the end).

## Acceptance criteria

The owner changed the pages after the flip was built (D265 to D274). "Chromium" means no other engine ran.

| AC    | Verdict                                   | Evidence                                                                                                                                                                                                                                                                                          |
| ----- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | superseded by D268, D269, D273            | The dock replaces the header, the hero is not shown, nothing stands under the stage. `layout` passed (Chromium). The side by side capture with the prototype was not made.                                                                                                                        |
| AC-02 | met (Chromium)                            | `requests` en and ru: the script once, every card at its home place after leaving by the logo and coming back. `failures`, held script: shift 0. Leaving by the `/docs` link loses the history entry, as on `main` (below).                                                                       |
| AC-03 | met in Chromium; wheel superseded by D269 | `layout` and `walk`: no sideways scroll, 28 of 28 in view, Tab leaves the stage, nothing to scroll under it. Firefox and WebKit not run.                                                                                                                                                          |
| AC-04 | superseded by D269, D271                  | The list and the entries are in the reference dialog. `layout`: 28 list items and every entry.                                                                                                                                                                                                    |
| AC-05 | met as D271 reads it (Chromium)           | `anchors` passed. `#reference` did not open the dialog before `e0a51c8e`; `tests/ui/deckPage.test.ts` fails without the fix.                                                                                                                                                                      |
| AC-06 | not checked here                          | Only the unit suite ran.                                                                                                                                                                                                                                                                          |
| AC-07 | not checked here                          | Only the unit suite ran; no scan of `src` and `public` was made in this pass.                                                                                                                                                                                                                     |
| AC-08 | met (Chromium)                            | `fonts` en and ru, no interception (an interception turns the cache off, which caused the earlier "asked twice"): no file twice. `requests`: `/` and a guide without a widget ask nothing from embed at load. `/docs/signals` carries a live `slot-picker` and asks for the script and its faces. |
| AC-09 | superseded by D266, D267                  | The fan holds live widgets. Its captures were not remade.                                                                                                                                                                                                                                         |
| AC-10 | met                                       | Below.                                                                                                                                                                                                                                                                                            |
| AC-11 | partly                                    | `overflow`, `focus` and `calm` had no failure on the seven host addresses in the first full run of `closing.mjs`. Its `contrast` rows of that run counted text under the dock and were not rerun for the hosts.                                                                                   |
| AC-12 | met (Chromium); `clip.mjs` not run        | `failures`: script refused, 404, held; fonts refused. No `pageerror`, 28 boxes, list of 28, shift 0.                                                                                                                                                                                              |
| AC-13 | met (Chromium)                            | `noscript`: `/`, `/widgets`, `/examples` show the line with the link (first run, before D274). `index.html` is unchanged since.                                                                                                                                                                   |
| AC-14 | met (Chromium)                            | `services` (stage and column): no `pageerror`; `repo-pulse` shows its sample and asks nothing; only `local-price` asks. `failures`, fetch replaced: the cards render.                                                                                                                             |
| AC-15 | sizes met; slow profile not run           | Below. No `// deck:` mark in the public script.                                                                                                                                                                                                                                                   |
| AC-16 | met                                       | Translation and link tests are green (2210 tests, coverage 100%).                                                                                                                                                                                                                                 |
| AC-17 | not yet (before the merge)                | Addresses below.                                                                                                                                                                                                                                                                                  |
| AC-18 | met (Chromium)                            | `closing.mjs calm`: at rest 16 animations, all of the stage's list, 0 with "Hold still", 0 under reduced motion, en and ru, both themes. `pause`: dock and stage set one choice, nothing runs after a reload. The stage ignored the dock's button before `3cded741` (test fails without the fix). |
| AC-19 | **not checked**                           | No run finished: the machine slept during the only attempt. Grain cost not measured either.                                                                                                                                                                                                       |
| AC-20 | **not met**                               | No stage, dialog or column captures of the final build and no recording. The `chrome-*.png` files predate D274.                                                                                                                                                                                   |

## Sizes, gzip, bytes (Node 22, one session)

| What            | `main`  | branch  | limit   |
| --------------- | ------- | ------- | ------- |
| site script     | 227,911 | 166,752 | 225,000 |
| site stylesheet | 8,440   | 9,971   | 15,000  |
| widgets bundle  | 54,360  | 58,768  | 80,000  |

## Contrast and overflow

- Fixed: links inside code, docs cards and tables measured 3.3 to 4.4 (`--bronze` over the grain). After `9c7d8717`, `closing.mjs contrast` finds 0 low on `docs-getting-started` (en both themes, ru light) and on `docs-limitations` (en dark, ru both). The one row left there (en light) is a 5 px sliver of a sidebar title cut by its scroller.
- `surfaces` (text over the grain, in the stage chrome and in the dialog, 320/375/1280) passed 39 rows of home and widgets and then timed out in sleep. Dialog and docs pages of that mode: **not checked**.
- `contrast` on `home` and `widgets` still lists widget texts, not looked at by eye: an `output` "2" at 3.68 (its box is about 119 px high, so the 3:1 of large text would apply), "Spaces" 2.73, "cart-chip" 1.06, "Save my choice" 3.43.
- The unlit words of the home reveal read 3.0 while moving; their limit is 3:1 (D103).
- Overflow: none at 320, 360, 640 except `/docs/tooling` at 320 (351 px), the same on `main`.

## Home panel without the shader (D274)

Pixels of `http://localhost:5310/`: dark, `#0d0b09` above and inside every edge; light, a `#0d0b09` panel on `#f3f1ee` with 28 px corners. Captures `captures/us6.2/d274-*.png`.

## Public addresses that must answer after the merge (AC-17)

- `https://ecmact.dev/`
- `https://ecmact.dev/widgets`
- `https://ecmact.dev/widgets#morse-key` (an old anchor)
- `https://embed.ecmact.dev/ecmact-widgets.js`
- `https://hosts.ecmact.dev/` with `cafe`, `kids`, `newsroom`, `portfolio`, `terminal`, `travel`, `zine` (`<id>.html`)

## For the owner

- Open the built page on a tablet in the same network: in `packages/site`, `npx vite build`, then `npx vite preview --port 5311 --host`.
- Scan `qr-share` with an iPhone and an Android phone: **open**.
- Tablet check of the stage (drag, pan, zoom, dialog): **open**.

## To finish (lid open, on power)

From the root, with a `vite preview` of a build made with `VITE_EMBED_URL=https://embed.ecmact.dev/`:

```bash
node docs/sessions/19122026-WidgetSet/build/public.mjs --origin <url> --only trace --runs 3
node docs/sessions/19122026-WidgetSet/build/public.mjs --origin <url> --only grain
node docs/sessions/19122026-WidgetSet/build/public.mjs --origin <url> --only captures
node docs/sessions/19122026-WidgetSet/build/public.mjs --origin <url>
SITE_ORIGIN=<url> node docs/sessions/17122026-SiteRedesign/build/closing.mjs surfaces
```

`grain` also opens a headed Chromium, for the real GPU; the headless rows draw WebGL in software. `grain` and `captures` have never run.
