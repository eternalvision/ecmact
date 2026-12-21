# US1.2 record: the twelve control patterns (2026-12-20)

Model: Sonnet 5.5. Node 22.21.1. Branch `feature/248-control-patterns`. Scripts: `build/controls.mjs` (record
`controls.json`), `build/hostile.mjs` (`hostile.json`) and `build/contrast.mjs --target controls`
(`contrast-controls.json`), all three engines, darwin arm64. The page is made by `build/controlsPage.mjs` from the real
`controls.ts` and its real stylesheet. Captures: `captures/us1.2/` (360 pixels, clean and hostile, three engines).

## What was built

- `src/widgets/controls.ts`: the twelve patterns as functions that return an element (`segmented`, `tabs`, `stepper`,
  `switchControl`, `slider`, `codeCells`, `textField`, `searchField`, `picker`, `noticeList`, `prevNext`, `action`),
  `copyAction` for C16, `bindHotkey`, `hotkeyLabel` and `isApple` for the shortcut of C11, and `controlsCss`. Every name
  and every text comes from the caller and is set as text; the file holds no word of its own, so the word scan of
  US1.3 (S08) has nothing to read in it.
- `tests/widgets/controls.test.ts` (62 tests, 100% of `controls.ts`), `nativeControls` and `legacyNativeControls` in
  `tests/widgetGuards.ts`, the scan of C01 in `tests/content/widgets.test.ts`.

## Decisions taken inside the plan (report, reversible)

1. **The patterns are functions, not custom elements.** A widget imports the ones it needs and puts `controlsCss`
   after `widgetCss`. The plan names no element for them, and a shadow root of its own per control would split the
   focus and the ids that `aria-controls` and `aria-labelledby` need.
2. **The slider is a native range input that draws nothing (C06), by the owner's decision of 2026-12-21.** First it was
   `role="slider"` on a drawn element; the owner chose the spec's form instead. The input is transparent
   (`appearance: none`, a transparent track and a thumb of 28 by 44 pixels, which a drag needs), the track and the
   thumb are drawn beside it, the keys, the drag and the value come from the browser, and the focus mark is the rule's.
   The scan of C01 allows exactly one range input, in `/src/widgets/controls.ts` only (the closed list
   `emptyRangeFiles`), made with `class: 'c-range'` while the same source styles `.c-range` with `appearance: none`
   and a transparent background. A second range in that file, or one in any other file, is found; the tests plant both.
   The drawn thumb is placed with `inset-inline-start`, so it follows the native one on a right to left page.
3. **The copy line is a read-only `input`.** First it was a `code` element selected with a `Range`; the script showed
   that WebKit keeps no selection inside a shadow root (`rangeCount` 0 after `addRange`), so on Safari "select its text"
   did nothing. An `input` selected with `select()` works in all three engines and puts the focus on the line, so
   Control or Command and C then copy it. `copyAction` takes a `lineName`.
4. **An unavailable control keeps its text colour.** The first stylesheet dimmed it with `opacity: 0.5`;
   `contrast.mjs --target controls` found "Necessary" at 3.46:1. It is now a dashed border (a switch: a dashed, dimmed
   track) and the text stays at full contrast.
5. **The scan of C01 has a closed exception list,** `legacyNativeControls`, like `legacyBackdrop`: four files of
   today draw a control the browser draws (`select` in `fretMap.ts` and `printQuote.ts`, a checkbox in `nameBadge.ts`,
   range inputs in `proofClock.ts`). They leave with the flip of US6.2 and the list goes with them; a test fails when a
   file of the list stops drawing one. The scan holds for every other file and fails on a planted one.
6. **The code cells are one real `input`** (transparent, over the drawn cells). A paste and a typed code take the same
   path (`input` event), so a paste of "987 654 321" gives `987654`.

## AC

| AC    | Verified by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `controls.test.ts`: element, role, roving stop, keys and announced values of every row of section 7.4. The keys of the slider are the browser's own: happy-dom has none, so `controls.mjs` checks them in three engines.                                                                                                                                                                                                                                                                                                                              |
| AC-02 | `controls.mjs`: 50 to 52 checks per page in Chromium, Firefox and WebKit, 0 problems: the keys, a drag by mouse (also off the track), a real touch drag through the protocol in Chromium, a paste into the code cells (`insertText`, the same event as a paste), a refused and a missing clipboard, the scroll into view of a far control, 20 boxes at 44 by 44 with none overlapping, the options of the two lists as 44 pixel targets, the drawn thumb under the pointer on a left to right and on a right to left page at 240, 260 and 360 pixels. |
| AC-03 | the scan of C01 (`widgets.test.ts`), shown to fail on every planted type, element and attribute.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-04 | unit with a rejecting and a missing clipboard; `controls.mjs` in three engines: the line is selected, the hint says to copy by hand, the button keeps "Copy".                                                                                                                                                                                                                                                                                                                                                                                         |
| AC-05 | unit: `aria-disabled` at a limit, the locked switch (focusable, on, named "always on"), labels and errors set as text.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| AC-06 | `controls.mjs`: 22 controls show a mark of 3 pixels at 3:1 or more on the clean and on the hostile page; `hostile.mjs`: 22 targets keep box, font, colours and mark on a page with hostile CSS at 240, 260 and 360 pixels; `contrast.mjs --target controls`: 56 text and border measures, 0 under their limit, in all three engines.                                                                                                                                                                                                                  |
| AC-07 | **Accepted by the owner (2026-12-21): the accessibility tree stands as AC-07 for US1.2; the live speech pass (VoiceOver, NVDA, TalkBack, reading order) moves to US9.1.** Done by the tree in three engines (below).                                                                                                                                                                                                                                                                                                                                  |

