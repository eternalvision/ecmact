import type { DemoGroup } from '@site/demos/index';
import { demoTitles, groupTitles } from '@site/demos/titles';
import { currentLocale, type Locale } from '@site/lib/i18n';

/** Every piece of text of the interface that is not documentation: one set per language. */
export interface Messages {
  /** The links of the header. */
  nav: {
    docs: string;
    examples: string;
    widgets: string;
    starter: string;
    menu: string;
    close: string;
    label: string;
  };
  /** The buttons of the header. */
  chrome: {
    home: string;
    theme: string;
    themeAuto: string;
    themeLight: string;
    themeDark: string;
    language: string;
    languageName: string;
  };
  /** The footer. */
  footer: {
    tagline: string;
    selfMade: string;
    source: string;
    learn: string;
    build: string;
    project: string;
    gettingStarted: string;
    components: string;
    signals: string;
    examples: string;
    routing: string;
    state: string;
    http: string;
    widgets: string;
    issues: string;
    security: string;
  };
  /** The documentation pages. */
  docs: {
    navLabel: string;
    onThisPage: string;
    pagerLabel: string;
    edit: string;
    /** The label of the control that pauses the band behind the page. */
    pause: string;
    skipArticle: string;
    skipToc: string;
    table: string;
    topics: string;
    groups: Record<'Start' | 'Core' | 'Application' | 'Delivery' | 'Reference', string>;
    callouts: Record<'note' | 'tip' | 'warning', string>;
  };
  /** The code blocks and the demo frames. */
  code: {
    copy: string;
    copied: string;
    failed: string;
    copyLabel: string;
    run: string;
    stage: string;
    guide: string;
    open: string;
    play: string;
  };
  /** The gallery: its title, its lead and the tasks it is grouped by. */
  examples: {
    title: string;
    lead: string;
    groups: Record<DemoGroup, { title: string; lead: string }>;
  };
  /** The page of the example that runs on its own address, the atlas. */
  atlas: { title: string; lead: string; back: string; source: string };
  /** The page for an unknown address. */
  notFound: { title: string; lead: string; home: string; docs: string };
  /** The starter dialog and the page `/starter-preview`. */
  starter: {
    close: string;
    newTab: string;
    frameTitle: string;
    loading: string;
    failedTitle: string;
    failedText: string;
    retry: string;
    heading: string;
    leadBefore: string;
    leadAfter: string;
  };
  /** The widget gallery. */
  widgets: {
    title: string;
    lead: string;
    openFull: string;
    hosts: Record<string, { title: string; text: string }>;
    embedTitle: string;
    embedCaption: string;
    embedLead: string;
    referenceTitle: string;
    referenceLead: string;
    /** The note under the lead about the four widgets that contact another service (N08). */
    note: { title: string; text: string };
    /** For each network widget, by tag, the service it contacts and when. */
    services: Record<string, string>;
    /** The line before the directives of a host policy in the reference of a network widget. */
    policyLead: string;
    /** For each network widget, by tag, what it shows when the host policy or the network refuses the service. */
    unavailable: Record<string, string>;
    /** The note under the title of a widget that replaced one of the first gallery; `{tag}` is the old tag. */
    former: string;
    columns: {
      kind: string;
      name: string;
      default: string;
      description: string;
    };
    /** The words for the three kinds of row of a reference table. */
    kinds: { attribute: string; event: string; property: string };
    /** What the table shows for an attribute whose default is empty. */
    empty: string;
    /** What each widget is, by tag. */
    descriptions: Record<string, string>;
    /** What each attribute does, by `tag.attribute`. */
    attributes: Record<string, string>;
    /** What each event carries, by `tag.event`. */
    events: Record<string, string>;
    /** What each custom property does in each widget, by `tag.--w-name`. */
    properties: Record<string, string>;
    themeTitle: string;
    themeLead: string;
  };
  /** The texts of a deck page of the new set: the stage, the list, the note, the embed block and the reference (PL24). Nothing public reads them before the switch. */
  deck: {
    /** The hero panel of the stage of `/widgets`. */
    widgets: { crumb: string; headline: [string, string]; lead: string };
    /** The hero panel of the stage of `/examples`. */
    examples: { crumb: string; headline: [string, string]; lead: string };
    /** What the column of `/widgets` says instead of the second line and the lead: nothing is picked up there. */
    column: { line: string; lead: string };
    /** The name of the toolbar of the stage. */
    toolbar: string;
    /** The button that stops the bob. */
    hold: string;
    /** The button that puts every card back. */
    tidy: string;
    /** The button that runs the entrance again. */
    replay: string;
    /** The name of the zoom out button. */
    zoomOut: string;
    /** The name of the zoom in button. */
    zoomIn: string;
    /** The name of a grip; `{tag}` is the tag of its card. */
    grip: string;
    /** What is said after a card was moved; `{tag}` and `{direction}`. */
    moved: string;
    /** The words for the four directions of `moved`. */
    directions: Record<'left' | 'right' | 'up' | 'down', string>;
    /** What is said when a card is at the edge of the field; `{tag}`. */
    edge: string;
    /** The two readings of the link from a stage to its list. */
    chip: { widgets: string; examples: string };
    /** The names of the two lists of slots. */
    slots: { widgets: string; examples: string };
    /** The head of the list under the stage of `/widgets`. */
    listTitle: string;
    /** The heads of the six groups of the list, by section; the two scenes have a lead. */
    sections: Record<string, { label: string; heading: string; lead?: string }>;
    /** The note that says once which widgets contact which service (N07). */
    note: { title: string; text: string };
    /** For each service widget, by tag, the service and when it is asked. */
    services: Record<string, string>;
    /** The block that shows how to load the script and how to theme a widget. */
    embed: { title: string; caption: string; lead: string };
    /** The head of the reference. */
    reference: { title: string; lead: string };
    /** The heads of the columns of a reference table. */
    columns: { kind: string; name: string; default: string; description: string };
    /** The words for the four kinds of row of a reference table. */
    kinds: { attribute: string; word: string; event: string; property: string };
    /** What a table shows for an empty default. */
    empty: string;
    /** What each widget is, by tag. */
    descriptions: Record<string, string>;
    /** What a widget says about its gallery instance or about its use, by tag (B03, E03, R08); `{n}` is the longest address of `qr-share`. */
    notes: Record<string, string>;
    /** What each data attribute does, by `tag.attribute`. */
    attributes: Record<string, string>;
    /** The three words that every widget with them shares, by attribute. */
    shared: Record<string, string>;
    /** What a word attribute is, by the kind that its name says (PL8). */
    words: Record<string, string>;
    /** What each event carries, by `tag.event`. */
    events: Record<string, string>;
    /** What each custom property does, by name. */
    properties: Record<string, string>;
    /** The line before the directives of a host policy. */
    policyLead: string;
    /** For each service widget, by tag, what it shows when the service is refused. */
    unavailable: Record<string, string>;
    /** The line of a widget that did not load. */
    notLoaded: string;
    /** The page's own parts on the tiles: the button that adds a sample notice and the article behind the reader bar. */
    tiles: { notify: string; article: string };
    /** The link of a frame of `/examples` in the list. */
    open: string;
    /** The line of `/examples` that sends a reader of the list to `/widgets`. */
    toWidgets: string;
  };
  /** The titles of the demos, by id. */
  demos: Record<string, { title: string; description: string; hint?: string; note?: string }>;
  /** The home page. */
  home: {
    heroTitle: string;
    lead: string;
    start: string;
    installName: string;
    cardNote: string;
    exampleLabel: string;
    exampleResult: string;
    exampleSample: string;
    reveal: string;
    revealHot: string[];
    fanTitle: string;
    fanLine: string;
    fanLabel: string;
    closingTitle: string;
    guide: string;
    tryStarter: string;
    badgesLabel: string;
    pause: string;
  };
  /** The title and the description of the pages that are not documentation. */
  meta: {
    tagline: string;
    summary: string;
    examplesTitle: string;
    examplesDescription: string;
    atlasTitle: string;
    atlasDescription: string;
    widgetsTitle: string;
    widgetsDescription: string;
    starterDescription: string;
    notFound: string;
    docsSuffix: string;
  };
}

