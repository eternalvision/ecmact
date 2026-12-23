import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderBlocks } from '@site/ui/blocks';
import { resetLocale, useLocale } from '@tests/helpers';
import { decode } from '@play/share';
import { docsFor } from '@site/content/docs/index';
import { codeLink, exampleLink, playLinks, playOrigin } from '@site/content/play';
import { code, p } from '@site/content/builders';
import { messages } from '@site/content/messages';
import type { DocPage } from '@site/content/types';
import { checkPlayable, markedBlocks } from '@tests/content/checkPlayable';

const page = (...blocks: DocPage['blocks']): DocPage => ({
  slug: 'fixture',
  title: 'Fixture',
  summary: '',
  group: 'Start',
  blocks,
});

const initial = playLinks.enabled;

afterEach(() => {
  playLinks.enabled = initial;
});

describe('the flag', () => {
  it('is on: the Worker of the playground exists (D227)', () => {
    expect(initial).toBe(true);
  });
});

describe('links', () => {
  it('opens an example by id with the language of the page', () => {
    expect(exampleLink('exposure', 'ru')).toBe(`${playOrigin}/?example=exposure&lang=ru`);
  });

  it('opens code by a fragment that decodes to the code', async () => {
    const source = "import { signal } from 'ecmact';\nsignal(1);";
    const link = new URL((await codeLink(source, 'en'))!);
    expect(link.origin).toBe(playOrigin);
    expect(link.searchParams.get('lang')).toBe('en');
    expect(link.hash.startsWith('#code=v1.')).toBe(true);
    expect(await decode(link.hash.slice('#code='.length))).toEqual({ ok: true, code: source });
  });

  it('gives no link for code that is too long for one or cannot be compressed', async () => {
    const noise = Array.from({ length: 4000 }, (_, i) => `a${i * 7919}`).join(' ');
    expect(await codeLink(noise, 'en')).toBeUndefined();
    expect(await codeLink('x'.repeat(1_048_577), 'en')).toBeUndefined();
  });
});

