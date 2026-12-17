# US2.2 record: linked names in the code cards

Measured on 2026-12-17 with `build/links-check.mjs` (Chromium, Firefox, WebKit; light and dark; English and Russian; Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`1592ad0`)

Script: 666110 to 666886 bytes (+776), gzip 196107 to 196405 (+298). Site CSS: 18348 to 18606 (+258), gzip 4586 to 4636 (+50). Library rows of `npm run size`: unchanged.

## Decisions

- The target of a name is the guide (`/docs/<page>` from `page` of `content/api.ts`), not a section: the entries of `api.ts` name a guide only. A section target needs a new field; the owner may ask for it.
- Every occurrence of a name is linked, not only the first in a block. Cost for the keyboard: each is a stop of Tab; the owner may ask for the first occurrence only.
- A guide does not link to itself (`CodeBlock` takes `here`): 40% of the links of the nineteen guides pointed at the page they stand on, and a click only scrolled to the top.
- A key of an object (`{ signal: x }`) and a private field (`#tags`) are not linked: `{ signal }` is an option of `fetch` and `{ css }` an option of a component in the guides.
- A name after a dot (`list.signal`) is not linked; after a spread (`...signal`) it is.
- Only `ts` blocks link; the same code card links on the home page, the examples and the guides.
- The home page and the page of the atlas follow these links through the router (`followInternalLinks`), as the guides and the gallery already do. On the home page this also routes every other `data-internal` link; the focus stays on the body after the move.
- The card radius is 16px as in W05 (the `var(--radius)` of 6px before).

## Browser check (`build/links-check.mjs`, exit 0, 81 lines `ok`)

Per engine (Chromium, Firefox, WebKit), per theme (light, dark) and language (en, ru) on `/docs/components`: dotted underline `rgb(169, 143, 108)` (the bronze of the dark set), a linked function keeps the colour of its token, card and `pre` `color-scheme: dark` in the light theme, focus ring `rgb(198, 173, 136)` solid, radius 16px, `pre` with `tabindex` 0, a click from another guide goes to `/ecmact/docs/signals` with the page alive (no reload). At 360 px: no sideways scroll, a long line scrolls inside its `pre`. Captures in `captures/us2.2`, the hover ones with the pointer on the first link (solid underline).