/** The English texts. */
const en: Messages = {
  nav: {
    docs: 'Docs',
    examples: 'Examples',
    widgets: 'Widgets',
    starter: 'Starter',
    menu: 'Menu',
    close: 'Close',
    label: 'Main',
  },
  chrome: {
    home: 'ECMact, home',
    theme: 'Change the color theme',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    language: 'Switch the language',
    languageName: 'RU',
  },
  footer: {
    tagline: 'Widgets for any website, in plain TypeScript. MIT licensed.',
    selfMade: 'This site is written with ECMact itself. ',
    source: 'Read its source.',
    learn: 'Learn',
    build: 'Build',
    project: 'Project',
    gettingStarted: 'Getting started',
    components: 'Components',
    signals: 'Signals',
    examples: 'Examples',
    routing: 'Routing',
    state: 'State management',
    http: 'HTTP client',
    widgets: 'Widgets',
    issues: 'Issues',
    security: 'Security',
  },
  docs: {
    navLabel: 'Documentation',
    onThisPage: 'On this page',
    pagerLabel: 'Previous and next page',
    edit: 'Edit this page on GitHub',
    pause: 'Pause motion',
    skipArticle: 'Skip to the article',
    skipToc: 'Skip to the sections of this page',
    table: 'Table',
    topics: 'Topics',
    groups: {
      Start: 'Start',
      Core: 'Core',
      Application: 'Application',
      Delivery: 'Delivery',
      Reference: 'Reference',
    },
    callouts: { note: 'Note', tip: 'Tip', warning: 'Warning' },
  },
  code: {
    copy: 'Copy',
    copied: 'Copied',
    failed: 'Failed',
    copyLabel: 'Copy to the clipboard',
    run: 'Run',
    stage: 'Live example',
    guide: 'Guide',
    open: 'Runs on its own page',
    play: 'Open in playground',
  },
  examples: {
    title: 'Examples',
    lead: 'Each example runs on its own stage and needs no network. The tab of each file next to Run shows the exact source that runs, ready to copy.',
    groups: {
      state: {
        title: groupTitles.state.en,
        lead: 'Values that change, and the texts and rows that update with them.',
      },
      interface: {
        title: groupTitles.interface.en,
        lead: 'Styling, forms and context: what a visitor sees and touches.',
      },
      requests: {
        title: groupTitles.requests.en,
        lead: 'Calls to a server that can be slow, wrong or gone. Every server here is a function inside the example.',
      },
      lifecycle: {
        title: groupTitles.lifecycle.en,
        lead: 'What happens when a part appears, changes and leaves, and how routes pick the page.',
      },
    },
  },
  atlas: {
    title: 'Pocket atlas',
    lead: 'This example is a branch of the routes of this site, so it has its own address. Move around the island, reload the page and press Back.',
    back: 'Back to the examples',
    source: 'The source of this example',
  },
  starter: {
    close: 'Close',
    newTab: 'Open in a new tab',
    frameTitle: 'The starter app, running live',
    loading: 'Loading',
    failedTitle: 'The starter did not load',
    failedText: 'Open it in a new tab, or try again.',
    retry: 'Try again',
    heading: 'Starter',
    leadBefore: 'The app that ',
    leadAfter: ' makes, running live.',
  },
  notFound: {
    title: 'Page not found',
    lead: 'There is nothing at this address.',
    home: 'Back to the home page',
    docs: 'Read the docs',
  },
  widgets: {
    title: 'Widgets',
    lead: 'Twenty-two widgets, each with its own job and its own look, embedded into seven unrelated sites. Every page below is a separate document with its own stylesheet, and every stylesheet is hostile: it restyles buttons, inputs and text globally. The widgets keep their own markup and take only what the page hands them as CSS custom properties.',
    openFull: 'Open the page on its own',
    hosts: {
      cafe: {
        title: 'A bakery: sage green and white',
        text: 'The sourdough schedule, a row counter for the knitting circle, the crossword clue of the day and a moon dial for the baking calendar, recolored to sage and terracotta. The page restyles every button and input.',
      },
      terminal: {
        title: 'An ops dashboard: dark slate and indigo',
        text: 'A status lamp that reads the kiln feed, a telegraph key for the shift signal, a fretboard map for the studio guitar and a moon dial, on a dashboard that sets its own button, input and span styles.',
      },
      zine: {
        title: 'A magazine: black type and one red',
        text: 'A print quote, the bread schedule, a crossword clue and a telegraph key in a magazine that forces its own type on every paragraph and span with !important.',
      },
      kids: {
        title: "A children's museum: sky blue and sunshine",
        text: 'A row counter, a fretboard map, a status lamp and a print quote on a page of big rounded shapes that paints every span and div with !important.',
      },
      travel: {
        title: 'A travel desk: ocean and sand',
        text: 'A weather strip, a currency converter, a code pad for the key locker and a short film that loads only when you press Play, on a page that sets its own type and colors and restyles every button and span with !important.',
      },
      portfolio: {
        title: 'A portfolio: black and lime',
        text: 'A name badge, a link tree, a code sheet and a featured project card and the own player of the owner in a sandboxed frame on a dark page that sets its own type on every element and restyles every button, label, list and link with !important.',
      },
      newsroom: {
        title: 'A newsroom: newsprint grey',
        text: 'A release-notes line, a blog list, a market chart, a social feed and a newsletter slip among the headlines of a daily paper, on a page of newsprint that sets its own serif type and restyles every input, link and button with !important. The chart and the feed contact a public service when they come near the window; where that is not allowed they keep their sample data.',
      },
    },
    embedTitle: 'What every host page does',
    embedCaption: 'any page',
    embedLead: 'The same two lines, whatever the page looks like:',
    referenceTitle: 'The twenty-two widgets',
    referenceLead:
      'Attributes configure a widget, events carry results out and custom properties set its look. Each widget lists its own. A widget that replaced one of the first gallery keeps the anchor of the old tag.',
    note: {
      title: 'Four widgets read live data.',
      text: 'Each starts on a marked sample and asks its service only when it is needed, and the browser of the visitor then sends that service its address. A host page with a Content Security Policy has to allow the origins that the reference of each widget lists; without them the widget stays on its sample and says so (the player is an exception, see its reference).',
    },
    services: {
      'market-chart':
        'Coinbase Exchange (api.exchange.coinbase.com) for the candles, when the chart comes near the window and once more for each other range the visitor picks.',
      'sky-feed':
        'Bluesky (public.api.bsky.app) for the posts and cdn.bsky.app for their pictures, when the feed comes near the window.',
      'now-playing':
        'The player of the owner (spotify-widget.eternalvision.cc), in a sandboxed frame, when the widget comes near the window. The frame has `sandbox="allow-scripts allow-same-origin"`: without `allow-same-origin` the player page never asks its own API, and with it the page keeps the origin of the owner\'s service, not the origin of the host page.',
      'film-strip':
        'The sample film of MDN (interactive-examples.mdn.mozilla.net), only when you press Play.',
    },
    policyLead: 'A host page with a Content Security Policy has to allow:',
    unavailable: {
      'market-chart':
        'When the origin is refused, offline or out of requests, the chart keeps its sample candles, says that they are a sample and offers Try again.',
      'sky-feed':
        'When an origin is refused or the service fails, the feed keeps its sample post, says so and offers Try again; a picture that cannot load leaves its place on the card as a violet plate.',
      'now-playing':
        'When the frame does not load in time, the bezel keeps its idle panel, says that the player is unavailable and offers Try again. Chromium and WebKit fire a load event for a frame that the policy refused, so there the widget cannot tell it from a working player: it shows its own Not playing panel under the frame, and the browser may paint its error page over it.',
      'film-strip':
        'When the film cannot be fetched or played, the poster stays, with a line that says so and Try again; nothing is asked before Play.',
    },
    former: 'Replaces <{tag}>, a widget of the first gallery.',
    columns: {
      kind: 'Kind',
      name: 'Name',
      default: 'Default',
      description: 'What it does',
    },
    kinds: { attribute: 'attribute', event: 'event', property: 'custom property' },
    empty: 'empty',
    descriptions: {
      'print-quote':
        'A print-run quote: price breaks as radio cards, inks, paper and a quote button.',
      'moon-dial':
        'The phase of the moon on a day, with a ring of the 29 days of the month and buttons to move.',
      'proof-clock':
        'The schedule of a sourdough loaf, worked back from the moment it comes out, with a slider for the kitchen.',
      'row-counter':
        'One big round button that counts the rows of a knitting pattern and remembers them.',
      'feed-lamp':
        'A lamp that shows the state of a JSON feed, with every failure in its own words.',
      'morse-key':
        'A telegraph key: hold it with the pointer or the Space key, a short press is a dot, a long one a dash, and a pause turns the marks into a letter.',
      'fret-map':
        'A guitar fretboard that marks the notes of a key and a scale, with the root in another color, key chips and a list of scales.',
      'clue-box':
        'One crossword clue with a cell for each letter: type, move with the arrows, check without being told the answer, or reveal it.',
      'blog-roll':
        'The latest posts of a blog as a list, with the day in the margin of each row. The posts come from an attribute.',
      'news-wire':
        'Release notes as a transit line: the newest release is a pin on its stop, and pressing a stop opens its notes.',
      'name-badge':
        'A lanyard badge that turns over: name, role and a link on the front, tags and a few words on the back.',
      'link-tree':
        'A sprig of clay leaves, each one a profile link that hops when it is pointed at.',
      'market-chart':
        'The price of a product over a day, a week, a month or three months, as a line on a night glass panel. It shows sample data at first and asks Coinbase Exchange once when it comes near the window, so the browser of the visitor sends that service its address.',
      'sky-feed':
        'One post at a time from the public feed of a Bluesky account, on a flat violet frame, with arrows to the other posts. It shows a sample post at first and asks public.api.bsky.app once when it comes near the window, so the browser of the visitor sends that service, and the picture host cdn.bsky.app, its address; the pictures are fetched without a referrer.',
      'rate-swap':
        'A currency converter: an amount, a button for each currency, a swap button, and the result rolling in digit by digit. The rates are sample data.',
      'project-card':
        'A leaf-shaped card for one featured project: the whole card is the link, and it tilts toward the pointer.',
      'pin-pad':
        'A keypad for a four-digit code: the digits fill the wells one after another, and the check key says right or wrong.',
      'weather-strip':
        'A frosted pane over a dawn sky: three cities, a strip of five days and a thin numeral. The forecast is a made-up sample, and the widget says so.',
      'code-sheet':
        'Files as a stack of index sheets with a tab each, the open one in front. The code is shown as text, a long line scrolls inside the sheet and a button copies it.',
      'mail-slip':
        'A newsletter slip on an envelope whose flap folds open and shut. It checks the address and fires an event, but sends nothing: it is a demo.',
      'now-playing':
        "The owner's own Spotify player in a sandboxed frame, in a glass bezel under a night sky. It shows an idle panel until the player has loaded.",
      'film-strip':
        'A short CC0 film with play, a scrubber and mute. It shows a poster and loads the clip only when you press Play.',
    },
    attributes: {
      'print-quote.currency':
        'The ISO 4217 code of the currency. An empty value counts as the default; a code the browser does not know is shown as typed.',
      'print-quote.base':
        'The price of a copy at the break of 100, not a price per seat per month as in `price-calculator`, which this widget replaced. An empty or malformed value counts as the default.',
      'print-quote.heading':
        'The title of the ticket. It is not `title`, which would show a tooltip over the whole widget.',
      'moon-dial.date': 'The day to start from, as `2026-11-20`. Today when missing or malformed.',
      'moon-dial.hemisphere':
        '`north`, or `south` to mirror the moon. Anything else counts as `north`.',
      'proof-clock.to':
        'When the loaf comes out: `2027-01-01`, `2027-01-01T18:00:00` or a moment with an offset. Ten hours from now when missing or malformed; a moment in the past shows the loaf as out.',
      'proof-clock.label': 'The title above the clock.',
      'row-counter.pattern':
        'The name of the pattern. The count is kept in the browser under that name, so a reload continues from the saved count.',
      'row-counter.repeat':
        'How many rows make a repeat, up to 24. `0`, a negative or a malformed value shows no repeat.',
      'feed-lamp.src':
        'The address of the feed, which decides what is shown. `#lag=1500` at the end waits that many milliseconds before asking, to show a slow answer on a static file.',
      'feed-lamp.feeds':
        'Sample feeds as tabs, `ok=a.json, missing=b.json`. The first is shown when `src` is empty; a change of `src` takes the tab off.',
      'feed-lamp.retries':
        'How many more attempts a network failure, a timeout or a 5xx status gets, at most 5. A malformed value counts as the default.',
      'feed-lamp.slow':
        'Milliseconds until the lamp says the answer is slow. A malformed value counts as the default.',
      'feed-lamp.timeout':
        'Milliseconds until an attempt is given up. A malformed value counts as the default.',
      'morse-key.wpm':
        'The speed in words a minute, from 1 to 40; a unit is 1200 divided by it, a press of two units is a dash and a pause of three ends a letter. A malformed value counts as 12.',
      'fret-map.key':
        'The key: a letter from A to G with an optional `#` or `b`, in either case. An unknown value counts as `A`.',
      'fret-map.scale':
        '`major`, `minor`, `pentatonic` (minor pentatonic) or `blues`. An unknown value counts as `pentatonic`.',
      'fret-map.tuning': '`standard`, `drop-d` or `dadgad`. An unknown value counts as `standard`.',
      'fret-map.preset':
        "A key and a scale together: `a-minor-pentatonic`, `e-blues`, `c-major` or `d-minor`. It wins over `key` and `scale`; an unknown name is ignored. Changing any attribute discards the visitor's choice.",
      'clue-box.clue':
        'The text of the clue. The count of letters is added after it. A change clears the cells.',
      'clue-box.answer':
        'The answer: its letters only, in any script, up to eight; spaces, digits and marks are dropped. A value with no letter counts as `PEAR`. A change clears the cells.',
      'blog-roll.heading': 'The title of the list.',
      'blog-roll.intro':
        'The line under the title. `Newest first` when the posts are given, a note that they are a sample when they are not.',
      'blog-roll.posts':
        'The posts, as JSON: `[{"title":"…","date":"2026-12-02","minutes":6,"href":"/blog/x"}]`, at most six. `title` is required; `date` is `YYYY-MM-DD`; `href` is used only when it is `https:` or a path of the host. An empty or malformed value shows three sample posts, `[]` shows the empty state.',
      'blog-roll.all':
        'The address of the link to every post, under the same rule as `href`. Without it there is no link.',
      'blog-roll.all-label': 'The text of that link.',
      'news-wire.heading': 'The title above the line.',
      'news-wire.intro':
        'The line under the title. `Newest first` when the releases are given, a note that they are a sample when they are not.',
      'news-wire.releases':
        'The releases, newest first, as JSON: `[{"version":"2.0","title":"…","notes":["…"]}]`, at most eight, with at most six notes each. A release needs a version or a title; one with no notes has nothing to open. An empty or malformed value shows three sample releases, `[]` shows the empty state.',
      'news-wire.all':
        'The address of the link to every release, used only when it is `https:` or a path of the host. Without it there is no link.',
      'news-wire.all-label': 'The text of that link.',
      'name-badge.name':
        'The name, drawn on two lines. Without it a sample badge is shown, and says so.',
      'name-badge.role': 'The line under the name.',
      'name-badge.initials':
        'Up to three letters for the round mark. Made from the name when empty.',
      'name-badge.href':
        'The address of the link on the front, used only when it is `https:` or a path of the host. Without it there is no link.',
      'name-badge.link-label': 'The text of that link.',
      'name-badge.tags': 'Up to three tags for the back, separated by commas.',
      'name-badge.bio': 'A short text for the back.',
      'link-tree.heading':
        "The title. Empty for the host's own list; a sample title when the list is the sample.",
      'link-tree.intro': 'The line under the title.',
      'link-tree.links':
        'The links, as JSON: `[{"label":"Code","href":"https://…","icon":"code"}]`, at most four. `label` and an `href` that is `https:` or a path of the host are required, anything else is dropped; `icon` is `code`, `work`, `music` or `pkg`, and a plain link when unknown. An empty or malformed value shows four sample leaves, `[]` shows the empty state.',
      'market-chart.product':
        'The product, two codes joined by a hyphen, such as `ETH-EUR`. An empty value or any other text counts as `BTC-USD`; the text of the page never reaches the address of the request.',
      'market-chart.range':
        'The range shown first: `1D`, `1W`, `1M` or `3M`. Any other value counts as `1D`. The visitor can pick another one; each range is asked once, when it is first shown.',
      'sky-feed.actor':
        'The handle or the DID of the Bluesky account, such as `esa.int`. An empty value or any other text counts as `esa.int`. Only posts with a picture are shown, ten at most.',
      'rate-swap.amount':
        'The amount to send, as text. A comma before exactly three digits is a thousands separator (`1,000` is one thousand); any other comma counts as a point. An empty value or one that is not a number counts as `100`.',
      'rate-swap.from':
        'The currency to send: `EUR`, `USD`, `GBP`, `CZK`, `PLN` or `CHF`, in either case. Any other value counts as `EUR`.',
      'rate-swap.to':
        'The currency to receive, from the same list. Any other value counts as `CZK`. The rates are sample data, shown as such, and no service is asked.',
      'project-card.heading': 'The title. An empty value counts as the default.',
      'project-card.text':
        'One or two sentences about the project. An empty value counts as the default.',
      'project-card.kind': 'The small label above the title. An empty value counts as the default.',
      'project-card.tags':
        'A comma separated list; the first four show as pills. An empty value shows none.',
      'project-card.href':
        'Where the card leads. Only an `https:` address or a path of the host page, such as `/projects/ecmact`, is used; anything else leaves a card with no link.',
      'project-card.cta': 'The words by the arrow. An empty value counts as the default.',
      'pin-pad.code':
        'The right code: exactly four digits. Any other value counts as `2580`. The code is only compared in the page and is never sent anywhere.',
      'pin-pad.heading': 'The line above the wells. An empty value counts as the default.',
      'weather-strip.city':
        'The city: `Prague`, `Oslo` or `Lisbon`, in any case. An empty or unknown value counts as `Prague`. A change takes back the choice of the visitor.',
      'weather-strip.units': '`c` for Celsius or `f` for Fahrenheit. Anything else counts as `c`.',
      'code-sheet.files':
        'The files as JSON, `[{"name":"main.ts","code":"..."}]`, at most three. The code is shown as text, never as markup. An empty or malformed value shows three sample files.',
      'code-sheet.file':
        'The name of the file to open first. A missing or unknown name opens the first file. A change takes back the choice of the visitor.',
      'mail-slip.heading': 'The headline of the letter. An empty value counts as the default.',
      'mail-slip.text': 'The line under the headline. An empty value counts as the default.',
      'mail-slip.button': 'The words on the button. An empty value counts as `Subscribe`.',
    },
    events: {
      'print-quote.quote':
        '`{ copies, inks, stock, perCopy, total, currency }`, when the visitor asks for the quote; it replaces the detail `{ seats, yearly, total, currency }` of `price-calculator`.',
      'moon-dial.change': '`{ date, day, phase }`, when the visitor moves to another day.',
      'proof-clock.done':
        'When the loaf is out. Again if `to` moves to a later moment and that passes too.',
      'row-counter.row': '`{ pattern, count }`, when the count changes.',
      'feed-lamp.loaded': '`{ src, title }`, when a feed has been read.',
      'morse-key.letter':
        '`{ pattern, letter, message }`, when a letter is done; `letter` is `?` for a pattern that is no letter, and `message` keeps the last twelve.',
      'fret-map.change':
        '`{ key, scale, tuning, notes }`, when the visitor chooses another key or scale.',
      'clue-box.solved':
        '`{ answer }`, when the typed word becomes the answer. Again only if it stops being right and becomes right again; Reveal does not fire it.',
      'news-wire.toggle': '`{ version, open }`, when a stop is opened or closed.',
      'name-badge.flip': '`{ back }`, when the badge is turned over: `true` for the back.',
      'market-chart.range-change': '`{ range }`, when the visitor picks another range.',
      'sky-feed.post-change': '`{ index }`, when the visitor moves to another post.',
      'rate-swap.convert':
        '`{ from, to, amount, result, rate }`, when the visitor changes the amount or a currency; `amount` and `result` are `null` while the amount is not a number.',
      'pin-pad.check':
        '`{ correct }`, when the visitor presses the check key with four digits typed. The digits are not in the detail.',
      'weather-strip.change': '`{ city, day, units }`, when the visitor chooses a city or a day.',
      'code-sheet.change': '`{ file }`, when the visitor opens another file.',
      'code-sheet.copy':
        '`{ file }`, when the code of a file has been copied; not when the browser refuses.',
      'mail-slip.subscribe':
        '`{ email }`, when the visitor sends a valid address. Nothing is sent anywhere: the widget is a demo.',
    },
    properties: {
      'print-quote.--w-bg': 'The color of the ticket.',
      'print-quote.--w-fg': 'The text color, and the color of the price-break cards.',
      'print-quote.--w-accent': 'The chosen price break and the button.',
      'print-quote.--w-on-accent': 'The text on the chosen card and on the button.',
      'print-quote.--w-font': 'The font family of the text.',
      'print-quote.--w-display': 'The font family of the price and the numbers on the cards.',
      'print-quote.--w-radius': 'The roundness of the ticket.',
      'moon-dial.--w-bg': 'The base color of the night sky.',
      'moon-dial.--w-fg': 'The text color, the ticks and the ring.',
      'moon-dial.--w-accent': 'The handle, the elapsed part of the ring and the Today button.',
      'moon-dial.--w-on-accent': 'The text of the Today button.',
      'moon-dial.--w-font': 'The font family.',
      'proof-clock.--w-bg': 'The color of the card.',
      'proof-clock.--w-fg': 'The text color, the finished stages and the slider handle.',
      'proof-clock.--w-accent': 'The big shape, the stage that is running and the slider fill.',
      'proof-clock.--w-on-accent': 'The text on the big shape and on the stages.',
      'proof-clock.--w-accent-text':
        'The temperature, which sits on the card: a darker form of the accent.',
      'proof-clock.--w-font': 'The font family.',
      'row-counter.--w-bg': 'The color of the field under the knit pattern.',
      'row-counter.--w-fg': 'The text color and the lip of the buttons.',
      'row-counter.--w-accent': 'The dashed ring and the dots of the repeat.',
      'row-counter.--w-font': 'The font family.',
      'feed-lamp.--w-bg': 'The color of the plate.',
      'feed-lamp.--w-fg':
        'The text color. The lamp keeps its own colors: green, amber, red and magenta.',
      'feed-lamp.--w-font': 'The font family.',
      'feed-lamp.--w-radius': 'The roundness of the plate.',
      'morse-key.--w-bg': 'The color of the field.',
      'morse-key.--w-fg': 'The text color, the caret and the focus ring.',
      'morse-key.--w-key': 'The color of the key and of the tape.',
      'morse-key.--w-on-key': 'The text on the key and the marks on the tape.',
      'morse-key.--w-accent': 'The mark that is being held.',
      'morse-key.--w-font': 'The font family.',
      'fret-map.--w-bg': 'The color of the card.',
      'fret-map.--w-fg': 'The text color, the nut and the focus ring.',
      'fret-map.--w-accent': 'The notes of the scale and the chosen key.',
      'fret-map.--w-on-accent': 'The text on the notes and on the chosen key.',
      'fret-map.--w-root': 'The root note.',
      'fret-map.--w-font': 'The font family.',
      'clue-box.--w-bg': 'The color of the box.',
      'clue-box.--w-fg': 'The text color.',
      'clue-box.--w-accent': 'A right letter, the Check button and the focus ring.',
      'clue-box.--w-on-accent': 'The text on a right letter and on the Check button.',
      'clue-box.--w-cell': 'The color of an empty or typed cell.',
      'clue-box.--w-wrong': 'A wrong letter: its text and its ring.',
      'clue-box.--w-font': 'The font family.',
      'blog-roll.--w-bg': 'The color of the paper.',
      'blog-roll.--w-fg': 'The text color and the rule under the title.',
      'blog-roll.--w-accent': 'The day, the line under the title and the link.',
      'blog-roll.--w-font': 'The font family.',
      'news-wire.--w-bg': 'The color of the map.',
      'news-wire.--w-fg': 'The color of the line, the pin and the text.',
      'news-wire.--w-font': 'The font family.',
      'name-badge.--w-bg': 'The color of the front.',
      'name-badge.--w-back': 'The color of the back.',
      'name-badge.--w-fg': 'The ink: the text, the outlines and the button.',
      'name-badge.--w-accent': 'The round mark and the second tag.',
      'name-badge.--w-font': 'The font family.',
      'link-tree.--w-bg': 'The color of the clay.',
      'link-tree.--w-fg': 'The text color and the line of the icons.',
      'link-tree.--w-font': 'The font family.',
      'market-chart.--w-bg': 'The color of the panel behind the glass.',
      'market-chart.--w-fg': 'The text color.',
      'market-chart.--w-accent': 'The line, the pen at its end and a rise.',
      'market-chart.--w-down': 'A fall.',
      'market-chart.--w-font': 'The font family.',
      'sky-feed.--w-bg': 'The color of the frame and of the arrows.',
      'sky-feed.--w-fg': 'The text on the card.',
      'sky-feed.--w-accent': 'The sheet behind the card, the avatar and the focus ring.',
      'sky-feed.--w-font': 'The font family.',
      'rate-swap.--w-bg': 'The color of the plastic.',
      'rate-swap.--w-fg': 'The text color.',
      'rate-swap.--w-accent': 'The swap arrows and the focus ring.',
      'rate-swap.--w-font': 'The font family.',
      'project-card.--w-bg': 'The color of the card under its light.',
      'project-card.--w-fg': 'The text color.',
      'project-card.--w-accent': 'The arrow, the link text and the focus ring.',
      'project-card.--w-font': 'The font family of the text.',
      'project-card.--w-display': 'The font family of the title.',
      'pin-pad.--w-bg': 'The color of the body.',
      'pin-pad.--w-fg': 'The text color.',
      'pin-pad.--w-accent': 'The filled wells and the check key.',
      'pin-pad.--w-font': 'The font family.',
      'weather-strip.--w-font': 'The font family.',
      'code-sheet.--w-font': 'The font family of the code and the tabs.',
      'mail-slip.--w-font': 'The font family.',
    },
    themeTitle: 'Custom properties',
    themeLead:
      "Set them on the widget element or on any ancestor. A widget reads them with its own defaults, so setting none gives its original look. A color that makes text hard to read is the page's choice: the widget keeps 4.5:1 only with its own colors or with values that do.",
  },
  deck: {
    widgets: {
      crumb: 'ecmact / widgets',
      headline: ['Twenty-eight widgets.', 'Pick one up.'],
      lead: 'Every card is live. Pick one up and put it where you like, drag the paper to look around.',
    },
    examples: {
      crumb: 'ecmact / examples',
      headline: ['Twelve small apps.', 'Read one, open one.'],
      lead: 'Each card holds the real source of one example. Open it from here, or read it in the list below.',
    },
    column: {
      line: 'Scroll through.',
      lead: 'Every card is live. Here they stand in one column, and the page scrolls as usual.',
    },
    toolbar: 'Stage',
    hold: 'Hold still',
    tidy: 'Tidy up',
    replay: 'Replay',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    grip: 'Move {tag} with the arrow keys',
    moved: '{tag} moved {direction}',
    directions: { left: 'left', right: 'right', up: 'up', down: 'down' },
    edge: '{tag} is at the edge of the field',
    chip: {
      widgets: '↓ the same twenty-eight as a list',
      examples: '↓ the twelve examples as a list',
    },
    slots: { widgets: 'Twenty-eight widgets', examples: 'Seventeen cards' },
    listTitle: 'All widgets as a list',
    sections: {
      show: { label: '01 · show', heading: 'Numbers people check' },
      ask: { label: '02 · ask', heading: 'Forms people finish' },
      sell: { label: '03 · sell', heading: 'Shop, launch, show off' },
      build: { label: '04 · build', heading: 'For the work itself' },
      liquid: {
        label: '05 · liquid',
        heading: 'Glass over your page',
        lead: 'ask-dock: a docs search that floats over whatever the page shows. The glass takes its color from what is under it.',
      },
      editorial: {
        label: '06 · editorial',
        heading: 'Big type, tilted pictures',
        lead: 'For travel, food and studio sites: wide display caps with one bold word, film grain, photos thrown on the table, a badge that turns.',
      },
    },
    note: {
      title: 'Three widgets read live data.',
      text: 'Each asks its service only when its card comes near the window, and the browser of the visitor then sends that service its address. A host page with a Content Security Policy has to allow the origins that the reference of each widget lists; without them the widget keeps its first state and says so.',
    },
    services: {
      'uptime-bar':
        'GitHub Status (www.githubstatus.com) for the incidents of the gallery instance, when the card comes near the window.',
      'repo-pulse':
        'GitHub (api.github.com) for the stars and the commits, when `repo` is set and the card comes near the window.',
      'local-price':
        'Frankfurter (api.frankfurter.dev) for the reference rate, when the card comes near the window.',
    },
    embed: {
      title: 'What every host page does',
      caption: 'any page',
      lead: 'The same two lines, whatever the page looks like:',
    },
    reference: {
      title: 'The reference',
      lead: 'Attributes configure a widget, events carry results out and custom properties set its look. A page that sets a color is responsible for the contrast it gives. A widget that replaced one of the first set keeps the anchor of the old tag.',
    },
    columns: { kind: 'Kind', name: 'Name', default: 'Default', description: 'What it does' },
    kinds: { attribute: 'attribute', word: 'text', event: 'event', property: 'custom property' },
    empty: 'empty',
    descriptions: {
      'uptime-bar': 'The state of a service day by day, with a headline for today.',
      'team-clock': 'The local time of each person of a team and the hours that they share.',
      'repo-pulse': 'The stars of a repository and its commits of the last fourteen weeks.',
      'read-meter': 'The share of an article that was read and the minutes that are left.',
      'local-price': 'A price and the same price in the currency of the visitor.',
      'price-toggle': 'The price of a plan paid by the month or by the year, with one action.',
      'slot-picker': 'Days and their free times, for booking a call.',
      'waitlist-card': 'A field for an email address and the place in the line.',
      'otp-input': 'The cells of a one-time code that takes typing and paste.',
      'poll-card': 'A question with two to four answers and their shares after the vote.',
      'consent-card': 'A switch for each kind of cookie and one button that saves.',
      'cart-chip': 'A quantity with two buttons and the way to free shipping.',
      'launch-countdown': 'The days, hours and minutes to a moment.',
      'before-after': 'Two pictures under one divider that the visitor drags.',
      'audio-clip': 'One sound clip with a row of bars that is its seek bar.',
      'testimonial-card': 'One quote of a customer on a ticket.',
      'qr-share': 'A QR code of an address and a button that copies it.',
      'copy-command':
        'The install command for the chosen package manager and a button that copies it.',
      'whats-new': 'The latest updates and how many are new since the last visit.',
      'contrast-check': 'The contrast of two colors and whether it passes AA and AAA.',
      'pomodoro-timer': 'A work timer with breaks and a count of rounds.',
      'recipe-scale': 'Amounts of a recipe for the chosen number of servings.',
      'ask-dock': 'A search field over a page, with results and a scope.',
      'toast-stack': 'Notices of the host page as a stack that can be dismissed.',
      'reader-controls': 'Text size and theme of an article, with the share that was read.',
      'scroll-badge': 'A round link with text around an arrow.',
      'big-stat': 'A sentence in large type around one number that counts up.',
      'photo-stack': 'A stack of tilted photos with a step back and forward.',
    },
    notes: {
      'repo-pulse': 'The gallery instance has no `repo`, so it shows a sample marked "SAMPLE".',
      'slot-picker':
        'The times of the gallery instance are a sample, and the widget says so to assistive technology.',
      'poll-card': 'The votes of the gallery instance are a sample, and the widget says so.',
      'whats-new':
        'The updates of the gallery instance are a sample, and the widget says so to assistive technology.',
      'launch-countdown':
        'The gallery instance counts to a moment fourteen days after the visit and says "sample".',
      'toast-stack':
        'The notices of the gallery instance are a sample. `tone="light"` is for a light page, the default `dark` for a dark or a colorful one.',
      'reader-controls':
        'The article behind the gallery instance is a sample. Without `tone` the bar takes the tone that fits the theme it set.',
      'big-stat': 'The number of the gallery instance is a sample, and its note says so.',
      'ask-dock':
        'The gallery instance searches nothing yet. `tone="light"` is for a light page, the default `dark` for a dark or a colorful one.',
      'qr-share':
        'The code needs dark modules on a light ground. Decoding was verified with `jsqr` at 240 pixels; the longest address is {n} bytes of UTF-8.',
      'consent-card':
        'The widget is an interface: it stores nothing and is not a record of consent.',
      'local-price':
        'The line in the other currency takes the currency from the language of the browser, not from a location.',
      'testimonial-card':
        'The gallery instance shows bracketed placeholders and five sample stars.',
      'audio-clip':
        'The page sets `src`; a host policy has to allow its origin in `media-src`. The clip of the gallery is a file of this site.',
      'price-toggle': 'The gallery instance shows bracketed placeholders for the prices.',
      'waitlist-card':
        'The gallery instance shows the placeholder `[N]` until the page sets `position`.',
      'before-after': 'The page passes its two pictures in the slots `before` and `after`.',
      'photo-stack': 'The page passes its pictures in the slot `photo`.',
    },
    attributes: {
      'uptime-bar.days': 'The number of days the bars cover, 1 to 365.',
      'uptime-bar.src':
        'The address of a JSON feed with the days or with Statuspage incidents; a host policy allows its origin in `connect-src`.',
      'uptime-bar.data': 'The same JSON given in the page; empty shows a sample.',
      'read-meter.target':
        'The selector of the element that is read; empty takes the first `article`, else `main`.',
      'read-meter.wpm': 'The words a minute that the time is computed with.',
      'repo-pulse.repo': 'The repository as `owner/name`; empty shows a sample.',
      'local-price.amount': 'The price.',
      'local-price.currency': 'The currency code of the price.',
      'local-price.to': 'The second currency; empty takes it from the language of the browser.',
      'team-clock.zones':
        'A JSON list of up to 8 `{ city, zone }`; empty or a longer list shows three sample places.',
      'team-clock.hours': 'The hours in which a person counts as awake, as `HH:MM-HH:MM`.',
      'price-toggle.monthly': 'The price paid by the month.',
      'price-toggle.yearly': 'The price paid by the year.',
      'price-toggle.currency': 'The currency code of the prices.',
      'price-toggle.plan': 'The chosen period, `monthly` or `yearly`.',
      'price-toggle.href': 'The address the action opens; empty only fires `start`.',
      'slot-picker.slots':
        'A JSON list of up to 4 `{ day, times }` with up to 6 times each; empty or a longer list shows a sample.',
      'slot-picker.length': 'The minutes a call lasts.',
      'slot-picker.zone': 'The time zone of the times; empty takes the zone of the browser.',
      'waitlist-card.position':
        'The place in the line that the page reports; empty shows the placeholder `[N]`.',
      'otp-input.length': 'The number of cells of the code.',
      'otp-input.sent-to': 'Where the code was sent; empty draws no line.',
      'otp-input.resend': 'The seconds to wait before the code can be sent again.',
      'poll-card.question': 'The question.',
      'poll-card.options': 'A JSON list of two to four answers.',
      'poll-card.votes': 'A JSON list of the votes of the answers; empty shows a sample.',
      'poll-card.voted': 'The index, from 0, of the answer the visitor chose before.',
      'consent-card.categories':
        'A JSON list of up to 3 `{ id, label, locked, on }`; empty or a longer list shows three sample categories.',
      'cart-chip.qty': 'The quantity.',
      'cart-chip.min': 'The smallest quantity.',
      'cart-chip.max': 'The largest quantity.',
      'cart-chip.free-at': 'The quantity from which shipping is free; 0 draws no bar.',
      'launch-countdown.to': 'The moment as an ISO 8601 date and time.',
      'before-after.split': 'The place of the divider in percent.',
      'audio-clip.src': 'The address of the clip; empty shows placeholders.',
      'audio-clip.label': 'The title of the clip.',
      'audio-clip.peaks':
        'A JSON list of up to 64 numbers from 0 to 1 for the heights of the bars.',
      'testimonial-card.quote': 'The sentence the customer said.',
      'testimonial-card.name': 'The name of the customer.',
      'testimonial-card.job': 'The role of the customer.',
      'testimonial-card.rating': 'Stars out of five; empty draws none.',
      'qr-share.href': 'The address in the code; empty takes the address of the page.',
      'qr-share.label': 'The text under the code; empty shows the address without its scheme.',
      'qr-share.mark':
        'The mark in the middle of the code; `none` draws no plate, the slot `mark` holds another.',
      'copy-command.package': 'The name of the package to install.',
      'copy-command.managers': 'The package managers to offer, separated by commas.',
      'copy-command.manager': 'The manager chosen at first.',
      'contrast-check.fg': 'The color of the text.',
      'contrast-check.bg': 'The color behind the text.',
      'recipe-scale.items':
        'A JSON list of `{ name, amount, unit }`; empty shows three sample ingredients.',
      'recipe-scale.base': 'The servings that the amounts are written for.',
      'recipe-scale.serves': 'The chosen number of servings.',
      'recipe-scale.min': 'The smallest number of servings.',
      'recipe-scale.max': 'The largest number of servings.',
      'whats-new.items': 'A JSON list of `{ id, title }`, newest first; empty shows a sample.',
      'whats-new.src':
        'The address of the same JSON; a host policy allows its origin in `connect-src`.',
      'whats-new.storage-key':
        'A key under which the newest read item is kept; empty stores nothing.',
      'pomodoro-timer.minutes': 'The minutes of a round of work.',
      'pomodoro-timer.break': 'The minutes of a break.',
      'pomodoro-timer.rounds': 'The number of rounds.',
      'ask-dock.items':
        'A JSON list of `{ title, hint, href, scope }`; empty has nothing to search.',
      'ask-dock.src':
        'The address of the same JSON; a host policy allows its origin in `connect-src`.',
      'ask-dock.scopes': 'The scopes to offer; empty takes those of the items.',
      'ask-dock.scope': 'The chosen scope.',
      'ask-dock.suggestions': 'A JSON list of `{ label, query }` for the chips; empty draws none.',
      'ask-dock.max': 'The largest number of results.',
      'ask-dock.hotkey': 'A key that with `Ctrl` or `Cmd` moves the focus to the field.',
      'ask-dock.ask':
        'Fires `ask` for a query with no result, for a page that has something to answer with.',
      'ask-dock.tone': 'The tone of the glass, `dark` or `light`.',
      'ask-dock.clear':
        'Glass with no tint, in the dark tone only; the page answers for the contrast.',
      'toast-stack.items': 'A JSON list of `{ id, title, body, kind }`, newest first.',
      'toast-stack.max': 'The largest number of notices shown.',
      'toast-stack.duration':
        'The seconds a notice stays, at least 5; 0 keeps it until it is dismissed.',
      'toast-stack.tone': 'The tone of the glass, `dark` or `light`.',
      'toast-stack.clear':
        'Glass with no tint, in the dark tone only; the page answers for the contrast.',
      'reader-controls.target': 'The selector of the article whose size and theme the bar sets.',
      'reader-controls.sizes': 'The steps of the text size in percent.',
      'reader-controls.size': 'The size at first, in percent.',
      'reader-controls.themes':
        'Up to six theme names; the bar sets `data-reader-theme` on the article, and the page styles it.',
      'reader-controls.theme': 'The chosen theme; empty takes the first.',
      'reader-controls.wpm': 'The words a minute that the time is computed with.',
      'reader-controls.storage-key':
        'A key under which the size and the theme are kept; empty stores nothing.',
      'reader-controls.tone': 'The tone of the glass; empty follows the theme.',
      'reader-controls.clear':
        'Glass with no tint, in the dark tone only; the page answers for the contrast.',
      'scroll-badge.href': 'The address the badge opens; empty scrolls one window down.',
      'big-stat.value': 'The number that counts up; empty shows a placeholder.',
      'big-stat.href': 'The address the button opens; empty only fires `action`.',
      'big-stat.duration': 'The milliseconds of the count, at most 2000.',
      'photo-stack.index': 'The index, from 0, of the photo that is on top at first.',
    },
    shared: {
      'sample-text': 'The word that marks a sample; empty takes it from the language of the page.',
      'unavailable-text': 'The line shown when the data cannot be read.',
      'retry-label': 'The text of the button that asks again.',
    },
    words: {
      label: 'The text on a control or a small label.',
      labels: 'The texts on the controls, separated by commas.',
      text: 'A line of text.',
      name: 'A name that only assistive technology reads.',
      heading: 'The heading of the card.',
      cta: 'The text of the main button.',
      note: 'The line under the main content.',
      hint: 'The hint of the widget.',
      placeholder: 'The text of an empty field.',
      stamp: 'The word on the stamp of the card.',
      before: 'The words before the number.',
      unit: 'The unit after the number.',
      after: 'The words after the number.',
      footer: 'The line at the foot of the card.',
      'toast-stack.label': 'A name that only assistive technology reads.',
      'photo-stack.label': 'A name that only assistive technology reads.',
      'scroll-badge.label': 'A name that only assistive technology reads.',
    },
    events: {
      'read-meter.done': 'Fired each time the end of the article is reached.',
      'local-price.convert':
        'Fired with `{ from, to, amount, result, rate, date }` when a rate is applied.',
      'price-toggle.plan': 'Fired with `{ plan, price }` when the period changes.',
      'price-toggle.start': 'Fired with `{ plan, price }` on the action; it can be cancelled.',
      'slot-picker.pick': 'Fired with `{ day, time, zone }` when a time is chosen.',
      'waitlist-card.join': 'Fired with `{ email }` when a well formed address is sent.',
      'otp-input.complete':
        'Fired with `{ code }` when the last cell is filled, and again on the button or Enter.',
      'otp-input.resend': 'Fired when the visitor asks for another code.',
      'poll-card.vote': 'Fired with `{ index, option }` on the vote.',
      'consent-card.save': 'Fired with `{ choices }` on the save button.',
      'cart-chip.change': 'Fired with `{ qty }` when the quantity changes.',
      'launch-countdown.done': 'Fired once when the moment passes while the page is open.',
      'before-after.change': 'Fired with `{ split }` when the divider moves.',
      'audio-clip.play': 'Fired when the clip starts.',
      'audio-clip.pause': 'Fired when the clip is paused.',
      'audio-clip.ended': 'Fired when the clip ends.',
      'qr-share.copy': 'Fired with `{ href }` when the address is copied.',
      'copy-command.copy': 'Fired with `{ manager, command }` when the line is copied.',
      'contrast-check.result': 'Fired with `{ ratio, aa, aaa }` when the colors are compared.',
      'recipe-scale.change': 'Fired with `{ serves }` when the servings change.',
      'whats-new.read': 'Fired with `{ id }` when the items are marked read.',
      'pomodoro-timer.round': 'Fired with `{ round }` when a round ends.',
      'pomodoro-timer.done': 'Fired when the last round ends.',
      'ask-dock.search': 'Fired with `{ query, scope, count }` when the results change.',
      'ask-dock.pick':
        'Fired with `{ title, href, scope }` when a result is picked; it can be cancelled.',
      'ask-dock.ask': 'Fired with `{ query, scope }` for a query with no result, with `ask` set.',
      'toast-stack.dismiss': 'Fired with `{ id }` when a notice is dismissed.',
      'reader-controls.change': 'Fired with `{ size, theme }` when either changes.',
      'big-stat.action': 'Fired on the button; it can be cancelled.',
      'photo-stack.change': 'Fired with `{ index }` when the top photo changes.',
    },
    properties: {
      '--w-bg': 'The ground of the widget.',
      '--w-fg': 'The color of the text.',
      '--w-accent': 'The accent color.',
      '--w-on-accent': 'The text on the accent color.',
      '--w-font': 'The face of the text.',
      '--w-display': 'The face of the big element.',
      '--w-radius': 'The radius of the corners.',
      '--w-shadow': 'The shadow; `none` removes it.',
      '--w-focus': 'The color of the focus mark.',
      '--w-ok': 'The color of a day with no incident.',
      '--w-warn': 'The color of a degraded day.',
      '--w-down': 'The color of a day that was down.',
      '--w-track': 'The color of the unread part of the ring.',
      '--w-control-radius': 'The radius of the corners of the controls.',
      '--w-glass-tint':
        'The strength of the tint of the glass; without `clear` it cannot go under the verified value.',
      '--w-glass-blur': 'The blur behind the glass.',
    },
    policyLead: 'A host page with a Content Security Policy has to allow:',
    unavailable: {
      'repo-pulse':
        'The sample marked "SAMPLE" stays, with a line that says so and a button that asks again.',
      'local-price':
        'The price stays alone, with a line that says so and a button that asks again.',
      'uptime-bar': 'The sample stays, with a line that says so and a button that asks again.',
    },
    notLoaded: 'The widget did not load.',
    tiles: {
      notify: 'Notify me',
      article:
        'Signals hold a value and tell whoever read it when it changes. That is the whole trick: the page updates the one text that depends on the value, and nothing else. (sample article)',
    },
    open: 'open',
    toWidgets: 'The five widgets of the code deck are on [the widget page](/widgets).',
  },
  demos: {
    exposure: {
      title: demoTitles.exposure.en,
      description:
        'Aperture, shutter and ISO are three signals; the exposure value is computed from them.',
      hint: 'try the keys',
    },
    setlist: {
      title: demoTitles.setlist.en,
      description: "A band's running order: reorder the songs and keep an eye on the curfew.",
      hint: 'move a song',
      note: 'A moved row keeps its focus from 3.0.1 (#34). In 3.0.0 the focus is lost.',
    },
    fieldbook: {
      title: demoTitles.fieldbook.en,
      description: "A bird-watcher's tally that is still there after a reload.",
      hint: 'add a sighting, then reload',
    },
    typecase: {
      title: demoTitles.typecase.en,
      description: 'Set a headline, choose the ink and the stock, pull a proof.',
      hint: 'try the inks',
    },
    customs: {
      title: demoTitles.customs.en,
      description: 'Shadow DOM fields that a native form validates, submits and resets.',
      hint: 'leave a field wrong',
      note: 'A field whose own input is disabled, like the arrival date while in transit, is left out of FormData from 3.0.1 (#31). In 3.0.0 it is still sent.',
    },
    gels: {
      title: demoTitles.gels.en,
      description: 'Nested zones of a stage, each able to put a gel in front of its lamps.',
      hint: 'cycle the gels',
    },
    switchboard: {
      title: demoTitles.switchboard.en,
      description: 'Four lines, four fates of a request: answered, canceled, retried, refused.',
      hint: 'plug into a line',
    },
    catalog: {
      title: demoTitles.catalog.en,
      description:
        'Search the drawer, borrow a book, and meet a desk that closes and a rate limit.',
      hint: 'type, borrow, close the desk',
    },
    departures: {
      title: demoTitles.departures.en,
      description:
        'A board that shows the departures of the chosen harbor and drops an answer it no longer needs.',
      hint: 'switch harbors quickly',
    },
    darkroom: {
      title: demoTitles.darkroom.en,
      description:
        'A print goes through developer, stop bath and fixer; every hook leaves a line in the log.',
      hint: 'move the print',
    },
    seedpacket: {
      title: demoTitles.seedpacket.en,
      description:
        'A custom element that a page configures with attributes and hears through an event.',
      hint: 'edit the attributes',
    },
    atlas: {
      title: demoTitles.atlas.en,
      description: 'An island with a page per place: nested routes, a guard and a lazy view.',
      hint: 'a preview',
    },
  },
  home: {
    heroTitle: 'Reactive UI right on the DOM',
    lead: "Typed elements, signals and Web Components in one small package. Build a page, or embed a widget in someone else's.",
    start: 'Get started',
    installName: 'install command',
    cardNote: 'runs in the page',
    exampleLabel: 'A runnable ECMact example',
    exampleResult: 'Result',
    exampleSample: 'Sample data: an illustrative $49 per hour.',
    reveal: 'A signal changes. Only the text that reads it updates. Nothing else renders again.',
    revealHot: ['Only', 'reads', 'Nothing'],
    fanTitle: 'Widgets that keep their look on any page',
    fanLine: 'Each one is a custom element with its own Shadow DOM.',
    fanLabel: 'Widgets, each a link to its entry in the gallery',
    closingTitle: 'Start a project',
    guide: 'Read the guide',
    tryStarter: 'Try the starter',
    badgesLabel: 'Project status',
    pause: 'Pause motion',
  },
  meta: {
    tagline: 'Widgets for any website, in plain TypeScript',
    summary:
      'ECMact builds embeddable widgets and reactive interfaces in plain TypeScript: isolated styles, typed attributes and one script tag, with signals, a store, an HTTP client and a router built in. No runtime dependencies, no compiler.',
    examplesTitle: 'Examples',
    examplesDescription:
      'Live ECMact demos with their source: signals, stores, styled components, an HTTP client and forms.',
    atlasTitle: 'Pocket atlas',
    atlasDescription:
      'An ECMact example that is a branch of the routes of this site: nested routes, a guard, a lazy view and a query.',
    widgetsTitle: 'Widgets',
    widgetsDescription:
      'The same ECMact widgets embedded into seven unrelated sites, each with its own hostile CSS.',
    starterDescription:
      'The app that create-ecmact makes, running live in a frame, with a link to open it in a new tab.',
    notFound: 'Not found',
    docsSuffix: 'docs',
  },
};

