import { existsSync, readFileSync } from 'node:fs';

/*
 * The lists that the scripts of this session read: the widgets of today, the host pages, the widgets of the new set,
 * the widths and the cases with long values. A story that adds a widget or a page adds it here, nowhere else.
 */

/** The twenty-two widgets of the first gallery, in its order. They stay until the switch (US6.2). */
export const todayTags = [
  'print-quote',
  'moon-dial',
  'proof-clock',
  'row-counter',
  'feed-lamp',
  'morse-key',
  'fret-map',
  'clue-box',
  'blog-roll',
  'news-wire',
  'name-badge',
  'link-tree',
  'market-chart',
  'sky-feed',
  'rate-swap',
  'project-card',
  'pin-pad',
  'weather-strip',
  'code-sheet',
  'mail-slip',
  'now-playing',
  'film-strip',
];

/** The twenty-eight widgets of the new set, in the order of section 7.1 of the specification. */
export const setTags = [
  'uptime-bar',
  'team-clock',
  'repo-pulse',
  'read-meter',
  'local-price',
  'price-toggle',
  'slot-picker',
  'waitlist-card',
  'otp-input',
  'poll-card',
  'consent-card',
  'cart-chip',
  'launch-countdown',
  'before-after',
  'audio-clip',
  'testimonial-card',
  'qr-share',
  'copy-command',
  'whats-new',
  'contrast-check',
  'pomodoro-timer',
  'recipe-scale',
  'ask-dock',
  'toast-stack',
  'reader-controls',
  'scroll-badge',
  'big-stat',
  'photo-stack',
];

/**
 * The attributes that a session page gives a widget of the new set, by tag: a fixture address for the widgets that
 * read host data (answered by the page of the session as a path of its host), and nothing for the others.
 */
