import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, themeColors, themeStore, watchTheme } from '@site/app/theme';

const storageKey = 'ecmact-site-theme';

/**
 * Puts the two `theme-color` metas of `index.html` in the head.
 */
const addMetas = () => {
  document.head.insertAdjacentHTML(
    'beforeend',
    '<meta name="theme-color" content="#b5b5b5" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">',
  );
};

/**
 * Reads the contents of the `theme-color` metas, light first.
 *
 * @returns The two contents.
 */
const metaColors = () =>
  [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
    meta.getAttribute('content'),
  );

beforeEach(() => {
  themeStore.setState({ mode: 'system' });
  localStorage.clear();
  addMetas();
});

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('themeStore', () => {
  it('starts by following the system and cycles system, light, dark', () => {
    expect(themeStore.mode).toBe('system');
    themeStore.cycle();
    expect(themeStore.mode).toBe('light');
    themeStore.cycle();
    expect(themeStore.mode).toBe('dark');
    themeStore.cycle();
    expect(themeStore.mode).toBe('system');
  });

  it('remembers the choice as { state: { mode }, version } under ecmact-site-theme', () => {
    themeStore.cycle();
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({
      state: { mode: 'light' },
      version: 0,
    });
  });

  it('reads a stored choice back', async () => {
    localStorage.setItem(storageKey, JSON.stringify({ state: { mode: 'dark' }, version: 0 }));
    await themeStore.persist!.rehydrate();
    expect(themeStore.mode).toBe('dark');
  });

  it.each([
    ['an unknown mode', JSON.stringify({ state: { mode: 'sepia' }, version: 0 })],
    ['a state without a mode', JSON.stringify({ state: {}, version: 0 })],
    ['a state that is not an object', JSON.stringify({ state: 3, version: 0 })],
    ['text that is not JSON', '{broken'],
  ])('counts %s as the system', async (_name, stored) => {
    localStorage.setItem(storageKey, stored);
    await themeStore.persist!.rehydrate();
    expect(themeStore.mode).toBe('system');
  });

  it('works for the visit with a storage that throws', async () => {
    const broken = () => {
      throw new Error('blocked');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(broken);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(broken);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(broken);
    await themeStore.persist!.rehydrate();
    expect(themeStore.mode).toBe('system');
    expect(() => themeStore.cycle()).not.toThrow();
    expect(themeStore.mode).toBe('light');
    expect(() => themeStore.persist!.clearStorage()).not.toThrow();
  });
});

describe('applyTheme', () => {
  it('sets data-theme for a fixed mode and removes it for the system', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    applyTheme('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('keeps theme-color in step: the chosen colour twice, the media pair for the system', () => {
    applyTheme('light');
    expect(metaColors()).toEqual([themeColors.light, themeColors.light]);
    applyTheme('dark');
    expect(metaColors()).toEqual([themeColors.dark, themeColors.dark]);
    applyTheme('system');
    expect(metaColors()).toEqual([themeColors.light, themeColors.dark]);
  });
});

describe('watchTheme', () => {
  it('applies the mode now and after every change, until stopped', () => {
    themeStore.setState({ mode: 'dark' });
    const stop = watchTheme();
    expect(document.documentElement.dataset.theme).toBe('dark');
    themeStore.setState({ mode: 'light' });
    expect(document.documentElement.dataset.theme).toBe('light');
    stop();
    themeStore.setState({ mode: 'dark' });
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

const siteDir = resolve(import.meta.dirname, '../..');

describe('the early script of index.html', () => {
  /**
   * Takes the classic inline script out of `index.html`.
   *
   * @returns Its text.
   */
  const earlyScript = () => {
    const html = readFileSync(resolve(siteDir, 'index.html')).toString();
    const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    expect(scripts[0]![1]).not.toContain('module');
    return scripts[0]![2]!;
  };

  /**
   * Runs the early script against the document of the test.
   */
  const run = () => {
    new Function(earlyScript())();
  };

  it('is a classic script that comes before the module of the site', () => {
    const html = readFileSync(resolve(siteDir, 'index.html')).toString();
    expect(html.indexOf(earlyScript())).toBeLessThan(html.indexOf('type="module"'));
  });

  it.each(['light', 'dark'] as const)(
    'applies a stored %s choice before the first paint',
    (mode) => {
      localStorage.setItem(storageKey, JSON.stringify({ state: { mode }, version: 0 }));
      run();
      expect(document.documentElement.dataset.theme).toBe(mode);
      expect(metaColors()).toEqual([themeColors[mode], themeColors[mode]]);
    },
  );

  it.each([
    ['nothing stored', null],
    ['the mode system', JSON.stringify({ state: { mode: 'system' }, version: 0 })],
    ['an unknown mode', JSON.stringify({ state: { mode: 'sepia' }, version: 0 })],
    ['a state of the wrong shape', JSON.stringify({ state: 'dark' })],
    ['a null record', 'null'],
    ['text that is not JSON', '{broken'],
  ])('leaves the system alone for %s', (_name, stored) => {
    if (stored !== null) localStorage.setItem(storageKey, stored);
    run();
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(metaColors()).toEqual([themeColors.light, themeColors.dark]);
  });

  it('leaves the system alone with a storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(run).not.toThrow();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('reads what themeStore writes, for every mode', async () => {
    for (const mode of ['light', 'dark', 'system'] as const) {
      themeStore.setState({ mode });
      delete document.documentElement.dataset.theme;
      run();
      expect(document.documentElement.dataset.theme, mode).toBe(
        mode === 'system' ? undefined : mode,
      );
    }
  });

  it('gives the media pair of index.html the colours of the themes', () => {
    const html = readFileSync(resolve(siteDir, 'index.html')).toString();
    expect(html).toContain(
      `<meta name="theme-color" content="${themeColors.light}" media="(prefers-color-scheme: light)" />`,
    );
    expect(html).toContain(
      `<meta name="theme-color" content="${themeColors.dark}" media="(prefers-color-scheme: dark)" />`,
    );
  });
});

describe('stylesheet themes', () => {
  const raw = readFileSync(resolve(siteDir, 'src/styles/site.css')).toString();
  const stylesheet = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  /**
   * Lists the innermost rules of the stylesheet.
   *
   * @returns The selector and the body of each.
   */
  const rules = () =>
    [...stylesheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
      selector: match[1]!.trim().replace(/\s+/g, ' '),
      body: match[2]!,
    }));

  /**
   * Reads the custom properties that a rule declares with a hex value.
   *
   * @param selector - The selector of the rule, exactly.
   * @returns The properties by name.
   */
  const tokens = (selector: string) => {
    const rule = rules().find((candidate) => candidate.selector === selector);
    expect(rule, selector).toBeDefined();
    return Object.fromEntries(
      [...rule!.body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map((match) => [
        match[1],
        match[2],
      ]),
    ) as Record<string, string>;
  };

  /**
   * Reads the body of the first rule with exactly this selector.
   *
   * @param selector - The selector, as written.
   * @returns The body.
   */
  const body = (selector: string) =>
    rules().find((rule) => rule.selector === selector.replace(/\s+/g, ' '))!.body;

  const darkSelector = ':root, .code, .cast, .dock, .fold, .table-wrap, .stage, .tip';
  const lightSystemSelector = ":root:not([data-theme='dark'])";
  const lightSelector = ":root[data-theme='light']";

  /**
   * Computes the WCAG contrast ratio of two colors.
   *
   * @param a - A color as `#rrggbb`.
   * @param b - Another color.
   * @returns The ratio, from 1 to 21.
   */
  const contrast = (a: string, b: string) => {
    const luminance = (hex: string) => {
      const [r, g, bl] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  const themes = () => ({
    dark: tokens(darkSelector),
    light: tokens(lightSelector),
    system: tokens(lightSystemSelector),
  });

  const names = [
    '--ink',
    '--panel',
    '--panel-2',
    '--line',
    '--text',
    '--muted',
    '--bronze',
    '--bronze-hot',
    '--bronze-hover',
    '--hot-text',
    '--wordmark',
    '--focus',
    '--on-bronze',
    '--patina',
    '--code',
    '--code-text',
    '--tok-comment',
    '--tok-string',
    '--tok-number',
    '--tok-keyword',
    '--tok-function',
    '--tok-type',
    '--tok-tag',
    '--tok-attribute',
    '--tok-punctuation',
    '--cast-ink',
    '--cast-text',
    '--cast-muted',
    '--cast-deep',
    '--cast-mid',
    '--cast-vein',
    '--cast-glow',
    '--cast-ring',
  ];

  it('paints the stage of an example from the dark set, the same in every theme (X03)', () => {
    const stage = rules().find((rule) => rule.selector === '.stage')!;
    expect(stage.body).toContain('background: var(--code);');
    expect(stage.body).toContain('color: var(--code-text);');
    expect(stage.body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('is dark by default and light under the system preference until a theme is chosen', () => {
    const { dark, light, system } = themes();
    expect(stylesheet).toMatch(
      /@media \(prefers-color-scheme: light\) \{\s*:root:not\(\[data-theme='dark'\]\)/,
    );
    expect(dark['--ink']).toBe('#0a0a0a');
    expect(light['--ink']).toBe('#b5b5b5');
    expect(system).toEqual(light);
  });

  it('declares the same tokens, with the names of the concept, in both themes', () => {
    const { dark, light } = themes();
    expect(Object.keys(dark).sort()).toEqual([...names].sort());
    expect(Object.keys(light).sort()).toEqual([...names].sort());
  });

  it('does not declare the tokens that the plan drops', () => {
    const dropped = [
      '--bg',
      '--bg-soft',
      '--surface',
      '--surface-hover',
      '--border',
      '--primary',
      '--primary-bright',
      '--on-primary',
      '--primary-hover',
      '--code-bg',
      '--danger',
      '--bronze-deep',
    ];
    dropped.forEach((name) => {
      expect(stylesheet, name).not.toMatch(new RegExp(`${name}(?![\\w-])`));
    });
  });

  it('sets color-scheme with the theme', () => {
    expect(body(darkSelector)).toContain('color-scheme: dark;');
    expect(body(lightSelector)).toContain('color-scheme: light;');
    expect(body(lightSystemSelector)).toContain('color-scheme: light;');
  });

  it('leaves no colour value outside the token blocks (T01)', () => {
    // `:root` holds the five tokens of the stage, which no theme changes (G08); any other declaration of it is scanned.
    const blocks = [darkSelector, lightSystemSelector, lightSelector];
    const rest = rules()
      .filter((rule) => !blocks.includes(rule.selector))
      .map((rule) =>
        rule.selector === ':root'
          ? rule.body.replace(/--paper[\w-]*:\s*#[0-9a-f]{6};/g, '')
          : rule.body,
      )
      .join('\n');
    expect(rest).not.toMatch(
      /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|(?<![\w-])(?:white|black)(?![\w-])/,
    );
  });

  it('uses only declared tokens', () => {
    const used = new Set([...stylesheet.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
    // `--i` is the place of a card in the fan, set by the page on the card itself; `--open` is the share of the fan that is open, set by the scroll script on the cards; `--step` and `--cw` are the step and the width of a card; `--tilt` is how far the code card lies back, set by the scroll script on the card; `--page` is the colour of the page for the scopes where `--ink` is the dark; `--tip-arrow` is how far along the tooltip of a name in code its arrow sits, set by the script, `--rise` is the way the tooltip rises when it opens, and `--grain-text` is the dimmest text colour of a surface with the grain gradient.
    const others = new Set([
      '--font',
      '--display',
      '--mono',
      '--radius',
      '--dock',
      // `--grow` is the size of what an item of the dock shows, set by the dock while the pointer is on it.
      '--grow',
      // `--peak` is the most an item of the dock may grow, set by the dock when the focus arrives in it.
      '--peak',
      '--i',
      '--open',
      '--unlit',
      '--step',
      '--cw',
      '--tilt',
      '--page',
      '--tip-arrow',
      '--rise',
      '--grain-text',
      // `--cd-shade` is the shade of a card of the fan, set on the card and used also where it arrives.
      '--cd-shade',
    ]);
    used.forEach((name) => {
      expect(names.includes(name!) || others.has(name!), name).toBe(true);
    });
  });

  it('draws the linked names of a code card with tokens only: a dotted underline, solid on hover (G07)', () => {
    const link = rules().find((candidate) => candidate.selector === '.code-link')!;
    expect(link.body).toContain('text-decoration: underline dotted var(--bronze);');
    expect(link.body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    const hover = rules().find((candidate) => candidate.selector === '.code-link:hover')!;
    expect(hover.body).toContain('text-decoration-style: solid;');
    expect(rules().find((candidate) => candidate.selector === '.code')!.body).toContain(
      'border-radius: 16px;',
    );
  });

  it('fills the search field of the topics card with the ink of the card, so the typed text reads in both themes', () => {
    // the field stands in a card of the dark set: `--page` is the page of the theme, light under the light text of the card.
    expect(body('.sidebar-search')).toContain('background: var(--ink);');
  });

  it.each(['.fold', '.table-wrap'])(
    'gives %s its own ground and text of the dark set, so it reads without the gradient',
    (selector) => {
      // the dark set is scoped on it, and the inherited colour of the page is the dark text of the light theme.
      const joined = rules()
        .filter((candidate) => candidate.selector === selector)
        .map((candidate) => candidate.body)
        .join(';');
      expect(joined).toContain('background: var(--panel-2);');
      expect(joined).toMatch(/(^|;|\s)color: var\(--text\);/);
    },
  );

  it('takes the ground of the editorial widgets away on their tiles of the stage, and nowhere else (D276)', () => {
    const deck = readFileSync(resolve(siteDir, 'src/styles/deck.css')).toString();
    expect(deck).toContain(
      '.deck-tile > :is(scroll-badge, big-stat, photo-stack) {\n  --w-bg: transparent;\n}',
    );
    expect(deck.match(/--w-bg:\s*transparent/g)).toHaveLength(1);
  });

  it('gives the code card, the cast panel, the dock, the stage and the code tooltip the dark set under both themes (A07)', () => {
    const rule = rules().find((candidate) => candidate.selector === darkSelector)!;
    expect(rule.selector.split(', ')).toEqual([
      ':root',
      '.code',
      '.cast',
      '.dock',
      '.fold',
      '.table-wrap',
      '.stage',
      '.tip',
    ]);
    expect(rule.body).toContain('color-scheme: dark;');
    names.forEach((name) => expect(rule.body, name).toContain(`${name}:`));
    // No other rule declares a token, so nothing can reach the scopes from outside the three blocks.
    const blocks = [darkSelector, lightSystemSelector, lightSelector];
    // the one exception: a surface with the grain gradient lifts its dim colours over it (D272).
    const lifted = '.code.has-grain, .fold.has-grain, .table-wrap.has-grain';
    // the cap of the gradient is set by `--cast-muted`, so the darker colours are lifted to it too.
    expect(rules().find((candidate) => candidate.selector === lifted)!.body).toContain(
      '--bronze: var(--grain-text)',
    );
    rules()
      .filter((candidate) => ![...blocks, lifted].includes(candidate.selector))
      .forEach((candidate) => {
        names.forEach((name) => {
          expect(candidate.body, `${candidate.selector} declares ${name}`).not.toMatch(
            new RegExp(`${name}\\s*:`),
          );
        });
      });
  });

  it.each(['light', 'dark'] as const)(
    'keeps a word of the reveal that is not lit yet at 3:1 against the page (A01, D103)',
    (name) => {
      const t = themes()[name];
      const selector = { dark: darkSelector, light: lightSelector }[name];
      const rule = rules().find((candidate) => candidate.selector === selector)!;
      const alpha = Number(/--unlit:\s*([\d.]+);/.exec(rule.body)![1]);
      const systemRule = rules().find((candidate) => candidate.selector === lightSystemSelector)!;
      expect(/--unlit:\s*([\d.]+);/.exec(systemRule.body)![1]).toBe('0.5');
      const mix = (ink: string, page: string) =>
        '#' +
        [1, 3, 5]
          .map((i) => {
            const front = parseInt(ink.slice(i, i + 2), 16);
            const back = parseInt(page.slice(i, i + 2), 16);
            return Math.round(front * alpha + back * (1 - alpha))
              .toString(16)
              .padStart(2, '0');
          })
          .join('');
      expect(contrast(mix(t['--text']!, t['--ink']!), t['--ink']!)).toBeGreaterThanOrEqual(3);
      expect(alpha).toBe(name === 'dark' ? 0.4 : 0.5);
      // A marked word keeps the text colour until it is lit.
      expect(
        rules().find(
          (candidate) => candidate.selector === ".home[data-motion='live'] .reveal .hot:not(.on)",
        )!.body,
      ).toContain('color: var(--text)');
    },
  );

  it.each(['light', 'dark'] as const)(
    'keeps every pair of the tokens at 4.5:1 in the %s theme (A01)',
    (name) => {
      const t = themes()[name];
      const surfaces = ['--ink', '--panel', '--panel-2'] as const;
      surfaces.forEach((surface) => {
        ['--text', '--muted', '--bronze', '--hot-text', '--patina'].forEach((ink) => {
          expect(contrast(t[ink]!, t[surface]!), `${ink} on ${surface}`).toBeGreaterThanOrEqual(
            4.5,
          );
        });
      });
      expect(contrast(t['--on-bronze']!, t['--bronze']!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--on-bronze']!, t['--bronze-hover']!)).toBeGreaterThanOrEqual(4.5);
      Object.keys(t)
        .filter((token) => token.startsWith('--tok-') || token === '--code-text')
        .forEach((token) => {
          expect(contrast(t[token]!, t['--code']!), token).toBeGreaterThanOrEqual(4.5);
        });
    },
  );

  it('keeps the bronze glow readable as text in the dark theme, where it is used as text', () => {
    const { dark } = themes();
    ['--ink', '--panel', '--panel-2'].forEach((surface) => {
      expect(contrast(dark['--bronze-hot']!, dark[surface]!), surface).toBeGreaterThanOrEqual(4.5);
    });
  });

  it.each(['light', 'dark'] as const)(
    'keeps the focus ring at 3:1 on the three surfaces in the %s theme (A02)',
    (name) => {
      const t = themes()[name];
      ['--ink', '--panel', '--panel-2'].forEach((surface) => {
        expect(contrast(t['--focus']!, t[surface]!), surface).toBeGreaterThanOrEqual(3);
      });
      expect(contrast(t['--muted']!, t['--ink']!)).toBeGreaterThanOrEqual(3);
    },
  );

  it('keeps the code colours of D278, the same in both themes', () => {
    const { dark, light } = themes();
    const expected = {
      '--tok-keyword': '#ffffff',
      '--tok-tag': '#ffffff',
      '--tok-string': '#b5b5b5',
      '--tok-function': '#dedede',
      '--tok-type': '#dedede',
      '--tok-number': '#b5b5b5',
      '--tok-attribute': '#b5b5b5',
      '--tok-comment': '#868686',
      '--tok-punctuation': '#868686',
      '--code-text': '#dedede',
      '--code': '#0a0a0a',
    };
    expect(dark).toMatchObject(expected);
    expect(light).toMatchObject(expected);
  });

  it('holds the value of every token of D278 in both themes', () => {
    const { dark, light } = themes();
    const table: Record<string, [string, string]> = {
      '--ink': ['#0a0a0a', '#b5b5b5'],
      '--panel': ['#111111', '#c4c4c4'],
      '--panel-2': ['#181818', '#a8a8a8'],
      '--line': ['#2e2e2e', '#868686'],
      '--text': ['#dedede', '#0a0a0a'],
      '--muted': ['#9a9a9a', '#2e2e2e'],
      '--bronze': ['#b5b5b5', '#2e2e2e'],
      '--bronze-hot': ['#dedede', '#585858'],
      '--bronze-hover': ['#dedede', '#0a0a0a'],
      '--hot-text': ['#dedede', '#0a0a0a'],
      '--wordmark': ['#dedede', '#0a0a0a'],
      '--focus': ['#dedede', '#0a0a0a'],
      '--on-bronze': ['#0a0a0a', '#dedede'],
      '--patina': ['#868686', '#2e2e2e'],
    };
    Object.entries(table).forEach(([name, [d, l]]) => {
      expect(dark[name], `${name} dark`).toBe(d);
      expect(light[name], `${name} light`).toBe(l);
    });
  });

  it('holds the cast tokens of D278, the same in both themes', () => {
    const { dark, light } = themes();
    const cast = {
      '--cast-ink': '#070707',
      '--cast-text': '#dedede',
      '--cast-muted': '#b5b5b5',
      '--cast-deep': '#1c1c1c',
      '--cast-mid': '#333333',
      '--cast-vein': '#585858',
      '--cast-glow': '#b5b5b5',
      '--cast-ring': '#ffffff',
    };
    expect(dark).toMatchObject(cast);
    expect(light).toMatchObject(cast);
  });

  it('keeps every code colour that is not lifted over the gradient as light as the text the cap is set by', () => {
    const { dark } = themes();
    const lifted = ['--tok-comment', '--tok-punctuation'];
    expect(body('.code,\n.fold,\n.table-wrap')).toContain('--grain-text: var(--cast-muted);');
    Object.keys(dark)
      .filter((token) => token.startsWith('--tok-') && !lifted.includes(token))
      .forEach((token) => {
        expect(contrast(dark[token]!, '#000000'), token).toBeGreaterThanOrEqual(
          contrast(dark['--cast-muted']!, '#000000'),
        );
      });
  });

  it('keeps the tooltip of a name in code light on dark, with its text at 4.5:1 (D278)', () => {
    const { dark } = themes();
    expect(body('.tip')).toContain('background: var(--text);');
    expect(body('.tip')).toContain('color: var(--ink);');
    expect(body('.tip')).toContain('border-radius: 14px;');
    expect(body('.tip-area')).toContain('color: var(--cast-vein);');
    ['--ink', '--cast-vein'].forEach((ink) =>
      expect(contrast(dark[ink]!, dark['--text']!), ink).toBeGreaterThanOrEqual(4.5),
    );
  });

  it('draws no border line anywhere in the site, the ring of the spinner apart (D278)', () => {
    const lines = ['site.css', 'deck.css', 'showcase.css'].flatMap(
      (file) =>
        readFileSync(resolve(siteDir, 'src/styles', file))
          .toString()
          .match(
            /(?<![\w-])border(?:-(?:top|right|bottom|left))?(?:-(?:color|width|style))?:[^;]+;/g,
          ) ?? [],
    );
    expect(lines.filter((line) => !/:\s*(0|none);/.test(line))).toEqual([
      'border: 3px solid var(--line);',
      'border-top-color: var(--bronze);',
    ]);
  });

  it('keeps the text of the cast panel at 4.5:1 on its base, and the two tones of the ring at 3:1 (A01, A02)', () => {
    const { dark } = themes();
    ['--cast-text', '--cast-muted'].forEach((ink) =>
      expect(contrast(dark[ink]!, dark['--cast-ink']!), ink).toBeGreaterThanOrEqual(4.5),
    );
    expect(contrast(dark['--cast-ring']!, dark['--cast-ink']!)).toBeGreaterThanOrEqual(3);
    // The inner tone has 3:1 against every light the panel draws; the outer tone is the base itself.
    ['--cast-deep', '--cast-mid', '--cast-vein', '--cast-glow'].forEach((light) => {
      const ratio = Math.max(
        contrast(dark['--cast-ring']!, dark[light]!),
        contrast(dark['--cast-ink']!, dark[light]!),
      );
      expect(ratio, light).toBeGreaterThanOrEqual(3);
    });
  });

  it('keeps the focus ring at 3:1 on a code card, which is dark in both themes (A02)', () => {
    const { dark } = themes();
    expect(contrast(dark['--focus']!, dark['--code']!)).toBeGreaterThanOrEqual(3);
  });

  it('shows one drawing of the theme control, the one of the current mode', () => {
    expect(stylesheet).toMatch(/\.theme-toggle svg \{\s*display: none;/);
    (['system', 'light', 'dark'] as const).forEach((mode) => {
      expect(stylesheet).toContain(`.theme-toggle[data-mode='${mode}'] .icon-${mode}`);
    });
  });

  describe('the tokens of the stage (G08)', () => {
    const stage = () => tokens(':root');
    const names = ['--paper', '--paper-ink', '--paper-muted', '--paper-line'];

    it('declares the paper of the study and its inks once, in the rule that holds no theme', () => {
      expect(Object.keys(stage()).sort()).toEqual([...names].sort());
      expect(stage()['--paper']).toBe('#f1f0ec');
    });

    it('declares them nowhere else, so that they are the same in both themes', () => {
      const { dark, light, system } = themes();
      names.forEach((name) => {
        expect(dark[name], name).toBeUndefined();
        expect(light[name], name).toBeUndefined();
        expect(system[name], name).toBeUndefined();
        expect(stylesheet.match(new RegExp(`${name}:`, 'g')), name).toHaveLength(1);
      });
    });

    it('keeps the inks readable on each other (A02)', () => {
      const { '--paper': paper, '--paper-ink': ink, '--paper-muted': muted } = stage();
      expect(contrast(ink!, paper!)).toBeGreaterThanOrEqual(7);
      expect(contrast(muted!, paper!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(muted!, stage()['--paper-line']!)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

const fontsDir = resolve(siteDir, 'public/fonts');
const own = 'https://ecmact.dev';
const pageHtml = readFileSync(resolve(siteDir, 'index.html')).toString();
const cssText = readFileSync(resolve(siteDir, 'src/styles/site.css')).toString();
const sheetText = cssText.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * Lists every web address of a text whose origin is not the site's own, wherever it stands: in an attribute, in
 * `url()`, in a script, in upper case, unquoted or escaped. Only the exact origin passes, so a host that begins with
 * the own origin, or hides behind a user name, is found.
 *
 * @param text - The markup or the stylesheet to scan.
 * @returns The addresses of other origins.
 */
const foreignAddresses = (text: string) =>
  (text.replaceAll('\\', '').match(/(?:https?:)?\/\/[^\s"'()<>]+/gi) ?? []).filter((address) => {
    try {
      return new URL(address, `${own}/`).origin !== own;
    } catch {
      return true;
    }
  });

/**
 * Reads the `@font-face` rules of the stylesheet.
 *
 * @returns The declarations of each rule by property.
 */
const faces = () =>
  [...sheetText.matchAll(/@font-face\s*\{([^{}]*)\}/g)].map((match) =>
    Object.fromEntries(
      [...match[1]!.matchAll(/([\w-]+):\s*([^;]+);/g)].map((entry) => [
        entry[1],
        entry[2]!.trim().replace(/\s+/g, ' '),
      ]),
    ),
  );

/** The faces that every page of the site may ask for. */
const served = () => faces().filter((rule) => rule['src']!.startsWith("url('/fonts/"));

/** The faces of the deck pages, at the address of the embed Worker. */
const deck = () => faces().filter((rule) => !rule['src']!.startsWith("url('/fonts/"));

const latin =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const cyrillic = 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116';

describe('foreignAddresses', () => {
  it('finds an address of another origin, with or without a scheme', () => {
    expect(foreignAddresses('a { src: url(https://fonts.gstatic.com/x.woff2) }')).toEqual([
      'https://fonts.gstatic.com/x.woff2',
    ]);
    expect(foreignAddresses('<link href="//fonts.googleapis.com/css2">')).toEqual([
      '//fonts.googleapis.com/css2',
    ]);
    expect(foreignAddresses('@import "http://example.com/a.css";')).toEqual([
      'http://example.com/a.css',
    ]);
  });

  it('finds the forms that a narrow pattern misses', () => {
    const forms = [
      `<link href="${own}.evil.com/a.css">`,
      `<link href="${own}@fonts.googleapis.com/css2">`,
      '<LINK HREF="HTTPS://fonts.googleapis.com/css2">',
      'a { src: URL(https://fonts.gstatic.com/x.woff2) }',
      '<link href=https://fonts.googleapis.com/css2>',
      `<img srcset="${own}/a.png 1x, https://cdn.example.com/b.png 2x">`,
      'a { background: image-set("https://cdn.example.com/a.png" 1x) }',
      '<script>import "https://cdn.example.com/a.js"</script>',
      "<script>fetch('https://cdn.example.com/a.json')</script>",
      'a { src: url(https\\://fonts.gstatic.com/x.woff2) }',
      '<link href="//[">',
    ];
    for (const form of forms) expect(foreignAddresses(form), form).toHaveLength(1);
  });

  it('lets the own origin and a path of the site pass', () => {
    expect(foreignAddresses(`<link href="${own}/ecmact/">`)).toEqual([]);
    expect(foreignAddresses(`<link href="${own.toUpperCase()}/ecmact/">`)).toEqual([]);
    expect(foreignAddresses("url('/fonts/inter-latin.woff2')")).toEqual([]);
  });
});

describe('no other origin (F02)', () => {
  it('index.html names no address of another origin, apart from the repository link in its noscript text', () => {
    const withoutText = pageHtml.replace(/<noscript\s*>[\s\S]*?<\/noscript\s*>/, '');
    expect(withoutText).not.toBe(pageHtml);
    expect(foreignAddresses(withoutText)).toEqual([]);
    expect(foreignAddresses(pageHtml)).toEqual([
      'https://github.com/eternalvision/ecmact.',
      'https://github.com/eternalvision/ecmact#readme',
    ]);
  });

  it('index.html says in its noscript text where the widgets can be read, and links the README (AC-13)', () => {
    const [, line] = /<noscript\s*>([\s\S]*?)<\/noscript\s*>/.exec(pageHtml)!;
    const text = line!
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    expect(text).toBe(
      'ECMact documentation needs JavaScript. The source is at https://github.com/eternalvision/ecmact. ' +
        'The widgets and their source can be read in the README of the repository.',
    );
    expect(line).toMatch(
      /<a href="https:\/\/github\.com\/eternalvision\/ecmact#readme">README of the repository<\/a\s*>/,
    );
  });

  it('site.css names no other origin than the font folder of the embed Worker (D225)', () => {
    const addresses = foreignAddresses(cssText);
    expect(addresses.length).toBeGreaterThan(0);
    for (const address of addresses)
      expect(address).toMatch(/^https:\/\/embed\.ecmact\.dev\/fonts\//);
  });
});

describe('font faces (F01, F03)', () => {
  it('declares Inter, the display italic and Geist Mono, latin and cyrillic, swapped in, with their ranges', () => {
    const rules = served();
    expect(rules.map((rule) => [rule['font-family'], rule['unicode-range']])).toEqual([
      ["'Inter'", latin],
      ["'Inter'", cyrillic],
      ["'Cormorant Garamond'", latin],
      ["'Cormorant Garamond'", cyrillic],
      ["'Geist Mono'", latin],
      ["'Geist Mono'", cyrillic],
    ]);
    expect(rules.map((rule) => [rule['font-weight'], rule['font-style']])).toEqual([
      ['400 700', 'normal'],
      ['400 700', 'normal'],
      ['500 600', 'italic'],
      ['500 600', 'italic'],
      ['400 700', 'normal'],
      ['400 700', 'normal'],
    ]);
    for (const rule of rules) expect(rule['font-display']).toBe('swap');
  });

  it('points each face at a woff2 file of the site that exists', () => {
    const sources = served().map((rule) => rule['src']);
    expect(sources).toEqual(
      [
        'inter-latin',
        'inter-cyrillic',
        'cormorant-garamond-latin-italic',
        'cormorant-garamond-cyrillic-italic',
        'geist-mono-latin',
        'geist-mono-cyrillic',
      ].map((name) => `url('/fonts/${name}.woff2') format('woff2')`),
    );
    for (const source of sources) {
      const file = /url\('\/fonts\/([^']+)'\)/.exec(source!)![1]!;
      expect(statSync(resolve(fontsDir, file)).size).toBeGreaterThan(10000);
      expect(readFileSync(resolve(fontsDir, file)).subarray(0, 4).toString()).toBe('wOF2');
    }
  });

  it('declares the two families of the deck pages at the files the widgets script serves (PL6, PL34)', () => {
    const manifest = JSON.parse(
      readFileSync(
        resolve(siteDir, '../../docs/sessions/19122026-WidgetSet/measure/fonts.json'),
      ).toString(),
    ) as object;
    const rules = deck();
    expect([...new Set(rules.map((rule) => rule['font-family']))]).toEqual([
      "'Inter Tight'",
      "'JetBrains Mono'",
    ]);
    const files = rules.map(
      (rule) =>
        /^url\('https:\/\/embed\.ecmact\.dev\/fonts\/([\w-]+\.woff2)'\) format\('woff2'\)$/.exec(
          rule['src']!,
        )?.[1],
    );
    expect(files).toHaveLength(4);
    const recorded = JSON.stringify(manifest);
    for (const [index, file] of files.entries()) {
      expect(recorded).toContain(file!);
      expect(statSync(resolve(siteDir, 'widget-public/fonts', file!)).size).toBeGreaterThan(1000);
      expect(rules[index]!['font-display']).toBe('swap');
    }
  });

  it('keeps the exact files that Google Fonts served', () => {
    const hashes = Object.fromEntries(
      [
        'inter-latin',
        'inter-cyrillic',
        'cormorant-garamond-latin-italic',
        'cormorant-garamond-cyrillic-italic',
        'geist-latin',
        'geist-mono-latin',
        'geist-mono-cyrillic',
      ].map((name) => {
        const bytes = readFileSync(resolve(fontsDir, `${name}.woff2`));
        return [name, [bytes.length, createHash('sha256').update(bytes).digest('hex')]];
      }),
    );
    expect(hashes).toEqual({
      'inter-latin': [48260, 'b7d69bafd0704aab5f420a560e89d7d1d9794670d298c0f9c643313cc15fbe38'],
      'inter-cyrillic': [18540, 'b79dfca183e19e3577c90b4add05baa6a75716d5e58bf61af6630a7412f57602'],
      'cormorant-garamond-latin-italic': [
        39304,
        'e6d6d1d73858aa9b66f3a3539f9dec22faab2276e61ad1d813bc04dd59c9c122',
      ],
      'cormorant-garamond-cyrillic-italic': [
        21264,
        '3170a883f1968a2d1135259e40fd88508da70c20337e491f171f9405d0749053',
      ],
      'geist-latin': [29288, '9b6f5ff45b278c744b5f379a2c4ecbaf858a842b8eaf82ac8d21b699ca16c608'],
      'geist-mono-latin': [
        23108,
        '5f3d6ad60f29d6cb708414ec6887163d63bf197377ef5417d2483ff31ace6c3b',
      ],
      'geist-mono-cyrillic': [
        12872,
        '75b3bedbebc35f347c0ae3b416aa871941555357e7b0f83767eb5987875589ed',
      ],
    });
  });

  it('sets text in Inter, headings in the display italic and code in Geist Mono, with no IBM Plex Mono', () => {
    expect(sheetText).toMatch(/--font:\s*Inter,/);
    expect(sheetText).toMatch(/--display:\s*'Cormorant Garamond',/);
    expect(sheetText).toMatch(/--mono:\s*'Geist Mono',\s*ui-monospace/);
    expect(cssText).not.toContain('IBM Plex');
  });

  it('preloads only the Latin file of Inter, so the English page asks for no Cyrillic', () => {
    const links = (pageHtml.match(/<link\s[^>]*rel="preload"[^>]*>/g) ?? []).map((link) =>
      link.replace(/\s+/g, ' '),
    );
    expect(links).toEqual([
      '<link rel="preload" as="font" type="font/woff2" crossorigin href="%BASE_URL%fonts/inter-latin.woff2" />',
    ]);
  });
});

describe('licence (F04)', () => {
  it('ships OFL.txt beside the font files, naming the Geist project', () => {
    const licence = readFileSync(resolve(fontsDir, 'OFL.txt')).toString();
    expect(licence).toContain('The Geist Project Authors');
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });

  it.each([
    ['OFL-inter.txt', 'The Inter Project Authors'],
    ['OFL-cormorant-garamond.txt', 'The Cormorant Project Authors'],
  ])('ships %s beside the font files, naming its authors', (file, authors) => {
    const licence = readFileSync(resolve(fontsDir, file)).toString();
    expect(licence).toContain(authors);
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });

  it('names the fonts and the licence in CONTRIBUTING.md', () => {
    const guide = readFileSync(resolve(siteDir, '../../CONTRIBUTING.md')).toString();
    expect(guide).toMatch(/Geist/);
    expect(guide).toMatch(/SIL Open Font License|OFL/);
    expect(guide).toContain('packages/site/public/fonts');
    expect(guide).toContain('1.800');
  });
});

describe('the chrome of the sheets (C01 to C05, A02, A03)', () => {
  /**
   * Reads the body of the first rule whose selector is exactly the given one.
   *
   * @param selector - The selector.
   * @returns The body, or an empty string.
   */
  const body = (selector: string) => {
    const escaped = selector.replace(/[.[\]()*+?^$|\\]/g, '\\$&');
    return new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^{}]*)\\}`).exec(sheetText)?.[1] ?? '';
  };

  it('draws the dock as one drop fixed at the bottom, above the page, with a back under its items', () => {
    const dock = body('.dock');
    expect(dock).toContain('position: fixed');
    expect(dock).toContain('bottom: 12px');
    expect(dock).toContain('border-radius: 32px');
    expect(dock).toContain('var(--cast-ink)');
    expect(body('canvas.grain')).toContain('z-index: -1');
    expect(body('canvas.grain')).toContain('pointer-events: none');
  });

  it('gives every page room for the dock, at its end and for what takes the focus', () => {
    expect(body(':root')).toContain('--dock: 96px');
    expect(body('body')).toContain('padding-bottom: var(--dock)');
    expect(body('html')).toContain('scroll-padding-bottom: var(--dock)');
  });

  it('keeps every item of the dock at least 44 px by 44 px and changes only the size of what it shows (A03)', () => {
    const item = body('.dock-nav > *');
    expect(item).toContain('min-width: 44px');
    expect(item).toContain('height: 44px');
    expect(sheetText).toMatch(
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.dock-nav > \* > \* \{\s*transform: scale\(var\(--grow, 1\)\);/,
    );
    expect(sheetText).toMatch(
      /\.dock:not\(:hover\) \.dock-nav > :focus-visible > \* \{\s*transform: scale\(var\(--peak, 1\.35\)\);/,
    );
    expect(sheetText).toMatch(
      /\.dock:not\(:hover\) \.dock-nav > :focus-visible \+ \* > \*,\s*\.dock:not\(:hover\) \.dock-nav > :has\(\+ :focus-visible\) > \* \{\s*transform: scale\(min\(1\.15, var\(--peak, 1\.35\)\)\);/,
    );
    expect(body('.dock')).not.toMatch(/border:|inset/);
  });

  it('tells the current item of the dock by its weight alone, with no bead (D278)', () => {
    expect(sheetText).toMatch(
      /\.dock-nav > a\[aria-current='page'\],\s*\.dock-nav > a\[data-current='true'\] \{\s*font-weight: 650;\s*\}/,
    );
    expect(sheetText).not.toMatch(/\.dock-nav > a[^{]*::after/);
  });

  it('has pills, solid and ghost, and no square button of the old look (C03)', () => {
    expect(body('.pill')).toContain('border-radius: 999px');
    expect(body('.pill.solid')).toContain('background: var(--bronze)');
    expect(body('.pill.solid:hover')).toContain('background: var(--bronze-hover)');
    expect(body('.pill.ghost')).toContain('background: var(--line)');
    expect(sheetText).not.toMatch(/\.button\b/);
  });

  it('marks the focus on the controls with the focus token, not by removing the outline (A02)', () => {
    expect(body(':focus-visible')).toContain('outline: 2px solid var(--focus)');
    expect(sheetText).not.toMatch(/outline:\s*(none|0)/);
  });

  it('gives the cast panel the flat ink of the dark page, with no gradient and nothing that moves (D274)', () => {
    const cast = body('.cast');
    // the ink of its own dark scope is the ink of the dark page, so the two are one ground there.
    expect(cast).toContain('background: var(--ink)');
    expect(cast).toContain('border-radius: 28px');
    expect(cast).toContain('isolation: isolate');
    expect(cast).not.toMatch(/gradient|animation|--fade/);
    expect(sheetText).not.toMatch(
      /\.melt|\.cast-gl|\.cast-back|\.cast::after|\.docs-back|\.docs-gl/,
    );
    // `--ink` is the dark inside the scope of the panel, so the page colour is read at the root, where it is the theme's.
    expect(body(':root')).toContain('--page: var(--ink)');
    expect(body(':root, .code, .cast, .dock, .fold, .table-wrap, .stage, .tip')).not.toContain(
      '--page',
    );
    expect(body(":root[data-theme='light']")).not.toContain('--page');
  });

  it('marks the focus on the cast panel with the two tones of the ring, and in the dock with the ring (A02)', () => {
    expect(sheetText).toMatch(
      /\.cast :focus-visible \{[^}]*box-shadow: 0 0 0 5px var\(--cast-ink\)/,
    );
    expect(body('.dock :focus-visible')).toContain('outline: 2px solid var(--cast-ring)');
  });

  it('tilts the code card on a wide screen by the scroll (the tilt goes from 1 to 0, upright without it) and lays it flat below 860 px (H01, H09, D125)', () => {
    expect(body('.float')).toContain(
      'transform: perspective(1200px) rotateX(calc(14deg * var(--tilt, 0)))',
    );
    const block = /@media \(max-width: 860px\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toMatch(/\.float \{[^}]*transform: none;/);
  });

  it('opens the fan from the middle card on a wide screen and stacks it below 860 px, with no sideways scroll (H05, D279)', () => {
    expect(body('.cd').replace(/\s+/g, ' ')).toContain(
      'transform: rotate(calc(var(--i) * 7deg * var(--open, 1))) translateX(calc(var(--i) * var(--step) * var(--open, 1)))',
    );
    expect(body('.cards')).toContain('--step: min(200px, 15vw)');
    expect(sheetText).toMatch(
      /@media \(min-width: 861px\) \{\s*\.cards\[data-stacked\] \.cd:not\(:last-child\) \{\s*pointer-events: none;/,
    );
    expect(body('.cd:focus-within')).toContain('z-index: 3');
    expect(body('.fan')).toContain('overflow-x: clip');
    const block = /@media \(max-width: 860px\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toMatch(/\.cards \{[^}]*flex-wrap: wrap;/);
    expect(block).not.toContain('overflow-x');
    expect(block).toMatch(/\.cd \{[^}]*position: static;[^}]*transform: none;/);
  });

  it('animates only the card under the pointer or the focus, and not under reduced motion (D279)', () => {
    const block =
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.cd > \* \{([\s\S]*?)\n\}\n/.exec(
        sheetText,
      )?.[1] ?? '';
    expect(block).toContain('animation: cd-arrive');
    expect(block).not.toContain(':not(');
    // the card that is the target keeps still, or its edge leaves the pointer and the animation starts over.
    expect(sheetText).not.toMatch(
      /\.cd:(?:hover|focus-within) \{[^}]*(?:scale|animation|transform)/,
    );
    expect(sheetText).toMatch(/@keyframes cd-arrive \{\s*from \{\s*opacity: 0\.35;/);
    expect(body('.cd')).not.toContain('opacity');
  });

  it('styles every scrollbar, and leaves none to scroll code sideways (D279)', () => {
    expect(body('::-webkit-scrollbar-thumb')).toContain('var(--muted)');
    expect(sheetText).toContain('@supports not selector(::-webkit-scrollbar)');
    expect(body('.code pre')).toContain('white-space: pre-wrap');
  });

  it('fits the headline of the home page at 320px', () => {
    expect(body('.cast-copy h1')).toContain('font-size: clamp(min(58px, 14.5vw), 9vw, 118px)');
  });

  it('keeps the arrow of a topic group out of the name of its button', () => {
    expect(body('.sidebar-title::after')).toContain("content: '\\203A' / ''");
  });

  it('draws outlines and no canvas under forced colours', () => {
    const block = /@media \(forced-colors: active\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toMatch(/canvas\.grain \{\s*display: none;/);
    expect(block).toContain('ButtonText');
    expect(block).toContain('Highlight');
    expect(block).toContain("[aria-selected='true']");
    expect(block).toContain("[aria-current='page']");
    // the logo follows the link colour, and the search field, which has no border of its own, gets a line.
    expect(block).toMatch(/\.logo-mark \{\s*fill: LinkText;/);
    expect(block).toMatch(/data-pulse='0'\] \{\s*fill: none;\s*stroke: LinkText;/);
    expect(block).toMatch(/\.sidebar-search:not\(:focus-visible\) \{\s*outline: 1px solid ButtonText;|\.sidebar-search:not\(:focus-visible\),?[^{]*\{[^}]*ButtonText/);
  });

  it('hides a part of the closing call only under data-rise and only where translate is supported (M10, AC-06)', () => {
    const hidden = [...sheetText.matchAll(/([^{}]*)\{[^{}]*opacity: 0;/g)]
      .map((match) => match[1]!.trim())
      .filter((selector) => selector.includes('.closing'));
    expect(hidden).toEqual(['.closing[data-rise] > *']);
    const block = /@supports \(translate: 0 1px\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toContain('.closing[data-rise] > * {');
    expect(block).toContain('opacity: 0;');
    expect(sheetText.replace(block, '')).not.toMatch(/\.closing[^{]*\{[^}]*opacity: 0/);
  });

  it('draws the marked words of the reveal with the hot token, and leaves no rule of a dropped block (H12)', () => {
    expect(body('.reveal .hot')).toContain('color: var(--hot-text)');
    [
      '.hero',
      '.flow',
      '.facts',
      '.card-icon',
      '.uses',
      '.split',
      '.ticks',
      '.preview',
      '.starter',
    ].forEach((selector) =>
      expect(sheetText, selector).not.toMatch(
        new RegExp(`${selector.replace('.', '\\.')}(?![\\w-])`),
      ),
    );
  });
});
