import { describe, expect, it } from 'vitest';
import { messages } from '@site/content/messages';
import {
  families,
  familyLimits,
  retiredTags,
  sectionLimits,
  sections,
  widgets,
  type WidgetRow,
} from '@site/content/widgets';
import { policies } from '@site/widgets/net';
import {
  cardSections,
  familyProblems,
  importsOf,
  masksOutsideSupports,
  movesOutsideMotionBlock,
  nativeControls,
  overCount,
  ownAlike,
  propertyProblems,
  rowProblems,
  storageCalls,
  storageFiles,
  stylesheetOf,
  without,
} from '@tests/widgetGuards';
import { wordProblems } from '@tests/wordScan';

/** The namespace of SVG: a name, not an address that is asked for, so the scan for addresses lets it by. */
const svgNamespace = /http:\/\/www\.w3\.org\/2000\/svg(?![\w./-])/g;

/** The files of `src/widgets` that may import `net.ts` (N01). */
const netImporters = [
  '/src/widgets/hostData.ts',
  '/src/widgets/repoPulse.ts',
  '/src/widgets/localPrice.ts',
];

/** Every file of `src` and every file of `public` that is text, as the bundler reads it. */
const everything = import.meta.glob<string>(
  ['/src/**/*.{ts,css}', '/public/**/*.{html,svg,txt,json}'],
  { query: '?raw', import: 'default', eager: true },
);