describe('marked blocks of the guides (L05)', { timeout: 60_000 }, () => {
  it('are complete modules that import only from ecmact and have no type error', () => {
    expect(markedBlocks(docsFor('en')).length).toBeGreaterThan(0);
    expect(checkPlayable(docsFor('en'))).toEqual([]);
  });

  it('are the same blocks in both languages, since the code is shared', () => {
    const codes = (locale: 'en' | 'ru') => markedBlocks(docsFor(locale)).map((block) => block.code);
    expect(codes('ru')).toEqual(codes('en'));
  });

  it('include one in getting-started (AC-30)', async () => {
    for (const locale of ['en', 'ru'] as const) {
      const found = markedBlocks(docsFor(locale)).filter((block) =>
        block.name.startsWith('getting-started'),
      );
      expect(found.length).toBeGreaterThan(0);
      const link = new URL((await codeLink(found[0]!.code, locale))!);
      expect(link.searchParams.get('lang')).toBe(locale);
      expect(await decode(link.hash.slice('#code='.length))).toEqual({
        ok: true,
        code: found[0]!.code,
      });
    }
  });

  it('show their link on the rendered page of getting-started, decoding to the code (AC-30)', async () => {
    playLinks.enabled = true;
    for (const locale of ['en', 'ru'] as const) {
      await useLocale(locale);
      const guide = docsFor(locale).find((doc) => doc.slug === 'getting-started')!;
      const { nodes } = renderBlocks(guide.blocks, '/docs/getting-started');
      const marked = guide.blocks.filter((block) => block.type === 'code' && block.play === true);
      document.body.replaceChildren(...nodes);
      const links = [...document.body.querySelectorAll<HTMLAnchorElement>('.code-play')];
      expect(links).toHaveLength(marked.length);
      await vi.waitFor(() => expect(links.every((link) => !link.hidden)).toBe(true));
      const url = new URL(links[0]!.href);
      expect(url.searchParams.get('lang')).toBe(locale);
      expect(await decode(url.hash.slice('#code='.length))).toEqual({
        ok: true,
        code: (marked[0] as { code: string }).code,
      });
    }
    document.body.replaceChildren();
    playLinks.enabled = false;
    await resetLocale();
  });

  it('are not found among blocks without the mark', () => {
    expect(markedBlocks([page(p('text'), code('ts', 'const a = 1;'))])).toEqual([]);
    expect(checkPlayable([page(code('ts', 'const a = 1;'))])).toEqual([]);
  });

  it('fail with the page and the block named when a block imports ./app (AC-33)', () => {
    const failures = checkPlayable([
      page(p('x'), code('ts', "import { app } from './app';\napp();", 'main.ts', { play: true })),
    ]);
    expect(
      failures.some((line) => line.startsWith('fixture, block 2 (main.ts): imports "./app"')),
    ).toBe(true);
  });

  it('fail with the page and the block named when a block has a type error (AC-33)', () => {
    const failures = checkPlayable([
      page(
        code('ts', "import { signal } from 'ecmact';\nconst n: string = signal(1);", undefined, {
          play: true,
        }),
      ),
    ]);
    expect(failures.every((line) => line.startsWith('fixture, block 1: '))).toBe(true);
    expect(failures.some((line) => line.includes('not assignable'))).toBe(true);
  });

  it('fail on a dynamic import, a reference directive, and an export that is only text', () => {
    const failures = (source: string) =>
      checkPlayable([page(code('ts', source, undefined, { play: true }))]);
    expect(failures("void import('ecmact');")).toContain('fixture, block 1: not a module');
    expect(
      failures("import { signal } from 'ecmact';\nconst n = './app';\nvoid import(n);\nsignal(1);"),
    ).toContain('fixture, block 1: import() of something that is not a plain string');
    expect(failures('// export\nconst a = 1;\nvoid a;')).toContain(
      'fixture, block 1: not a module',
    );
    expect(
      failures('/// <reference types="node" />\nexport const pid = 1;').some((line) =>
        line.includes('reference directive'),
      ),
    ).toBe(true);
  });

  it('fail when a block is not a module, and accept an export alone', () => {
    expect(
      checkPlayable([page(code('ts', 'const a = 1;\nvoid a;', undefined, { play: true }))]),
    ).toEqual(['fixture, block 1: not a module']);
    expect(
      checkPlayable([page(code('ts', 'export const a = 1;', undefined, { play: true }))]),
    ).toEqual([]);
  });

  it('fail on a syntax error', () => {
    const failures = checkPlayable([
      page(code('ts', "import { signal } from 'ecmact';\nsignal(", undefined, { play: true })),
    ]);
    expect(failures.length).toBeGreaterThan(0);
  });
});

describe('sources', () => {
  it('import @play/share and nothing else of the playground (PG8)', () => {
    const root = resolve(import.meta.dirname, '../../src');
    const found = new Set<string>();
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(resolve(dir, entry.name));
        else if (entry.name.endsWith('.ts'))
          for (const match of readFileSync(resolve(dir, entry.name), 'utf8').matchAll(
            /from '(@play\/[^']+)'/g,
          ))
            found.add(match[1]!);
      }
    };
    walk(root);
    expect([...found]).toEqual(['@play/share']);
  });
});

describe('the label and the glossary (AC-32)', () => {
  it('has the label in both languages', () => {
    expect(messages.en.code.play).toBe('Open in playground');
    expect(messages.ru.code.play).toBe('Открыть в песочнице');
  });

  it('has the glossary row playground and песочница', () => {
    const contributing = readFileSync(
      resolve(import.meta.dirname, '../../../../CONTRIBUTING.md'),
      'utf8',
    );
    expect(contributing).toMatch(/^\| playground\s+\| песочница\s+\|/m);
  });
});
