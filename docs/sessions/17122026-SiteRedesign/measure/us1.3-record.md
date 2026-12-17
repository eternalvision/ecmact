# US1.3 record: header, footer, controls, not-found

Measured on 2026-12-17 with `build/chrome.mjs` (Chromium, Firefox, WebKit; Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`1592ad0`)

Site CSS: 18348 to 19651 bytes (+1303), gzip 4603 to 4889 (+286). Site script: 666110 to 666816 bytes (+706), gzip 198.29 to 198.48 kB. Library rows of `npm run size`: unchanged (a router app 24.56 / 9.72 kB).

## Browser check (`chrome.mjs`, 84 checks, all ok)

In the three engines, both themes, 1280 and 360 px, on a guide page: every target of the bar is at least 24 by 24 px (A03); the page has no sideways overflow; at 360 px the links are hidden until the menu button opens them, Enter opens the menu, Tab walks the five links and both controls in order, every target of the open menu is at least 24 px, a Tab out of the menu closes it, and Escape closes it and returns the focus to the button; the targets of the footer and the not-found page are measured too; an unknown address under `/docs/` shows the not-found page. The order of keys at 1280 px is the mark, Docs, Widgets, Examples, Starter, GitHub, the language, the theme (`captures/us1.3/chrome.json`).

macOS WebKit skips links with a plain Tab (a Safari setting); the script uses Option+Tab there. Not a defect of the site.

## Captures (`captures/us1.3/`)

`guide-header`, `menu-open` (360 only), `not-found`, `footer` and `focus` (1280 only), each in dark and light, taken in Chromium.

## Differences from the sheet (W05, W07, W08)

- The mark in the bar and the footer is the current lockup (mark and wordmark in one drawing); the sheet's new mark and the brand line of the footer come with US5.1.
- The "Starter" entry is still the link to the live starter in a new tab; the dialog comes with US1.4.
- The bar no longer has the npm link (C01 lists five links); the footer keeps it.
- The footer's first column keeps the text "ECMact" in bold, not the mark (same reason).
- The 404 number is drawn with `--bronze-hot` to `--bronze`, not the sheet's two fixed colours, so that no colour sits outside the token blocks (US1.1 AC-06).

## Decisions

- Review by `sdd-reviewer` (Opus 5.5) found twelve points; taken in: the menu closes when the focus leaves the header; the calm scan reads every rule of the classes used by the bar, the page and the footer (no animation, no transition over 200 ms); the keyboard and target checks of the script cover the open menu, the footer and the not-found page; `fonts-check.mjs` looks for `.pill.solid`; `data-current` is tested against a navigation; the mark of a section and the menu icons have rule tests; the not-found page has the 360 px sizes of W07; the new `.code-copy` look is limited to the install line so that the code cards stay for US2.2.
- The header sits in an opaque band of `--ink` (the page does not show around the floating bar when it scrolls). The sheet is static and does not draw it. The owner may want a gradient instead.
- The `aria-label` of the menu button keeps changing between Menu and Close, as the button did before.
- Not done, for the owner: the current section has no `aria-current` (the library marks only the exact path; the guide navigation of US2.1 is the place to decide); switching the language inside the open menu rebuilds the page and drops the focus to `body` (older than this story; an issue proposal).

- `.button` became `.pill solid` and `.pill ghost` in the home page, the gallery page and the not-found page (C03); the old square look is gone from the stylesheet. The home page itself is rebuilt in US3.1.
- `.chip` and `.icon-btn` became one class `.ib` for the language, theme and menu controls (36 px square).
- The router marks a link current only on its exact path, and the library does not change in 3.x. The bar therefore sets `data-current` on Docs, Widgets and Examples while the visitor is inside the section, and draws the bronze mark for it and for `aria-current`. `aria-current` itself stays exact; the owner may want the sections to carry `aria-current="true"` too, which would need the link to be built without `router.link`.
- The bar height is 56 px and `--header` is now 76 px (the bar and the 10 px above it), which moves the sticky sidebar and the scroll offset down by 12 px.
- Escape closes the open menu and returns the focus to its button; a click on a control inside the menu leaves it open, a click on a link closes it.
- The breakpoint of the menu is 860 px (C02); the other rules keep 820 px.
- `npm run lint` and `npm run format:check` at the root also read the other sessions' worktrees under `.claude/worktrees/` (two exist now), whose files fail prettier. They are not part of this story; the checks were run on `packages/site` and the session folder.
