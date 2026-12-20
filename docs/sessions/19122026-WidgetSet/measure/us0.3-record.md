# US0.3 record: the fonts of the widget set (2026-12-20)

Model: Sonnet 5.5. Node 22.21.1 for the captures. Branch `feature/245-widget-fonts`.

## AC-01: the list and the owner's answer

The list of the fifteen families (24 files before the change) was shown on 2026-12-20, with the total beside the
1660 kB of today. The owner said yes (Q7) with one change: **Playfair Display also in italic**, `latin` and
`cyrillic`, the same 400 to 700 range. The fetch ran after that yes, as the list says, and with that change.

Fetched: 15 families, 26 woff2 files (the list plus the two italic files of Playfair Display), each under the SIL Open
Font License in `google/fonts` (`METADATA.pb` says `license: "OFL"`), with its `OFL-<key>.txt`.

| Quantity                              | Value                 |
| ------------------------------------- | --------------------- |
| woff2 bytes of the fifteen (26 files) | 611 944               |
| folder `widget-public/fonts/` before  | 1660 kB (23 families) |
| folder `widget-public/fonts/` after   | 2432 kB (38 families) |

The size of the folder is `du -k`, with the licence files. The full list with every file, subset, style, weight, range,
bytes and source address is `fonts.json` in this folder.

AC-07: the committed files of Familjen Grotesk (400 to 700), Unbounded (500 to 800) and Marcellus (400) hold every
weight the boards ask for (500 and 700, 500 and 800, 400); no file joins the list.

## AC-02: the three captures

Taken in Chromium at 1440 pixels by `build/fontCaptures.mjs`, from mock pages that link the built stylesheet of the site
and the fetched files, with the header and the footer of the built site in the dark theme. No request left the local
server (`captures/us0.3/index.json`).

- `captures/us0.3/q5-paper-stage-dark.png`: the paper stage between the header and the footer, dark theme (Q5).
- `captures/us0.3/q6-russian-headline.png`: the Russian headline in Playfair Display beside the English one in Instrument Serif (Q6).
- `captures/us0.3/q12-editorial-russian.png`: the editorial block with a Russian line in Forum and Unbounded (Q12).

The owner said yes to all three (2026-12-20): Q5 the paper stage in the dark theme, Q6 Playfair Display for the Russian
headlines, Q12 Forum behind Italiana and Unbounded behind Syne. The font files were committed after that yes.

## AC-04: the manifest

`node scripts/widget-fonts.mjs --manifest` rewrites `packages/site/src/widgets/fonts.ts` from `fonts.json` with no
request. Run on the record before the fetch (the twenty-three committed families) it changed nothing but the comment of
the file; run after the fetch it writes thirty-eight families, and `tests/widgets/fonts.test.ts` passes unchanged.

## AC-05: PL6, the font address under `/ecmact/`

Probed on `npm run build --workspace packages/site` with `SITE_BASE` unset (base `/ecmact/`), a rule added to
`site.css` for the probe and removed after it:

| `url()` written in `site.css`                         | what the built stylesheet holds                                                                                                          |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `url('/embed/fonts/forum-latin-400.woff2')` (planned) | `url(/embed/fonts/forum-latin-400.woff2)`: the base is **not** added; Vite says "didn't resolve at build time, it will remain unchanged" |
| `url('../../widget-public/fonts/...')` (a real file)  | bundled and hashed into `assets/`: a second copy of the file, against one folder (D140)                                                  |
| `url('../embed/fonts/forum-latin-400.woff2')`         | `url(../embed/fonts/forum-latin-400.woff2)`: left as written; from `<base>assets/<css>` it reaches `<base>embed/fonts/`                  |

On GitHub Pages under `/ecmact/` the absolute address would ask `https://<host>/embed/fonts/...` and miss.

**Choice: the first fallback, a relative `url('../embed/fonts/<file>')`.** It keeps the base path with no step of the
build and no second copy, and the one folder serves page and widgets. `widgetsBundle` of `vite.config.ts` now answers any
path that ends in `embed/fonts/<file>` (woff2 and licence) from `widget-public/fonts/` in development, which covers the
absolute address of the plan, the base-relative address and the page-relative one a route resolves to; checked on a
dev server of this session on another port: 200 with `font/woff2` for `/ecmact/embed/fonts/...`, `/embed/fonts/...`
and `/ecmact/a/b/embed/fonts/...`, 404 (with an empty body, not the page of the application) for a file that is not there; the first version of the middleware passed a missing file on to the SPA fallback, and the review caught it. US6.2 writes the four faces of the deck pages with
this address, and the test that holds it is US6.2's.

## AC-07: the public script

`npm run size` on Node 22.21.1, the one bundle of the widgets of the gallery, before (baseline of US0.2, `main`) and
after the manifest holds thirty-eight families:

| kB       | before | after  | growth |
| -------- | ------ | ------ | ------ |
| minified | 178.94 | 185.00 | +6.06  |
| gzip     | 52.65  | 53.03  | +0.38  |
| brotli   | 44.36  | 44.59  | +0.23  |

## Requests

`requests.mjs --target site` of US0.2, run and not extended, on the built site in the three engines: no request for a
font or a stylesheet to another origin. What leaves is as before: the four badges of `img.shields.io` on `/` (refused
by the script) and the two fixture-answered API calls of `hosts/newsroom.html`.

## AC-06: the error case

Not triggered by the real fetch (all fifteen are OFL and were fetched whole). Shown with a stubbed `fetch` in a scratch
copy of the script, by the review: a family whose `METADATA.pb` says another licence stops the script with the family named
and nothing of it written; a family whose second file answers 500 leaves nothing in the folder, the record or the manifest.
A family that succeeded earlier in the same run is written whole to the folder, the record and the manifest at once, so the
three never disagree.

## Notes

- Reserved Font Names: Forum and Playfair Display also reserve theirs (`OFL-forum.txt`, `OFL-playfair-display.txt`); the
  list in `CONTRIBUTING.md` and in the script names all six.
- The mock text of the Q5 capture was corrected from "Twenty-two" to "Twenty-eight custom elements" in
  `build/fontCaptures.mjs` after the owner's yes; the committed picture is the approved one and was not retaken.
