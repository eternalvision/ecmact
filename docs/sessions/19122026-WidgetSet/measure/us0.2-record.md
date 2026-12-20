# US0.2 record: the boards, the session scripts and the baselines

Measured on `main` at `144fb5b` (the merge of #276), macOS arm64, Node 22.21.1, Playwright Chromium, Firefox and WebKit, 20 December 2026. Written on Sonnet 5.5. Raw records are the JSON files beside this one; every number names its script (`docs/sessions/19122026-WidgetSet/build/`).

## The boards (AC-01, AC-07)

`boards/` holds nineteen pictures at 1440 px of width and `boards/index.json`: each board whole (`gallery-full.png`, `code-full.png`, `mark-full.png`, `starter-full.png`) and every part that sits in its content on its own: the header, the four fans, the liquid stage, the toast and reader pair and the editorial scene of the gallery; the header and the fan of the code board; the header and the two blocks of the mark; the header and the two pages of the starter. They are taken by `boards.mjs` from `canvas/*.dc.html` in Chromium with reduced motion and the fonts of the study from Google Fonts (all four opened, no request failed).

One thing to know when comparing: the artifact runtime `support.js` that the pages name is not in the repository, so the template bindings of the study show as text (`{{p.n}}`, `{{z.c}}`). The layout, the colours and the faces are those of the study; the bracketed words are drawn as the specification has them in section 7.2.

## The numbers of today (AC-02)

`baseline.mjs`, after `npm run build --workspace packages/site`:

- `npm run size`: the one bundle of the 22 widgets of the gallery is 178.94 kB minified, 52.65 kB gzip, 44.36 kB brotli (limit D115: 80 kB gzip). The whole library 44.85 / 17.28 / 15.68; a counter widget 10.82 / 4.54 / 4.09; the widget of the starter template 13.36 / 5.46 / 4.89; a router app 24.56 / 9.72 / 8.80.
- The built site: the script `index-*.js` is 212,429 bytes gzip (limit H02: 225 kB), the stylesheet 7,877 bytes gzip.
- The texts of the namespace `widgets` of `content/messages.ts`: 231 strings in each language. By the gzip of the text alone: English 6,593 bytes, Russian 8,843 bytes (together about 15.4 kB). By the difference of two gzips of the script with the found strings blanked out: English 6,113 bytes, Russian 8,532 bytes. This second figure counts only the strings found in the script as written (182 of 231 in English, 196 of 231 in Russian), so it is a lower bound, and the real saving is for US6.2 to measure with a second build. US6.1 and US6.2 measure against these numbers (Q16).

## The three working scripts (AC-03, AC-04, AC-08)

All three run in the three engines, on a session page that builds the 22 widgets of today from their source with their fonts beside the script (`serveSession` of `lib.mjs`, PL4), and on the built site (`contrast.mjs --target site`, `requests.mjs --target site`).

- `contrast.mjs` reports the ratio of every text (limit 4.5:1, 3:1 for large text) and of every bordered control (3:1 against the ring of pixels outside it). Session page: 299 to 300 parts checked per engine, 32 (Chromium), 36 (Firefox) and 33 (WebKit) under their limit. Built site: the home page, the cafe, newsroom and travel host pages, 17 to 24 under their limit on the home page and 2 to 7 on a host page. These are the measures of the first set and of the redesigned site as they stand; this story records them and fixes none. Known false positives of the method, for whoever reads the list: text of an overlapping sibling (the odometer digits of `print-quote`), a hidden back face (`name-badge`) and text over an image are measured as the ground they sit on. The ratio is read inside the line boxes of the text, not in the whole box, because the corners of a rounded box show the page behind it (found while writing the script).
- `clip.mjs` lists the texts whose box a clipping ancestor, an ellipsis or a line clamp cuts, at 240, 300 and 360 px, with a long word, a long sentence, a right-to-left run and the raised spacing of WCAG 1.4.12. Session page: 93 reports in the 15 cases of each engine (8 to 10 at 240 px, 4 to 7 at 300 and 360).
- `requests.mjs` lists every request by origin, counts a font address asked twice and lists what left the local server. Built site with a scroll: no font address is asked twice on any page. The home page asks only the local server. The newsroom page asks `api.exchange.coinbase.com` and `public.api.bsky.app` (fixtures) and the portfolio page asks `spotify-widget.eternalvision.cc`, which no fixture answers, so it is listed as a failure (the frame of `now-playing`). With `--refuse` on the session page all 41 requests stay on the local server and the script still runs (AC-08).

Each is shown to catch a planted case (`fixtures/planted.html` and a page in `requests.mjs`), in all three engines; the records `contrast-planted.json`, `clip-planted.json` and `requests-planted.json` keep the output:

- a pair under 4.5:1: `p.pair`, `#999999` on white, measured 2.85:1 against 4.5;
- a text cut by its box: `div.box`, cut by itself, reported in every one of the 15 cases;
- a request to another origin: `https://planted.invalid/leak`, refused and listed.

## The skeletons (AC-05)

`deck.mjs` and `hostile.mjs` (US1.1), `controls.mjs` (US1.2), `scan.mjs` (US3.2), `glass.mjs` (US4.1) and `starter.mjs` (US8.1) open the built site in the three engines, take their arguments and write `measure/<name>.json` with `status: "skeleton"`, the story that makes them work and an empty `results`. No story relies on one of them before that story.

## The fixture photograph (AC-06, AC-09)

Not committed. A photograph needs a licence the owner has confirmed (AC-09), and none was supplied to this session, so `build/fixtures/photo.jpg` and `photo.LICENSE.txt` are left to US4.1, the first story that reads the photograph (`glass.mjs`). AC-06 is therefore open and goes to the handoff.
