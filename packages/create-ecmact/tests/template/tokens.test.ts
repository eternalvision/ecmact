import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const templateRoot = fileURLToPath(new URL('../../template', import.meta.url));
const siteCss = fileURLToPath(new URL('../../../site/src/styles/site.css', import.meta.url));

/** The tokens of PL18 that the starter shares with the site, by name. */
const shared = [
  'ink',
  'panel',
  'panel-2',
  'line',
  'text',
  'muted',
  'bronze',
  'bronze-hot',
  'bronze-hover',
  'hot-text',
  'focus',
  'on-bronze',
  'patina',
] as const;

/** The names of the earlier palette, which leave the starter and the site. */
const oldNames = [
  'bg',
  'bg-soft',
  'surface',
  'surface-hover',
  'border',
  'primary',
  'primary-bright',
  'on-primary',
  'primary-hover',
  'code-bg',
  'danger',
];

/**
 * Lists the files under a folder of the template.
 *
 * @param directory - The folder.
 * @returns The absolute paths.
 */
const walk = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const files = walk(templateRoot);
const textFiles = files.filter((file) => !/\.(png|ico|woff2?)$/.test(file));
const read = (path: string) => readFileSync(join(templateRoot, path), 'utf8');

/**
 * Reads the declarations of a block of a stylesheet.
 *
 * @param css - The stylesheet.
 * @param opening - The text that starts the selector of the block, such as `:root {`.
 * @returns The custom properties of the block.
 */
