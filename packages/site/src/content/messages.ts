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
      'Twenty-eight live ECMact widgets on one stage, each with its reference, from one script tag.',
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
      'Двадцать восемь живых виджетов ECMact на одной сцене, у каждого своя справка, один тег script на всех.',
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
