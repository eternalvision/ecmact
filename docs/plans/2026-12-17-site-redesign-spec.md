# ECMact site redesign: Foundry

Version 1.0 · F1 · draft for comments · 17 December 2026 · written on Fable 5.2

Assignment: the owner's messages of 16 and 17 December 2026, recorded as D102 in the [decision log](../decisions.md). Tracker: no milestone and no issue yet; they are proposed in F3. Materials: the concept sheet [concepts.html](../sessions/17122026-SiteRedesign/concepts.html), concept A "Foundry" (open it with `#a`). Reference only: the branch `origin/design/session-2026-12-09`, commit `8837c13`.

This text stays a draft until the owner writes "approved". Section 9 holds the questions that are the owner's.

## 1. Purpose

The site of ECMact is black and white today (D35, D61). The owner wants it rebuilt from scratch as a bronze site with real motion on the home page: a visitor should see on the first screen that the library is alive and cared for, in the class of the sites the owner named (resend.com, vercel.com, vite.dev, ui.shadcn.com, elysiajs.com, longriver.cz, nuxt.com and above all nestjs.com), and should still read the guides in a calm page.

The redesign changes the look and the home page. It does not change what the guides say, which examples and widgets exist, any address, or the library.

## 2. Evidence and decisions

### 2.1 Checked in the repository

Checked at `f85bba5` (branch `docs/site-redesign-concepts`, one commit on `main` `b29b37b`) on 17 December 2026.

- The site declares `Geist` and `IBM Plex Mono` first in its font stacks and loads no font file: `site.css` has no `@font-face` and `index.html` has no font link. [Site styles](../../packages/site/src/styles/site.css)
- The tokens are grayscale in both themes and a test demands it (`tests/app/theme.test.ts`, "keeps the interface and the code in grayscale"). The same test holds `--text` and `--muted` on three surfaces, `--on-primary` on `--primary` and on `--primary-hover`, and every `--tok-*` on `--code-bg` to 4.5:1.
- The theme has three modes (system, light, dark) in a store kept under `ecmact-site-theme`; the header has a button that cycles them. The stylesheet is light by default and dark under `prefers-color-scheme: dark`. [Theme](../../packages/site/src/app/theme.ts) · [Toggle](../../packages/site/src/ui/themeToggle.ts)
- The routes are `/`, `/examples`, the branch `/examples/atlas`, `/widgets`, `/docs` (redirect to the first guide), `/docs/:slug` and a not-found view. The header links Docs, Examples, Widgets, Starter, GitHub, npm, then the language and the theme controls. [Routes](../../packages/site/src/app/router.ts) · [Header](../../packages/site/src/ui/header.ts)
- The home page has eleven blocks: hero with the estimate example, the three-step flow, the starter strip, four badges loaded from `img.shields.io`, facts, the feature grid, two live examples (`exposure`, `typecase`), embedding, the whole-app code, use cases and the closing call. [Home](../../packages/site/src/pages/home.ts)
- The guides lay out as `160px | text | 128px` (D44). The table of contents has no mark for the section in view. [Docs page](../../packages/site/src/pages/docs.ts) · [Toc](../../packages/site/src/ui/toc.ts)
- The gallery has twelve examples and eight widgets in four host pages; no example file reads a token of the site, and the two widgets that use a `--muted` define it themselves. Twelve English guide files, and their twelve Russian pairs, link to `/examples` (fourteen links in English).
- Every `src/**/x.ts` of the site needs `tests/**/x.test.ts` and the site's coverage is 100% (`scripts/check-tests.ts`, `vite.config.ts`). The site's tests run in happy-dom only; the three engines run the library.
- The brand geometry is one file, and `npm run brand:images` renders the lockup in one gray `#767676` (D37), the mark and the favicons in ink `#141414`, and the starter's favicon. The README shows `public/ecmact-logo.png`. [Brand](../../packages/site/src/lib/brand.ts) · [Script](../../scripts/brand-images.mjs)
- The starter on `main` is the first screen of D74 with ink-and-paper tokens. The unmerged branch `origin/feature/172-app-starter` (three commits, D99 and D100 only there) replaces it with a router app: `src/pages/`, `src/app.css`, no `components/logo.ts`, and it changes `tests/lib/brand.test.ts`.
- `create-ecmact` asks for the project name when the command has none (`packages/create-ecmact/src/index.ts:45`).
- A build output of the site from 16 December 2026 lies in `packages/site/dist` (not tied to a commit, so indicative only): JavaScript 664.8 kB, 197.0 kB gzip; CSS 16.9 kB, 4.3 kB gzip; the widget bundle 72.2 kB, 23.9 kB gzip.

Checked outside the repository on 17 December 2026: Geist is under the SIL Open Font License 1.1 with no reserved font name (`OFL.txt` of `vercel/geist-font`); Google Fonts serves Geist as one variable file per subset (weights 400 to 700) and Geist Mono at 400 and 500, each with `latin` and `cyrillic` subsets; GitHub Markdown supports the `picture` element.

Computed in this session with the WCAG formula from the hex values of the concept sheet (not measured in a browser):

| Pair of the concept                                          | Ratio       | Against the rule                       |
| ------------------------------------------------------------ | ----------- | -------------------------------------- |
| Dark: text, muted, bronze, hot bronze, patina on the page    | 15.9 to 6.2 | pass                                   |
| Dark and light: comment token `#7d7264` on the code card     | 3.99, 3.85  | fails 4.5:1                            |
| Light: patina `#3f7a6e` on the page, and on its callout tint | 4.41, 3.91  | fails 4.5:1                            |
| Light: hot bronze `#b8773a` as text on the page              | 3.25        | fails 4.5:1 (passes 3:1 for the focus) |
| Light: `#fff8ef` on the hover of the solid pill `#b8773a`    | 3.47        | fails 4.5:1                            |
| Light: text, muted and bronze on the page and on the panels  | 15.8 to 5.2 | pass                                   |

### 2.2 The reference branch of 9 December

