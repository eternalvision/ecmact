# US3.2 record: the card of `qr-share` (2026-12-25)

Model: Sonnet 5.6 (the session, implementation). Review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/260-qr-share-card`.

## The card and the board

`build/compareBoard.mjs qr-share qr-share-frame` (the board card holds a sample pattern of 441 cells), at two device pixels per pixel:

| Compare          | Differing pixels | Largest difference | Where                                                                                    |
| ---------------- | ---------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| `qr-share-frame` | 0                | 0                  | the header, the black frame with its shadow, the white of it, the address and the button |
| `qr-share`       | 72 738           | 255                | box 124,222 to 475,575: inside the code frame only (modules, ground, plate and mark)     |

The frame is 202 px wide, as the board draws it (176 px of content, 10 px of padding and 3 px of border on each side). The white ground of the board is 10 px, under four modules; the owner chose the frame of the board with a ground of four modules inside it (D251). At `https://site.com/p/42` (size 3) a module is 5.3 px against 8.4 on the board, and the plate and the mark are smaller. Captures: `captures/us3.2/`.

## The longest address (AC-03, R05)

`build/scan.mjs`: 15 addresses, three engines, widths 240, 260 and 360, one and two device pixels per pixel, paper and a dark hostile page, upright and tilted by 6.5 degrees: all 1 080 captures decoded to the address. 13 of them decoded only after the capture at two pixels per pixel was averaged to half its size (119 bytes: 9 of 144; 24 bytes: 1; 44 bytes: 3): `jsqr` misses some large pictures with hard edges.

The smallest module that decoded at 240 px and one device pixel per pixel is 3.02 px (196 px over 57 modules and 8 of ground): size 10, 119 bytes, the largest the encoder writes. So `longestAddress` is 119 bytes of the resolved address.

`http://a` of US3.1 is scanned as `./` against a base; `tel:112` is not an address that `safeHref` takes. No address of size 1 (7 bytes) reaches the widget.

## The plate (AC-02)

Drawn in sizes 2 to 6 (25 to 41 modules): the square of the encoder, its white outline of 3 px inside it, the mark 76 % of the black square and at least 16 px. `qrShare.test.ts` counts the codewords under the drawn plate block by block from its own function map, walk and block tables. A mark of the host page takes the yellow of the fan where it has no colour of its own, and is fitted to its square.

The 16 px rule is a guard that no address reaches: only size 1 would be under it, and its test hands the card such a code.

## The bundle (AC-08)

Vite, minified, from the sources, Node 22.21.1:

| Bundle                                          | Minified  | gzip     |
| ----------------------------------------------- | --------- | -------- |
| The 22 widgets of the new set that exist        | 162 498 B | 45 020 B |
| The same without `qr-share`                     | 152 079 B | 41 039 B |
| What `qr-share` adds (with the encoder)         | 10 419 B  | 3 981 B  |
| Of that, `lib/brand.ts` (against an empty stub) | 953 B     | 534 B    |

Against the limit of 80 kB gzip (D115) there is room. The set is not registered or bundled by the site yet.

## Acceptance criteria

| AC         | How it was verified                                                                                                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01      | The compare above; `qrShare.test.ts`: the view box holds four modules of ground.                                                                                                                                                                                                    |
| AC-02      | `qrShare.test.ts`: the geometry and the ring stroke of `lib/brand.ts`, 16 px or more, the codeword count by block for sizes 2 to 6.                                                                                                                                                 |
| AC-03      | `scan.mjs`, `measure/scan.json`; unit tests one byte under, at and over 119.                                                                                                                                                                                                        |
| AC-04      | `qrShare.test.ts`: the accessible name, the copy, the announcement, the detail of `copy`.                                                                                                                                                                                           |
| AC-05      | `qrShare.test.ts`: no plate where the mark would be under 16 px or the size has none, too long, refused `href`, refused clipboard.                                                                                                                                                  |
| AC-06      | `qrShare.test.ts`: relative paths, `..`, a query, `base`, `mark="none"`, a mark in the slot.                                                                                                                                                                                        |
| AC-07      | **Open**: a scan with an iOS and an Android phone, by the owner, before US6.2.                                                                                                                                                                                                      |
| AC-08      | The table above.                                                                                                                                                                                                                                                                    |
| W-1 to W-4 | 100 % coverage of `qrShare.ts`, the word scan, the row and the family test; `clip.mjs` 0 cut texts in 220 cases per engine; `contrast.mjs` 186 checked per engine, 0 under; `hostile.mjs` 0; `press.mjs` 0; `requests.mjs` (scrolled and refused too) asks nothing for this widget. |

## Departures

- Two words beyond section 7.2: `top-label` and `address-name`.
- The line shows the label, or the address without its scheme, as the board does; the whole address is in the line that a refused clipboard shows, and in `copy`.
- That line has no size until the refusal, then lies over the address; `press.mjs` now takes a corner of the card that no control covers.
- With `label`, the address stands on the card only in the line of a refused clipboard (the specification lets the label replace it).
- Without Navigation API in the browser, an empty or relative `href` does not follow a `pushState` of the page.
- "The reference quotes the constant" (AC-03): the reference of the set is built in US6.1; the JSDoc of `defineQrShare` and of `longestAddress` hold it until then.
- The check of "COPIED ✓" is drawn with Lucida Grande where Archivo Black has no glyph, as the board does on a Mac.

## Review

`sdd-reviewer` (claude-opus-5-6) found no critical defect, five important and six minor ones. Fixed: a mark of the host page was black on the black plate and cropped when tall; a dark forced colours theme removed the code; the hostile page of the scan was lime around the card, not dark; at 240 px in Firefox the line after a refused clipboard covered the bottom of the code; five mutations of the widget passed its tests; an address was misordered on a right to left page; the card kept the old address after a client-side navigation; a grey hairline ran around the outline of the plate; a test name said more than it asserted; the handoff was over 3 kB. A second pass found what remained: an SVG mark without `fill` was still black, a tall image with size attributes was squashed, three mutations still passed the tests, one test name and the bundle table were stale. All fixed.

## Not verified

- No real Windows high contrast: forced colours were emulated in Chromium and Firefox.
- No phone or camera (AC-07).
- The states that the board does not draw (copied, by hand, too long, no plate) were looked at in captures of the session in Chromium and WebKit, not compared with a drawing.
