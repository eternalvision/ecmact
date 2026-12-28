import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { source as estimateText } from '@site/demos/estimateSource';
import { groupTitles, playable } from '@site/demos/playable';

/** The folder of the site's `src`. */
const srcRoot = resolve(import.meta.dirname, '../../src');

/**
 * Reads the modules that a file imports, through the aliases of the site, and every module they import in turn.
 *
 * @param file - The path of the first file.
 * @param seen - The paths already read.
 * @returns The specifiers of every import in the graph, as written.
 */
const graph = (file: string, seen = new Set<string>()): string[] => {
  if (seen.has(file)) return [];
  seen.add(file);
  // The sources that a file holds as text (template literals) are not imports.
  const text = readFileSync(file, 'utf8').replace(/`(?:[^`\\]|\\.)*`/g, '``');
  const specifiers = [
    ...text.matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)'/gm),
    ...text.matchAll(/^import\s+'([^']+)'/gm),
    ...text.matchAll(/\bimport\(\s*'([^']+)'\s*\)/g),
  ].map((match) => match[1]!.replace(/\.ts$/, ''));
  const own = specifiers.flatMap((specifier) => {
    if (specifier.endsWith('?raw') || specifier.includes('?')) return [];
    const path = specifier.startsWith('@site/')
      ? resolve(srcRoot, `${specifier.slice(6)}.ts`)
      : specifier.startsWith('.')
        ? resolve(dirname(file), `${specifier}.ts`)
        : '';
    return path && existsSync(path) ? graph(path, seen) : [];
  });
  return [...specifiers, ...own];
};

describe('playable', () => {
  it('lists estimate alone, in its own group, with the text of the home page', () => {
    expect(playable).toHaveLength(1);
    expect(playable[0]).toMatchObject({
      id: 'estimate',
      group: 'start',
      answers: [],
      source: estimateText,
    });
    expect(Object.keys(groupTitles)).toEqual(['start']);
  });

  it('has both titles for the example and its group', () => {
    expect(playable[0]!.title).toEqual({ en: 'Estimate', ru: 'Оценка' });
    expect(groupTitles.start!.en.length).toBeGreaterThan(0);
    expect(groupTitles.start!.ru.length).toBeGreaterThan(0);
  });

  it('imports nothing that runs the library', () => {
    const specifiers = graph(resolve(srcRoot, 'demos/playable.ts'));
    expect(specifiers.length).toBeGreaterThan(0);
    specifiers.forEach((specifier) => {
      expect(specifier).not.toMatch(/^ecmact/);
      expect(specifier).not.toMatch(/^@em\//);
      expect(specifier).not.toMatch(/content\/messages/);
      expect(specifier).not.toMatch(/demos\/estimate$/);
    });
  });
});
