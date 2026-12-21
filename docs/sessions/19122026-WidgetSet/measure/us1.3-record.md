# US1.3 record: the words, the host data, the scans and the reading maths (2026-12-21)

Model: Sonnet 5.5. Node 22.21.1, darwin arm64. Branch `feature/249-words-host-data-scans`, commit feae22f.

## What was built

- `widgets/words.ts`: `say`, `fillText`, `pluralForm` and `wordAttributes`. A widget keeps its defaults in a
  record named `wordDefaults`, keyed by the attribute names, and passes `wordAttributes(wordDefaults)` to
  `defineWidget`.
- `widgets/hostData.ts`: a list or an object from an inline attribute, or else from the address of `src`.
- `widgets/reading.ts`: `reading(element, wpm)` gives the share scrolled past, the minutes left and the total.
- `widgets/net.ts`: the export `requestHostJson`; `origins`, `policies` and `isListed` are as before.
- `tests/wordScan.ts` and `storageCalls` of `tests/widgetGuards.ts`: the two scans of `tests/content/widgets.test.ts`.
- `build/requests.mjs --target hostdata`.

## Decisions taken inside the plan (report, reversible)

1. **The storage scan has a second list, `legacyStorage`,** as the scans of the backdrop and of the drawn controls
   have: `rowCounter.ts` of the first set writes its count to `localStorage`. It leaves in US6.2 and the list with
   it. The closed list of the new set is empty, as AC-06 asks.
2. **The word scan reads the TypeScript syntax tree.** It finds literals in the places where words appear (children
   of `tags` and `svg`, the arguments of `append`, name and text properties and attributes, `textContent`), and
   anywhere a literal that starts like a sentence (a capital letter and a second word) or holds markup with words. A
   single lowercase word that reaches the screen through a variable of another name is not found; the capture and the
   review of each widget story still read the source.
3. **A shared word that follows the language of the page** (`sample-text`, `unavailable-text`, `retry-label`) is
   not special to the scan: its default is what the record and the row both write.

## AC

| AC    | Verified by                                                                                                                                                                                                                                                                                                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `words.test.ts`: `{n}` and named placeholders; 1, 2, 5, 11, 21, 1.5 on an English and a Russian page; one form; an attribute replaces the default and a change is followed. PL8 is narrowed by the owner's decision D193: the plural rule is the one of the language of the words, so an English default reads "21 ballots" on a Russian page and Russian words keep the Russian forms. |
| AC-02 | `net.test.ts`: the options and the limit; `http:` of another origin, `data:`, `javascript:`, `blob:`, `ftp:`, credentials and a broken address refused before a request; a path resolved against the page; abort, status, shape, timeout; the list of origins not read.                                                                                                                 |
| AC-03 | `hostData.test.ts` (no request before near, abort on removal) and `requests.mjs --target hostdata`; the list of importers of `net.ts` in `widgets.test.ts`.                                                                                                                                                                                                                             |
| AC-04 | `reading.test.ts`. No widget calls it yet: `read-meter` is US2.1 and `reader-controls` US4.3.                                                                                                                                                                                                                                                                                           |
| AC-05 | `widgets.test.ts`: the empty set, the fixture pair, a changed default, a key missing on either side, thirteen planted labels.                                                                                                                                                                                                                                                           |
| AC-06 | `widgets.test.ts`: the closed list is empty, seven planted calls, a comment passes.                                                                                                                                                                                                                                                                                                     |
| AC-07 | `hostData.test.ts`: status, shape, timeout, a refused request (`offline`), a refused address; the reason in `failure`; `retry` asks again. A missing inline text and no address leave the sample.                                                                                                                                                                                       |
| AC-08 | `reading.test.ts` for the element and `wpm`; `net.test.ts` refuses the other schemes and an empty address. `hostData.test.ts`: a widget that draws the loaded list shows markup as text and gives a `javascript:` or `data:` address no link. The loader draws nothing itself, so each widget story holds the same for its own drawing (B05).                                           |

## Session script

`requests.mjs --target hostdata` (commit feae22f): a page with an element 3000 pixels down that reads `list.json`
through `hostData.ts`. Chromium, Firefox and WebKit: 0 requests of the list before the element is near, 1 after,
the text `live one,two`. Record: `measure/requests-hostdata.json`.

## Size

`npm run size` on this machine: the one bundle of the 22 widgets of the site is 185.01 kB minified, 53.04 kB gzip
(limit 80 kB). No widget of the new set is registered or bundled.

## Review (`sdd-reviewer`, Opus 5.5)

Fixed: the prop types of `wordAttributes`, the evidence of AC-08, `timeZoneName` in the word scan, the empty address
of `requestHostJson`, an aborted request naming a failure, `navigator.storage` in the storage scan, a missing test.

Left open for the stories that meet them (D192): sample and template data of a widget has no record the word scan
skips; the shared words that follow the language of the page have no path for the widgets that may not import
`net.ts`; the word scan does not follow a `const` to its text and does not read the shared files.