export const setAttributes = {
  'uptime-bar': { src: '/ecmact/fixtures/status.json' },
  'read-meter': { target: '#story' },
  // the longest repository name that GitHub allows (39 and 100 characters), and a long amount in a long currency.
  'repo-pulse': { repo: `${'a'.repeat(39)}/${'b'.repeat(100)}` },
  'local-price': { amount: '1234567890', currency: 'CZK', to: 'USD' },
  // a team of eight places, which is the most the card holds, with names that are long (US2.3).
  'team-clock': {
    zones: JSON.stringify(
      ['Kolkata', 'Lisbon', 'Prague', 'Istanbul', 'Dubai', 'Reykjavik', 'Tokyo', 'Auckland'].map(
        (city, at) => ({
          city: at === 4 ? 'Pneumonoultramicroscopicsilicovolcanoconiosis' : city,
          zone: [
            'Asia/Kolkata',
            'Europe/Lisbon',
            'Europe/Prague',
            'Europe/Istanbul',
            'Asia/Dubai',
            'Atlantic/Reykjavik',
            'Asia/Tokyo',
            'Pacific/Auckland',
          ][at],
        }),
      ),
    ),
  },
  // the largest price that the card shows, in a currency whose code is long to write.
  'price-toggle': { monthly: '999999999.99', yearly: '999999999.99', currency: 'CZK' },
  // the longest weekday name, four days and six times, the most that the card holds (US2.4).
  'slot-picker': {
    slots: JSON.stringify(
      ['Wednesday 14', 'Thursday 15', 'Saturday 17', 'Wednesday 21'].map((day) => ({
        day,
        times: ['09:30', '11:00', '14:00', '16:30', '17:00', '18:30'],
      })),
    ),
  },
  // eight cells, the most that the card holds, the longest wait that can be written (60:00), and a masked number (US2.5).
  'otp-input': { length: '8', resend: '3600', 'sent-to': '+420 ••• •• 21' },
  // a position of nine digits.
  'waitlist-card': { position: '999999999' },
  // a question of two hundred characters, options of eighty and counts of three digits.
  'poll-card': {
    question: 'Which of these is the one thing that you would want to change first? '
      .repeat(3)
      .slice(0, 200),
    options: JSON.stringify(['Z'.repeat(80), 'Y'.repeat(80), 'a short one', 'X'.repeat(80)]),
    votes: '[999,512,100,7]',
  },
  // three categories, the most that the card holds, one with a name of ninety characters.
  'consent-card': {
    categories: JSON.stringify([
      { id: 'a', label: 'Essential', locked: true },
      { id: 'b', label: 'Analytics', on: true },
      { id: 'c', label: 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(2) },
    ]),
  },
  // the largest quantity and threshold (US2.6).
  'cart-chip': { qty: '999', max: '999', 'free-at': '9999' },
  // the furthest moment that can be written, so seven digits of days.
  'launch-countdown': { to: '9999-12-31T23:59:00Z' },
  // the clip of the gallery instance, with a long name (US2.7); `before-after` needs no attribute.
  'audio-clip': {
    src: '/ecmact/audio/t-rex-roar.mp3',
    label: 'Pneumonoultramicroscopicsilicovolcanoconiosis, episode twelve of the long ones',
  },
  // a quote of four hundred characters with a long name and job, and all five stars.
  'testimonial-card': {
    quote: 'We moved the whole shop in one afternoon and nobody noticed a thing. '
      .repeat(6)
      .slice(0, 400),
    name: 'Alexandra Konstantinopolskaya-Vandersloot',
    job: 'Head of Pneumonoultramicroscopicsilicovolcanoconiosis',
    rating: '5',
  },
  // a package name of sixty characters and the four managers that are known (US2.8).
  'copy-command': { package: `@scope/${'long-'.repeat(10)}pkg`, managers: 'npm,pnpm,yarn,bun' },
  // the longest address that gets a code, with a label of one long word (US3.2).
  'qr-share': {
    href: `https://ecmact.dev/widgets/?q=${'a1b2c3d4e5'.repeat(8)}f6g7h8i9j`,
    label: 'Pneumonoultramicroscopicsilicovolcanoconiosis',
  },
  // the eight-digit form of the pair of the board, which `contrast.mjs` can still measure.
  'contrast-check': { fg: '#000000FF', bg: '#FFE500FF' },
  // twenty items with a word, a sentence and a right-to-left run that cannot fit, so that twenty are new (US2.9).
  'whats-new': {
    items: JSON.stringify(
      Array.from({ length: 20 }, (_, at) => ({
        id: `item-${at}`,
        title: [
          'Pneumonoultramicroscopicsilicovolcanoconiosis',
          'A very long sentence that keeps going well past the end of any line a card could hold for it',
          'نص طويل جدا يستمر إلى ما بعد نهاية أي سطر يمكن أن تحمله البطاقة',
        ][at % 3],
      })),
    ),
    'storage-key': 'session',
  },
  // an index of long titles and hints, eight chips with long labels and scopes with long names; `p` finds three (US4.2).
  'ask-dock': {
    items: JSON.stringify(
      Array.from({ length: 6 }, (_, at) => ({
        title: [
          'Pneumonoultramicroscopicsilicovolcanoconiosis',
          'Pointer events and a very long sentence that keeps going past the end of the line',
          'Persistence and DevTools',
        ][at % 3],
        hint: at % 2 ? 'Pneumonoultramicroscopicsilicovolcanoconiosis' : 'Guide',
        href: '/docs/signals',
        scope: at < 3 ? 'Docs and the very long name of a scope' : 'Widgets',
      })),
    ),
    suggestions: JSON.stringify(
      Array.from({ length: 8 }, (_, at) => ({
        label:
          at === 0 ? 'Pneumonoultramicroscopicsilicovolcanoconiosis' : `A long suggestion ${at}`,
        query: 'p',
      })),
    ),
    hint: 'Try "Pneumonoultramicroscopicsilicovolcanoconiosis" or "pointer events"',
    hotkey: 'k',
    ask: '',
  },
  // three notices with a word, a sentence and a right-to-left run that cannot fit (US4.3).
  'toast-stack': {
    items: JSON.stringify(
      [
        'Pneumonoultramicroscopicsilicovolcanoconiosis',
        'A very long sentence that keeps going well past the end of any line a card could hold for it',
        'نص طويل جدا يستمر إلى ما بعد نهاية أي سطر يمكن أن تحمله البطاقة',
      ].map((text, at) => ({
        id: `n${at}`,
        title: text,
        body: text,
        kind: ['ok', 'info', 'warn'][at],
      })),
    ),
  },
  // the longest words of the themes and of the lines, the largest steps, the read text of the session page (US4.3).
  'reader-controls': {
    target: '#story',
    themes: 'night,paper,sepia',
    'theme-labels':
      'Pneumonoultramicroscopicsilicovolcanoconiosis,A very long name of a theme,Sepia',
    sizes: '100,1000',
    'left-text': 'Pneumonoultramicroscopicsilicovolcanoconiosis {n} min left',
    'read-text': '{n}% read of a very long sentence that keeps going past the end of any line',
  },
  // two hundred characters on the ring and a long name (US5.1).
  'scroll-badge': {
    text: 'Pneumonoultramicroscopicsilicovolcanoconiosis '.repeat(5).slice(0, 200),
    label: 'Pneumonoultramicroscopicsilicovolcanoconiosis',
  },
  // the longest round and the most rounds that can be asked for.
  // twelve digits and a sentence of three lines (US5.2).
  'big-stat': {
    before: 'Along the whole',
    value: '123456789012',
    unit: 'km',
    after: 'of the coastline',
    note: 'the number counts up when the block scrolls in · sample number',
    cta: 'See the route',
  },
  'pomodoro-timer': { minutes: '999', rounds: '99' },
  // seven ingredients with long names and the largest amounts, for the most servings.
  'recipe-scale': {
    items: JSON.stringify(
      Array.from({ length: 7 }, (_, at) => ({
        name: at === 0 ? 'Pneumonoultramicroscopicsilicovolcanoconiosis' : `Ingredient ${at}`,
        amount: 1000000,
        unit: 'tablespoons',
      })),
    ),
    base: '1',
    serves: '999',
    max: '999',
  },
};

