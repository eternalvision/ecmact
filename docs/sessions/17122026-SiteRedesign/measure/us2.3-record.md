# US2.3 record: the frame of an example

Measured on 2026-12-17 with `build/examples-check.mjs` and the `measure.mjs` of `19112026-DocsRedesign` (Node 26 locally), written on Sonnet 5.5.

## Size against `redesign` (`01bec16`)

Site script: 669848 to 669874 bytes (+26), gzip 198688 to 198678 (-10). Site CSS: 19909 to 20326 (+417), gzip 4932 to 5014 (+82). Library rows: not touched (`src/` of the library is unchanged).

## Decisions

- The list keeps the live frames in a grid, as `main` does. W09 draws thumbnail cards that link to a page of each example; that moves the stage out of the list and changes the behaviour that X01 keeps, so it is not done here. The owner may ask for the cards as a story of their own.
- The description, the 3.0.1 note, the guide link and the "runs on its own page" link share one block, `.demo-notes`, with a bronze-grey rule at its left (the `notes` of W09). The links take `--hot-text`.
- The tabs follow W09: a track of radius 12px, tabs of 9px, the selected tab raised on the panel colour. W09 also draws a back link with the group, notes beside the stage with "What to look at" and "Read more", and a Reset pill in the stage bar; none of them exists in the content of today, so they are not added.
- The stage joins the dark set (`:root, .code, .cast, .stage`), so its backdrop and text are the same in both themes (X03). Before, it took `--ink`, which changes with the theme. The twelve examples paint their own surfaces; only an example that leaves a part of its stage transparent sees the backdrop, and it now sees the dark one in both themes.
- `.section-lead` has `margin-top: -0.6rem` for the grid of the home page; inside a demo group it overlapped the heading of the group, so the lead there has its own margin.
- `.demo` keeps its padding of 1.1rem: with 1.2rem the stage was 3 px narrower and the dashed edge of the field book was sampled in a gap (2.01:1 in `measure.mjs`, a measuring artefact of the dash phase, not a change of the stage).

## Browser check (`build/examples-check.mjs`, exit 0)

Chromium, Firefox, WebKit; light and dark; 1280 and 360 px. The 12 stages are equal pixel for pixel in both themes (the corners and a 2 px margin are left out: they belong to the frame). A page waits 6.5 s, because the print of the darkroom develops by a timer. At 360 px no page and no frame scrolls sideways, and the second tab of the first frame is reached with focus, shows a solid focus ring and opens the source on Enter. Captures in `captures/us2.3`.

## Measuring of D68 (`measure.mjs`, which imports `states.mjs`)

Chromium, Firefox and WebKit, both themes, 1280 and 360 px, every state of every example, against the dev server of the final build: zero problem rows. One earlier run (Chromium, 360 px, `departures/loading`, two buttons with a track of 1:1) did not repeat and is taken as a flaky state of the demo, which this story does not touch.

## Review (`sdd-reviewer`, Opus 5.5)

Taken in: the examples and their frame are in the calm scan (M06); the tabs follow W09; a unit test for the code card with linked names in the source tab; the keyboard check presses Tab (Alt+Tab in WebKit); the atlas stage and the count of twelve stages are checked; the captures of the frame show the stage, then the source. Left to the owner: the thumbnail cards of the list and a page per example (W09), see the decisions.