/** The Russian texts. */
const ru: Messages = {
  nav: {
    docs: 'Документация',
    examples: 'Примеры',
    widgets: 'Виджеты',
    starter: 'Стартер',
    menu: 'Меню',
    close: 'Закрыть',
    label: 'Основная',
  },
  chrome: {
    home: 'ECMact, главная',
    theme: 'Сменить цветовую тему',
    themeAuto: 'Авто',
    themeLight: 'Светлая',
    themeDark: 'Тёмная',
    language: 'Сменить язык',
    languageName: 'EN',
  },
  footer: {
    tagline: 'Виджеты для любого сайта на чистом TypeScript. Лицензия MIT.',
    selfMade: 'Этот сайт написан на самом ECMact. ',
    source: 'Читать его исходники.',
    learn: 'Изучать',
    build: 'Строить',
    project: 'Проект',
    gettingStarted: 'Быстрый старт',
    components: 'Компоненты',
    signals: 'Сигналы',
    examples: 'Примеры',
    routing: 'Роутинг',
    state: 'Управление состоянием',
    http: 'HTTP-клиент',
    widgets: 'Виджеты',
    issues: 'Issues',
    security: 'Безопасность',
  },
  docs: {
    navLabel: 'Документация',
    onThisPage: 'На этой странице',
    pagerLabel: 'Предыдущая и следующая страница',
    edit: 'Править эту страницу на GitHub',
    pause: 'Остановить движение',
    skipArticle: 'Перейти к статье',
    skipToc: 'Перейти к разделам страницы',
    table: 'Таблица',
    topics: 'Темы',
    groups: {
      Start: 'Начало',
      Core: 'Основы',
      Application: 'Приложение',
      Delivery: 'Поставка',
      Reference: 'Справочник',
    },
    callouts: { note: 'Заметка', tip: 'Совет', warning: 'Внимание' },
  },
  code: {
    copy: 'Копировать',
    copied: 'Скопировано',
    failed: 'Не вышло',
    copyLabel: 'Копировать в буфер обмена',
    run: 'Запуск',
    stage: 'Живой пример',
    guide: 'Руководство',
    open: 'Работает на своей странице',
    play: 'Открыть в песочнице',
  },
  examples: {
    title: 'Примеры',
    lead: 'Каждый пример работает на своей сцене и не требует сети. Вкладка файла рядом с «Запуском» показывает исходник, который выполняется; его можно скопировать.',
    groups: {
      state: {
        title: groupTitles.state.ru,
        lead: 'Меняющиеся значения, а также тексты и строки, которые обновляются вместе с ними.',
      },
      interface: {
        title: groupTitles.interface.ru,
        lead: 'Стили, формы и контекст: то, что посетитель видит и трогает.',
      },
      requests: {
        title: groupTitles.requests.ru,
        lead: 'Обращения к серверу, который отвечает медленно, неверно или не отвечает вовсе. Каждый сервер здесь - функция внутри примера.',
      },
      lifecycle: {
        title: groupTitles.lifecycle.ru,
        lead: 'Что происходит, когда часть появляется, меняется и уходит, и как роутер выбирает страницу.',
      },
    },
  },
  atlas: {
    title: 'Карманный атлас',
    lead: 'Этот пример - ветка маршрутов сайта, поэтому у него свой адрес. Пройдитесь по острову, перезагрузите страницу и нажмите «Назад».',
    back: 'Назад к примерам',
    source: 'Исходник этого примера',
  },
  starter: {
    close: 'Закрыть',
    newTab: 'Открыть в новой вкладке',
    frameTitle: 'Приложение стартера, запущенное вживую',
    loading: 'Загрузка',
    failedTitle: 'Стартер не загрузился',
    failedText: 'Откройте его в новой вкладке или повторите.',
    retry: 'Повторить',
    heading: 'Стартер',
    leadBefore: 'Приложение, которое создаёт ',
    leadAfter: ', запущенное вживую.',
  },
  notFound: {
    title: 'Страница не найдена',
    lead: 'По этому адресу ничего нет.',
    home: 'На главную',
    docs: 'Читать документацию',
  },
  widgets: {
    title: 'Виджеты',
    lead: 'Двадцать два виджета, у каждого своя задача и свой облик, встроены в семь несвязанных сайтов. Каждая страница ниже - отдельный документ со своей таблицей стилей, и каждая таблица враждебна: она глобально перекрашивает кнопки, поля ввода и текст. Разметка виджетов остаётся своей, а от страницы они принимают только пользовательские свойства CSS.',
    openFull: 'Открыть страницу отдельно',
    hosts: {
      cafe: {
        title: 'Пекарня: шалфейно-зелёный и белый',
        text: 'Расписание закваски, счётчик рядов для вязального кружка, подсказка кроссворда дня и лунный круг для календаря выпечки в цветах шалфея и терракоты. Страница перекрашивает все кнопки и поля.',
      },
      terminal: {
        title: 'Операционная панель: тёмный сланец и индиго',
        text: 'Лампа состояния, читающая ленту печи, телеграфный ключ для сигнала смены, карта грифа для студийной гитары и лунный круг на панели, где свои стили заданы для кнопок, полей и span.',
      },
      zine: {
        title: 'Журнал: чёрный шрифт и один красный',
        text: 'Расчёт тиража, расписание хлеба, подсказка кроссворда и телеграфный ключ в журнале, который через !important навязывает свой шрифт каждому абзацу и span.',
      },
      kids: {
        title: 'Детский музей: небесно-голубой и солнечный',
        text: 'Счётчик рядов, карта грифа, лампа состояния и расчёт тиража на странице из больших округлых форм, где каждый span и div красится через !important.',
      },
      travel: {
        title: 'Туристическое бюро: океан и песок',
        text: 'Полоса погоды, конвертер валют, кодовая панель для ячейки с ключом и короткий фильм, который загружается только по нажатию Play, на странице, у которой свои шрифт и цвета и которая через !important перекрашивает каждую кнопку и span.',
      },
      portfolio: {
        title: 'Портфолио: чёрный и лайм',
        text: 'Бейдж с именем, дерево ссылок, лист с кодом и карточка проекта и собственный плеер владельца во фрейме с `sandbox` на тёмной странице, которая задаёт свой шрифт каждому элементу и через !important переделывает каждую кнопку, подпись, список и ссылку.',
      },
      newsroom: {
        title: 'Редакция: серая газетная бумага',
        text: 'Лента заметок о релизах, список записей блога, график рынка, лента соцсети и бланк подписки среди заголовков ежедневной газеты, на странице из газетной бумаги со своими засечками, которая через !important перекрашивает каждое поле, ссылку и кнопку. График и лента обращаются к публичному сервису, когда оказываются у окна; если это запрещено, они остаются на примере данных.',
      },
    },
    embedTitle: 'Что делает каждая страница-хост',
    embedCaption: 'любая страница',
    embedLead: 'Одни и те же две строки на любой странице:',
    referenceTitle: 'Двадцать два виджета',
    referenceLead:
      'Атрибуты настраивают виджет, события передают результат наружу, пользовательские свойства задают оформление. У каждого виджета свой набор. Виджет, заменивший виджет первой галереи, сохраняет якорь старого тега.',
    note: {
      title: 'Четыре виджета читают живые данные.',
      text: 'Каждый начинается с помеченного образца и обращается к своему сервису только когда это нужно; браузер посетителя при этом отправляет сервису свой адрес. Странице хоста с Content Security Policy нужно разрешить источники, перечисленные в справочнике каждого виджета, иначе виджет остаётся на образце и говорит об этом (исключение - плеер, см. его справочник).',
    },
    services: {
      'market-chart':
        'Coinbase Exchange (api.exchange.coinbase.com): свечи, когда график подходит к окну и ещё раз для каждого другого диапазона, который выберет посетитель.',
      'sky-feed':
        'Bluesky (public.api.bsky.app): посты, и cdn.bsky.app: их картинки, когда лента подходит к окну.',
      'now-playing':
        'Плеер владельца (spotify-widget.eternalvision.cc) во фрейме с `sandbox`, когда виджет подходит к окну. Фрейм получает `sandbox="allow-scripts allow-same-origin"`: без `allow-same-origin` страница плеера не обращается к своему API, а с ним она остаётся на origin сервиса владельца, а не на origin страницы хоста.',
      'film-strip':
        'Пробный фильм MDN (interactive-examples.mdn.mozilla.net), только после нажатия Play.',
    },
    policyLead: 'Странице хоста с Content Security Policy нужно разрешить:',
    unavailable: {
      'market-chart':
        'Если источник запрещён, сети нет или лимит запросов исчерпан, график оставляет образец свечей, говорит, что это образец, и предлагает «Повторить».',
      'sky-feed':
        'Если источник запрещён или сервис не отвечает, лента оставляет образец поста, говорит об этом и предлагает «Повторить»; картинка, которая не загрузилась, оставляет на карточке фиолетовую плашку.',
      'now-playing':
        'Если фрейм не загрузился вовремя, рама оставляет панель покоя, говорит, что плеер недоступен, и предлагает «Повторить». Chromium и WebKit посылают событие load и для фрейма, который запретила политика, поэтому там виджет не отличает его от работающего плеера: под фреймом остаётся его собственная панель «Не играет», а браузер может нарисовать поверх неё свою страницу ошибки.',
      'film-strip':
        'Если фильм не загрузить или не воспроизвести, остаётся постер со строкой об этом и кнопкой «Повторить»; до нажатия Play ничего не запрашивается.',
    },
    former: 'Заменяет <{tag}>, виджет первой галереи.',
    columns: {
      kind: 'Вид',
      name: 'Имя',
      default: 'По умолчанию',
      description: 'Что делает',
    },
    kinds: { attribute: 'атрибут', event: 'событие', property: 'пользовательское свойство' },
    empty: 'пусто',
    descriptions: {
      'print-quote':
        'Расчёт тиража: ступени цены в виде карточек с радиокнопками, краски, бумага и кнопка расчёта.',
      'moon-dial': 'Фаза луны на выбранный день, кольцо из 29 дней месяца и кнопки для перехода.',
      'proof-clock':
        'Расписание хлеба на закваске, отсчитанное назад от момента выхода из печи, с ползунком для кухни.',
      'row-counter': 'Одна большая круглая кнопка считает ряды вязального узора и помнит их.',
      'feed-lamp': 'Лампа показывает состояние JSON-ленты, каждый сбой - своими словами.',
      'morse-key':
        'Телеграфный ключ. Его зажимают указателем или пробелом: короткое нажатие даёт точку, долгое - тире, а пауза превращает знаки в букву.',
      'fret-map':
        'Гриф гитары с нотами выбранной тональности и гаммы. Тоника выделена другим цветом, есть плашки тональностей и список гамм.',
      'clue-box':
        'Одна подсказка кроссворда с клеткой на каждую букву. Буквы набирают, между клетками переходят стрелками, ответ проверяют, не узнавая его, или открывают.',
      'blog-roll':
        'Последние записи блога списком, с числом на полях каждой строки. Записи приходят из атрибута.',
      'news-wire':
        'Заметки о релизах в виде транспортной линии: свежий релиз стоит булавкой на своей остановке, а нажатие на остановку открывает её заметки.',
      'name-badge':
        'Бейдж на ленте, который переворачивается: имя, должность и ссылка спереди, теги и пара слов сзади.',
      'link-tree':
        'Веточка глиняных листьев, каждый лист - ссылка на профиль, и он подпрыгивает, когда на него наводят.',
      'market-chart':
        'Цена инструмента за день, неделю, месяц или три месяца: линия на тёмной стеклянной панели. Сначала показываются примерные данные, а когда виджет оказывается у окна, он один раз спрашивает Coinbase Exchange, поэтому браузер посетителя сообщает этому сервису свой адрес.',
      'sky-feed':
        'Один пост за раз из публичной ленты аккаунта Bluesky на плоской фиолетовой раме, со стрелками к другим постам. Сначала показан примерный пост; когда виджет оказывается у окна, он один раз обращается к public.api.bsky.app, поэтому браузер посетителя сообщает этому сервису и хосту картинок cdn.bsky.app свой адрес; картинки запрашиваются без реферера.',
      'rate-swap':
        'Конвертер валют: сумма, кнопка на каждую валюту, кнопка обмена и результат, который выкатывается по цифрам. Курсы - образцы, не живые данные.',
      'project-card':
        'Карточка-лист для одного проекта: вся карточка - ссылка, и она наклоняется к указателю.',
      'pin-pad':
        'Клавиатура для четырёхзначного кода: цифры по очереди заполняют ячейки, а клавиша проверки говорит, верен ли код.',
      'weather-strip':
        'Матовая панель на фоне рассвета: три города, полоса из пяти дней и тонкая цифра. Прогноз выдуманный, и виджет об этом говорит.',
      'code-sheet':
        'Файлы стопкой листов-карточек, у каждого своя вкладка, открытый лежит сверху. Код показывается как текст, длинная строка прокручивается внутри листа, а кнопка копирует код.',
      'mail-slip':
        'Бланк подписки на конверте, клапан которого открывается и закрывается. Он проверяет адрес и посылает событие, но ничего не отправляет: это демонстрация.',
      'now-playing':
        'Собственный плеер Spotify владельца во фрейме с `sandbox`, в стеклянной раме под ночным небом. Пока плеер не загрузился, виджет показывает панель покоя.',
      'film-strip':
        'Короткий фильм CC0 с кнопкой Play, ползунком и выключением звука. Показывает постер и загружает ролик только по нажатию Play.',
    },
    attributes: {
      'print-quote.currency':
        'Код валюты по ISO 4217. Пустое значение считается значением по умолчанию; код, неизвестный браузеру, показывается как есть.',
      'print-quote.base':
        'Цена одного экземпляра на ступени 100. В заменённом виджете `price-calculator` это была цена места в месяц. Пустое или неверное значение считается значением по умолчанию.',
      'print-quote.heading':
        'Заголовок билета. Это не `title`, который показал бы подсказку над всем виджетом.',
      'moon-dial.date':
        'День, с которого начать, например `2026-11-20`. Сегодня, если не задан или неверен.',
      'moon-dial.hemisphere':
        '`north` или `south`, чтобы отразить луну. Любое другое значение считается `north`.',
      'proof-clock.to':
        'Когда хлеб выйдет из печи: `2027-01-01`, `2027-01-01T18:00:00` или момент со смещением. Через десять часов от текущего момента, если не задан или неверен; момент в прошлом показывает хлеб готовым.',
      'proof-clock.label': 'Заголовок над часами.',
      'row-counter.pattern':
        'Название узора. Под ним счёт хранится в браузере, поэтому после перезагрузки он продолжается.',
      'row-counter.repeat':
        'Сколько рядов в повторе, до 24. `0`, отрицательное или неверное значение не показывает повтор.',
      'feed-lamp.src':
        'Адрес ленты, от него зависит, что показано. Суффикс `#lag=1500` задерживает запрос на указанное число миллисекунд: так статичный файл показывает медленный ответ.',
      'feed-lamp.feeds':
        'Примеры лент во вкладках: `ok=a.json, missing=b.json`. Первая показывается, когда `src` пуст; при смене `src` выбор вкладки снимается.',
      'feed-lamp.retries':
        'Сколько повторов делается после сбоя сети, таймаута или статуса 5xx, не больше 5. Неверное значение считается значением по умолчанию.',
      'feed-lamp.slow':
        'Через сколько миллисекунд лампа сообщает, что ответ медленный. Неверное значение считается значением по умолчанию.',
      'feed-lamp.timeout':
        'Через сколько миллисекунд попытка считается неудачной. Неверное значение считается значением по умолчанию.',
      'morse-key.wpm':
        'Скорость в словах в минуту, от 1 до 40. Единица равна 1200 мс, делённым на это число; нажатие в две единицы даёт тире, пауза в три единицы заканчивает букву. Неверное значение считается равным 12.',
      'fret-map.key':
        'Тональность: буква от A до G с необязательным `#` или `b`, в любом регистре. Неизвестное значение считается `A`.',
      'fret-map.scale':
        '`major`, `minor`, `pentatonic` (минорная пентатоника) или `blues`. Неизвестное значение считается `pentatonic`.',
      'fret-map.tuning':
        '`standard`, `drop-d` или `dadgad`. Неизвестное значение считается `standard`.',
      'fret-map.preset':
        'Тональность и гамма вместе: `a-minor-pentatonic`, `e-blues`, `c-major` или `d-minor`. Атрибут приоритетнее `key` и `scale`; неизвестное имя игнорируется. Смена любого атрибута отменяет выбор посетителя.',
      'clue-box.clue':
        'Текст подсказки; после него добавляется число букв. При смене клетки очищаются.',
      'clue-box.answer':
        'Ответ: только его буквы, любого письма, до восьми; пробелы, цифры и знаки отбрасываются. Значение без букв считается `PEAR`. При смене клетки очищаются.',
      'blog-roll.heading': 'Заголовок списка.',
      'blog-roll.intro':
        'Строка под заголовком. `Newest first`, когда записи заданы, и пометка, что это образец, когда нет.',
      'blog-roll.posts':
        'Записи в JSON: `[{"title":"…","date":"2026-12-02","minutes":6,"href":"/blog/x"}]`, не больше шести. `title` обязателен; `date` в виде `YYYY-MM-DD`; `href` используется, только если это `https:` или путь на странице-хосте. Пустое или неверное значение показывает три записи-образца, `[]` показывает пустое состояние.',
      'blog-roll.all':
        'Адрес ссылки на все записи, по тому же правилу, что и `href`. Без него ссылки нет.',
      'blog-roll.all-label': 'Текст этой ссылки.',
      'news-wire.heading': 'Заголовок над линией.',
      'news-wire.intro':
        'Строка под заголовком. `Newest first`, когда релизы заданы, и пометка, что это образец, когда нет.',
      'news-wire.releases':
        'Релизы, свежий первым, в JSON: `[{"version":"2.0","title":"…","notes":["…"]}]`, не больше восьми, по шесть заметок в каждом. Релизу нужны версия или название; у релиза без заметок нечего раскрывать. Пустое или неверное значение показывает три релиза-образца, `[]` показывает пустое состояние.',
      'news-wire.all':
        'Адрес ссылки на все релизы; используется, только если это `https:` или путь на странице-хосте. Без него ссылки нет.',
      'news-wire.all-label': 'Текст этой ссылки.',
      'name-badge.name':
        'Имя, на двух строках. Без него показывается бейдж-образец, и он об этом говорит.',
      'name-badge.role': 'Строка под именем.',
      'name-badge.initials': 'До трёх букв для круглого значка. Если пусто, берутся из имени.',
      'name-badge.href':
        'Адрес ссылки на лицевой стороне; используется, только если это `https:` или путь на странице-хосте. Без него ссылки нет.',
      'name-badge.link-label': 'Текст этой ссылки.',
      'name-badge.tags': 'До трёх тегов для оборота, через запятую.',
      'name-badge.bio': 'Короткий текст для оборота.',
      'link-tree.heading':
        'Заголовок. Пусто для списка страницы-хоста; для образца показывается заголовок-образец.',
      'link-tree.intro': 'Строка под заголовком.',
      'link-tree.links':
        'Ссылки в JSON: `[{"label":"Code","href":"https://…","icon":"code"}]`, не больше четырёх. Нужны `label` и `href`, который `https:` или путь на странице-хосте; остальное отбрасывается. `icon` - `code`, `work`, `music` или `pkg`, а неизвестный даёт простую ссылку. Пустое или неверное значение показывает четыре листа-образца, `[]` показывает пустое состояние.',
      'market-chart.product':
        'Инструмент: два кода через дефис, например `ETH-EUR`. Пустое значение и любой другой текст считаются `BTC-USD`; текст страницы никогда не попадает в адрес запроса.',
      'market-chart.range':
        'Диапазон, который показан первым: `1D`, `1W`, `1M` или `3M`. Любое другое значение считается `1D`. Посетитель может выбрать другой; каждый диапазон запрашивается один раз, когда его впервые показывают.',
      'sky-feed.actor':
        'Хэндл или DID аккаунта Bluesky, например `esa.int`. Пустое значение и любой другой текст считаются `esa.int`. Показываются только посты с картинкой, не больше десяти.',
      'rate-swap.amount':
        'Сумма к отправке, текстом. Запятая перед ровно тремя цифрами - разделитель тысяч (`1,000` - это тысяча), любая другая запятая считается точкой. Пустое значение или не число считается как `100`.',
      'rate-swap.from':
        'Валюта отправки: `EUR`, `USD`, `GBP`, `CZK`, `PLN` или `CHF`, в любом регистре. Любое другое значение считается как `EUR`.',
      'rate-swap.to':
        'Валюта получения, из того же списка. Любое другое значение считается как `CZK`. Курсы - образцы, так и подписаны, ни один сервис не запрашивается.',
      'project-card.heading': 'Заголовок. Пустое значение считается значением по умолчанию.',
      'project-card.text':
        'Одно-два предложения о проекте. Пустое значение считается значением по умолчанию.',
      'project-card.kind':
        'Маленькая подпись над заголовком. Пустое значение считается значением по умолчанию.',
      'project-card.tags':
        'Список через запятую; первые четыре показываются плашками. Пустое значение не показывает ничего.',
      'project-card.href':
        'Куда ведёт карточка. Используется только адрес `https:` или путь страницы-хозяина, например `/projects/ecmact`; всё остальное оставляет карточку без ссылки.',
      'project-card.cta': 'Слова у стрелки. Пустое значение считается значением по умолчанию.',
      'pin-pad.code':
        'Верный код: ровно четыре цифры. Любое другое значение считается как `2580`. Код только сравнивается на странице и никуда не отправляется.',
      'pin-pad.heading': 'Строка над ячейками. Пустое значение считается значением по умолчанию.',
      'weather-strip.city':
        'Город: `Prague`, `Oslo` или `Lisbon`, в любом регистре. Пустое или неизвестное значение считается `Prague`. Изменение отменяет выбор посетителя.',
      'weather-strip.units':
        '`c` для градусов Цельсия или `f` для Фаренгейта. Всё остальное считается `c`.',
      'code-sheet.files':
        'Файлы в виде JSON, `[{"name":"main.ts","code":"..."}]`, не больше трёх. Код показывается как текст, не как разметка. Пустое или неверное значение показывает три файла-образца.',
      'code-sheet.file':
        'Имя файла, который открыт первым. Отсутствующее или неизвестное имя открывает первый файл. Изменение отменяет выбор посетителя.',
      'mail-slip.heading': 'Заголовок письма. Пустое значение считается значением по умолчанию.',
      'mail-slip.text': 'Строка под заголовком. Пустое значение считается значением по умолчанию.',
      'mail-slip.button': 'Слова на кнопке. Пустое значение считается `Subscribe`.',
    },
    events: {
      'print-quote.quote':
        '`{ copies, inks, stock, perCopy, total, currency }`, когда посетитель запрашивает расчёт; заменяет `detail` `{ seats, yearly, total, currency }` виджета `price-calculator`.',
      'moon-dial.change': '`{ date, day, phase }`, когда посетитель переходит на другой день.',
      'proof-clock.done':
        'Когда хлеб готов. Срабатывает снова, если `to` сдвинуть на более поздний момент и тот тоже пройдёт.',
      'row-counter.row': '`{ pattern, count }`, когда счёт меняется.',
      'feed-lamp.loaded': '`{ src, title }`, когда лента прочитана.',
      'morse-key.letter':
        '`{ pattern, letter, message }`, когда буква готова; `letter` равен `?`, если знаки не образуют букву; `message` хранит последние двенадцать.',
      'fret-map.change':
        '`{ key, scale, tuning, notes }`, когда посетитель выбирает другую тональность или гамму.',
      'clue-box.solved':
        '`{ answer }`, когда набранное слово становится ответом. Срабатывает снова, только если слово перестало быть верным и стало верным опять; кнопка «Reveal» его не вызывает.',
      'news-wire.toggle': '`{ version, open }`, когда остановку открывают или закрывают.',
      'name-badge.flip': '`{ back }`, когда бейдж переворачивают: `true` для оборота.',
      'market-chart.range-change': '`{ range }`, когда посетитель выбирает другой диапазон.',
      'sky-feed.post-change': '`{ index }`, когда посетитель переходит к другому посту.',
      'rate-swap.convert':
        '`{ from, to, amount, result, rate }`, когда посетитель меняет сумму или валюту; пока сумма не число, `amount` и `result` равны `null`.',
      'pin-pad.check':
        '`{ correct }`, когда посетитель нажимает клавишу проверки при четырёх набранных цифрах. Цифр в detail нет.',
      'weather-strip.change': '`{ city, day, units }`, когда посетитель выбирает город или день.',
      'code-sheet.change': '`{ file }`, когда посетитель открывает другой файл.',
      'code-sheet.copy':
        '`{ file }`, когда код файла скопирован; если браузер отказал, события нет.',
      'mail-slip.subscribe':
        '`{ email }`, когда посетитель отправляет верный адрес. Никуда ничего не уходит: виджет - демонстрация.',
    },
    properties: {
      'print-quote.--w-bg': 'Цвет билета.',
      'print-quote.--w-fg': 'Цвет текста и карточек ступеней цены.',
      'print-quote.--w-accent': 'Выбранная ступень цены и кнопка.',
      'print-quote.--w-on-accent': 'Текст на выбранной карточке и на кнопке.',
      'print-quote.--w-font': 'Семейство шрифтов текста.',
      'print-quote.--w-display': 'Семейство шрифтов цены и чисел на карточках.',
      'print-quote.--w-radius': 'Скругление билета.',
      'moon-dial.--w-bg': 'Основной цвет ночного неба.',
      'moon-dial.--w-fg': 'Цвет текста, делений и кольца.',
      'moon-dial.--w-accent': 'Ручка, пройденная часть кольца и кнопка «Today».',
      'moon-dial.--w-on-accent': 'Текст кнопки «Today».',
      'moon-dial.--w-font': 'Семейство шрифтов.',
      'proof-clock.--w-bg': 'Цвет карточки.',
      'proof-clock.--w-fg': 'Цвет текста, пройденные этапы и ручка ползунка.',
      'proof-clock.--w-accent': 'Большая форма, идущий этап и заливка ползунка.',
      'proof-clock.--w-on-accent': 'Текст на большой форме и на этапах.',
      'proof-clock.--w-accent-text': 'Температура на карточке: более тёмный оттенок акцента.',
      'proof-clock.--w-font': 'Семейство шрифтов.',
      'row-counter.--w-bg': 'Цвет поля под вязаным узором.',
      'row-counter.--w-fg': 'Цвет текста и нижний край кнопок.',
      'row-counter.--w-accent': 'Пунктирное кольцо и точки повтора.',
      'row-counter.--w-font': 'Семейство шрифтов.',
      'feed-lamp.--w-bg': 'Цвет панели.',
      'feed-lamp.--w-fg':
        'Цвет текста. Лампа сохраняет свои цвета: зелёный, янтарный, красный и пурпурный.',
      'feed-lamp.--w-font': 'Семейство шрифтов.',
      'feed-lamp.--w-radius': 'Скругление панели.',
      'morse-key.--w-bg': 'Цвет поля.',
      'morse-key.--w-fg': 'Цвет текста, курсора и рамки фокуса.',
      'morse-key.--w-key': 'Цвет ключа и ленты.',
      'morse-key.--w-on-key': 'Текст на ключе и знаки на ленте.',
      'morse-key.--w-accent': 'Знак, который сейчас удерживается.',
      'morse-key.--w-font': 'Семейство шрифтов.',
      'fret-map.--w-bg': 'Цвет карточки.',
      'fret-map.--w-fg': 'Цвет текста, порожка и рамки фокуса.',
      'fret-map.--w-accent': 'Ноты гаммы и выбранная тональность.',
      'fret-map.--w-on-accent': 'Текст на нотах и на выбранной тональности.',
      'fret-map.--w-root': 'Нота-тоника.',
      'fret-map.--w-font': 'Семейство шрифтов.',
      'clue-box.--w-bg': 'Цвет коробки.',
      'clue-box.--w-fg': 'Цвет текста.',
      'clue-box.--w-accent': 'Верная буква, кнопка «Check» и рамка фокуса.',
      'clue-box.--w-on-accent': 'Текст на верной букве и на кнопке «Check».',
      'clue-box.--w-cell': 'Цвет пустой или заполненной клетки.',
      'clue-box.--w-wrong': 'Неверная буква: её текст и кольцо.',
      'clue-box.--w-font': 'Семейство шрифтов.',
      'blog-roll.--w-bg': 'Цвет бумаги.',
      'blog-roll.--w-fg': 'Цвет текста и линии под заголовком.',
      'blog-roll.--w-accent': 'Число, линия под заголовком и ссылка.',
      'blog-roll.--w-font': 'Семейство шрифтов.',
      'news-wire.--w-bg': 'Цвет карты.',
      'news-wire.--w-fg': 'Цвет линии, булавки и текста.',
      'news-wire.--w-font': 'Семейство шрифтов.',
      'name-badge.--w-bg': 'Цвет лицевой стороны.',
      'name-badge.--w-back': 'Цвет оборота.',
      'name-badge.--w-fg': 'Чернила: текст, контуры и кнопка.',
      'name-badge.--w-accent': 'Круглый значок и второй тег.',
      'name-badge.--w-font': 'Семейство шрифтов.',
      'link-tree.--w-bg': 'Цвет глины.',
      'link-tree.--w-fg': 'Цвет текста и линий значков.',
      'link-tree.--w-font': 'Семейство шрифтов.',
      'market-chart.--w-bg': 'Цвет панели под стеклом.',
      'market-chart.--w-fg': 'Цвет текста.',
      'market-chart.--w-accent': 'Линия, перо на её конце и рост.',
      'market-chart.--w-down': 'Падение.',
      'market-chart.--w-font': 'Семейство шрифтов.',
      'sky-feed.--w-bg': 'Цвет рамы и стрелок.',
      'sky-feed.--w-fg': 'Текст на карточке.',
      'sky-feed.--w-accent': 'Лист за карточкой, аватар и рамка фокуса.',
      'sky-feed.--w-font': 'Семейство шрифтов.',
      'rate-swap.--w-bg': 'Цвет пластика.',
      'rate-swap.--w-fg': 'Цвет текста.',
      'rate-swap.--w-accent': 'Стрелки обмена и рамка фокуса.',
      'rate-swap.--w-font': 'Семейство шрифтов.',
      'project-card.--w-bg': 'Цвет карточки под её светом.',
      'project-card.--w-fg': 'Цвет текста.',
      'project-card.--w-accent': 'Стрелка, текст ссылки и рамка фокуса.',
      'project-card.--w-font': 'Семейство шрифтов текста.',
      'project-card.--w-display': 'Семейство шрифтов заголовка.',
      'pin-pad.--w-bg': 'Цвет корпуса.',
      'pin-pad.--w-fg': 'Цвет текста.',
      'pin-pad.--w-accent': 'Заполненные ячейки и клавиша проверки.',
      'pin-pad.--w-font': 'Семейство шрифтов.',
      'weather-strip.--w-font': 'Семейство шрифтов.',
      'code-sheet.--w-font': 'Семейство шрифтов кода и вкладок.',
      'mail-slip.--w-font': 'Семейство шрифтов.',
    },
    themeTitle: 'Пользовательские свойства',
    themeLead:
      'Их задают на элементе виджета или на любом из его предков. У каждого свойства есть значение по умолчанию, поэтому, если их не задать, виджет сохраняет исходный вид. Цвет, из-за которого текст плохо читается, - выбор страницы: контраст 4.5:1 виджет обеспечивает только со своими цветами или с цветами, которые его дают.',
  },
  deck: {
    widgets: {
      crumb: 'ecmact / widgets',
      headline: ['Двадцать восемь виджетов.', 'Возьмите любой.'],
      lead: 'Все карточки живые. Возьмите любую и поставьте куда хотите, тяните бумагу, чтобы осмотреться.',
    },
    examples: {
      crumb: 'ecmact / examples',
      headline: ['Двенадцать маленьких приложений.', 'Читайте код, открывайте пример.'],
      lead: 'В каждой карточке - настоящий код одного примера. Откройте его отсюда или найдите в списке ниже.',
    },
    column: {
      line: 'Листайте.',
      lead: 'Все карточки живые. Здесь они стоят одним столбцом, и страница прокручивается как обычно.',
    },
    toolbar: 'Сцена',
    hold: 'Замереть',
    tidy: 'По местам',
    replay: 'Повторить',
    zoomOut: 'Уменьшить',
    zoomIn: 'Увеличить',
    grip: 'Передвинуть {tag} стрелками',
    moved: '{tag} сдвинут {direction}',
    directions: { left: 'влево', right: 'вправо', up: 'вверх', down: 'вниз' },
    edge: '{tag} у края поля',
    chip: { widgets: '↓ те же двадцать восемь списком', examples: '↓ двенадцать примеров списком' },
    slots: { widgets: 'Двадцать восемь виджетов', examples: 'Семнадцать карточек' },
    listTitle: 'Все виджеты списком',
    sections: {
      show: { label: '01 · показать', heading: 'Цифры, на которые смотрят' },
      ask: { label: '02 · спросить', heading: 'Формы, которые заполняют до конца' },
      sell: { label: '03 · продать', heading: 'Продать, запустить, показать' },
      build: { label: '04 · делать', heading: 'Для самой работы' },
      liquid: {
        label: '05 · liquid',
        heading: 'Стекло поверх страницы',
        lead: 'ask-dock: поиск по документации, плавающий поверх того, что показано на странице. Стекло берёт цвет у того, что под ним.',
      },
      editorial: {
        label: '06 · editorial',
        heading: 'Крупный шрифт, наклонные снимки',
        lead: 'Для сайтов о путешествиях, еде и студиях: широкие заглавные с одним жирным словом, киноплёночное зерно, снимки, брошенные на стол, и крутящийся значок.',
      },
    },
    note: {
      title: 'Три виджета читают живые данные.',
      text: 'Каждый обращается к своему сервису, только когда карточка подходит к окну, и тогда браузер посетителя отправляет сервису свой адрес. Странице-хосту с Content Security Policy нужно разрешить origin из справки виджета; без этого он остаётся в начальном состоянии и пишет об этом.',
    },
    services: {
      'uptime-bar':
        'GitHub Status (www.githubstatus.com) за инцидентами для экземпляра галереи, когда карточка подходит к окну.',
      'repo-pulse':
        'GitHub (api.github.com) за звёздами и коммитами, когда задан `repo` и карточка подходит к окну.',
      'local-price':
        'Frankfurter (api.frankfurter.dev) за справочным курсом, когда карточка подходит к окну.',
    },
    embed: {
      title: 'Что делает каждая страница-хост',
      caption: 'любая страница',
      lead: 'Одни и те же две строки на любой странице:',
    },
    reference: {
      title: 'Справка',
      lead: 'Атрибуты настраивают виджет, события передают результаты наружу, а пользовательские свойства задают вид. За контраст при своих цветах отвечает страница. Виджет, заменивший старый, сохраняет его якорь.',
    },
    columns: { kind: 'Вид', name: 'Имя', default: 'По умолчанию', description: 'Что делает' },
    kinds: {
      attribute: 'атрибут',
      word: 'текст',
      event: 'событие',
      property: 'пользовательское свойство',
    },
    empty: 'пусто',
    descriptions: {
      'uptime-bar': 'Состояние сервиса по дням и строка о сегодняшнем дне.',
      'team-clock': 'Местное время каждого в команде и общие часы.',
      'repo-pulse': 'Звёзды репозитория и коммиты за последние четырнадцать недель.',
      'read-meter': 'Доля прочитанной статьи и сколько минут осталось.',
      'local-price': 'Цена и та же цена в валюте посетителя.',
      'price-toggle': 'Цена тарифа за месяц или за год и одна кнопка.',
      'slot-picker': 'Дни и свободное время в них, чтобы записаться на звонок.',
      'waitlist-card': 'Поле для адреса почты и место в очереди.',
      'otp-input': 'Ячейки одноразового кода, принимающие ввод и вставку.',
      'poll-card': 'Вопрос с двумя-четырьмя ответами и их долями после голоса.',
      'consent-card': 'Переключатель на каждый вид cookie и одна кнопка сохранения.',
      'cart-chip': 'Количество с двумя кнопками и путь до бесплатной доставки.',
      'launch-countdown': 'Дни, часы и минуты до назначенного момента.',
      'before-after': 'Две картинки под одним разделителем, его перетаскивает посетитель.',
      'audio-clip': 'Один аудиофрагмент с рядом столбиков вместо ползунка.',
      'testimonial-card': 'Одна цитата клиента на билете.',
      'qr-share': 'QR-код адреса и кнопка, копирующая его.',
      'copy-command': 'Команда установки для выбранного пакетного менеджера и кнопка копирования.',
      'whats-new': 'Последние обновления и сколько из них новых с прошлого визита.',
      'contrast-check': 'Контраст двух цветов и проходит ли он AA и AAA.',
      'pomodoro-timer': 'Рабочий таймер с перерывами и счётом раундов.',
      'recipe-scale': 'Количества продуктов для выбранного числа порций.',
      'ask-dock': 'Поле поиска поверх страницы с результатами и областью поиска.',
      'toast-stack': 'Уведомления страницы-хоста стопкой, каждое можно закрыть.',
      'reader-controls': 'Размер текста и тема статьи и доля прочитанного.',
      'scroll-badge': 'Круглая ссылка с текстом вокруг стрелки.',
      'big-stat': 'Крупная фраза вокруг одного числа, растущего на глазах.',
      'photo-stack': 'Стопка наклонённых фото с шагом назад и вперёд.',
    },
    notes: {
      'repo-pulse':
        'В галерее у экземпляра нет `repo`, поэтому показан образец с пометкой "SAMPLE".',
      'slot-picker':
        'Время в экземпляре галереи выдуманное, и виджет сообщает это вспомогательным технологиям.',
      'poll-card': 'Голоса в экземпляре галереи выдуманные, и виджет это пишет.',
      'whats-new':
        'Обновления в экземпляре галереи выдуманные, и виджет сообщает это вспомогательным технологиям.',
      'launch-countdown':
        'Экземпляр галереи считает до момента через четырнадцать дней после визита и пишет "sample".',
      'toast-stack':
        'Уведомления в экземпляре галереи выдуманные. `tone="light"` для светлой страницы, `dark` по умолчанию - для тёмной или пёстрой.',
      'reader-controls':
        'Статья под экземпляром галереи - образец. Без `tone` панель берёт тон, подходящий к выбранной теме.',
      'big-stat': 'Число в экземпляре галереи выдуманное, это сказано в подписи.',
      'ask-dock':
        'Экземпляр галереи пока ничего не ищет. `tone="light"` для светлой страницы, `dark` по умолчанию - для тёмной или пёстрой.',
      'qr-share':
        'Коду нужны тёмные модули на светлом фоне. Чтение проверено библиотекой `jsqr` на 240 пикселях; самый длинный адрес - {n} байт в UTF-8.',
      'consent-card':
        'Виджет - только интерфейс: он ничего не сохраняет и не является записью согласия.',
      'local-price':
        'Строка в другой валюте берёт валюту из языка браузера, а не из местоположения.',
      'testimonial-card': 'Экземпляр галереи показывает заглушки в скобках и пять звёзд-образцов.',
      'audio-clip':
        'Адрес `src` задаёт страница; политика хоста должна разрешить его origin в `media-src`. Файл галереи лежит на этом же сайте.',
      'price-toggle': 'Экземпляр галереи показывает вместо цен заглушки в скобках.',
      'waitlist-card':
        'Пока страница не задала `position`, экземпляр галереи показывает заглушку `[N]`.',
      'before-after': 'Две свои картинки страница передаёт в слоты `before` и `after`.',
      'photo-stack': 'Свои фото страница передаёт в слот `photo`.',
    },
    attributes: {
      'uptime-bar.days': 'Число дней на столбиках, от 1 до 365.',
      'uptime-bar.src':
        'Адрес JSON с днями или с инцидентами Statuspage; политика хоста разрешает его origin в `connect-src`.',
      'uptime-bar.data': 'Тот же JSON прямо в странице. Если не задан, показан образец.',
      'read-meter.target':
        'Селектор читаемого элемента. Если не задан, это первый `article`, иначе `main`.',
      'read-meter.wpm': 'Число слов в минуту для расчёта времени.',
      'repo-pulse.repo': 'Репозиторий в виде `owner/name`. Если не задан, показан образец.',
      'local-price.amount': 'Цена.',
      'local-price.currency': 'Код валюты цены.',
      'local-price.to': 'Вторая валюта. Если не задана, она берётся из языка браузера.',
      'team-clock.zones':
        'JSON-список до 8 `{ city, zone }`. Если он не задан или длиннее, показаны три места-образца.',
      'team-clock.hours': 'Часы, в которые человек считается бодрствующим, в виде `HH:MM-HH:MM`.',
      'price-toggle.monthly': 'Цена при оплате по месяцам.',
      'price-toggle.yearly': 'Цена при оплате за год.',
      'price-toggle.currency': 'Код валюты цен.',
      'price-toggle.plan': 'Выбранный период: `monthly` или `yearly`.',
      'price-toggle.href':
        'Адрес, который открывает кнопка. Если не задан, срабатывает только событие `start`.',
      'slot-picker.slots':
        'JSON-список до 4 `{ day, times }`, до 6 значений времени в каждом. Если он не задан или длиннее, показан образец.',
      'slot-picker.length': 'Длительность звонка в минутах.',
      'slot-picker.zone': 'Часовой пояс времени. Если не задан, это пояс браузера.',
      'waitlist-card.position':
        'Место в очереди, которое сообщает страница. Если не задано, показана заглушка `[N]`.',
      'otp-input.length': 'Число ячеек кода.',
      'otp-input.sent-to': 'Куда отправлен код. Если не задано, этой строки нет.',
      'otp-input.resend': 'Сколько секунд ждать до повторной отправки.',
      'poll-card.question': 'Вопрос.',
      'poll-card.options': 'JSON-список из двух-четырёх ответов.',
      'poll-card.votes': 'JSON-список голосов по ответам. Если не задан, показан образец.',
      'poll-card.voted': 'Индекс ответа, выбранного посетителем ранее, начиная с 0.',
      'consent-card.categories':
        'JSON-список до 3 `{ id, label, locked, on }`. Если он не задан или длиннее, показаны три категории-образца.',
      'cart-chip.qty': 'Количество.',
      'cart-chip.min': 'Наименьшее количество.',
      'cart-chip.max': 'Наибольшее количество.',
      'cart-chip.free-at': 'Количество, с которого доставка бесплатна; при 0 полосы нет.',
      'launch-countdown.to': 'Момент в виде даты и времени ISO 8601.',
      'before-after.split': 'Положение разделителя в процентах.',
      'audio-clip.src': 'Адрес аудиофайла. Если не задан, показаны заглушки.',
      'audio-clip.label': 'Название фрагмента.',
      'audio-clip.peaks': 'JSON-список до 64 чисел от 0 до 1 для высоты столбиков.',
      'testimonial-card.quote': 'Слова клиента.',
      'testimonial-card.name': 'Имя клиента.',
      'testimonial-card.job': 'Должность клиента.',
      'testimonial-card.rating': 'Звёзды из пяти. Если значение пустое, звёзд нет.',
      'qr-share.href': 'Адрес в коде. Если не задан, это адрес страницы.',
      'qr-share.label': 'Подпись под кодом. Если не задана, это адрес без схемы.',
      'qr-share.mark': 'Знак в середине кода; `none` убирает плашку, свой знак идёт в слот `mark`.',
      'copy-command.package': 'Имя устанавливаемого пакета.',
      'copy-command.managers': 'Предлагаемые менеджеры пакетов через запятую.',
      'copy-command.manager': 'Менеджер, выбранный по умолчанию.',
      'contrast-check.fg': 'Цвет текста.',
      'contrast-check.bg': 'Цвет фона.',
      'recipe-scale.items':
        'JSON-список `{ name, amount, unit }`. Если не задан, показаны три продукта-образца.',
      'recipe-scale.base': 'Число порций, для которого записаны количества.',
      'recipe-scale.serves': 'Выбранное число порций.',
      'recipe-scale.min': 'Наименьшее число порций.',
      'recipe-scale.max': 'Наибольшее число порций.',
      'whats-new.items':
        'JSON-список `{ id, title }`, новые сверху. Если не задан, показан образец.',
      'whats-new.src': 'Адрес того же JSON; политика хоста разрешает его origin в `connect-src`.',
      'whats-new.storage-key':
        'Ключ, под которым хранится последняя прочитанная запись. Если не задан, ничего не сохраняется.',
      'pomodoro-timer.minutes': 'Минуты рабочего раунда.',
      'pomodoro-timer.break': 'Минуты перерыва.',
      'pomodoro-timer.rounds': 'Число раундов.',
      'ask-dock.items': 'JSON-список `{ title, hint, href, scope }`. Если не задан, искать нечего.',
      'ask-dock.src': 'Адрес того же JSON; политика хоста разрешает его origin в `connect-src`.',
      'ask-dock.scopes': 'Предлагаемые области. Если не заданы, они берутся из записей.',
      'ask-dock.scope': 'Выбранная область.',
      'ask-dock.suggestions': 'JSON-список `{ label, query }` для чипов. Если не задан, чипов нет.',
      'ask-dock.max': 'Наибольшее число результатов.',
      'ask-dock.hotkey': 'Клавиша, вместе с `Ctrl` или `Cmd` переносящая фокус в поле.',
      'ask-dock.ask':
        'Включает событие `ask` для запроса без результатов, если странице есть чем ответить.',
      'ask-dock.tone': 'Тон стекла: `dark` или `light`.',
      'ask-dock.clear': 'Стекло без тона, только в тёмном варианте; за контраст отвечает страница.',
      'toast-stack.items': 'JSON-список `{ id, title, body, kind }`, новые сверху.',
      'toast-stack.max': 'Наибольшее число показанных уведомлений.',
      'toast-stack.duration':
        'Сколько секунд держится уведомление, не меньше 5; при 0 - пока его не закроют.',
      'toast-stack.tone': 'Тон стекла: `dark` или `light`.',
      'toast-stack.clear':
        'Стекло без тона, только в тёмном варианте; за контраст отвечает страница.',
      'reader-controls.target': 'Селектор статьи, чей размер и тему задаёт панель.',
      'reader-controls.sizes': 'Ступени размера текста в процентах.',
      'reader-controls.size': 'Начальный размер в процентах.',
      'reader-controls.themes':
        'До шести названий тем; панель ставит статье `data-reader-theme`, а оформляет тему страница.',
      'reader-controls.theme': 'Выбранная тема. Если не задана, это первая.',
      'reader-controls.wpm': 'Число слов в минуту для расчёта времени.',
      'reader-controls.storage-key':
        'Ключ, под которым хранятся размер и тема. Если не задан, ничего не сохраняется.',
      'reader-controls.tone': 'Тон стекла. Если не задан, тон зависит от темы.',
      'reader-controls.clear':
        'Стекло без тона, только в тёмном варианте; за контраст отвечает страница.',
      'scroll-badge.href':
        'Адрес, который открывает значок. Если не задан, страница прокручивается на одно окно вниз.',
      'big-stat.value': 'Растущее число. Если не задано, показана заглушка.',
      'big-stat.href':
        'Адрес, который открывает кнопка. Если не задан, срабатывает только событие `action`.',
      'big-stat.duration': 'Длительность счёта в миллисекундах, не больше 2000.',
      'photo-stack.index': 'Индекс фото, которое сначала лежит сверху, начиная с 0.',
    },
    shared: {
      'sample-text': 'Слово, которое помечает образец. Если не задано, берётся по языку страницы.',
      'unavailable-text': 'Строка на случай, когда данные не удалось прочитать.',
      'retry-label': 'Текст кнопки повторного запроса.',
    },
    words: {
      label: 'Текст на кнопке или небольшой подписи.',
      labels: 'Тексты на кнопках через запятую.',
      text: 'Строка текста.',
      name: 'Имя, читаемое только вспомогательными технологиями.',
      heading: 'Заголовок карточки.',
      cta: 'Текст главной кнопки.',
      note: 'Строка под основным содержимым.',
      hint: 'Подсказка виджета.',
      placeholder: 'Текст пустого поля.',
      stamp: 'Слово на штампе карточки.',
      before: 'Слова перед числом.',
      unit: 'Единица после числа.',
      after: 'Слова после числа.',
      footer: 'Строка внизу карточки.',
      'toast-stack.label': 'Имя, читаемое только вспомогательными технологиями.',
      'photo-stack.label': 'Имя, читаемое только вспомогательными технологиями.',
      'scroll-badge.label': 'Имя, читаемое только вспомогательными технологиями.',
    },
    events: {
      'read-meter.done': 'Срабатывает каждый раз, когда достигнут конец статьи.',
      'local-price.convert':
        'Срабатывает с `{ from, to, amount, result, rate, date }`, когда курс применён.',
      'price-toggle.plan': 'Срабатывает с `{ plan, price }` при смене периода.',
      'price-toggle.start':
        'Срабатывает с `{ plan, price }` по нажатию кнопки; его можно отменить.',
      'slot-picker.pick': 'Срабатывает с `{ day, time, zone }` при выборе времени.',
      'waitlist-card.join': 'Срабатывает с `{ email }` при отправке корректного адреса.',
      'otp-input.complete':
        'Срабатывает с `{ code }`, когда заполнена последняя ячейка, и ещё раз по кнопке или Enter.',
      'otp-input.resend': 'Срабатывает, когда посетитель просит новый код.',
      'poll-card.vote': 'Срабатывает с `{ index, option }` при голосе.',
      'consent-card.save': 'Срабатывает с `{ choices }` по кнопке сохранения.',
      'cart-chip.change': 'Срабатывает с `{ qty }` при смене количества.',
      'launch-countdown.done': 'Срабатывает один раз, если момент наступил при открытой странице.',
      'before-after.change': 'Срабатывает с `{ split }` при движении разделителя.',
      'audio-clip.play': 'Срабатывает при запуске.',
      'audio-clip.pause': 'Срабатывает при паузе.',
      'audio-clip.ended': 'Срабатывает в конце.',
      'qr-share.copy': 'Срабатывает с `{ href }` при копировании адреса.',
      'copy-command.copy': 'Срабатывает с `{ manager, command }` при копировании строки.',
      'contrast-check.result': 'Срабатывает с `{ ratio, aa, aaa }` после сравнения цветов.',
      'recipe-scale.change': 'Срабатывает с `{ serves }` при смене числа порций.',
      'whats-new.read': 'Срабатывает с `{ id }`, когда записи отмечены прочитанными.',
      'pomodoro-timer.round': 'Срабатывает с `{ round }` в конце раунда.',
      'pomodoro-timer.done': 'Срабатывает в конце последнего раунда.',
      'ask-dock.search': 'Срабатывает с `{ query, scope, count }` при изменении результатов.',
      'ask-dock.pick':
        'Срабатывает с `{ title, href, scope }` при выборе результата; его можно отменить.',
      'ask-dock.ask':
        'Срабатывает с `{ query, scope }` для запроса без результатов при заданном `ask`.',
      'toast-stack.dismiss': 'Срабатывает с `{ id }`, когда уведомление закрыто.',
      'reader-controls.change': 'Срабатывает с `{ size, theme }` при изменении.',
      'big-stat.action': 'Срабатывает по кнопке; его можно отменить.',
      'photo-stack.change': 'Срабатывает с `{ index }` при смене верхнего фото.',
    },
    properties: {
      '--w-bg': 'Фон виджета.',
      '--w-fg': 'Цвет текста.',
      '--w-accent': 'Акцентный цвет.',
      '--w-on-accent': 'Текст на акцентном цвете.',
      '--w-font': 'Шрифт текста.',
      '--w-display': 'Шрифт крупного элемента.',
      '--w-radius': 'Радиус углов.',
      '--w-shadow': 'Тень; `none` убирает её.',
      '--w-focus': 'Цвет обводки фокуса.',
      '--w-ok': 'Цвет дня без инцидентов.',
      '--w-warn': 'Цвет дня с ухудшением.',
      '--w-down': 'Цвет дня простоя.',
      '--w-track': 'Цвет непрочитанной части кольца.',
      '--w-control-radius': 'Радиус углов элементов управления.',
      '--w-glass-tint': 'Сила тона стекла; без `clear` не опускается ниже проверенного значения.',
      '--w-glass-blur': 'Размытие под стеклом.',
    },
    policyLead: 'Странице-хосту с Content Security Policy нужно разрешить:',
    unavailable: {
      'repo-pulse':
        'Остаётся образец с пометкой "SAMPLE", строка об этом и кнопка повторного запроса.',
      'local-price': 'Остаётся одна цена, строка об этом и кнопка повторного запроса.',
      'uptime-bar': 'Остаётся образец, строка об этом и кнопка повторного запроса.',
    },
    notLoaded: 'Виджет не загрузился.',
    tiles: {
      notify: 'Уведомить',
      article:
        'Сигнал хранит значение и сообщает о его изменении всем, кто его прочитал. Вот и весь приём: страница обновляет один текст, зависящий от значения, и ничего больше. (статья-образец)',
    },
    open: 'открыть',
    toWidgets: 'Пять виджетов колоды с кодом есть на [странице виджетов](/widgets).',
  },
  demos: {
    exposure: {
      title: demoTitles.exposure.ru,
      description:
        'Диафрагма, выдержка и ISO - три сигнала; значение экспозиции вычисляется из них.',
      hint: 'понажимайте клавиши',
    },
    setlist: {
      title: demoTitles.setlist.ru,
      description:
        'Порядок выступления группы: переставляйте песни и следите за комендантским часом.',
      hint: 'переставьте песню',
      note: 'Переставленная строка сохраняет фокус с версии 3.0.1 (#34). В 3.0.0 фокус теряется.',
    },
    fieldbook: {
      title: demoTitles.fieldbook.ru,
      description: 'Счёт наблюдений орнитолога: после перезагрузки он сохраняется.',
      hint: 'добавьте наблюдение и перезагрузите страницу',
    },
    typecase: {
      title: demoTitles.typecase.ru,
      description: 'Задайте заголовок, выберите краску и бумагу, сделайте оттиск.',
      hint: 'попробуйте краски',
    },
    customs: {
      title: demoTitles.customs.ru,
      description: 'Поля в Shadow DOM, которые нативная форма проверяет, отправляет и сбрасывает.',
      hint: 'оставьте поле неверным',
      note: 'Поле, чей собственный input отключён, как дата прибытия при пересадке, исключается из FormData с версии 3.0.1 (#31). В 3.0.0 оно всё ещё отправляется.',
    },
    gels: {
      title: demoTitles.gels.ru,
      description:
        'Вложенные зоны сцены, и каждая может поставить светофильтр перед своими приборами.',
      hint: 'листайте светофильтры',
    },
    switchboard: {
      title: demoTitles.switchboard.ru,
      description: 'Четыре линии, четыре судьбы запроса: ответ, отмена, повтор, отказ.',
      hint: 'подключитесь к линии',
    },
    catalog: {
      title: demoTitles.catalog.ru,
      description: 'Поиск по ящику, выдача книги, закрывающаяся стойка и лимит запросов.',
      hint: 'введите запрос, возьмите книгу, закройте стойку',
    },
    departures: {
      title: demoTitles.departures.ru,
      description:
        'Табло показывает отправления выбранной гавани и отбрасывает ответ, который уже не нужен.',
      hint: 'быстро переключайте гавани',
    },
    darkroom: {
      title: demoTitles.darkroom.ru,
      description:
        'Отпечаток проходит проявитель, стоп-ванну и фиксаж; каждый хук оставляет строку в журнале.',
      hint: 'переместите отпечаток',
    },
    seedpacket: {
      title: demoTitles.seedpacket.ru,
      description:
        'Кастомный элемент: страница настраивает его атрибутами и получает от него событие.',
      hint: 'измените атрибуты',
    },
    atlas: {
      title: demoTitles.atlas.ru,
      description:
        'Остров со страницей на каждое место: вложенные маршруты, гард и ленивое представление.',
      hint: 'предпросмотр',
    },
  },
  home: {
    heroTitle: 'Реактивный UI прямо на DOM',
    lead: 'Типизированные элементы, сигналы и Web Components в одном небольшом пакете. Соберите страницу или встройте виджет в чужую.',
    start: 'Начать',
    installName: 'команда установки',
    cardNote: 'работает на этой странице',
    exampleLabel: 'Работающий пример ECMact',
    exampleResult: 'Результат',
    exampleSample: 'Пример данных: условные $49 в час.',
    reveal:
      'Сигнал меняется. Обновляется только текст, который его читает. Больше ничего не рендерится заново.',
    revealHot: ['только', 'читает', 'ничего'],
    fanTitle: 'Виджеты, которые сохраняют свой вид на любой странице',
    fanLine: 'Каждый из них - кастомный элемент со своим Shadow DOM.',
    fanLabel: 'Виджеты, каждый - ссылка на свою запись в галерее',
    closingTitle: 'Начать проект',
    guide: 'Читать руководство',
    tryStarter: 'Попробовать стартер',
    badgesLabel: 'Состояние проекта',
    pause: 'Остановить движение',
  },
  meta: {
    tagline: 'Виджеты для любого сайта на чистом TypeScript',
    summary:
      'ECMact - библиотека на чистом TypeScript для встраиваемых виджетов и реактивных интерфейсов. Стили изолированы, атрибуты типизированы, подключение - один тег script, а сигналы, стор, HTTP-клиент и роутер встроены. Runtime-зависимостей и компилятора нет.',
    examplesTitle: 'Примеры',
    examplesDescription:
      'Живые демо ECMact с исходниками: сигналы, сторы, styled-компоненты, HTTP-клиент и формы.',
    atlasTitle: 'Карманный атлас',
    atlasDescription:
      'Пример ECMact - ветка маршрутов самого сайта: вложенные маршруты, гард, ленивое представление и query.',
    widgetsTitle: 'Виджеты',
    widgetsDescription:
      'Одни и те же виджеты ECMact, встроенные в семь несвязанных сайтов, у каждого своя враждебная таблица стилей.',
    starterDescription:
      'Приложение, которое создаёт create-ecmact, запущенное вживую во фрейме, со ссылкой на открытие в новой вкладке.',
    notFound: 'Не найдено',
    docsSuffix: 'документация',
  },
};

/** The texts of every language. */
export const messages: Record<Locale, Messages> = { en, ru };

/**
 * Reads the texts of the language that is in use now. The interface is rebuilt when the language changes, so
 * code that builds elements reads them when it builds.
 *
 * @returns The messages.
 */
export const text = () => messages[currentLocale()];
