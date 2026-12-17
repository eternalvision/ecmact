import { readFileSync } from 'node:fs';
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
    '<meta name="theme-color" content="#f3f1ee" media="(prefers-color-scheme: light)">' +
      '<meta name="theme-color" content="#0d0b09" media="(prefers-color-scheme: dark)">',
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

  const darkSelector = ':root, .code, .cast';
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
  ];

  it('is dark by default and light under the system preference until a theme is chosen', () => {
    const { dark, light, system } = themes();
    expect(stylesheet).toMatch(
      /@media \(prefers-color-scheme: light\) \{\s*:root:not\(\[data-theme='dark'\]\)/,
    );
    expect(dark['--ink']).toBe('#0d0b09');
    expect(light['--ink']).toBe('#f3f1ee');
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
    const body = (selector: string) => rules().find((rule) => rule.selector === selector)!.body;
    expect(body(darkSelector)).toContain('color-scheme: dark;');
    expect(body(lightSelector)).toContain('color-scheme: light;');
    expect(body(lightSystemSelector)).toContain('color-scheme: light;');
  });

  it('leaves no colour value outside the token blocks (T01)', () => {
    const blocks = [darkSelector, lightSystemSelector, lightSelector];
    const rest = rules()
      .filter((rule) => !blocks.includes(rule.selector))
      .map((rule) => rule.body)
      .join('\n');
    expect(rest).not.toMatch(
      /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|(?<![\w-])(?:white|black)(?![\w-])/,
    );
  });

  it('uses only declared tokens', () => {
    const used = new Set([...stylesheet.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
    const others = new Set(['--font', '--mono', '--radius', '--header']);
    used.forEach((name) => {
      expect(names.includes(name!) || others.has(name!), name).toBe(true);
    });
  });

  it('gives the code card and the cast panel the dark set under both themes (A07)', () => {
    const rule = rules().find((candidate) => candidate.selector === darkSelector)!;
    expect(rule.selector.split(', ')).toEqual([':root', '.code', '.cast']);
    expect(rule.body).toContain('color-scheme: dark;');
    names.forEach((name) => expect(rule.body, name).toContain(`${name}:`));
    // No other rule declares a token, so nothing can reach the scopes from outside the three blocks.
    const blocks = [darkSelector, lightSystemSelector, lightSelector];
    rules()
      .filter((candidate) => !blocks.includes(candidate.selector))
      .forEach((candidate) => {
        names.forEach((name) => {
          expect(candidate.body, `${candidate.selector} declares ${name}`).not.toMatch(
            new RegExp(`${name}\\s*:`),
          );
        });
      });
  });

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

  it('keeps the code colours of the plan, the same in both themes (PL18)', () => {
    const { dark, light } = themes();
    const expected = {
      '--tok-keyword': '#f2b66b',
      '--tok-tag': '#f2b66b',
      '--tok-string': '#9fc7bb',
      '--tok-function': '#e9d3b4',
      '--tok-type': '#e9d3b4',
      '--tok-number': '#e8a76d',
      '--tok-attribute': '#e8a76d',
      '--tok-comment': '#8c8072',
      '--tok-punctuation': '#8c8072',
      '--code-text': '#e9e0d2',
    };
    expect(dark).toMatchObject(expected);
    expect(light).toMatchObject(expected);
  });

  it('holds the value of every token of section 7.1 in both themes', () => {
    const { dark, light } = themes();
    const table: Record<string, [string, string]> = {
      '--ink': ['#0d0b09', '#f3f1ee'],
      '--panel': ['#18140f', '#ffffff'],
      '--panel-2': ['#211b15', '#ebe7e1'],
      '--line': ['#2e261d', '#d9d2c7'],
      '--text': ['#efe6d8', '#1c1712'],
      '--muted': ['#a89c8c', '#62584c'],
      '--bronze': ['#a98f6c', '#745f44'],
      '--bronze-hot': ['#c6ad88', '#a98f6c'],
      '--bronze-hover': ['#c6ad88', '#574833'],
      '--hot-text': ['#c6ad88', '#745f44'],
      '--focus': ['#c6ad88', '#745f44'],
      '--on-bronze': ['#1a120a', '#fff8ef'],
      '--patina': ['#5f9c8f', '#326a60'],
      '--code': ['#15110d', '#1a1510'],
    };
    Object.entries(table).forEach(([name, [d, l]]) => {
      expect(dark[name], `${name} dark`).toBe(d);
      expect(light[name], `${name} light`).toBe(l);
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
});
