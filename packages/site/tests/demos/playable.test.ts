import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { demos, groups } from '@site/demos/index';
import { source as estimateText } from '@site/demos/estimateSource';
import { groupTitles, playable } from '@site/demos/playable';
import { messages } from '@site/content/messages';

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
  it('lists estimate first and then the twelve demos in the order of the registry', () => {
    expect(playable.map((item) => item.id)).toEqual(['estimate', ...demos.map((demo) => demo.id)]);
  });

  it('holds every demo equal to the registry: group, answers, source and the English title', () => {
    demos.forEach((demo, index) => {
      const item = playable[index + 1]!;
      expect(item.group, demo.id).toBe(demo.group);
      expect(item.answers, demo.id).toEqual(demo.answers);
      expect(item.source, demo.id).toBe(demo.files[0]!.source);
      expect(item.title.en, demo.id).toBe(demo.title);
    });
  });

  it('gives estimate its own group and the text of the home page', () => {
    expect(playable[0]).toMatchObject({ group: 'start', answers: [], source: estimateText });
  });

  it('has both titles for every example and every group, equal to the site messages', () => {
    playable.forEach((item) => {
      expect(item.title.en.length, item.id).toBeGreaterThan(0);
      expect(item.title.ru.length, item.id).toBeGreaterThan(0);
    });
    demos.forEach((demo) => {
      const item = playable.find((entry) => entry.id === demo.id)!;
      expect(messages.en.demos[demo.id]!.title).toBe(item.title.en);
      expect(messages.ru.demos[demo.id]!.title).toBe(item.title.ru);
    });
    groups.forEach((group) => {
      expect(messages.en.examples.groups[group].title).toBe(groupTitles[group].en);
      expect(messages.ru.examples.groups[group].title).toBe(groupTitles[group].ru);
    });
    expect(Object.keys(groupTitles)).toEqual(['start', ...groups]);
  });

  it('imports nothing that runs the library', () => {
    const specifiers = graph(resolve(srcRoot, 'demos/playable.ts'));
    expect(specifiers.length).toBeGreaterThan(0);
    specifiers.forEach((specifier) => {
      expect(specifier).not.toMatch(/^ecmact/);
      expect(specifier).not.toMatch(/^@em\//);
      expect(specifier).not.toMatch(/content\/messages/);
      expect(specifier).not.toMatch(
        /demos\/(index|estimate|atlas|customs|darkroom|departures|exposure|fieldbook|gels|seedpacket|setlist|switchboard|typecase|catalog)$/,
      );
    });
  });
});
