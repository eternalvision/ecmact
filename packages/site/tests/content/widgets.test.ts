import { describe, expect, it } from 'vitest';
import { messages } from '@site/content/messages';
import { hosts, widgets } from '@site/content/widgets';
import { demos, styleAxes, type DemoStyle } from '@site/demos/index';
import { policies } from '@site/widgets/net';
import { inventory } from '@tests/inventory';
import { axes, monoLabels, overLimits, sheetRows, tooAlike } from '@tests/looks';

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

/** The four widgets that may contact another origin, and so the only ones that may import `net.ts` (N01). */
const networkTags = ['market-chart', 'sky-feed', 'now-playing', 'film-strip'];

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
    (['en', 'ru'] as const).forEach((locale) =>
      Object.entries(policies).forEach(([tag, policy]) =>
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
  widgets.map((widget) => [
    widget.tag,
    raw[
      `/src/widgets/${widget.tag.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())}.ts`
    ]!,
  ]),
);

/** The look of every piece of the gallery, widgets and examples together. */
const looks = {
  ...Object.fromEntries(demos.map((demo) => [demo.id, demo.style])),
  ...Object.fromEntries(widgets.map((widget) => [widget.tag, widget.style])),
};

/* Every registry row is the row of the sheet now (US4.2 retired the old rows of the eight), so none is swapped in. */
const settled: Record<string, DemoStyle> = { ...looks };

/**
 * Cuts the balanced blocks that start with a head out of a source.
 *
 * @param source - The source.
 * @param head - The opening of the block: its start, up to or including its brace.
 * @returns The source without the blocks.
 */
const without = (source: string, head: string) => {
  let text = source;
  for (let at = text.indexOf(head); at !== -1; at = text.indexOf(head)) {
    let depth = 0;
    let end = text.indexOf('{', at);
    if (end === -1) throw new Error(`no block after head: ${head}`);
    do {
      const char = text[end++];
      if (char === '{') depth++;
      if (char === '}') depth--;
    } while (depth > 0 && end < text.length);
    text = text.slice(0, at) + text.slice(end);
  }
  return text;
};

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
      widget.properties.forEach((name) =>
        expect(sources[widget.tag], `${widget.tag} ${name}`).toContain(`var(${name}`),
      ),
    );
  });
});

describe('the sources of the widgets keep out the devices of the first build', () => {
  const monospace = /monospace|Courier|Menlo|Consolas|Monaco|SF Mono|Liberation Mono/;

  /** Every file of `src/widgets` but the module that lists the origins, by its path. */
  const others = Object.entries(raw).filter(([path]) => path !== '/src/widgets/net.ts');

  /**
   * Finds the tag of the widget that a file holds.
   *
   * @param path - The path of the file.
   * @returns The tag, or the name of the file when it is not a widget.
   */
  const tagOf = (path: string) =>
    path
      .slice(path.lastIndexOf('/') + 1, -3)
      .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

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

  it('import only from ecmact and the site, and `net.ts` only in the four network widgets', () => {
    others.forEach(([path, source]) =>
      [...source.matchAll(/from '([^']+)'/g)].forEach((match) => {
        expect(match[1], path).toMatch(/^(ecmact|@site\/widgets\/[a-zA-Z]+)$/);
        if (match[1] === '@site/widgets/net') expect(networkTags, path).toContain(tagOf(path));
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
    Object.entries(sources).forEach(([tag, source]) => {
      const outside = without(source, '@media (prefers-reduced-motion: no-preference) {');
      expect(outside, tag).not.toMatch(
        /\banimation(?:-name)?\s*:|\btransition(?:-property)?\s*:|@keyframes/,
      );
    });
    expect(sources['feed-lamp']).toContain('@media (prefers-reduced-motion: no-preference)');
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

  it('draw masks only inside @supports, so that a browser without them shows a plain ring', () => {
    const source = sources['moon-dial']!;
    expect(source).toContain('@supports');
    expect(without(source, '@supports ('), 'moon-dial').not.toMatch(/\bmask(?:-composite)?\s*:/);
    expect(source).toMatch(/\.ring \{ box-shadow: inset 0 0 0 1px/);
    expect(sources['print-quote']).not.toMatch(/\bmask(?:-composite)?\s*:/);
  });
});
