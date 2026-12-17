# US2.3 record: the frame of an example

Measured on 2026-12-17 with `build/examples-check.mjs` and the `measure.mjs` of `19112026-DocsRedesign` (Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`01bec16`)

Site script: 669848 to 669874 bytes (+26), gzip 198688 to 198678 (-10). Site CSS: 19909 to 20326 (+417), gzip 4932 to 5014 (+82). Library rows: not touched (`src/` of the library is unchanged).

## Decisions

- The list keeps the live frames in a grid, as `main` does. W09 draws thumbnail cards that link to a page of each example; that moves the stage out of the list and changes the behaviour that X01 keeps, so it is not done here. The owner may ask for the cards as a story of their own.
- The description, the 3.0.1 note, the guide link and the "runs on its own page" link share one block, `.demo-notes`, with a bronze-grey rule at its left (the `notes` of W09). The links take `--hot-text`.
- The tabs are one segmented pill (W09); the selected tab is solid bronze.
- The stage joins the dark set (`:root, .code, .cast, .stage`), so its backdrop and text are the same in both themes (X03). Before, it took `--ink`, which changes with the theme. The twelve examples paint their own surfaces; only an example that leaves a part of its stage transparent sees the backdrop, and it now sees the dark one in both themes.
- `.section-lead` has `margin-top: -0.6rem` for the grid of the home page; inside a demo group it overlapped the heading of the group, so the lead there has its own margin.
- `.demo` keeps its padding of 1.1rem: with 1.2rem the stage was 3 px narrower and the dashed edge of the field book was sampled in a gap (2.01:1 in `measure.mjs`, a measuring artefact of the dash phase, not a change of the stage).

## Browser check (`build/examples-check.mjs`, exit 0)

Chromium, Firefox, WebKit; light and dark; 1280 and 360 px. The 12 stages are equal pixel for pixel in both themes (the corners and a 2 px margin are left out: they belong to the frame). A page waits 6.5 s, because the print of the darkroom develops by a timer. At 360 px no page and no frame scrolls sideways, and the second tab of the first frame is reached with focus, shows a solid focus ring and opens the source on Enter. Captures in `captures/us2.3`.

## Measuring of D68 (`measure.mjs`)

Zero problem rows in Chromium at both widths and both themes for the final build (the earlier run flagged the field book at 1280, see the decisions). The result of the three engines is in the pull request.