const declarations = (css: string, opening: string) => {
  const start = css.indexOf(opening);
  if (start < 0) return {};
  const open = css.indexOf('{', start);
  const end = css.indexOf('}', open);
  return Object.fromEntries(
    [...css.slice(open, end).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((match) => [
      match[1],
      match[2],
    ]),
  );
};

const starter = read('base/src/styles.css');
const site = readFileSync(siteCss, 'utf8');
const dark = declarations(starter, ':root {');
const light = declarations(starter, '(prefers-color-scheme: light) {');
const siteDark = declarations(site, ':root,\n.code,\n.cast');
const siteLight = declarations(site, ":root[data-theme='light'] {");

/**
 * The relative luminance of a `#rrggbb` color.
 *
 * @param hex - The color.
 * @returns The luminance.
 */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * The WCAG contrast ratio of two colors.
 *
 * @param a - The first color.
 * @param b - The second color.
 * @returns The ratio.
 */
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

describe('the starter tokens', () => {
  it('declares every shared token in the dark base and in the light scheme', () => {
    expect(Object.keys(dark).length).toBeGreaterThan(0);
    expect(Object.keys(light).length).toBeGreaterThan(0);
    expect(Object.keys(siteDark).length).toBeGreaterThan(0);
    expect(Object.keys(siteLight).length).toBeGreaterThan(0);
    shared.forEach((name) => {
      expect(dark[name], `dark --${name}`).toBeDefined();
      expect(light[name], `light --${name}`).toBeDefined();
    });
  });

  it('gives each shared token the value that the site gives it, in both schemes', () => {
    shared.forEach((name) => {
      expect(dark[name], `dark --${name}`).toBe(siteDark[name]);
      expect(light[name], `light --${name}`).toBe(siteLight[name]);
    });
  });

  it('is dark as the base, light by the system, and has no toggle', () => {
    expect(starter).toMatch(/:root \{\s*color-scheme: dark;/);
    expect(starter).toMatch(
      /@media \(prefers-color-scheme: light\) \{\s*:root \{\s*color-scheme: light;/,
    );
    expect(starter).not.toContain('data-theme');
    files
      .filter((file) => /(base|tailwind|widget)\/(src\/|index\.html)/.test(file))
      .forEach((file) => {
        expect(readFileSync(file, 'utf8'), relative(templateRoot, file)).not.toMatch(
          /data-theme|localStorage/,
        );
      });
    expect(starter).not.toContain('prefers-color-scheme: dark');
  });

  it('uses no name of the earlier palette anywhere in the template', () => {
    const pattern = new RegExp(`--(${oldNames.join('|')})\\b`);
    textFiles.forEach((file) => {
      expect(readFileSync(file, 'utf8'), relative(templateRoot, file)).not.toMatch(pattern);
    });
  });

  it('writes no color outside the token blocks, in the app and the Tailwind app', () => {
    const sources = files.filter(
      (file) =>
        /\.(ts|css)$/.test(file) &&
        !file.endsWith('styles.css') &&
        /(base|tailwind)\/src\//.test(file),
    );
    expect(sources.length).toBeGreaterThan(0);
    sources.forEach((file) => {
      expect(readFileSync(file, 'utf8'), relative(templateRoot, file)).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/,
      );
    });
  });

  it('keeps 4.5:1 for text and 3:1 for the focus mark in both schemes', () => {
    [dark, light].forEach((tokens) => {
      const get = (name: string) => tokens[name] as string;
      const pairs: [string, string, number][] = [
        ['text', 'ink', 4.5],
        ['text', 'panel', 4.5],
        ['muted', 'ink', 4.5],
        ['muted', 'panel', 4.5],
        ['hot-text', 'ink', 4.5],
        ['hot-text', 'panel', 4.5],
        ['on-bronze', 'bronze', 4.5],
        ['focus', 'ink', 3],
        ['focus', 'panel', 3],
      ];
      pairs.forEach(([foreground, background, minimum]) => {
        expect(
          contrast(get(foreground), get(background)),
          `${foreground} on ${background}`,
        ).toBeGreaterThanOrEqual(minimum);
      });
    });
  });

  it('gives every accent of the widget dev page 4.5:1 with white text and 3:1 against the panel', () => {
    const accents = [...read('widget/index.html').matchAll(/--widget-accent:\s*(#[0-9a-f]{6})/gi)];
    expect(accents.length).toBeGreaterThan(0);
    accents.forEach(([, accent]) => {
      expect(contrast(accent as string, '#ffffff'), `${accent} with white`).toBeGreaterThanOrEqual(
        4.5,
      );
      [dark, light].forEach((tokens) => {
        expect(
          contrast(accent as string, tokens['panel'] as string),
          `${accent} on panel`,
        ).toBeGreaterThanOrEqual(3);
      });
    });
  });

  it('colors the browser chrome like the ink of each scheme', () => {
    [read('base/index.html'), read('widget/index.html')].forEach((html) => {
      expect(html).toContain(`content="${dark['ink']}" media="(prefers-color-scheme: dark)"`);
      expect(html).toContain(`content="${light['ink']}" media="(prefers-color-scheme: light)"`);
    });
  });
});

describe('the starter and other origins', () => {
  it('names Geist first in both stacks and falls back to the system', () => {
    expect(dark['font']).toMatch(/^Geist, .*system-ui/);
    expect(dark['mono']).toMatch(/^'Geist Mono', .*monospace$/);
  });

  it('ships no font file and declares no font face', () => {
    expect(files.filter((file) => /\.(woff2?|ttf|otf|eot)$/.test(file))).toEqual([]);
    textFiles.forEach((file) => {
      expect(readFileSync(file, 'utf8'), relative(templateRoot, file)).not.toContain('@font-face');
    });
  });

  it('asks no other origin for a font, a stylesheet or a script', () => {
    textFiles
      .filter((file) => /\.(css|html|ts)$/.test(file))
      .forEach((file) => {
        const text = readFileSync(file, 'utf8');
        const name = relative(templateRoot, file);
        expect(text, name).not.toMatch(/url\(\s*['"]?(https?:)?\/\//);
        expect(text, name).not.toMatch(/@import\s+(url\()?['"]?(https?:)?\/\//);
        expect(text, name).not.toMatch(/<(link|script)[^>]+(href|src)=["'](https?:)?\/\//);
        expect(text, name).not.toMatch(/(import|from)\s*\(?\s*['"](https?:)?\/\//);
      });
  });
});
