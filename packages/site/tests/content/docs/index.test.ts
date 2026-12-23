import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DocPage } from '@site/content/types';
import { validatePage } from '@tests/content/validate';
import { inventory } from '@tests/inventory';
import { anchorIds } from '@site/lib/anchors';
import { docs, docsFor, findDoc, groups, neighbours } from '@site/content/docs/index';

describe('docs', () => {
  it('has unique slugs', () => {
    const slugs = docs.map((page) => page.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('puts every page in a group, and every group has pages', () => {
    docs.forEach((page) => expect(groups).toContain(page.group));
    groups.forEach((group) => expect(docs.some((page) => page.group === group)).toBe(true));
  });

  it('keeps the pages of a group together, in the order of the groups', () => {
    const order = docs.map((page) => groups.indexOf(page.group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('starts with getting started', () => {
    expect(docs[0]?.slug).toBe('getting-started');
  });
});

describe('findDoc', () => {
  it('finds a page by slug', () => {
    expect(findDoc('routing')?.title).toBe('Routing');
    expect(findDoc('nope')).toBeUndefined();
  });
});

describe('neighbours', () => {
  it('gives the page before and after', () => {
    expect(neighbours('comparison')).toEqual({ previous: docs[0], next: docs[2] });
  });

  it('has nothing before the first page and nothing after the last', () => {
    expect(neighbours(docs[0]!.slug).previous).toBeUndefined();
    expect(neighbours(docs.at(-1)!.slug).next).toBeUndefined();
  });
});

describe('docsFor', () => {
  it('lists the English pages by default and the Russian ones on request', () => {
    expect(docsFor()).toBe(docsFor('en'));
    expect(docsFor('ru')).toHaveLength(docsFor('en').length);
    expect(docsFor('ru')[0]?.title).toBe('Быстрый старт');
    expect(docsFor('ru').map((page) => page.slug)).toEqual(docsFor('en').map((page) => page.slug));
  });

  it('finds and links the pages of a language', () => {
    expect(findDoc('routing', 'ru')?.title).toBe('Роутинг');
    expect(neighbours('routing', 'ru').next?.title).toBe('Управление состоянием');
  });
});

const pageWith = (...links: string[]): DocPage => ({
  slug: 'limitations',
  title: 'Limits',
  summary: 'A page for the link check.',
  group: 'Start',
  blocks: [{ type: 'p', text: links.map((link) => `[link](${link})`).join(' ') }],
});

describe('the link check of the guides (validatePage)', () => {
  it('reports a fragment that points at nothing, and the id of an old demo', () => {
    const page = pageWith(
      '/docs/limitations#nope',
      '/examples#nope',
      '/widgets#nope',
      '/examples#counter',
    );
    expect(validatePage(page, 'limitations')).toEqual([
      'broken link /docs/limitations#nope',
      'broken link /examples#nope',
      'broken link /widgets#nope',
      'broken link /examples#counter',
    ]);
  });

  it('accepts a heading id, an alias, a current demo id and a current widget tag', () => {
    const page = pageWith(
      '/docs/limitations#limits-described-on-other-pages-and-known-issues',
      '/docs/limitations#limits-described-on-other-pages',
      '/docs/limitations#design-limits',
      '/examples#exposure',
      '/widgets#row-counter',
    );
    expect(validatePage(page, 'limitations')).toEqual([]);
  });
});

describe('the browser support wording', () => {
  const readme = readFileSync(resolve(import.meta.dirname, '../../../../../README.md'), 'utf8');

  it('states the floor of 3.x and not "any evergreen browser", in the README and in both languages of the guides', () => {
    const texts = [readme, JSON.stringify(docsFor('en')), JSON.stringify(docsFor('ru'))];
    for (const text of texts) expect(text).not.toMatch(/evergreen|современн\S* браузер/i);
    const guides = (['en', 'ru'] as const).flatMap((locale) =>
      ['getting-started', 'limitations'].map((slug) => JSON.stringify(findDoc(slug, locale))),
    );
    for (const text of [readme, ...guides]) {
      expect(text).toContain('Baseline widely available');
      expect(text).toContain('Trusted Types');
      expect(text).toContain('/docs/limitations#invoker-attributes-and-closedby');
    }
  });
});

describe('the checked package manager versions', () => {
  const root = resolve(import.meta.dirname, '../../../../..');
  const names: Record<string, string> = {
    npm: 'npm',
    pnpm: 'pnpm',
    yarn1: 'Yarn',
    yarn4: 'Yarn',
    bun: 'Bun',
  };

  it('are the ones the template check and the CI job run, in the READMEs and in both guides', async () => {
    const { managers } = (await import(
      pathToFileURL(resolve(root, 'scripts/template-matrix.mjs')).href
    )) as { managers: Record<string, { minimum: string }> };
    const ci = readFileSync(resolve(root, '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain(`manager: [${Object.keys(managers).join(', ')}]`);
    expect(ci).toContain('range: [minimum, latest]');
    expect(ci).toContain('node: [22]');
    const tooling = [
      JSON.stringify(findDoc('tooling', 'en')),
      JSON.stringify(findDoc('tooling', 'ru')),
    ];
    const readmes = ['README.md', 'packages/create-ecmact/README.md'].map((file) =>
      readFileSync(resolve(root, file), 'utf8'),
    );
    for (const text of [...readmes, ...tooling]) expect(text).toContain('Node 22');
    /** Matches a whole word followed by a version, so that `npm 10.0.0` is not found in `pnpm 10.0.0`. */
    const mention = (name: string, version: string) =>
      new RegExp(`(?<![\\w-])${name} ${version.replaceAll('.', '\\.')}(?![\\w.])`);
    for (const [id, { minimum }] of Object.entries(managers)) {
      for (const text of readmes) expect(text).toMatch(mention(names[id] as string, minimum));
      for (const text of tooling) {
        expect(text).toMatch(
          new RegExp(
            `\`${(names[id] as string).toLowerCase()}\` ${minimum.replaceAll('.', '\\.')}`,
          ),
        );
      }
    }
  });
});

describe('the README', () => {
  const readme = readFileSync(resolve(import.meta.dirname, '../../../../../README.md'), 'utf8');
  const prose = readme.replace(/^```[\s\S]*?^```/gm, '');
  const base = 'https://ecmact.dev';

  /** The anchors GitHub makes from the headings, and the ones that `<a id>` adds. */
  const anchors = new Set([
    ...[...prose.matchAll(/^#{1,6} (.+)$/gm)].map((match) =>
      (match[1] as string)
        .toLowerCase()
        .replace(/[^a-z0-9 -]/g, '')
        .replace(/ /g, '-'),
    ),
    ...[...prose.matchAll(/<a id="([^"]+)"><\/a>/g)].map((match) => match[1] as string),
  ]);

  it('keeps every anchor it had before the rewrite', () => {
    expect(inventory.readmeAnchors.filter((anchor) => !anchors.has(anchor))).toEqual([]);
  });

  it('puts the install command and a complete example before the comparison and the limits', () => {
    const at = (text: string) => readme.indexOf(text);
    expect(at('npm create ecmact@latest')).toBeGreaterThan(0);
    expect(at('npm create ecmact@latest')).toBeLessThan(at('## Compared with other libraries'));
    expect(at('## First elements')).toBeLessThan(at('## Compared with other libraries'));
    expect(at('## First elements')).toBeLessThan(at('## Limitations'));
  });

  it('links only to pages and sections of the site that exist', () => {
    // `/llms.txt` is a file that the build of the site serves (L01), not a page of the app.
    const known = new Set(['/', '/examples', '/widgets', '/llms.txt']);
    const problems: string[] = [];
    for (const link of readme.matchAll(/\]\(https:\/\/ecmact\.dev([^)#]*)(?:#([^)]*))?\)/g)) {
      const path = (link[1] as string) || '/';
      const fragment = link[2];
      const slug = path.match(/^\/docs\/([^/]+)$/)?.[1];
      if (slug === undefined) {
        if (!known.has(path)) problems.push(path);
        continue;
      }
      const page = docs.find((doc) => doc.slug === slug);
      if (!page) problems.push(path);
      else if (fragment !== undefined) {
        const headings = page.blocks.flatMap((block) =>
          block.type === 'h2' || block.type === 'h3' ? [block] : [],
        );
        const ids = [
          ...anchorIds(headings.map((heading) => heading.text)),
          ...headings.flatMap((heading) => heading.aliases ?? []),
        ];
        if (!ids.includes(fragment)) problems.push(`${path}#${fragment}`);
      }
    }
    for (const link of readme.matchAll(
      /\]\((https:\/\/(?:starter|widget)\.ecmact\.dev[^)#]*)\)/g,
    )) {
      if (!((link[1] as string) in inventory.deployed)) problems.push(link[1] as string);
    }
    expect(problems).toEqual([]);
    expect(readme.split(`](${base}`).length).toBeGreaterThan(20);
  });
});
