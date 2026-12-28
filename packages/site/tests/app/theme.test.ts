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

  const darkSelector = ":root, .code, .cast, .site-header[data-home='true'], .stage";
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
    '--cast-light',
    '--cast-glow',
    '--cast-ring',
    '--docs-deep',
    '--docs-mid',
    '--docs-vein',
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
    // `--i` is the place of a card in the fan, set by the page on the card itself; `--open` is the share of the fan that is open, set by the scroll script on the cards; `--step` and `--cw` are the step and the width of a card; `--tilt` is how far the code card lies back, set by the scroll script on the card; `--page` is the colour of the page for the scopes where `--ink` is the dark; `--fade` is the height of the strip where the back of the cast panel fades out; `--tip-arrow` is how far along the tooltip of a name in code its arrow sits, set by the script, and `--rise` is the way the tooltip rises when it opens.
    const others = new Set([
      '--font',
      '--mono',
      '--radius',
      '--header',
      '--i',
      '--open',
      '--unlit',
      '--step',
      '--cw',
      '--fade',
      '--tilt',
      '--page',
      '--tip-arrow',
      '--rise',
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

  it('gives the code card, the cast panel, the bar over it and the stage the dark set under both themes (A07)', () => {
    const rule = rules().find((candidate) => candidate.selector === darkSelector)!;
    expect(rule.selector.split(', ')).toEqual([
      ':root',
      '.code',
      '.cast',
      ".site-header[data-home='true']",
      '.stage',
    ]);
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
    'keeps a word of the reveal that is not lit yet at 3:1 against the page (A01, D103)',
    (name) => {
      const t = themes()[name];
      const selector = { dark: darkSelector, light: lightSelector }[name];
      const rule = rules().find((candidate) => candidate.selector === selector)!;
      const alpha = Number(/--unlit:\s*([\d.]+);/.exec(rule.body)![1]);
      const systemRule = rules().find((candidate) => candidate.selector === lightSystemSelector)!;
      expect(/--unlit:\s*([\d.]+);/.exec(systemRule.body)![1]).toBe('0.47');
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
      expect(alpha).toBe(name === 'dark' ? 0.38 : 0.47);
      // A marked word in the hot colour would fall to 2:1, so it keeps the text colour until it is lit.
      expect(contrast(mix(t['--hot-text']!, t['--ink']!), t['--ink']!)).toBeLessThan(3);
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
      '--wordmark': ['#c6ad88', '#3a2e1f'],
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

  it('holds the cast tokens of section 7.1, the same in both themes', () => {
    const { dark, light } = themes();
    const cast = {
      '--cast-ink': '#0b0806',
      '--cast-text': '#f4ebde',
      '--cast-muted': '#d8c9b4',
      '--cast-deep': '#6b2d12',
      '--cast-mid': '#b0651f',
      '--cast-vein': '#f2b66b',
      '--cast-light': '#c97a2c',
      '--cast-glow': '#ffcf8a',
      '--cast-ring': '#fff6e6',
    };
    expect(dark).toMatchObject(cast);
    expect(light).toMatchObject(cast);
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
    const names = ['--paper', '--paper-ink', '--paper-muted', '--paper-line', '--paper-focus'];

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

    it('keeps the inks readable on the paper, and the focus ring and the dashed box visible (A02)', () => {
      const { '--paper': paper, '--paper-ink': ink, '--paper-muted': muted } = stage();
      expect(contrast(ink!, paper!)).toBeGreaterThanOrEqual(7);
      expect(contrast(muted!, paper!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(stage()['--paper-focus']!, paper!)).toBeGreaterThanOrEqual(3);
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
const geist = () => faces().filter((rule) => rule['font-family']!.startsWith("'Geist"));

/** The faces of the deck pages, at the address of the embed Worker. */
const deck = () => faces().filter((rule) => !rule['font-family']!.startsWith("'Geist"));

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
    expect(foreignAddresses("url('/fonts/geist-latin.woff2')")).toEqual([]);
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
  it('declares Geist and Geist Mono, latin and cyrillic, swapped in, with their ranges', () => {
    const rules = geist();
    expect(rules.map((rule) => [rule['font-family'], rule['unicode-range']])).toEqual([
      ["'Geist'", latin],
      ["'Geist'", cyrillic],
      ["'Geist Mono'", latin],
      ["'Geist Mono'", cyrillic],
    ]);
    expect(rules.map((rule) => rule['font-weight'])).toEqual([
      '400 700',
      '400 700',
      '400 700',
      '400 700',
    ]);
    for (const rule of rules) {
      expect(rule['font-display']).toBe('swap');
      expect(rule['font-style']).toBe('normal');
    }
  });

  it('points each face at a woff2 file of the site that exists', () => {
    const sources = geist().map((rule) => rule['src']);
    expect(sources).toEqual([
      "url('/fonts/geist-latin.woff2') format('woff2')",
      "url('/fonts/geist-cyrillic.woff2') format('woff2')",
      "url('/fonts/geist-mono-latin.woff2') format('woff2')",
      "url('/fonts/geist-mono-cyrillic.woff2') format('woff2')",
    ]);
    for (const source of sources) {
      const file = /url\('\/fonts\/([^']+)'\)/.exec(source!)![1]!;
      expect(statSync(resolve(fontsDir, file)).size).toBeGreaterThan(10000);
      expect(readFileSync(resolve(fontsDir, file)).subarray(0, 4).toString()).toBe('wOF2');
    }
  });

  it('declares the four families of the deck pages at the files the widgets script serves (PL6, PL34)', () => {
    const manifest = JSON.parse(
      readFileSync(
        resolve(siteDir, '../../docs/sessions/19122026-WidgetSet/measure/fonts.json'),
      ).toString(),
    ) as object;
    const rules = deck();
    expect([...new Set(rules.map((rule) => rule['font-family']))]).toEqual([
      "'Instrument Serif'",
      "'Playfair Display'",
      "'Inter Tight'",
      "'JetBrains Mono'",
    ]);
    const files = rules.map(
      (rule) =>
        /^url\('https:\/\/embed\.ecmact\.dev\/fonts\/([\w-]+\.woff2)'\) format\('woff2'\)$/.exec(
          rule['src']!,
        )?.[1],
    );
    expect(files).toHaveLength(10);
    const recorded = JSON.stringify(manifest);
    for (const [index, file] of files.entries()) {
      expect(recorded).toContain(file!);
      expect(statSync(resolve(siteDir, 'widget-public/fonts', file!)).size).toBeGreaterThan(1000);
      expect(rules[index]!['font-display']).toBe('swap');
    }
  });

  it('keeps the exact files that Google Fonts served (Geist 1.800, Geist Mono 1.701)', () => {
    const hashes = Object.fromEntries(
      ['geist-latin', 'geist-cyrillic', 'geist-mono-latin', 'geist-mono-cyrillic'].map((name) => {
        const bytes = readFileSync(resolve(fontsDir, `${name}.woff2`));
        return [name, [bytes.length, createHash('sha256').update(bytes).digest('hex')]];
      }),
    );
    expect(hashes).toEqual({
      'geist-latin': [29288, '9b6f5ff45b278c744b5f379a2c4ecbaf858a842b8eaf82ac8d21b699ca16c608'],
      'geist-cyrillic': [14900, '6129fc8571c3e0cb0a4c41f5160c974a843b055009dc4ad8858bd808e18a2d86'],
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

  it('sets the stacks in Geist and Geist Mono, with no IBM Plex Mono', () => {
    expect(sheetText).toMatch(/--font:\s*Geist,/);
    expect(sheetText).toMatch(/--mono:\s*'Geist Mono',\s*ui-monospace/);
    expect(cssText).not.toContain('IBM Plex');
  });

  it('preloads only the Latin file of Geist, so the English page asks for no Cyrillic', () => {
    const links = (pageHtml.match(/<link\s[^>]*rel="preload"[^>]*>/g) ?? []).map((link) =>
      link.replace(/\s+/g, ' '),
    );
    expect(links).toEqual([
      '<link rel="preload" as="font" type="font/woff2" crossorigin href="%BASE_URL%fonts/geist-latin.woff2" />',
    ]);
  });
});

describe('licence (F04)', () => {
  it('ships OFL.txt beside the font files, naming the Geist project', () => {
    const licence = readFileSync(resolve(fontsDir, 'OFL.txt')).toString();
    expect(licence).toContain('The Geist Project Authors');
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

  it('draws the bar as the rounded panel of W01 and W07', () => {
    const bar = body('.bar');
    expect(bar).toContain('border-radius: 18px');
    expect(bar).toContain('background: var(--panel)');
    expect(bar).toContain('border: 1px solid var(--line)');
  });

  it('moves the links and both controls into the menu below 860 px (C02)', () => {
    const block = /@media \(max-width: 860px\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toMatch(/\.menu \{\s*display: inline-grid;/);
    expect(block).toMatch(/\.nav \{[^}]*display: none;[^}]*position: absolute;/);
    expect(block).toMatch(/\.nav\[data-open='true'\] \{\s*display: grid;/);
    expect(body('.menu')).toContain('display: none');
  });

  it('keeps every control at least 24 px by 24 px (A03)', () => {
    const ib = body('.ib');
    expect(Number(/min-width: (\d+)px/.exec(ib)?.[1])).toBeGreaterThanOrEqual(24);
    expect(Number(/height: (\d+)px/.exec(ib)?.[1])).toBeGreaterThanOrEqual(24);
  });

  it('has pills, solid and ghost, and no square button of the old look (C03)', () => {
    expect(body('.pill')).toContain('border-radius: 999px');
    expect(body('.pill.solid')).toContain('background: var(--bronze)');
    expect(body('.pill.solid:hover')).toContain('background: var(--bronze-hover)');
    expect(body('.pill.ghost')).toContain('border-color: var(--line)');
    expect(sheetText).not.toMatch(/\.button\b/);
  });

  it('marks the focus on the controls with the focus token, not by removing the outline (A02)', () => {
    expect(body(':focus-visible')).toContain('outline: 2px solid var(--focus)');
    expect(sheetText).not.toMatch(/outline:\s*(none|0)/);
  });

  it('draws the mark of the current section and the icon of the menu button', () => {
    expect(body(".nav > a[data-current='true']")).toBeDefined();
    expect(sheetText).toMatch(
      /\.nav > a\[aria-current='page'\],\s*\.nav > a\[data-current='true'\] \{[^}]*inset 0 -2px 0 var\(--bronze\)/,
    );
    expect(sheetText).toMatch(
      /\.menu\[aria-expanded='false'\] \.icon-menu,\s*\.menu\[aria-expanded='true'\] \.icon-close \{\s*display: block;/,
    );
    expect(body('.menu svg')).toContain('display: none');
  });

  it('keeps the bar in an opaque band, so the page does not show around it', () => {
    expect(body('.site-header')).toContain('background: var(--ink)');
  });

  it('draws the footer as the panel with a line above (W08)', () => {
    const footer = body('.site-footer');
    expect(footer).toContain('background: var(--panel)');
    expect(footer).toContain('border-top: 1px solid var(--line)');
  });

  it('lays the bar over the top of the cast panel on the home page, and keeps its place in the document (C01)', () => {
    const header = body(".site-header[data-home='true']");
    expect(header).toContain('position: absolute');
    expect(header).toContain('background: transparent');
    expect(body(".site-header[data-home='true'] .bar")).toContain('background: color-mix(');
  });

  it('keeps the lights of the cast panel under the text, hidden to the pointer, and fades them out above the code card (A01, M08)', () => {
    const melt = body('.melt');
    expect(melt).toContain('z-index: -1');
    expect(melt).toContain('pointer-events: none');
    expect(melt).toMatch(/mask-image: linear-gradient\(\s*to top,\s*var\(--cast-ink\) 0%,/);
    expect(sheetText).toMatch(
      /\.home:not\(\[data-paused='true'\]\) \.melt span:nth-child\(1\) \{[^}]*animation: drift 15s/,
    );
    expect(sheetText).toMatch(/span:nth-child\(2\) \{[^}]*animation: drift 19s/);
    expect(sheetText).toMatch(/span:nth-child\(3\) \{[^}]*animation: drift 23s/);
    expect(sheetText).not.toMatch(/\n\.melt[^{]*\{[^}]*animation/);
    expect(sheetText).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.melt span \{\s*animation: none !important;/,
    );
    const cast = body('.cast');
    expect(cast).toContain('border-radius: 28px 28px 0 0');
    expect(cast).not.toContain('background');
    expect(cast).toContain('isolation: isolate');
  });

  it('veils the last strip of the cast panel with a gradient to the colour of the page, so that the glow has no edge, and keeps the content above the strip (owner, D125)', () => {
    const cast = body('.cast');
    expect(cast).toContain('--fade: 160px');
    expect(cast).toContain('padding-bottom: calc(var(--fade) + 40px)');
    const back = body('.cast-back').replace(/\s+/g, ' ');
    expect(back).toContain('background: var(--cast-ink)');
    expect(back).toContain('z-index: -1');
    expect(back).toContain('pointer-events: none');
    expect(back).not.toContain('mask');
    const veil = body('.cast::after').replace(/\s+/g, ' ');
    expect(veil).toContain('position: absolute');
    expect(veil).toContain('inset: auto 0 0');
    expect(veil).toContain('height: var(--fade)');
    expect(veil).toContain('z-index: -1');
    expect(veil).toContain('pointer-events: none');
    expect(veil).toMatch(/linear-gradient\( to bottom, transparent,/);
    expect(veil).toMatch(/, var\(--page\) \)/);
    expect(body('.cast.has-gl::after').replace(/\s+/g, ' ')).toContain('display: none');
    expect(body('.pause')).toContain('bottom: calc(var(--fade) + 12px)');
    // `--ink` is the dark inside the scope of the panel, so the page colour is read at the root, where it is the theme's.
    expect(body(':root')).toContain('--page: var(--ink)');
    expect(body(":root, .code, .cast, .site-header[data-home='true'], .stage")).not.toContain(
      '--page',
    );
    expect(body(":root[data-theme='light']")).not.toContain('--page');
  });

  it('marks the focus on the cast panel and on the bar over it with the two tones of the ring (A02)', () => {
    expect(sheetText).toContain('outline: 2px solid var(--cast-ring)');
    expect(sheetText).toMatch(
      /\.cast :focus-visible,\s*\.site-header\[data-home='true'\] :focus-visible \{[^}]*box-shadow: 0 0 0 5px var\(--cast-ink\)/,
    );
  });

  it('tilts the code card on a wide screen by the scroll (the tilt goes from 1 to 0, upright without it) and lays it flat below 860 px (H01, H09, D125)', () => {
    expect(body('.float')).toContain(
      'transform: perspective(1200px) rotateX(calc(14deg * var(--tilt, 0)))',
    );
    const block = /@media \(max-width: 860px\) \{([\s\S]*?)\n\}\n/.exec(sheetText)?.[1] ?? '';
    expect(block).toMatch(/\.float \{[^}]*transform: none;/);
  });

  it('opens the fan from the middle card on a wide screen and lays it as a snap row below 860 px (H05, H09)', () => {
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
    expect(block).toMatch(/\.cards \{[^}]*overflow-x: auto;[^}]*scroll-snap-type: x mandatory;/);
    expect(block).toMatch(/\.cd \{[^}]*position: static;[^}]*transform: none;/);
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

const grainStyles = resolve(import.meta.dirname, '../../src/styles');
const grainText = readFileSync(resolve(grainStyles, 'grain.css')).toString();
const grainSheet = grainText.replace(/\/\*[\s\S]*?\*\//g, '');

describe('the grain of the docs back (D224), none in the code blocks (D228)', () => {
  it('has one rule, the layer of the docs back, and none for a code block', () => {
    expect(grainSheet.match(/[^{}]+\{/g)?.map((rule) => rule.trim())).toEqual([
      '.docs-back::after {',
    ]);
    expect(grainSheet).not.toContain('.code');
    expect(grainSheet).not.toContain('background-image');
    expect(grainSheet).not.toContain('--tok-');
    expect(grainSheet.replace(/url\("data:[^"]*"\)/g, '')).not.toContain('url(');
  });

  it('is a layer of the docs back at the resolution of the screen, not a grain of the shader (D224)', () => {
    const layer = grainSheet.slice(grainSheet.indexOf('.docs-back::after {'));
    expect(layer).toContain('background: var(--text);');
    expect(layer).toMatch(/(^|\s)mask-image:\s*url\("data:image\/svg\+xml,/);
    expect(layer).toMatch(/-webkit-mask-image:\s*url\("data:image\/svg\+xml,/);
    expect(layer).toContain('feTurbulence');
    expect(layer).toContain('mask-size: 160px 160px;');
  });

  it('is imported by the entry module after the stylesheet of the site, which it must not be part of', () => {
    const main = readFileSync(resolve(import.meta.dirname, '../../src/main.ts')).toString();
    expect(main.indexOf("'@site/styles/grain.css'")).toBeGreaterThan(
      main.indexOf("'@site/styles/site.css'"),
    );
    expect(readFileSync(resolve(grainStyles, 'site.css')).toString()).not.toContain('feTurbulence');
  });
});