/** Every file of `src/widgets`, as the bundler reads it. */
const raw = import.meta.glob<string>('/src/widgets/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/**
 * Makes a row for a test.
 *
 * @param tag - The tag.
 * @param over - The fields that differ from the plain row.
 * @returns The row.
 */
const row = (tag: string, over: Partial<WidgetRow> = {}): WidgetRow => ({
  tag,
  section: 'show',
  family: 'own',
  background: '#ffffff',
  face: 'Inter Tight',
  attributes: [],
  words: [],
  events: [],
  properties: ['--w-bg'],
  origins: [],
  former: [],
  gallery: {},
  ...over,
});

/** A few files of `src/widgets` for the planted cases. */
const planted = {
  '/src/widgets/card.ts': 'const css = `.a { color: var(--w-card); }`;',
  '/src/widgets/brutal.ts': 'const css = `.a { color: var(--w-edge); }`;',
  '/src/widgets/hiTech.ts': '',
  '/src/widgets/alpha.ts':
    "import { card } from '@site/widgets/card';\nimport { brutal } from '@site/widgets/brutal';\nconst css = `.a { color: var(--w-bg, red); background: #FFFFFF; font-family: 'inter tight'; }`;",
  '/src/widgets/beta.ts':
    "import { hiTech } from '@site/widgets/hiTech';\nimport type { card } from '@site/widgets/card';\nconst css = `.b { background: #ffffff; font-family: Inter Tight; }`;",
};

describe('the registry of the widgets (S01, S04)', () => {
  it('names the six sections and the six families of section 7.1, in order', () => {
    expect(sections).toEqual(['show', 'ask', 'sell', 'build', 'liquid', 'editorial']);
    expect(families).toEqual(['brutal', 'hi-tech', 'organic', 'liquid', 'editorial', 'own']);
    expect(Object.keys(familyLimits)).toEqual([...families]);
    expect(Object.keys(sectionLimits)).toEqual([...sections]);
    expect(Object.values(familyLimits)).toEqual([4, 3, 4, 3, 3, 11]);
    expect(Object.values(sectionLimits)).toEqual([6, 5, 6, 5, 3, 3]);
    expect(Object.values(familyLimits).reduce((a, b) => a + b)).toBe(28);
    expect(Object.values(sectionLimits).reduce((a, b) => a + b)).toBe(28);
  });

  it('has rows that name a known section and family, a tag once and a source file that exists', () => {
    expect(rowProblems(widgets, raw)).toEqual([]);
  });

  it('holds every property of every row to the stylesheet of its widget (AC-02)', () => {
    widgets.forEach((item) =>
      expect(propertyProblems(item.tag, item.properties, raw), item.tag).toEqual([]),
    );
  });

  it('fails a row whose stylesheet draws neither its background nor its face, or whose background is no hex colour (L03)', () => {
    expect(rowProblems([row('alpha'), row('beta')], planted)).toEqual([]);
    expect(rowProblems([row('alpha', { background: '#fff', face: 'Syne' })], planted)).toEqual([
      'alpha: background is not a #rrggbb colour',
      'alpha: the stylesheet does not draw its background and its face',
    ]);
  });

  it('fails on an unknown section, an unknown family, a tag twice and a missing source file', () => {
    const rows = [
      row('alpha'),
      row('alpha'),
      row('gamma', { section: 'nowhere' as never }),
      row('beta', { family: 'plain' as never }),
    ];
    expect(rowProblems(rows, planted)).toEqual([
      'alpha: listed twice',
      'gamma: unknown section nowhere',
      'gamma: no source file',
      'beta: unknown family plain',
    ]);
  });

  it('counts the rows by family and by section, and fails over the limits (AC-05)', () => {
    expect(overCount(widgets, 'family', familyLimits)).toEqual([]);
    expect(overCount(widgets, 'section', sectionLimits)).toEqual([]);
    const five = Array.from({ length: 5 }, (_, index) =>
      row(`x${index}`, { family: 'brutal', section: 'liquid' }),
    );
    expect(overCount(five, 'family', familyLimits)).toEqual(['family brutal: 5 rows, at most 4']);
    expect(overCount(five, 'section', sectionLimits)).toEqual([
      'section liquid: 5 rows, at most 3',
    ]);
  });

  it('holds exactly the twenty-eight widgets in the order of section 7.1 (AC-06)', () => {
    expect(widgets.map((item) => item.tag)).toEqual(
      [
        'uptime-bar team-clock repo-pulse read-meter local-price price-toggle',
        'slot-picker waitlist-card otp-input poll-card consent-card',
        'cart-chip launch-countdown before-after audio-clip testimonial-card qr-share',
        'copy-command whats-new contrast-check pomodoro-timer recipe-scale',
        'ask-dock toast-stack reader-controls',
        'scroll-badge big-stat photo-stack',
      ].flatMap((line) => line.split(' ')),
    );
    expect(families.map((name) => widgets.filter((item) => item.family === name).length)).toEqual([
      4, 3, 4, 3, 3, 11,
    ]);
    expect(sections.map((name) => widgets.filter((item) => item.section === name).length)).toEqual([
      6, 5, 6, 5, 3, 3,
    ]);
  });

  it('gives no two `own` rows the same background or the same main face (L03)', () => {
    expect(ownAlike(widgets)).toEqual([]);
    expect(
      ownAlike([
        row('a'),
        row('b', { face: 'Syne' }),
        row('c', { background: '#FFFFFF', face: 'Syne' }),
        row('d', { family: 'brutal' }),
      ]),
    ).toEqual([
      'a and b share the background #ffffff',
      'a and c share the background #ffffff',
      'b and c share the background #ffffff',
      'b and c share the face Syne',
    ]);
  });

  it('reads the family from the source of every row (W-1)', () => {
    expect(familyProblems(widgets, raw)).toEqual([]);
    expect(cardSections).toEqual(['show', 'ask', 'sell', 'build']);
  });

  it('fails a row whose source misses the rule of its family, takes a rule of another, or misses the card', () => {
    expect(familyProblems([row('alpha', { family: 'brutal' })], planted)).toEqual([]);
    expect(familyProblems([row('alpha', { family: 'own' })], planted)).toEqual([
      'alpha: imports brutal, the rule of another family',
    ]);
    expect(familyProblems([row('beta', { family: 'brutal' })], planted)).toEqual([
      'beta: does not import brutal',
      'beta: imports hiTech, the rule of another family',
      'beta: does not import card',
    ]);
    expect(familyProblems([row('beta', { family: 'liquid', section: 'liquid' })], planted)).toEqual(
      ['beta: does not import glass', 'beta: imports hiTech, the rule of another family'],
    );
    expect(familyProblems([row('missing')], planted)).toEqual(['missing: does not import card']);
  });
});

describe('the guards of the stylesheets (V03, L02, E01, E10, M02)', () => {
  it('reads the stylesheet of a widget as its file and the files it imports, however deep', () => {
    expect(importsOf(planted['/src/widgets/beta.ts'])).toEqual(['/src/widgets/hiTech.ts']);
    expect(importsOf(planted['/src/widgets/alpha.ts'])).toEqual([
      '/src/widgets/card.ts',
      '/src/widgets/brutal.ts',
    ]);
    const css = stylesheetOf('/src/widgets/alpha.ts', planted);
    expect(css).toContain('var(--w-bg');
    expect(css).toContain('var(--w-card)');
    expect(css).toContain('var(--w-edge)');
    expect(stylesheetOf('/src/widgets/beta.ts', planted)).not.toContain('var(--w-card)');
    const loop = {
      '/src/widgets/a.ts': "import { b } from '@site/widgets/b';",
      '/src/widgets/b.ts':
        "import { a } from '@site/widgets/a';\nimport { x } from '@site/widgets/gone';",
    };
    expect(stylesheetOf('/src/widgets/a.ts', loop)).toBe(
      `${loop['/src/widgets/a.ts']}\n${loop['/src/widgets/b.ts']}`,
    );
  });

  it('counts a property that only a shared file reads for a widget that imports that file only', () => {
    expect(propertyProblems('alpha', ['--w-bg', '--w-card', '--w-edge'], planted)).toEqual([]);
    expect(propertyProblems('beta', ['--w-card'], planted)).toEqual([
      'beta: --w-card is read by no stylesheet',
    ]);
  });

  it('fails a property without the prefix and a property that no stylesheet reads (AC-08)', () => {
    expect(propertyProblems('alpha', ['bg', '--w-none'], planted)).toEqual([
      'alpha: bg has no --w- prefix',
      'alpha: bg is read by no stylesheet',
      'alpha: --w-none is read by no stylesheet',
    ]);
    expect(propertyProblems('alpha', ['--w-bg'], planted)).toEqual([]);
  });

  it('fails a transition outside the block of no-preference in a shared file, and a backdrop-filter outside @supports (AC-08)', () => {
    const shared = 'const css = `.a { transition: x 1s; }`;';
    expect(movesOutsideMotionBlock(shared)).toBe(true);
    expect(
      movesOutsideMotionBlock(
        '@media (prefers-reduced-motion: no-preference) { .a { transition: x 1s; } }',
      ),
    ).toBe(false);
    expect(movesOutsideMotionBlock('.a { transition-duration: 1s; }')).toBe(true);
    expect(movesOutsideMotionBlock('.a { view-transition-name: x; }')).toBe(false);
    expect(masksOutsideSupports('.a { mask-border-source: x; }')).toBe(true);
    expect(masksOutsideSupports('.a { backdrop-filter: blur(8px); }')).toBe(true);
    expect(
      masksOutsideSupports(
        '@supports (backdrop-filter: blur(1px)) { .a { backdrop-filter: blur(8px); } }',
      ),
    ).toBe(false);
  });

  it('checks every shared file as a file, whoever imports it', () => {
    const shared = [
      'card',
      'brutal',
      'hiTech',
      'organic',
      'glass',
      'editorial',
      'kit',
      'net',
      'fonts',
    ];
    const present = Object.keys(raw).filter((path) =>
      shared.some((name) => path === `/src/widgets/${name}.ts`),
    );
    expect(present.length).toBeGreaterThanOrEqual(4);
    present.forEach((path) => {
      expect(movesOutsideMotionBlock(raw[path]!), path).toBe(false);
      expect(masksOutsideSupports(raw[path]!), path).toBe(false);
    });
  });
});

describe('the services of the widgets (N01, N07, N08)', () => {
  const tags = Object.keys(policies).sort();

  it('lists an origin for exactly the widgets of a policy, the one of the policy', () => {
    expect(
      widgets
        .filter((row) => row.origins.length > 0)
        .map((row) => row.tag)
        .sort(),
    ).toEqual(tags);
    Object.entries(policies).forEach(([tag, policy]) =>
      expect(widgets.find((row) => row.tag === tag)!.origins, tag).toEqual(policy['connect-src']),
    );
  });

  it('names in both languages the host that each contacts, and what it shows without leave', () => {
    (['en', 'ru'] as const).forEach((locale) => {
      const texts = messages[locale].deck;
      Object.entries(policies).forEach(([tag, policy]) => {
        Object.values(policy)
          .flat()
          .forEach((source) =>
            expect(texts.services[tag], `${locale} ${tag}`).toContain(new URL(source).host),
          );
        expect(texts.unavailable[tag], `${locale} ${tag}`).toBeTruthy();
      });
      expect(texts.note.title).toBeTruthy();
      expect(texts.policyLead).toBeTruthy();
    });
  });
});

describe('the old tags of the gallery (S05, T05)', () => {
  const old = [...widgets.flatMap((row) => row.former), ...retiredTags];

  it('are named in no file of `src` or `public` but the table of the registry', () => {
    expect(old).toHaveLength(27);
    expect(Object.keys(everything).length).toBeGreaterThan(60);
    const found = Object.entries(everything)
      .filter(([path]) => path !== '/src/content/widgets.ts')
      .flatMap(([path, source]) =>
        old
          .filter((tag) => new RegExp(`(?<![\\w-])${tag}(?![\\w-])`).test(source))
          .map((tag) => `${path}: ${tag}`),
      );
    expect(found).toEqual([]);
  });
});

describe('the sources of the widgets keep out the devices of the first build', () => {
  /** Every file of `src/widgets` but the module that lists the origins, by its path. */
  const others = Object.entries(raw).filter(([path]) => path !== '/src/widgets/net.ts');

  it('register no font and take no image by address in any file but `kit.ts`, which alone builds a font address (D108, V06)', () => {
    others
      .filter(([path]) => path !== '/src/widgets/kit.ts')
      .forEach(([path, source]) => {
        expect(source, path).not.toMatch(/@font-face|\burl\((?!#)|\bnew FontFace\(/);
      });
  });

  it('name no address on another origin and ask for nothing outside the site in any file but `net.ts`', () => {
    others.forEach(([path, source]) => {
      expect(source.replace(svgNamespace, ''), path).not.toMatch(/https?:\/\//);
      expect(source, path).not.toMatch(/['"`]\/\/[a-z]/i);
      expect(source, path).not.toMatch(/\bfetch\(/);
    });
  });

  it('import only from ecmact and the site, and `net.ts` only in the files of the list of importers', () => {
    others.forEach(([path, source]) =>
      [...source.matchAll(/from '([^']+)'/g)].forEach((match) => {
        // the one exception (R03, D130): the card of the code draws the mark from the geometry of the logo.
        if (path === '/src/widgets/qrShare.ts' && match[1] === '@site/lib/brand') return;
        expect(match[1], path).toMatch(/^(ecmact|@site\/widgets\/[a-zA-Z]+)$/);
        if (match[1] === '@site/widgets/net') expect(netImporters, path).toContain(path);
      }),
    );
  });

  it('let the namespace of SVG pass the scan for addresses, and nothing that only starts like it', () => {
    expect('x http://www.w3.org/2000/svg y'.replace(svgNamespace, '')).not.toMatch(/https?:\/\//);
    expect('http://www.w3.org/2000/svg.example.com/x'.replace(svgNamespace, '')).toMatch(
      /example\.com/,
    );
  });

  it('move only inside a block for no-preference: no animation, transition or keyframes outside it', () => {
    Object.entries(raw).forEach(([path, source]) =>
      expect(movesOutsideMotionBlock(source), path).toBe(false),
    );
    expect(movesOutsideMotionBlock('a { transition: x 1s; }')).toBe(true);
    expect(movesOutsideMotionBlock('b { animation-name: x; }')).toBe(true);
    expect(movesOutsideMotionBlock('@keyframes x { to { top: 0 } }')).toBe(true);
    expect(
      without('a { transition: x 1s; }', '@media (prefers-reduced-motion: no-preference) {'),
    ).toContain('transition');
    expect(
      without(
        '@media (prefers-reduced-motion: no-preference) { a { transition: x 1s; } } b { top: 0; }',
        '@media (prefers-reduced-motion: no-preference) {',
      ),
    ).not.toContain('transition');
  });

  it('refuse a head that has no block after it, instead of looping for ever', () => {
    expect(() => without('a { x: y } @supports (', '@supports (')).toThrow('no block after head');
  });

  it('cut a block that starts with a head without a brace, and keep what follows it', () => {
    expect(without('@supports (x) { a { mask: x } } b { mask: y }', '@supports (')).toBe(
      ' b { mask: y }',
    );
  });

  it('draw masks and a backdrop-filter only inside @supports in every file, so that a browser without them shows a plain surface', () => {
    Object.entries(raw).forEach(([path, source]) =>
      expect(masksOutsideSupports(source), path).toBe(false),
    );
    expect(masksOutsideSupports('a { mask: x }')).toBe(true);
    expect(masksOutsideSupports('a { -webkit-backdrop-filter: blur(4px) }')).toBe(true);
    expect(masksOutsideSupports('@supports (mask: x) { a { mask: x } } b { top: 0 }')).toBe(false);
  });
  it('draw no control that the browser draws: no checkbox, radio, select, range track, spinner, picker, file button, progress or meter, no controls attribute (C01)', () => {
    Object.entries(raw).forEach(([path, source]) =>
      expect(nativeControls(source, path), path).toEqual([]),
    );
    expect(nativeControls("input({ type: 'checkbox' })")).toEqual(['input of type checkbox']);
    [
      'radio',
      'range',
      'number',
      'date',
      'datetime-local',
      'month',
      'week',
      'time',
      'color',
      'file',
      'search',
    ].forEach((name) => expect(nativeControls(`<input type="${name}">`), name).toHaveLength(1));
    expect(nativeControls("input.setAttribute('type', 'checkbox')")).toEqual([
      'input of type checkbox',
    ]);
    expect(nativeControls('input({ type: `range` })')).toEqual(['input of type range']);
    expect(nativeControls('`<input type=range>`')).toEqual(['input of type range']);
    expect(nativeControls("document.createElement('select')")).toEqual(['select element']);
    const own = '/src/widgets/controls.ts';
    const empty = '.c-range { appearance: none; background: transparent; }';
    const made = "input({ class: 'c-range', type: 'range' })";
    expect(nativeControls(`${empty} ${made}`, own)).toEqual([]);
    expect(nativeControls(`${empty} ${made}`)).toHaveLength(1);
    expect(nativeControls(`${empty} ${made} ${made}`, own)).toHaveLength(1);
    expect(nativeControls(`${empty} input({ type: 'range' })`, own)).toHaveLength(1);
    expect(
      nativeControls(`${empty} ${made} input({ type: 'range', class: 'mine' })`, own),
    ).toHaveLength(1);
    expect(nativeControls(`${empty} input({ type: 'number' })`, own)).toHaveLength(1);
    expect(nativeControls(`.c-range { appearance: none; } ${made}`, own)).toHaveLength(1);
    expect(nativeControls('const { div, select } = tags;')).toEqual(['select element']);
    expect(nativeControls('tags.progress({})')).toEqual(['progress element']);
    expect(nativeControls('`<meter value=1>`')).toEqual(['meter element']);
    expect(nativeControls('video({ controls: true })')).toEqual(['controls attribute']);
    expect(nativeControls("video.setAttribute('controls', '')")).toEqual(['controls attribute']);
    expect(nativeControls('video.controls = true')).toEqual(['controls attribute']);
    expect(nativeControls('`<audio controls src="x">`')).toEqual(['controls attribute']);
    expect(nativeControls("input({ type: 'text', inputmode: 'numeric' })")).toEqual([]);
    expect(
      nativeControls("// a type: 'checkbox' in a comment\n/* <select> */ const x = 1;"),
    ).toEqual([]);
  });
});

/** A row and a source that agree: the fixture of the scan of words. */
const fixtureRow: WidgetRow = {
  tag: 'x-note',
  section: 'show',
  family: 'own',
  background: '#ffffff',
  face: 'Inter Tight',
  attributes: [],
  words: [
    { name: 'top-label', default: 'x-note' },
    { name: 'left-text', default: '{n} min left' },
  ],
  events: [],
  properties: [],
  origins: [],
  former: [],
  gallery: {},
};

const fixtureSource = `
import { defineWidget, tags } from 'ecmact';
import { say, wordAttributes } from '@site/widgets/words';
const { div, p, button } = tags;
const wordDefaults = { 'top-label': 'x-note', 'left-text': '{n} min left' } as const;
const css = \`.card { font-family: 'Inter Tight', system-ui; }\`;
export const defineXNote = () =>
  defineWidget('x-note', ({ props }) =>
    div({ class: 'card', role: 'group' }, p(props.topLabel), p(() => say(props.leftText, { n: 2 }))),
    { attributes: wordAttributes(wordDefaults), css },
  );
`;

describe('the words of the widgets of the set (S08)', () => {
  const path = '/src/widgets/xNote.ts';
  const check = (source: string, row = fixtureRow) => wordProblems([row], { [path]: source });

  it('are the defaults of the rows and nothing else, for every row', () => {
    expect(wordProblems(widgets, raw)).toEqual([]);
  });

  it('pass on a source and a row that agree', () => {
    expect(check(fixtureSource)).toEqual([]);
  });

  it('fail on a default that differs, on a key the row lacks and on a key the record lacks', () => {
    expect(check(fixtureSource.replace("'{n} min left'", "'{n} minutes'"))).toEqual([
      'x-note: left-text differs from the row',
    ]);
    expect(check(fixtureSource, { ...fixtureRow, words: fixtureRow.words.slice(0, 1) })).toEqual([
      'x-note: left-text is not in the row',
    ]);
    expect(check(fixtureSource.replace(", 'left-text': '{n} min left'", ''))).toEqual([
      'x-note: left-text is not in the record',
    ]);
    expect(check('const a = 1;', fixtureRow)).toHaveLength(2);
  });

  it('lets the options of `Intl` by', () => {
    expect(
      check(`${fixtureSource}\nconst zone = { hour: '2-digit', timeZoneName: 'short' };`),
    ).toEqual([]);
  });

  it('does not read the record of sample data, and reads everything else of the source (D202)', () => {
    const sample =
      "const sampleData = { items: [{ title: 'Dark mode is here' }], name: 'Ada Lovelace' };";
    expect(check(`${fixtureSource}\n${sample}`)).toEqual([]);
    expect(
      check(`${fixtureSource}\nconst sampleData = [{ title: 'Dark mode is here' }] as const;`),
    ).toEqual([]);
    expect(check(`${fixtureSource}\nconst sampleData = () => p('Hello there');`)).toEqual([
      'x-note: "Hello there" is written outside the record',
    ]);
    expect(check(`${fixtureSource}\n${sample}\nconst z = () => p('thanks');`)).toEqual([
      'x-note: "thanks" is written outside the record',
    ]);
    expect(check(`${fixtureSource}\nconst samples = { title: 'Dark mode is here' };`)).toEqual([
      'x-note: "Dark mode is here" is written outside the record',
    ]);
  });

  it.each([
    ["p('thanks')", 'thanks'],
    ["p(() => (x ? 'yes' : props.no))", 'yes'],
    ['p(() => { return `${n} left`; })', ' left'],
    ["button({ 'aria-label': 'close' })", 'close'],
    ["button({ title: ready && 'go' })", 'go'],
    ["stepper({ lessName: 'fewer' })", 'fewer'],
    ["(node.textContent = 'done')", 'done'],
    ["node.setAttribute('aria-valuetext', `${n} percent`)", ' percent'],
    ["node.append('more')", 'more'],
    ["tags.span('new')", 'new'],
    ["svg('text', {}, 'spin')", 'spin'],
    ["announce('Press Enter to ask')", 'Press Enter to ask'],
    ["set('<b>bold</b>')", '<b>bold</b>'],
  ])('fail on a planted label outside the record: %s', (planted, word) => {
    expect(check(`${fixtureSource}\nconst z = () => ${planted};`)).toContain(
      `x-note: "${word}" is written outside the record`,
    );
  });
});

describe('the storage of the widgets (B06)', () => {
  it('is touched by no file but those of the closed list', () => {
    expect(storageFiles).toEqual(['/src/widgets/whatsNew.ts', '/src/widgets/readerControls.ts']);
    Object.entries(raw)
      .filter(([path]) => !storageFiles.includes(path))
      .forEach(([path, source]) => expect(storageCalls(source), path).toEqual([]));
    storageFiles.forEach((path) => expect(storageCalls(raw[path]!), path).not.toEqual([]));
  });

  it.each([
    ["localStorage.setItem('a', 'b')", 'localStorage'],
    ['window.sessionStorage.clear()', 'sessionStorage'],
    ["indexedDB.open('a')", 'indexedDB'],
    ["document.cookie = 'a=b'", 'cookie'],
    ["document['cookie'] = 'a=b'", 'cookie'],
    ["cookieStore.set('a', 'b')", 'cookieStore'],
    ["caches.open('a')", 'caches'],
    ['navigator.storage.getDirectory()', 'navigator.storage'],
  ])('fails on a planted call: %s', (call, name) => {
    expect(storageCalls(`const x = () => ${call};`)).toEqual([name]);
  });

  it('lets a comment that names a storage by', () => {
    expect(storageCalls('// keeps nothing in localStorage\n/** no cookie */ const x = 1;')).toEqual(
      [],
    );
  });
});