/** The seven host pages of today, under `/hosts/`. */
export const hostPages = ['cafe', 'terminal', 'zine', 'kids', 'newsroom', 'portfolio', 'travel'];

/** The widths of a deck page and of a card, in CSS pixels (G03). */
export const pageWidths = [1440, 900, 640, 360, 320];
export const cardWidths = [240, 260, 300, 360];

/** The values that make a text long: no break, a long word, a long sentence, and a right-to-left run. */
export const longValues = {
  word: 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(2),
  sentence:
    'A very long sentence that keeps going well past the end of any line a card could hold for it',
  rtl: 'نص طويل جدا يستمر إلى ما بعد نهاية أي سطر يمكن أن تحمله البطاقة',
};

/** Attributes that may carry a visible text; a script sets those that a widget observes and leaves the others. */
export const textAttributes = [
  'heading',
  'title',
  'name',
  'label',
  'caption',
  'text',
  'quote',
  'author',
  'sent-to',
  'hint',
  'cta',
];

/** The three engines. */
export const engineNames = ['chromium', 'firefox', 'webkit'];

/**
 * Finds the file and the define function of a widget.
 *
 * @param {string} tag - The tag.
 * @returns {{file: string, define: string}} The name of the file in `src/widgets` and of its `define` function.
 */
export const names = (tag) => {
  const camel = tag.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
  return { file: camel, define: `define${camel[0].toUpperCase()}${camel.slice(1)}` };
};

/**
 * The widgets of the new set whose source exists, in the order of `setTags`. A script that builds the set reads this
 * list, so that a story needs no edit here: its widget is in as soon as its file is.
 */
export const builtSetTags = setTags.filter((tag) =>
  existsSync(`${process.cwd()}/packages/site/src/widgets/${names(tag).file}.ts`),
);

// a row of the registry whose tag is not in `setTags` would be dropped by every check without a word: fail instead.
const rowTags = [
  ...readFileSync(`${process.cwd()}/packages/site/src/content/widgetSet.ts`, 'utf8').matchAll(
    /^ {4}tag: '([^']+)'/gm,
  ),
].map((m) => m[1]);
const missing = rowTags.filter((tag) => !setTags.includes(tag));
if (missing.length)
  throw new Error(`lists.mjs: the registry has rows that setTags lacks: ${missing.join(', ')}`);
