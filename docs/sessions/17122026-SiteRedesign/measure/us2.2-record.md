# US2.2 record: linked names in the code cards

Measured on 2026-12-17 with `build/links-check.mjs` (Chromium, Firefox, WebKit; light and dark; English and Russian; Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`1592ad0`)

Script: 666110 to 666886 bytes (+776), gzip 196107 to 196405 (+298). Site CSS: 18348 to 18606 (+258), gzip 4586 to 4636 (+50). Library rows of `npm run size`: unchanged.

## Decisions

- The target of a name is the guide (`/docs/<page>` from `page` of `content/api.ts`), not a section: the entries of `api.ts` name a guide only. A section target needs a new field; the owner may ask for it.
- Every occurrence of a name is linked, not only the first in a block.
- A name after a dot (`list.signal`) is not linked; after a spread (`...signal`) it is.
- Only `ts` blocks link; the same code card links on the home page, the examples and the guides.
- The home page follows these links through the router (`followInternalLinks`), as the guides and the examples already do.
- The card radius is 16px as in W05 (the `var(--radius)` of 6px before).