## Not verified

- A touch drag by a real touch screen in Firefox and WebKit: Playwright has no touch drag there, so only Chromium is
  checked with a real touch through the protocol. The drag of the slider is the browser's own in all three engines.
- A paste by the clipboard of the system: the script uses `insertText`, which raises the same `input` event.
- A touch on a native range in iOS Safari (not run, no device): as far as is known it starts a drag only on the thumb
  and does not jump to a tap on the track, and the thumb is 28 by 44 pixels, so a touch that starts elsewhere may do
  nothing, against "a drag anywhere" of C06. To check on a device in the before-after story; if it holds, a touch
  `pointerdown` that sets the value from its position can be added beside the native input.

## AC-07: the screen reader pass

**No real screen reader was used.** The owner left the pass to the session ("можешь и сам"). VoiceOver was not driven:
turning it on changes a system setting of the owner's Mac and speaks aloud, and the tool that controls Safari is
read-only, so there was no way to do it within the session's permissions. What was done is the part a script can do
honestly: `build/a11y.mjs` reads the accessibility tree that each browser builds for a screen reader (Playwright
`ariaSnapshot`: role, name, state, value and live text of each node, through the shadow root) in Chromium, Firefox
and WebKit, walks every pattern by keyboard and takes the tree again after each step. Each step names the lines that
must be in the tree and the lines that must not. Record: `measure/a11y.json` (the trees of every step, in three
engines). Result: 0 problems in all three engines.

| Pattern                   | Checked in the tree (all three engines)                                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Segmented choice          | `radiogroup "Billing"`, `radio "Monthly" [checked]`; ArrowRight moves the checked state to "Yearly"                                                                                        |
| Tabs                      | `tablist "Package manager"`, `tab "npm" [selected]`, `tabpanel "npm"`; ArrowRight selects "pnpm" and the panel follows                                                                     |
| Stepper                   | `group "Servings"`, two named buttons, the value in a `status` ("2 servings" to "4 servings"); at the limit `[disabled]`                                                                   |
| Switch                    | `switch "Analytics"` then `[checked]` on Space; `switch "Necessary, always on" [checked]`, Space does not change it                                                                        |
| Slider                    | `slider "Divider"` (native range); the value, the limits and `aria-valuetext` (read from the DOM, the snapshot prints only the value) 50 to 55, "Before 50 percent" to "Before 55 percent" |
| Code cells                | one `textbox "Code"` holding "123"; the drawn cells are not in the tree                                                                                                                    |
| Text field                | `textbox "Your email"`; after a refusal `[invalid]` and the error text, which is a live alert (see below)                                                                                  |
| Search field with results | `combobox "Search the docs"`, `[expanded]` on ArrowDown, `listbox "Results"` with options, status "3 found", Escape closes                                                                 |
| Picker                    | `button "Search in: Everywhere"`, `[expanded]` and a `listbox` when open, Enter gives `button "Search in: Guides"`                                                                         |
| Notice list               | `log "Notifications"`, `button "Dismiss Saved"`, the dismissed one leaves the tree                                                                                                         |
| Previous and next         | two named buttons; the `status` is empty at rest and says "Photo 2 of 3" after Next                                                                                                        |
| Action                    | `button "Join"`, `link "Docs"`                                                                                                                                                             |
| Copy                      | `textbox "Command"` holding the text, `button "Copy"`; the status says "Copy it by hand" (Chromium)                                                                                        |

Found and fixed: the error text of the text field was not a live region. `aria-describedby` is read when the field is
focused, so a refusal on Enter, with the focus staying in the field, was not announced by itself. The error is now
`role="alert"` (the element is always there, empty, so a change is announced); the test checks it.

Not covered by this pass, and so not verified: the actual speech of a screen reader (VoiceOver, NVDA, TalkBack), the
order and wording it builds from these nodes, and the behaviour of virtual cursors. In Firefox and WebKit the
clipboard write succeeds in the harness, so "Copy it by hand" was seen in the tree in Chromium only; the
refused and missing clipboards are covered in the three engines by `controls.mjs`.

## Review (sdd-reviewer, Opus 5.5)

Fixed: a complete code is reported once and a paste replaces what is typed; the search list closes on blur, a stale
active result is dropped, the active result scrolls into view, "0 found" is said, Enter of an IME composition is
ignored (search and text field); the drag fixes made to the first slider are gone with it (the native range does its own drag); a dismissed notice hands the focus to a neighbour or to the region; the shortcut compares the typed letter and falls back to `event.code` when the key is not a Latin letter
(Cyrillic and Dvorak layouts); the copy state goes back after three seconds; `type: 'search'` is dropped from the text field; the C01 scan
also finds `setAttribute('type', …)`, template literals, unquoted types, `createElement('select')` and `search`; the
scripts now assert the options as 44 pixel targets, the focus after the shortcut and more lines of the trees.

From the second review (the slider): the drawn thumb follows the native one on a right to left page (checked by a
script in three engines); the scan exception is tied to one file, one element and one class; the notice region has
the focus mark of the rule; the words and the thumb of the slider use the value the input takes (on a step, between
the limits).

Decided by the owner (2026-12-21): AC-07 stands on the accessibility tree and the speech pass goes to US9.1; the
slider follows C06 (a native range input that draws nothing), and the pattern, its tests and the scripts were changed
to that. Keys, a mouse drag (also off the track), a real touch drag in Chromium and the tree were checked again in
the three engines.

Not fixed, small: the press-outside listener of the picker stays on `document` if the picker is removed while open
(the widget API has no unmount hook here).
