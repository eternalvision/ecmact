import type { DocTag } from '@tests/content/exports';
import type { ApiEntry } from '@site/content/api';

const sinceOf = (tags: DocTag[] | undefined): string | undefined =>
  tags?.find((tag) => tag.name === 'since')?.text;

/**
 * Finds the entries whose summary says "Available in X.Y" and whose export has no `@since X.Y.0`.
 *
 * @param entries - The entries of the reference.
 * @param exports - The tags by the exported name.
 * @returns The names of those exports.
 */
export const unmarkedSentences = (entries: ApiEntry[], exports: Map<string, DocTag[]>): string[] =>
  entries
    .filter((entry) => {
      const version = /available\s+in\s+(\d+\.\d+)/i.exec(entry.summary)?.[1];
      return version !== undefined && sinceOf(exports.get(entry.name)) !== `${version}.0`;
    })
    .map((entry) => entry.name);

/**
 * Finds the exports added after the first names that have no `@since`.
 *
 * @param first - The names of 3.0.0.
 * @param exports - The tags by the exported name.
 * @returns The names of those exports.
 */
export const unmarkedExports = (first: string[], exports: Map<string, DocTag[]>): string[] =>
  [...exports]
    .filter(([name, tags]) => !first.includes(name) && sinceOf(tags) === undefined)
    .map(([name]) => name);

/**
 * Finds the exports whose `@since` is not a full version.
 *
 * @param exports - The tags by the exported name.
 * @returns The names of those exports.
 */
export const malformedVersions = (exports: Map<string, DocTag[]>): string[] =>
  [...exports]
    .filter(([, tags]) => {
      const version = sinceOf(tags);
      return version !== undefined && !/^\d+\.\d+\.\d+$/.test(version);
    })
    .map(([name]) => name);
