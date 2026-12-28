import { describe, expect, it } from 'vitest';
import { messages } from '@site/content/messages';
import { hosts, widgets } from '@site/content/widgets';
import { widgetSet, type WidgetSetRow } from '@site/content/widgetSet';
import { demos, styleAxes, type DemoStyle } from '@site/demos/index';
import { policies } from '@site/widgets/net';
import { inventory } from '@tests/inventory';
import { axes, monoLabels, overLimits, sheetRows, tooAlike } from '@tests/looks';
import {
  legacyBackdrop,
  legacyNativeControls,
  legacyStorage,
  masksOutsideSupports,
  nativeControls,
  onlyMasksOutsideSupports,
  movesOutsideMotionBlock,
  propertyProblems,
  sourcePath,
  storageCalls,
  storageFiles,
  without,
} from '@tests/widgetGuards';
import { wordProblems } from '@tests/wordScan';

/**
 * The tags of the widgets, in the order of the gallery: the twenty-two of V01, closed by US4.8.
 */
const tags = [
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

/** The namespace of SVG: a name, not an address that is asked for, so the scan for addresses lets it by. */
const svgNamespace = /http:\/\/www\.w3\.org\/2000\/svg(?![\w./-])/g;

/** The four widgets of today that contact another origin, and so the four whose texts name a service (N08). */
const networkTags = ['market-chart', 'sky-feed', 'now-playing', 'film-strip'];

/** The files of `src/widgets` that may import `net.ts` (N01). The stories of the new set add their files here. */
const netImporters = [
  '/src/widgets/marketChart.ts',
  '/src/widgets/skyFeed.ts',
  '/src/widgets/nowPlaying.ts',
  '/src/widgets/filmStrip.ts',
  '/src/widgets/hostData.ts',
  '/src/widgets/repoPulse.ts',
  '/src/widgets/localPrice.ts',
];

describe('widgets content', () => {
  it('uses only known widgets in the hosts, and puts every widget in at least one host (V08)', () => {
    const known = widgets.map((widget) => widget.tag);
    hosts.forEach((host) => host.widgets.forEach((name) => expect(known).toContain(name)));
    widgets.forEach((widget) =>
      expect(
        hosts.filter((host) => host.widgets.includes(widget.tag)).length,
        widget.tag,
      ).toBeGreaterThanOrEqual(1),
    );
  });

  it('lists each widget once, with a kind of its own and the former tag of the first gallery', () => {
    expect(widgets.map((widget) => widget.tag)).toEqual(tags);
    expect(new Set(widgets.map((widget) => widget.tag)).size).toBe(tags.length);
    expect(new Set(widgets.map((widget) => widget.kind)).size).toBe(tags.length);
    expect(
      Object.fromEntries(
        widgets.flatMap((widget) => (widget.former ? [[widget.former, widget.tag]] : [])),
      ),
    ).toEqual(inventory.widgetTags);
    expect(widgets.filter((widget) => !widget.former).map((widget) => widget.tag)).toEqual([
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
    ]);
  });

  it('has texts in both languages for every host, widget, attribute, event and custom property', () => {
    (['en', 'ru'] as const).forEach((locale) => {
      const texts = messages[locale].widgets;
      hosts.forEach((host) => {
        expect(texts.hosts[host.id]?.title).toBeTruthy();
        expect(texts.hosts[host.id]?.text).toBeTruthy();
      });
      const keys = {
        attributes: widgets.flatMap((widget) =>
          widget.attributes.map((attribute) => `${widget.tag}.${attribute.name}`),
        ),
        events: widgets.flatMap((widget) => widget.events.map((name) => `${widget.tag}.${name}`)),
        properties: widgets.flatMap((widget) =>
          widget.properties.map((name) => `${widget.tag}.${name}`),
        ),
      };
      widgets.forEach((widget) => expect(texts.descriptions[widget.tag], widget.tag).toBeTruthy());
      (['attributes', 'events', 'properties'] as const).forEach((group) => {
        expect(Object.keys(texts[group]).sort(), `${locale} ${group}`).toEqual(
          [...keys[group]].sort(),
        );
        Object.values(texts[group]).forEach((value) => expect(value).toBeTruthy());
      });
      expect(texts.attributes['print-quote.base'], `${locale} says what base means now`).toContain(
        'price-calculator',
      );
      expect(texts.attributes['print-quote.base']).toContain('100');
      expect(texts.events['print-quote.quote']).toContain('perCopy');
      expect(texts.events['print-quote.quote']).toContain('seats');
      expect(texts.former).toContain('{tag}');
      expect(
        texts.themeLead,
        `${locale} says that a colour that breaks 4.5:1 is the page's choice`,
      ).toContain('4.5:1');
    });
  });

  it('puts each widget in exactly the hosts of the host table of the plan', () => {
    expect(Object.fromEntries(hosts.map((host) => [host.id, [...host.widgets].sort()]))).toEqual({
      cafe: ['clue-box', 'moon-dial', 'proof-clock', 'row-counter'],
      terminal: ['feed-lamp', 'fret-map', 'moon-dial', 'morse-key'],
      zine: ['clue-box', 'morse-key', 'print-quote', 'proof-clock'],
      kids: ['feed-lamp', 'fret-map', 'print-quote', 'row-counter'],
      newsroom: ['blog-roll', 'mail-slip', 'market-chart', 'news-wire', 'sky-feed'],
      portfolio: ['code-sheet', 'link-tree', 'name-badge', 'now-playing', 'project-card'],
      travel: ['film-strip', 'pin-pad', 'rate-swap', 'weather-strip'],
    });
  });

  it('has twenty-two widgets and seven host pages (V01, V08)', () => {
    expect(tags).toHaveLength(22);
    expect(widgets).toHaveLength(22);
    expect(hosts).toHaveLength(7);
    expect(new Set(hosts.flatMap((host) => host.widgets))).toEqual(new Set(tags));
  });

  it('says in both languages that there are twenty-two widgets on seven sites', () => {
    expect(messages.en.widgets.lead).toMatch(/^Twenty-two widgets/);
    expect(messages.en.widgets.lead).toContain('seven unrelated sites');
    expect(messages.en.widgets.referenceTitle).toBe('The twenty-two widgets');
    expect(messages.ru.widgets.lead).toMatch(/^Двадцать два виджета/);
    expect(messages.ru.widgets.lead).toContain('семь несвязанных сайтов');
    expect(messages.ru.widgets.referenceTitle).toBe('Двадцать два виджета');
  });

  it('gives the four network widgets, and only them, a policy of the host (N08)', () => {
    expect(widgets.filter((widget) => widget.network).map((widget) => widget.tag)).toEqual(
      tags.filter((tag) => networkTags.includes(tag)),
    );
    widgets.forEach((widget) => {
      if (widget.network)
        expect(widget.network).toEqual(policies[widget.tag as keyof typeof policies]);
    });
  });

  it('says in both languages what each network widget contacts and what it shows without leave (N08)', () => {
    (['en', 'ru'] as const).forEach((locale) => {
      const texts = messages[locale].widgets;
      expect(Object.keys(texts.services).sort(), locale).toEqual([...networkTags].sort());
      expect(Object.keys(texts.unavailable).sort(), locale).toEqual([...networkTags].sort());
      networkTags.forEach((tag) => {
        expect(texts.services[tag], `${locale} ${tag}`).toBeTruthy();
        expect(texts.unavailable[tag], `${locale} ${tag}`).toBeTruthy();
      });
      expect(texts.note.title).toBeTruthy();
      expect(texts.policyLead).toBeTruthy();
    });
    expect(messages.en.meta.widgetsDescription).toContain('seven unrelated sites');
    expect(messages.ru.meta.widgetsDescription).toContain('семь несвязанных сайтов');
    // Only the four old network tags until US6.2 (PL18): the two services of the new set have no message of the
    // namespace `widgets` yet, and US6.2 widens this loop again over the namespace `deck`.
    (['en', 'ru'] as const).forEach((locale) =>
      Object.entries(policies)
        .filter(([tag]) => networkTags.includes(tag))
        .forEach(([tag, policy]) =>
          Object.values(policy)
            .flat()
            .filter((source) => source !== 'blob:')
            .forEach((source) =>
              expect(messages[locale].widgets.services[tag], `${locale} ${tag}`).toContain(
                new URL(source).host,
              ),
            ),
        ),
    );
    expect(messages.en.widgets.note.text).toContain('address');
    expect(messages.ru.widgets.note.text).toContain('адрес');
  });

  it('holds the two services of the new set to their origins until US6.2 widens the loop (AC-10)', () => {
    expect(Object.keys(policies)).toEqual([
      ...networkTags,
      'repo-pulse',
      'local-price',
      'uptime-bar',
    ]);
    expect(networkTags).toHaveLength(4);
    expect(policies['repo-pulse']).toEqual({ 'connect-src': ['https://api.github.com'] });
    expect(policies['local-price']).toEqual({ 'connect-src': ['https://api.frankfurter.dev'] });
    expect(policies['uptime-bar']).toEqual({ 'connect-src': ['https://www.githubstatus.com'] });
    (['en', 'ru'] as const).forEach((locale) =>
      networkTags.forEach((tag) =>
        expect(messages[locale].widgets.services[tag], `${locale} ${tag}`).toBeTruthy(),
      ),
    );
  });

  it('names every custom property with the --w- prefix', () => {
    widgets.forEach((widget) =>
      widget.properties.forEach((name) => expect(name.startsWith('--w-')).toBe(true)),
    );
  });
});

/** Every file of `src/widgets`, as the bundler reads it: the text that runs. */
const raw = import.meta.glob<string>('/src/widgets/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const sources = Object.fromEntries(
  widgets.map((widget) => [widget.tag, raw[sourcePath(widget.tag)]!]),
);

/** The look of every piece of the gallery, widgets and examples together. */
const looks = {
  ...Object.fromEntries(demos.map((demo) => [demo.id, demo.style])),
  ...Object.fromEntries(widgets.map((widget) => [widget.tag, widget.style])),
};

/* Every registry row is the row of the sheet now (US4.2 retired the old rows of the eight), so none is swapped in. */
const settled: Record<string, DemoStyle> = { ...looks };

describe('the looks of the widgets', () => {
  it('give every widget one value on each of the six axes, from the closed sets', () => {
    widgets.forEach((widget) => {
      expect(Object.keys(widget.style).sort(), widget.tag).toEqual([...axes].sort());
      axes.forEach((axis) =>
        expect(styleAxes[axis] as readonly string[], `${widget.tag}: ${axis}`).toContain(
          widget.style[axis],
        ),
      );
    });
  });

  it('are the rows of the style matrix', () => {
    expect(Object.fromEntries(widgets.map((widget) => [widget.tag, widget.style.control]))).toEqual(
      {
        'print-quote': 'radio cards',
        'moon-dial': 'dial',
        'proof-clock': 'slider',
        'row-counter': 'big round button',
        'feed-lamp': 'underline tabs',
        'morse-key': 'hold key',
        'fret-map': 'tap grid',
        'clue-box': 'letter cells',
        'blog-roll': 'list rows',
        'news-wire': 'timeline',
        'name-badge': 'flip card',
        'link-tree': 'icon row',
        'market-chart': 'range tabs',
        'sky-feed': 'carousel arrows',
        'rate-swap': 'amount field',
        'project-card': 'card link',
        'pin-pad': 'pin pad',
        'weather-strip': 'day strip',
        'code-sheet': 'file tabs',
        'mail-slip': 'inline form',
        'now-playing': 'framed player',
        'film-strip': 'scrubber',
      },
    );
  });

  it('share at most two values with any other widget or example: the pairwise check of AC-24', () => {
    expect(Object.keys(looks)).toHaveLength(12 + tags.length);
    expect(tooAlike(settled)).toEqual([]);
  });

  it('fail the rule when a widget is the same as an example', () => {
    const twin = { ...looks.exposure!, palette: looks['print-quote']!.palette };
    expect(tooAlike({ ...looks, twin })).toContain(
      'exposure and twin share shape, type, surface, control, motion',
    );
  });

  it('keep sharp corners, dark stages and monospace within the limits of the matrix', () => {
    const dark = [
      ...demos.flatMap((demo) =>
        demo.files[0]!.source.includes('color-scheme: dark;') ? [demo.id] : [],
      ),
      ...widgets.flatMap((widget) => (widget.style.palette.includes('dark') ? [widget.tag] : [])),
    ];
    expect(dark.sort()).toEqual([
      'code-sheet',
      'darkroom',
      'feed-lamp',
      'gels',
      'market-chart',
      'moon-dial',
      'morse-key',
      'now-playing',
    ]);
    const labels = monoLabels(sources);
    expect(overLimits(settled, dark, labels)).toEqual([]);
    expect(labels).toEqual([]);
  });
});

describe('the thirty-four looks of the sheet (PL23, V07)', () => {
  const rows = { ...Object.fromEntries(demos.map((demo) => [demo.id, demo.style])), ...sheetRows };
  const dark = [
    ...demos.flatMap((demo) =>
      demo.files[0]!.source.includes('color-scheme: dark;') ? [demo.id] : [],
    ),
    ...Object.entries(sheetRows).flatMap(([tag, style]) =>
      style.palette.includes('dark') ? [tag] : [],
    ),
  ];

  it('are twelve examples and the twenty-two rows of the sheet, with a value of the closed sets on each axis', () => {
    expect(Object.keys(sheetRows)).toHaveLength(22);
    expect(Object.keys(rows)).toHaveLength(34);
    Object.entries(sheetRows).forEach(([tag, style]) =>
      axes.forEach((axis) =>
        expect(styleAxes[axis] as readonly string[], `${tag}: ${axis}`).toContain(style[axis]),
      ),
    );
  });

  it('are the rows of the registry for every widget that exists (AC-08)', () => {
    widgets.forEach((widget) => {
      expect(sheetRows[widget.tag], widget.tag).toBeDefined();
      expect(widget.style, widget.tag).toEqual(sheetRows[widget.tag]);
    });
  });

  it('share at most two values between any two of them', () => {
    expect(tooAlike(rows)).toEqual([]);
  });

  it('reach the three caps that PL23 shows as reached, exactly', () => {
    expect(
      Object.keys(rows)
        .filter((id) => rows[id]!.shape === 'sharp')
        .sort(),
    ).toEqual(['code-sheet', 'print-quote', 'typecase']);
    expect(
      Object.keys(rows)
        .filter((id) => rows[id]!.type === 'mono')
        .sort(),
    ).toEqual(['code-sheet', 'morse-key', 'pin-pad']);
    expect(dark.sort()).toEqual([
      'code-sheet',
      'darkroom',
      'feed-lamp',
      'gels',
      'market-chart',
      'moon-dial',
      'morse-key',
      'now-playing',
    ]);
    expect(overLimits(rows, dark)).toEqual([]);
  });

  it('fail when a piece goes over a cap that is reached: a fourth sharp corner, a ninth dark stage, a fourth monospace, a fourth set of labels', () => {
    const extra = { ...rows['market-chart']! };
    expect(overLimits({ ...rows, extra: { ...extra, shape: 'sharp' } }, dark)).toEqual([
      'sharp corners',
    ]);
    expect(overLimits({ ...rows, extra: { ...extra, type: 'mono' } }, dark)).toEqual(['monospace']);
    expect(overLimits(rows, [...dark, 'extra'])).toEqual(['dark stages']);
    expect(overLimits(rows, dark, ['a', 'b', 'c', 'd'])).toEqual(['uppercase monospace labels']);
  });
});

describe('the custom properties of the widgets (V03)', () => {
  it('are all read by the stylesheet of the widget that documents them, so that no look drops one', () => {
    widgets.forEach((widget) =>
      expect(propertyProblems(widget.tag, widget.properties, raw), widget.tag).toEqual([]),
    );
  });
});

describe('the sources of the widgets keep out the devices of the first build', () => {
  const monospace = /monospace|Courier|Menlo|Consolas|Monaco|SF Mono|Liberation Mono/;

  /** Every file of `src/widgets` but the module that lists the origins, by its path. */
  const others = Object.entries(raw).filter(([path]) => path !== '/src/widgets/net.ts');

  it('register no font and take no image by address in any file but `kit.ts`, which alone builds a font address (D108, V06)', () => {
    others
      .filter(([path]) => path !== '/src/widgets/kit.ts')
      .forEach(([path, source]) => {
        expect(source, path).not.toMatch(/@font-face|\burl\((?!#)|\bnew FontFace\(/);
      });
  });

  it('use a monospace stack only in the pieces whose row has a monospace main type', () => {
    expect(
      Object.entries(sources)
        .filter(([, source]) => monospace.test(source))
        .map(([tag]) => tag),
    ).toEqual(widgets.filter((widget) => widget.style.type === 'mono').map((widget) => widget.tag));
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
    expect(sources['feed-lamp']).toContain('@media (prefers-reduced-motion: no-preference)');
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
    Object.entries(raw)
      .filter(([path]) => !legacyBackdrop.includes(path))
      .forEach(([path, source]) => expect(masksOutsideSupports(source), path).toBe(false));
    legacyBackdrop.forEach((path) => {
      expect(masksOutsideSupports(raw[path]!), path).toBe(true);
      expect(onlyMasksOutsideSupports(raw[path]!), path).toBe(false);
    });
    expect(onlyMasksOutsideSupports('a { -webkit-mask-image: x }')).toBe(true);
    const source = sources['moon-dial']!;
    expect(source).toContain('@supports');
    expect(source).toMatch(/\.ring \{ box-shadow: inset 0 0 0 1px/);
    expect(masksOutsideSupports('a { mask: x }')).toBe(true);
    expect(masksOutsideSupports('a { -webkit-backdrop-filter: blur(4px) }')).toBe(true);
    expect(masksOutsideSupports('@supports (mask: x) { a { mask: x } } b { top: 0 }')).toBe(false);
  });
  it('draw no control that the browser draws: no checkbox, radio, select, range track, spinner, picker, file button, progress or meter, no controls attribute (C01)', () => {
    Object.entries(raw)
      .filter(([path]) => !legacyNativeControls.includes(path))
      .forEach(([path, source]) => expect(nativeControls(source, path), path).toEqual([]));
    legacyNativeControls.forEach((path) =>
      expect(nativeControls(raw[path]!, path), path).not.toEqual([]),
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

/** A row and a source that agree: the fixture of the scan of words, while the set has no rows. */
const fixtureRow: WidgetSetRow = {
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
    expect(wordProblems(widgetSet, raw)).toEqual([]);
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
  it('is touched by no file but those of the closed list and one of the first set', () => {
    expect(storageFiles).toEqual(['/src/widgets/whatsNew.ts', '/src/widgets/readerControls.ts']);
    const allowed = [...storageFiles, ...legacyStorage];
    Object.entries(raw)
      .filter(([path]) => !allowed.includes(path))
      .forEach(([path, source]) => expect(storageCalls(source), path).toEqual([]));
    allowed.forEach((path) => expect(storageCalls(raw[path]!), path).not.toEqual([]));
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