`8837c13` changes 107 files: one dark bronze palette (`--primary: #a98f6c`, no light theme, the theme toggle deleted), a 78rem wrapper, linked API names in code blocks (`ui/codeBlock.ts`), icons beside the labels of the chrome, the starter in a `dialog` with an `iframe` and a route `/starter-preview`, fourteen showcase widgets by its handoff (`widgets/showcase.ts`, 908 lines), which read other origins (the Coinbase Exchange API, the public Bluesky API, a Spotify player served from `spotify-widget.eternalvision.cc`, a sample video from `mdn.mozilla.net`), `/examples/*` redirected to `/widgets`, and restyled examples, widgets and hosts. Its own handoff says the three engines did not start, so its gate is not verified. What is taken from it is question Q1.

### 2.3 Decided by the owner

| Decision (D102)                                                                                                                                                    | Alternatives considered                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 16 December: of the 9 December branch the look of the site matters, not its code changes.                                                                          | Merge the branch. Rebase it on `main`.                                                                                          |
| 17 December: the site is redesigned from scratch on a new branch from fresh `main`; the 9 December design is a reference.                                          | Continue the 9 December branch. Recolour the current stylesheet.                                                                |
| The brand colour is the bronze of 9 December in a new treatment with a glow; patina green is the second colour.                                                    | Stay monochrome (D35, D61).                                                                                                     |
| Dark and light themes by the system, with a toggle in the header.                                                                                                  | Dark only, as the 9 December branch.                                                                                            |
| Motion on the home page is at the maximum: animated molten background, text revealed by scrolling, a 3D fan of widgets, scroll storytelling. The guides stay calm. | Calm motion everywhere. Motion in the guides too.                                                                               |
| Real fonts, self-hosted as woff2.                                                                                                                                  | The system stack of today. A font service (the concept sheet uses one for preview only).                                        |
| Scope: the site shell (header, home, guides, footer), the examples and widgets galleries, the look of the `create-ecmact` starter, the README and the logo.        | The site alone.                                                                                                                 |
| Concept A "Foundry" is chosen from the three of the concept sheet. By the standing rule "the prototype is binding" it binds composition, type and copy.            | B "Circuit" (an isometric DOM tree with pulses, Bricolage Grotesque). C "Showcase" (a widget on a host page, Instrument Serif). |

### 2.4 Earlier decisions this redesign supersedes

| Decision                           | What ends                                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| D35                                | The monochrome identity, interface and code, and the light-first composition.                                                                   |
| D37                                | The one-gray lockup and the ink mark and favicon. The single source `brand.ts` and `npm run brand:images` stay.                                 |
| D42, D86 (7)                       | The home page composition and its copy (H1, lead, flow, strip, badges). The estimate example, its `main.ts` text and its equivalence test stay. |
| D44, D44a                          | The sizes: 160px and 128px columns, the 31/20/17px headings, the 780/520/960px steps. The keyboard path and the focus rules of D44 stay (G05).  |
| D61 and Q4 of addendum 1.3         | The grayscale frame around examples and hosts.                                                                                                  |
| D74 (1), (3), (4)                  | The ink-and-paper tokens of the starter, its first screen as drawn then, the fallback colours of `<price-widget>`. The rest of D74 stays.       |
| Section 6 of the 1.2 specification | "Use grayscale type, surfaces and syntax highlighting."                                                                                         |

### 2.5 Decisions that still hold

- D60, D62, D63 and R13: every example and widget differs in shape, palette, type, surface, control and motion; they use system fonts, no network font.
- D43 and D75: the heading ids of every guide are frozen; a heading changes only with an alias.
- D84 and D86: the voice of the guides and the parity of English and Russian (same blocks, facts, code spans and links; sentences written for each language). The guards of `tests/content/translation.ts` stay.
- D49 and R12: English by default; the language control and `?lang=`.
- D56, D57, AC-15: no example and no widget asks another origin; `atlas` is a branch of the site's routes.
- D69 to D73: the eight widgets, their attributes, events, custom properties and the four hosts.
- R02, R06, R07, R08 of the 1.2 specification: old addresses, source parity, keyboard and mobile reading, the repository contracts.
- The project rules: 100% coverage in the library and the site, no runtime dependency in the library, the 3.x API untouched, a measured number comes from `npm run size` or `npm run bench` and says where it was measured, a tag only on the owner's word.

## 3. Terms

The **cast panel** is the dark rounded panel of the home hero with the moving bronze light in it. The **hot spot** is the lightest part of that light, which follows the pointer. The **word reveal** is the sentence whose words light up as the page scrolls. The **fan** is the row of five widget cards that opens like a hand of cards. A **code card** is the framed block of code with its file name and copy button. **Patina** is the green second colour. The **chrome** is everything of the site around the content: header, footer, sidebar, frames. A **stage** is the area in which an example runs, with its own look (addendum 1.3). **Calm** means: no animation that starts without an action of the visitor, and no change driven by scrolling.

## 4. Scope

In scope:

- The tokens, both themes, the self-hosted fonts.
- The header, the footer, the not-found page, the home page, the page of a guide.
- The frame of the examples gallery and of the widget gallery (the page around the examples and the hosts).
- The look of the three variants of the starter (app, app with Tailwind, widget).
- The README image and badge, the mark, the favicons and the social image.
- Site-only motion code and its tests.

Out of scope:

