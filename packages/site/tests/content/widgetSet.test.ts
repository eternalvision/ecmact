import { describe, expect, it } from 'vitest';
import {
  families,
  familyLimits,
  sectionLimits,
  sections,
  widgetSet,
  type WidgetSetRow,
} from '@site/content/widgetSet';
import {
  cardSections,
  familyProblems,
  importsOf,
  importsWidgetSet,
  masksOutsideSupports,
  movesOutsideMotionBlock,
  overCount,
  ownAlike,
  propertyProblems,
  rowProblems,
  stylesheetOf,
} from '@tests/widgetGuards';

/** Every file of `src/widgets`, as the bundler reads it. */
const raw = import.meta.glob<string>('/src/widgets/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Every file of `src`, as the bundler reads it. */
const everything = import.meta.glob<string>('/src/**/*.ts', {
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
const row = (tag: string, over: Partial<WidgetSetRow> = {}): WidgetSetRow => ({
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

describe('the list of the new set (S01, S04)', () => {
  it('names the six sections and the six families of section 7.1, in order', () => {
    expect(sections).toEqual(['show', 'ask', 'sell', 'build', 'liquid', 'editorial']);
    expect(families).toEqual(['brutal', 'hi-tech', 'organic', 'liquid', 'editorial', 'own']);
    expect(Object.keys(familyLimits)).toEqual([...families]);
    expect(Object.keys(sectionLimits)).toEqual([...sections]);
    expect(Object.values(familyLimits)).toEqual([4, 4, 4, 3, 3, 10]);
    expect(Object.values(sectionLimits)).toEqual([6, 5, 6, 5, 3, 3]);
    expect(Object.values(familyLimits).reduce((a, b) => a + b)).toBe(28);
    expect(Object.values(sectionLimits).reduce((a, b) => a + b)).toBe(28);
  });

  it('has rows that name a known section and family, a tag once and a source file that exists', () => {
    expect(rowProblems(widgetSet, raw)).toEqual([]);
  });

  it('holds every property of every row to the stylesheet of its widget (AC-02)', () => {
    widgetSet.forEach((item) =>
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
    expect(overCount(widgetSet, 'family', familyLimits)).toEqual([]);
    expect(overCount(widgetSet, 'section', sectionLimits)).toEqual([]);
    const five = Array.from({ length: 5 }, (_, index) =>
      row(`x${index}`, { family: 'brutal', section: 'liquid' }),
    );
    expect(overCount(five, 'family', familyLimits)).toEqual(['family brutal: 5 rows, at most 4']);
    expect(overCount(five, 'section', sectionLimits)).toEqual([
      'section liquid: 5 rows, at most 3',
    ]);
  });

  it('holds exactly the twenty-eight widgets in the order of section 7.1 (AC-06)', () => {
    expect(widgetSet.map((item) => item.tag)).toEqual(
      [
        'uptime-bar team-clock repo-pulse read-meter local-price price-toggle',
        'slot-picker waitlist-card otp-input poll-card consent-card',
        'cart-chip launch-countdown before-after audio-clip testimonial-card qr-share',
        'copy-command whats-new contrast-check pomodoro-timer recipe-scale',
        'ask-dock toast-stack reader-controls',
        'scroll-badge big-stat photo-stack',
      ].flatMap((line) => line.split(' ')),
    );
    expect(families.map((name) => widgetSet.filter((item) => item.family === name).length)).toEqual(
      [4, 4, 4, 3, 3, 10],
    );
    expect(
      sections.map((name) => widgetSet.filter((item) => item.section === name).length),
    ).toEqual([6, 5, 6, 5, 3, 3]);
  });

  it('gives no two `own` rows the same background or the same main face (L03)', () => {
    expect(ownAlike(widgetSet)).toEqual([]);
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
    expect(familyProblems(widgetSet, raw)).toEqual([]);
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
      'icon',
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

describe('the list stays out of the site until the switch (V03)', () => {
  it('is imported by no file of `src`, the pages, the interface, the registry and the bundle included', () => {
    const readers = Object.entries(everything).filter(
      ([path]) => path !== '/src/content/widgetSet.ts',
    );
    expect(readers.length).toBeGreaterThan(100);
    expect(readers.map(([path]) => path)).toContain('/src/widgets/index.ts');
    expect(readers.map(([path]) => path)).toContain('/src/widgets/bundle.ts');
    readers.forEach(([path, source]) => expect(importsWidgetSet(source), path).toBe(false));
  });

  it('fails on a file that imports the list, statically or by import()', () => {
    expect(importsWidgetSet("import { widgetSet } from '@site/content/widgetSet';")).toBe(true);
    expect(importsWidgetSet("const x = await import('@site/content/widgetSet');")).toBe(true);
    expect(importsWidgetSet("export { widgetSet } from '@site/content/widgetSet';")).toBe(true);
    expect(importsWidgetSet("import {\n  widgetSet,\n} from '@site/content/widgetSet';")).toBe(
      true,
    );
    expect(importsWidgetSet("import { widgets } from '@site/content/widgets';")).toBe(false);
    expect(importsWidgetSet("import type { WidgetSetRow } from '@site/content/widgetSet';")).toBe(
      false,
    );
  });
});