- The library `src/`: no change, no new dependency, no size change.
- The text of the nineteen guides in either language, their headings and ids.
- The set, the behaviour, the API and the own styles of the twelve examples and eight widgets (question Q2 may widen this).
- New routes, removed routes, redirects.
- The remaining stories of 3.2 (#172 to #175), the PDF widgets, the analytics counter.
- Publishing: the restyled starter reaches `npm create ecmact` only with a `create-ecmact-v*` tag, and the README reaches npm only with a release. Both stay the owner's decisions.

## 5. Requirements

Every row can be checked. "Capture" means a browser capture made by a script of the session folder in Chromium, Firefox and WebKit at 1280 px and 360 px, in both themes and both languages, as the earlier redesign did (`docs/sessions/19112026-DocsRedesign/build/`). "Unit" means a test of the site in happy-dom. The letter W is kept for wireframes, so the widget gallery has the letter V.

### T. Tokens and themes

| Id  | Requirement                                                                                                                                                                                                       | How to verify                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| T01 | The stylesheet declares the tokens of section 7.1 once per theme, with the same names in both. The chrome uses colours only through tokens; the fixed colours of the cast panel and the code card are tokens too. | Unit: a scan of `site.css` finds no hex colour outside the token blocks.                                      |
| T02 | With no choice stored, the site is dark when the system prefers dark and light otherwise, and follows a change of the system while open.                                                                          | Unit on the stylesheet rules. Capture with emulated `prefers-color-scheme`.                                   |
| T03 | The header has a theme control on every page with three states (system, light, dark). The choice survives a reload. Its accessible name says what it changes and the current state.                               | Unit (`theme.test.ts`, `themeToggle.test.ts`).                                                                |
| T04 | Error and edge: with a storage that throws the site follows the system and the control still works for the visit. An unknown stored value counts as "system".                                                     | Unit with a storage that throws and with a bad value.                                                         |
| T05 | A stored choice is applied before the first paint: a visitor who chose light on a dark system never sees a dark frame.                                                                                            | Browser script: first frame after navigation with a stored choice. Unit: `index.html` holds the early script. |
| T06 | `theme-color` and `color-scheme` follow the theme in use.                                                                                                                                                         | Unit on `index.html` and the stylesheet.                                                                      |

### F. Fonts

| Id  | Requirement                                                                                                                                                                              | How to verify                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| F01 | The site serves Geist (variable, 400 to 700) and Geist Mono (400 and 500) as woff2 from its own origin, with `latin` and `cyrillic` subsets. `IBM Plex Mono` leaves the stacks.          | Unit: `@font-face` rules with local addresses and `unicode-range`. Built site: the files answer under the base path. |
| F02 | No page of the site asks another origin for a font or a stylesheet.                                                                                                                      | Unit scan of `index.html` and `site.css`. Browser script with other origins refused: the fonts load.                 |
| F03 | Russian text is drawn in Geist, not in a fallback.                                                                                                                                       | Browser script: `document.fonts.check` for a Cyrillic string after load, in the three engines.                       |
| F04 | The licence file `OFL.txt` is deployed beside the font files, and the README or `CONTRIBUTING.md` names the fonts and the licence.                                                       | Built site: the file answers. Review.                                                                                |
| F05 | Error and edge: while a font loads or when it fails, text is readable in the fallback stack (`font-display: swap`) and the layout shift of the home page stays inside the budget of P03. | Browser script with the font requests blocked and delayed.                                                           |
| F06 | An English visitor downloads no Cyrillic file on a page without Cyrillic text.                                                                                                           | Browser script: the request list of the English home page.                                                           |

### C. Chrome: header, footer, controls

| Id  | Requirement                                                                                                                                                                                                    | How to verify                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| C01 | The header is the rounded bar of W01 on every page: the mark and the wordmark, the links (Q9), the language control and the theme control. On the home page it sits inside the cast panel.                     | Unit (`header.test.ts`). Capture against W01, W07.    |
| C02 | Below 860 px the links open from a menu button (`aria-expanded`, `aria-controls`); every link and both controls stay reachable by keyboard and touch.                                                          | Unit. Capture at 360 px with the menu open.           |
| C03 | Buttons are pills: a solid bronze one for the main action of a view, ghost ones for the others (W05). The install line has a copy button that reports success and failure in text and to assistive technology. | Unit (`copyButton.test.ts`). Capture.                 |
| C04 | The footer keeps its four groups and every link it has today, in the new tokens (W08).                                                                                                                         | Unit (`footer.test.ts` keeps its link list). Capture. |
| C05 | The not-found page keeps its text and two links in the new tokens. Error and edge: an unknown address under `/docs/` and under the base path shows it.                                                         | Unit (`notFound.test.ts`, `router.test.ts`).          |

### H. Home page

| Id  | Requirement                                                                                                                                                                                                                                                 | How to verify                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| H01 | The first screen is the cast panel of W01: header, H1, lead, the solid "Get started" pill to `/docs/getting-started`, the install line, and the tilted code card.                                                                                           | Capture against W01 side by side.                                                     |
| H02 | The English copy is the prototype's: the strings of section 7.4. The install line shows and copies `npm create ecmact@latest`.                                                                                                                              | Unit (`home.test.ts`, `messages.test.ts`).                                            |
| H03 | The code card shows the source of `demos/estimate.ts` under the name `main.ts` and runs it inside the card: "Add an hour" changes the output. The result is labelled as sample data.                                                                        | The existing equivalence test of `estimate.test.ts` stays green. Unit for the label.  |
| H04 | The word reveal of W02 shows the sentence of section 7.4. Words light up in reading order as the paragraph moves up the window, and the marked words turn hot bronze. Once the paragraph is in the upper 60% of the window every word is lit.               | Unit on the progress function. Browser script at three scroll positions.              |
| H05 | The fan of W03 has the heading and the line of section 7.4 and five cards (`moon-dial`, `print-quote`, `feed-lamp`, `row-counter`, `clue-box`). It opens from a stack to the fan with the scroll. Each card names its widget and leads to `/widgets#<tag>`. | Unit for the cards and links. Browser script for the two end states.                  |
| H06 | A card shows only what the real widget can show: text on it is produced by the widget's defaults or is marked as sample.                                                                                                                                    | Review against `content/widgets.ts`. Unit.                                            |
| H07 | The blocks below the fan are the list decided in Q8, each restyled and drawn in the second sheet (Q13).                                                                                                                                                     | Capture against the second sheet.                                                     |
| H08 | Every string of the home page exists in Russian, written from the meaning (D84) with the glossary of `CONTRIBUTING.md`. The marked words of the reveal are chosen per language.                                                                             | Unit (`home.test.ts` in Russian; the message keys match). Review by a Russian reader. |
| H09 | Error and edge: at 360 px the page does not scroll sideways, the install line is visible and copyable, and the code card is flat (no tilt) with its long lines scrolling inside it.                                                                         | Browser script: `scrollWidth` equals `clientWidth` at 360 and 375 px. Capture.        |
| H10 | The page has one `h1`, and its sections are headed in order.                                                                                                                                                                                                | Unit on the heading outline.                                                          |

### G. Guides

| Id  | Requirement                                                                                                                                                                                                                                                                   | How to verify                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G01 | From 1100 px up the page of a guide has three columns: topics 15rem, text up to 43rem, sections 13rem, with a 40px gap (W04).                                                                                                                                                 | Unit on the stylesheet rule. Capture at 1280 px.                                                                                                       |
| G02 | The current topic has the bronze mark of W04 (a tint and a 2px bar) and `aria-current="page"`.                                                                                                                                                                                | Unit (`sidebar.test.ts`). Capture.                                                                                                                     |
| G03 | The list of sections marks the section in view with the bronze line of W04 and updates as the page scrolls. With reduced motion it still updates (it is information, not decoration).                                                                                         | Unit with a replaced observer (`toc.test.ts`).                                                                                                         |
| G04 | The title is 2.4rem, the lead 1.15rem in the muted colour, a section heading 1.35rem, the text 16px with a line height of 1.6, inline code a chip on the second panel colour.                                                                                                 | Capture against W04.                                                                                                                                   |
| G05 | Below 1100 px the list of sections, and below 860 px the topics, do not vanish: the sections move to a disclosure above or under the article and the topics fold into the closed `details` of D44. The skip links, the focus move and the table region of D44 work unchanged. | `docs.test.ts`, `sidebar.test.ts` and `skipLinks.test.ts` keep every assertion about focus, skip links and the disclosure. Capture at 1000 and 360 px. |
| G06 | A code card (W05) has its file name, a copy button and the token colours of section 7.1; a long line scrolls inside the card and the `pre` takes the focus.                                                                                                                   | Unit (`codeBlock.test.ts`). Capture.                                                                                                                   |
| G07 | In a TypeScript block the name of a documented export is a link to its guide or section, marked with a dotted underline. Copy returns the original source, with no link text added.                                                                                           | Unit: links for the names of `content/api.ts`; the copied text equals the source.                                                                      |
| G08 | Error and edge: a name inside a string or a comment is not linked, a name with no guide is plain text, and every link target exists (a heading or alias of that guide).                                                                                                       | Unit, with the fragment check of `tests/content/validate.ts`.                                                                                          |
| G09 | Callouts are panels in patina for `note` and `tip` and in bronze for `warning`; tables, the pager and the edit link use the tokens.                                                                                                                                           | Capture. The contrast rows of A01.                                                                                                                     |
| G10 | The content of the guides does not change: the files under `content/docs/` differ from `main` in nothing.                                                                                                                                                                     | `git diff --stat main -- packages/site/src/content/docs` is empty; `docAnchors` and the translation guards stay green.                                 |

### X. Examples gallery

| Id  | Requirement                                                                                                                                    | How to verify                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| X01 | `/examples` and `/examples/atlas` keep the twelve examples, their ids, groups, file tabs, guide links and behaviour.                           | The registry and example tests stay green without a change.                   |
| X02 | The frame of an example (title, tabs, notes, stage bar) takes the new tokens and the pill and card shapes (W09).                               | Capture against the second sheet.                                             |
| X03 | A stage looks the same in the light and the dark theme of the site: the frame gives it no colour, font or filter.                              | Browser script: the pixels of each stage are equal in both themes.            |
| X04 | The source tab uses the code card with linked names (G06, G07).                                                                                | Unit (`demoFrame.test.ts`).                                                   |
| X05 | Error and edge: at 360 px every example works by keyboard and no frame scrolls the page sideways; the measuring of D68 reports no problem row. | The scripts `measure.mjs` and `states.mjs` of the earlier session, run again. |

### V. Widget gallery

| Id  | Requirement                                                                                                                                       | How to verify                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| V01 | `/widgets` keeps the eight widgets, the four host pages in frames, the embed snippet, the reference tables and the anchors of the former tags.    | The page and content tests of the widgets keep every assertion about widgets, hosts, tables and anchors. |
| V02 | The page around the hosts (headings, the "open" pill, the frame edge, the tables) takes the new tokens (W10).                                     | Capture against the second sheet.                                                                        |
| V03 | The host pages and the widget sources do not change, unless Q2 decides otherwise.                                                                 | `git diff --stat main -- packages/site/public/hosts packages/site/src/widgets` is empty.                 |
| V04 | Error and edge: an address with a hash (`/widgets#price-calculator`) still lands on its section and stays there while the frames grow (D71, D72). | The `holdHash` tests. Browser script `gallery.mjs` run again.                                            |
| V05 | The widget bundle is not larger than on `main`.                                                                                                   | `npm run size`, the row of the gallery, with its context.                                                |

### S. Starter

| Id  | Requirement                                                                                                                                                                               | How to verify                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| S01 | The app template (plain and Tailwind) and the widget template's dev page use the bronze tokens of the site by the same names, dark and light by the system, with no toggle (W11).         | Scaffold the three variants; capture at 1280 and 360 px in both schemes.               |
| S02 | A generated project asks no other origin for anything, and ships no font file unless Q5 decides so.                                                                                       | Browser script with other origins refused. Scan of the template.                       |
| S03 | Each variant passes its own `npm run check` and `npm run build`; the scaffolder tests and the template READMEs describe the files generated.                                              | `npm run build:all && npm run test:template`, the gate.                                |
| S04 | The starter's favicon is the new mark, rendered by `npm run brand:images`; a second run changes no file.                                                                                  | The byte-for-byte test of `brand.test.ts`.                                             |
| S05 | Error and edge: text keeps 4.5:1 and the focus is visible in both schemes; `<price-widget>` keeps its name, attributes, event and six custom properties; the four Pages addresses answer. | Measuring script `starter.mjs` run again. Template tests. The Pages steps run locally. |
| S06 | The restyle is made on the starter that `main` has when the story starts (Q5).                                                                                                            | The plan names the commit.                                                             |

### R. README and logo

| Id  | Requirement                                                                                                                                                                   | How to verify                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| R01 | The mark and the wordmark are drawn from `brand.ts` in the colours decided in Q10; the header, the favicons, the README image and the social image come from that one source. | `brand.test.ts`. `npm run brand:images` twice: the second run changes nothing. |
| R02 | Every public image address that the README files, npm and the site use today keeps serving an image.                                                                          | The address list of `brand.test.ts` stays.                                     |
| R03 | The README image is readable on the light and the dark background of GitHub and on npm's white.                                                                               | Rendered README in both GitHub themes; contrast computed for each colour.      |
| R04 | The README keeps its structure and its 55 anchors (D76); only the image, the colour of the website badge and the sentences that describe the look change.                     | `readmeAnchors` test.                                                          |
| R05 | Error and edge: the mark is recognisable at 16 px, and the favicon is visible on a light and a dark browser tab.                                                              | Capture of the 16 px rendering on both backgrounds.                            |

### M. Motion

| Id  | Requirement                                                                                                                                                                                           | How to verify                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| M01 | In the cast panel soft bronze lights drift slowly and without end; a grain lies over them.                                                                                                            | Capture of two frames some seconds apart: they differ.                                  |
| M02 | The hot spot follows the pointer inside the panel with a short delay. On a device without a fine pointer it stays in place.                                                                           | Unit on the pointer handler. Browser script with a touch profile.                       |
| M03 | The word reveal and the fan are driven by the scroll position, forward and back, by the same progress rule (section 7.5).                                                                             | Unit on the rule. Browser script.                                                       |
| M04 | With `prefers-reduced-motion: reduce` nothing drifts, the hot spot is fixed, every word is lit, the fan is open, no scrolling is smooth, and no information is lost.                                  | Unit with the preference set. Browser script: no running animation (as `hosts.mjs`).    |
| M05 | The ambient animation stops while the panel is outside the window or the tab is hidden.                                                                                                               | Unit with a replaced observer. Browser script: `getAnimations()` after scrolling away.  |
| M06 | The pages of the guides, the examples, the widgets and the not-found page are calm: besides the examples' and widgets' own motion they have only transitions of at most 200 ms that answer an action. | Unit scan: no `animation` and no scroll listener in those views, the mark of G03 aside. |
| M07 | The motion code lives in the site, is built as decided in Q3, has tests at 100% coverage and adds nothing to the library.                                                                             | The gate. `npm run size` rows equal to `main`.                                          |
| M08 | Error and edge: where a feature the motion uses is missing (an observer, a CSS feature inside `@supports`), the page shows the final state of M04 and throws nothing.                                 | Unit with the feature removed (`vi.stubGlobal`).                                        |

### A. Accessibility

| Id  | Requirement                                                                                                                                                                                                 | How to verify                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A01 | In both themes text has at least 4.5:1 against what is behind it, large text included (D64), and the pairs of section 7.1 are held by a test. This includes text on the cast panel over its lightest light. | Unit on the tokens. Measuring script on the rendered pages (`measure.mjs`). |
| A02 | Every control has a visible focus mark of at least 3:1 against the colours beside it, on the page, on a panel, on the cast panel and on a code card, and the edge of every field and switch has 3:1.        | Measuring script, as D68 (5).                                               |
| A03 | Everything works by keyboard in a sensible order; a pointer effect is never the only way to anything. Targets are at least 24 px.                                                                           | Browser script with real keys. Measuring script.                            |
| A04 | The lights, the grain and the drawings of the fan cards are hidden from assistive technology; the word reveal is read as one sentence whatever is lit.                                                      | Unit on the tree (`aria-hidden`, one paragraph).                            |
| A05 | No page scrolls sideways at 360 px in either language, and the reading order is usable at 200% zoom.                                                                                                        | Browser script on every route. Review at 200%.                              |
| A06 | Error and edge: nothing flashes more than three times a second, and no content depends on colour alone (a mark has a shape or a text as well).                                                              | Review of the keyframes. Capture in grayscale.                              |

### P. Performance and size

| Id  | Requirement                                                                                                                                                                                       | How to verify                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| P01 | The JavaScript, the CSS and the fonts of the home page stay inside the limits fixed by Q4. The baseline is measured on `main` at the start of the work and recorded with its context.             | A session script that builds the site and reports raw and gzip sizes. Numbers: to measure.              |
| P02 | A scroll or pointer handler reads layout at most once per frame and writes only custom properties or classes; the animations change only `transform`, `opacity` and colours of composited layers. | Review. Unit: the handler schedules one frame per burst of events.                                      |
| P03 | Scrolling the home page keeps the target of 60 frames a second on the reference machine, with no task over 50 ms, and the layout shift of the first load stays under the limit of Q4.             | A Chromium trace from a session script at 1280 px and at 360 px with a slowed CPU. Numbers: to measure. |
| P04 | The home page loads neither the widget bundle nor a host frame, unless Q7 decides that the fan runs real widgets.                                                                                 | Browser script: the request list of the home page.                                                      |
| P05 | The library and the widget bundle do not grow, and no dependency is added to the library. A new development dependency of the site needs the owner's yes (Q3, Q12).                               | `npm run size` against `main`. `git diff main -- package.json`.                                         |
| P06 | Error and edge: on a slow connection (the fonts and the images delayed) the first screen shows its text and its main action before the fonts arrive.                                              | Browser script with throttling.                                                                         |

## 6. Wireframes

The drawn ones are parts of [concepts.html](../sessions/17122026-SiteRedesign/concepts.html), concept A. The sheet is a sketch: the points of section 8 where it breaks a rule are corrected by the requirements, not copied.

| Id  | Screen                                             | Where                                                                                                             |
| --- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| W01 | Home, first screen: cast panel, header, copy, card | `#a`, `.a-cast` (with `.a-nav`, `.a-copy`, `.a-float`)                                                            |
| W02 | Home, word reveal                                  | `#a-words`                                                                                                        |
| W03 | Home, widget fan                                   | `#a-fan`                                                                                                          |
| W04 | Guide page: topics, article, sections, callout     | the template `#docs-tpl` as shown under concept A                                                                 |
| W05 | Shared controls: pills, install line, code card    | `.pill`, `.install`, `.code-card`                                                                                 |
| W06 | The two themes                                     | the theme switch of the sheet bar                                                                                 |
| W07 | Header outside the home page                       | not drawn                                                                                                         |
| W08 | Footer                                             | not drawn                                                                                                         |
| W09 | Examples gallery and the frame of an example       | not drawn                                                                                                         |
| W10 | Widget gallery page                                | not drawn                                                                                                         |
| W11 | Starter (app after #172, and the widget dev page)  | not drawn                                                                                                         |
| W12 | Mark, lockup, README head, favicon, social image   | not drawn (the sheet has a stand-in: a square with `[E` and the name set in Geist)                                |
| W13 | Home at 360 px, and the home blocks below the fan  | not drawn; the session that drew the sheet reports a sideways overflow at 375 px in concept A (not measured here) |

W07 to W13 are question Q13.

## 7. Data and interfaces

### 7.1 Tokens

The values are the concept's. A value marked "proposed" replaces one that fails section 2.1; it is computed, not yet seen in a browser. The names are the concept's; whether the site keeps its present names (`--bg`, `--surface`, `--primary`) with these values is a detail of the plan, as long as the starter and the site share them (S01).

| Token           | Dark                                                                                    | Light                                  | Use                                                        |
| --------------- | --------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------- |
| `--ink`         | `#0d0b09`                                                                               | `#f3f1ee`                              | page background                                            |
| `--panel`       | `#18140f`                                                                               | `#ffffff`                              | cards, header bar                                          |
| `--panel-2`     | `#211b15`                                                                               | `#ebe7e1`                              | inline code, small controls                                |
| `--line`        | `#2e261d`                                                                               | `#d9d2c7`                              | decorative borders (1.3:1, never the only edge of a field) |
| `--text`        | `#efe6d8`                                                                               | `#1c1712`                              | text                                                       |
| `--muted`       | `#a89c8c`                                                                               | `#62584c`                              | secondary text                                             |
| `--bronze`      | `#c08a4e`                                                                               | `#8a5a24`                              | accent, solid pill, active marks, links                    |
| `--bronze-hot`  | `#f2b66b`                                                                               | `#b8773a`                              | glow, focus ring, hot words in dark; never text in light   |
| `--bronze-deep` | `#6b4422`                                                                               | `#e2c9a6`                              | deep tint                                                  |
| `--patina`      | `#5f9c8f`                                                                               | `#326a60` proposed (concept `#3f7a6e`) | callouts, second accent                                    |
| `--on-bronze`   | `#1a120a`                                                                               | `#fff8ef`                              | text on the solid pill                                     |
| pill hover      | `#f2b66b`                                                                               | `#74491a` proposed (concept `#b8773a`) | background of the solid pill under the pointer             |
| `--code`        | `#15110d`                                                                               | `#1a1510`                              | code card (dark in both themes, Q6)                        |
| code text       | `#e9e0d2`                                                                               | the same                               | plain code                                                 |
| `--tok-k`       | `#f2b66b`                                                                               | the same                               | keyword                                                    |
| `--tok-s`       | `#9fc7bb`                                                                               | the same                               | string                                                     |
| `--tok-f`       | `#e9d3b4`                                                                               | the same                               | function                                                   |
| `--tok-n`       | `#e8a76d`                                                                               | the same                               | number                                                     |
| `--tok-c`       | `#8c8072` proposed (concept `#7d7264`)                                                  | the same                               | comment                                                    |
| cast            | `#0b0806` background, `#f4ebde` text, lights `#b0651f`, `#f2b66b`, `#6b2d12`, `#ffcf8a` | the same                               | the cast panel (dark in both themes, Q6)                   |

The highlighter has more token kinds than the sheet colours (`type`, `tag`, `attribute`, `punctuation`); each gets one of the five colours above in the plan, and each is held to 4.5:1. The bronze of the reference branch was `#a98f6c` and `#c6ad88`, grayer than the concept's (Q11). Radii of the concept: 28px cast panel, 18px header bar, 16px code card, 12px install line and callout, 8px small controls, 999px pills. Wrapper: `min(78rem, 100% - 2.5rem)`.

### 7.2 Fonts

| Family     | Weights             | Files                                                 | Licence                                  |
| ---------- | ------------------- | ----------------------------------------------------- | ---------------------------------------- |
| Geist      | 400 to 700 variable | woff2, `latin` and `cyrillic` subsets                 | SIL OFL 1.1, no reserved name (verified) |
| Geist Mono | 400, 500            | woff2, `latin` and `cyrillic` subsets for each weight | SIL OFL 1.1 (verified)                   |

Stacks: `Geist, ui-sans-serif, system-ui, sans-serif` and `'Geist Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace`. Not verified: where the subset files are taken from and their sizes (Q12); whether the `latin` subset holds the arrows `←` and `→` that the pager prints (the subset of Google Fonts lists only `U+2191` and `U+2193`). The four other faces that the sheet loads for the fan cards are preview only; a card of the site uses system stacks, as its widget does (D62).

### 7.3 Routes and addresses

No route changes: `/`, `/examples`, `/examples/atlas` and its children, `/widgets`, `/docs`, `/docs/:slug`, the not-found view, the four `/hosts/<id>.html`, and the Pages previews `/ecmact/starter/`, `/ecmact/widget/`, `/ecmact/widget/embed.html`, `/ecmact/widget/price-widget.js`. The storage keys `ecmact-site-theme`, `ecmact-site-locale` and `ecmact-site-locale-session` keep their names and shapes. New static addresses: the font files and `OFL.txt` under the base path.

### 7.4 Copy and the two languages

English is the prototype's, word for word. Russian is a proposal for the owner to edit; the final text follows D84 and the glossary.

| Place        | English (binding)                                                                                                   | Russian (proposed)                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| H1           | Reactive UI right on the DOM                                                                                        | Реактивный UI прямо на DOM                                                                                                       |
| Lead         | Typed elements, signals and Web Components in one small package. Build a page, or embed a widget in someone else's. | Типизированные элементы, сигналы и Web Components в одном небольшом пакете. Соберите страницу или встройте виджет в чужую.       |
| Install line | `npm create ecmact@latest` (today `npm create ecmact@latest my-app`; without a name the command asks for it)        | the same                                                                                                                         |
| Main action  | Get started                                                                                                         | Начать                                                                                                                           |
| Code card    | `main.ts` · runs in the page                                                                                        | `main.ts` · работает на этой странице                                                                                            |
| Word reveal  | A signal changes. Only the text that reads it updates. Nothing else renders again. (hot: Only, reads, Nothing)      | Сигнал меняется. Обновляется только текст, который его читает. Больше ничего не рендерится заново. (hot: только, читает, ничего) |
| Fan heading  | Widgets that keep their look on any page                                                                            | Виджеты, которые сохраняют свой вид на любой странице                                                                            |
| Fan line     | Each one is a custom element with its own Shadow DOM.                                                               | Каждый из них - кастомный элемент со своим Shadow DOM.                                                                           |
| Header links | Docs, Widgets, Examples, Starter, GitHub                                                                            | the present Russian labels                                                                                                       |

Every new or changed key of `content/messages.ts` exists in both languages (the `Messages` interface enforces the keys). The guides are not touched, so the block parity of D84 is not at risk. The sample texts on the fan cards of the sheet ("€ 1 240", "5 letters", "api: operational") are a sketch and are replaced by H06. The "Tip." callout of the sheet's guide is a sketch too: by P10 of `CONTRIBUTING.md` a tip is not a callout, and no guide gains one.

### 7.5 Motion interface

One progress rule, as in the sheet: for an element with its top at `t` in a window of height `h`, `progress = clamp((h - t) / (0.9 h), 0, 1)`. The word reveal lights word `i` of `n` when `i / n < 1.25 progress - 0.15`; the fan opens by `min(1, 1.4 progress - 0.2)`, written as one custom property that the card transforms read (7 degrees and 128 px per step from the middle card). The hot spot is two custom properties in percent of the panel. The lights drift over 15 to 23 seconds, back and forth.

### 7.6 Tests that change

- Rewritten: the stylesheet part of `tests/app/theme.test.ts` (the default theme, the grayscale test becomes the token and contrast test of A01), `tests/pages/home.test.ts`, `tests/ui/header.test.ts`, `tests/ui/themeToggle.test.ts`, `tests/ui/toc.test.ts`, `tests/ui/codeBlock.test.ts`, `tests/ui/logo.test.ts`, the home part of `tests/content/messages.test.ts`, the colours and bytes in `tests/lib/brand.test.ts`.
- New: one test file for each new source file (motion, fonts scan, the early theme script), as `scripts/check-tests.ts` demands.
- Must stay green without a change: `tests/pages/docAnchors.ts`, `tests/content/translation.ts`, `tests/content/validate.ts`, `tests/inventory.ts`, the twelve example tests and the registry test, the widget tests, `tests/demos/estimate.test.ts`, `tests/lib/i18n.test.ts`.
- Template: `packages/create-ecmact/tests/project/scaffold.test.ts` and `scripts/check-template.mjs` where the file list of the template changes.
- Session scripts for the captures and the measuring live in `docs/sessions/17122026-SiteRedesign/build/`, linted by the existing block for `docs/sessions/*/build/*.mjs`. Playwright and `pngjs` are already development dependencies.

## 8. Risks

- The sheet is a sketch and breaks rules that hold: four colour pairs under 4.5:1 (section 2.1), a reported sideways overflow at 375 px, the install line and the navigation hidden below 860 px, the topics and the sections hidden on a narrow guide. Building it literally fails A01, A05, C02, G05 and H09.
- The header of the sheet has no theme and no language control; both are required (T03, D49).
- Cost of the lights. A 70px blur over four blended layers larger than the panel, plus an SVG turbulence filter under `mix-blend-mode`, is the most expensive thing on the site, above all in WebKit and on phones. If P03 fails, the lights become plain radial gradients without the filter and the grain a small static image. Not measured.
- Text over a moving light. The lead of the hero is partly transparent over lights up to `#f2b66b`; its contrast changes with the frame and the pointer. A01 measures the lightest case; the fix is a darker veil under the copy.
- A word that is not lit has an opacity of 0.14 and cannot be read. H04 and M04 bound it, but a visitor who stops scrolling mid-paragraph sees half a sentence.
- 100% coverage for motion. Scroll, pointer and observer code must be written so that happy-dom can drive it; code that only a real browser can run does not pass the gate.
- Two themes double every capture and every contrast check; the cast panel and the code card look the same in both, the rest does not.
- Fonts add requests and bytes to a site that had none, and a swap moves text. Sizes are not verified.
- The starter is rewritten by #172, unmerged. A restyle before it lands is thrown away (Q5). When #172 merges, `docs/decisions.md` gets D99 and D100 beside D101 and D102: a merge conflict in that file is expected.
- README statements about the starter's first screen ("Your app is running.") belong to #173, not to this work; the two can collide in `README.md`.
- Taste. A sketch reads differently once built; every story shows the owner a capture beside its wireframe before it merges.
- The examples and the hosts were tuned against a gray frame; some may clash with bronze (Q2).

Not verified at this stage: any rendered result of concept A in Firefox and WebKit; any size or frame rate; what the deployed site at `https://eternalvision.github.io/ecmact/` shows today; how npm renders a `picture` element and whether GitHub picks its source by theme (the syntax page only says the element is supported); the state of CSS scroll-driven animations in Firefox and WebKit; the gate of the reference branch; the stored shape under `ecmact-site-theme`, which the early script of T05 must read.

## 9. To decide

Each question is the owner's. The recommendation is the first option.

**Q1. What to take from the branch of 9 December.** Nothing is merged; "take" means: build it again here.

- 1a. Linked API names in code blocks. (a) Take, written again with the name table of `8837c13` as the reference. Recommended: concept A draws them, and it joins the examples to the guides. (b) Leave out.
- 1b. Icons in the chrome. (a) A small set of inline SVG icons where a symbol replaces a word or a glyph: theme, language, copy, menu, external link; the navigation stays text, as concept A draws it. Recommended. (b) An icon beside every navigation label, as on the branch. (c) No icons.
- 1c. The starter in a dialog. (a) Do not take: "Starter" stays a link to the live starter. Recommended: the dialog brings a frame, a route, a dev-server plugin and a focus trap for a page that already has an address. (b) Take the dialog.
- 1d. The fourteen showcase widgets. (a) Do not take; the eight widgets and four hosts stay. Recommended: they read Coinbase, Bluesky and a Spotify player, which reverses "no other origin" (Q5a, AC-15) and puts the gallery at the mercy of rate limits; the eight are tested and approved. (b) Take them with bundled sample data instead of the network. (c) Take them as they are and withdraw the rule.
- 1e. Removing `/examples`. (a) Keep `/examples` and `atlas`. Recommended: the owner's scope names the examples gallery, and twelve guides link to it in each language. (b) Redirect to `/widgets`, as on the branch.

**Q2. The own styles of the twelve examples and eight widgets.**

- a. They stay as approved (D60, D63); only the frame around them changes. Recommended: their variety is the point, and their tests and measurements stand.
- b. As a, then the owner looks at the captures in the bronze frame and names the pieces to retune, each as its own small task.
- c. All are restyled toward the bronze family. Reverses D60.

**Q3. How the motion is built.**

- a. CSS animations plus one small site-only module: a passive scroll listener behind `requestAnimationFrame`, an `IntersectionObserver`, a pointer handler. No dependency. Recommended: the sheet already works this way in a few dozen lines, and it can be tested to 100%.
- b. As a, plus CSS scroll-driven animations inside `@supports`, with the module as the fallback. Less work on the main thread where the feature exists; two paths to test and to keep equal. Its browser state is not verified.
- c. A motion library as a development dependency of the site. It needs a reason that a and b do not answer; none is known. It adds bytes to the home page and a licence to check.

**Q4. Reduced motion and the budget of the home page.**

- Reduced motion: (a) everything is still and shows its final state (M04). Recommended. (b) The lights keep a very slow drift.
- Budget: (a) measure the baseline on `main` and the first build of the hero, then the owner fixes the limits for JavaScript, CSS, fonts, frame time and layout shift, recorded as a decision like D93 to D98. Recommended: no number is known today, and an invented one would be wrong either way. (b) Fix numbers now: the motion module at most 3 kB gzip, the stylesheet at most 12 kB gzip, at most four font files and 120 kB on the first load, no task over 50 ms, layout shift under 0.1. All five are estimates to measure. (c) No budget; only the rules of P02.

**Q5. The starter and the unfinished #172.**

- Order: (a) the starter is restyled after #172 is merged; the site, the README and the logo do not wait for it. Recommended. (b) Restyle the present starter now and again after #172. (c) Fold the restyle into #172.
- Fonts in the starter: (a) the system stack with Geist first, no font file, as D74. Recommended: a generated project should not carry font files and a licence it did not ask for. (b) The template ships the Geist files.

**Q6. The light theme.**

- a. The cast panel and the code cards are dark in both themes, as the concept draws them. Recommended.
- b. The cast panel is dark; the code cards of the guides and the galleries follow the theme (a light card with dark-on-light tokens, a second token set to hold to 4.5:1).
- c. A light cast panel in pale bronze.

**Q7. The fan.**

- On a narrow screen: (a) below 860 px the five cards are a flat row that scrolls sideways inside its own box with snap points, at full size. Recommended: every card stays readable and tappable, and the page itself never scrolls sideways. (b) The fan scaled down and clipped, as the sheet tries. (c) A vertical stack.
- What a card is: (a) a drawing in CSS of the widget's look that links to the widget in the gallery. Recommended: the home page then loads no widget bundle (68.6 kB minified, 22.7 kB gzip by D73) and no frame. (b) The real widget, running inside the card.

**Q8. The home page below the fan.** The sheet draws three scenes; today's page has eleven blocks.

- a. Hero, word reveal, fan, then: the feature grid, the two live examples, embedding with its two code cards, the whole-app code, the closing call. The three-step flow goes (the three scenes tell it), the facts become part of the feature grid, the starter strip becomes a link in the closing call, the badges move to the footer, the use cases go. Recommended.
- b. All eleven blocks stay, restyled, under the three scenes.
- c. Only the three scenes and the closing call.

**Q9. The header links.**

- a. Docs, Widgets, Examples, Starter, GitHub, as the concept, then the language and the theme controls; npm stays in the footer. Recommended.
- b. As a, with npm in the header as today.

**Q10. The logo and the README image.**

- a. The geometry of `brand.ts` stays (the `[E` square of the concept is that mark): the mark in bronze, the wordmark in the text colour. The README uses a `picture` with a light and a dark lockup, and the old address `ecmact-logo.png` serves a one-colour lockup in `#9d6b35` (4.58:1 on white, 4.59:1 on black, computed). Recommended.
- b. One lockup in `#9d6b35` everywhere outside the site, as D37 did with gray.
- c. A new wordmark set in Geist 700, as the sheet's stand-in shows; the drawn letters go.
- d. The gray lockup stays for the README; only the site changes.

**Q11. The bronze.**

- a. The values of the concept (`#c08a4e`, `#f2b66b`). Recommended: the owner chose the concept as drawn.
- b. The values of the 9 December branch (`#a98f6c`, `#c6ad88`), with the glow added.

**Q12. Where the font files come from.**

- a. The woff2 subsets are committed under the site with `OFL.txt`; no dependency. Recommended.
- b. A development dependency that ships them (`geist` or a Fontsource package). A new dependency of the site.

**Q13. The screens the sheet does not draw (W07 to W13) and the Russian copy.**

- a. A second sheet in `docs/sessions/17122026-SiteRedesign/` draws them, in both themes and at 360 px, with the Russian strings; the owner approves it before the plan. Recommended: the prototype is binding, and seven screens have none.
- b. Each story draws its screen first and shows a capture before it goes on.
- c. They are derived from concept A without a separate review.
