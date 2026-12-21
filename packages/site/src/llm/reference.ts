import type { DocGroup, DocPage } from '@site/content/types';
import { renderExamples, type Example } from '@site/llm/examples';
import { referenceUrl } from '@site/llm/links';
import { renderFull, renderIndex, type PackageFacts } from '@site/llm/llms';
import { renderManifest, type FileFacts } from '@site/llm/manifest';
import { renderPage } from '@site/llm/page';
import { compareText, renderTypes, type Declarations } from '@site/llm/types';

/** The files that need the build of the library, because they hold its declarations. */
export const builtFiles = ['llms-full.txt', 'manifest.json', 'types.md'];

/** What the reference is made from. */
export interface ReferenceInput extends PackageFacts {
  /** The English guides, in reading order. */
  pages: DocPage[];
  /** The groups of the sidebar. */
  groups: DocGroup[];
  /** The examples of the registry. */
  examples: Example[];
  /** The groups of the examples. */
  exampleGroups: readonly string[];
  /** The entries of the guide `api` by area. */
  areas: Record<string, { name: string }[]>;
}

/**
 * Makes the files of the reference that need no build: the guides, the examples and `llms.txt`.
 *
 * @param input - The sources.
 * @returns The text of each file by its name.
 */
export const textFiles = (input: ReferenceInput): Map<string, string> =>
  new Map([
    ...input.pages.map((page): [string, string] => [
      `${page.slug}.md`,
      renderPage(page, input.examples),
    ]),
    ['examples.md', renderExamples(input.examples, input.exampleGroups)],
    ['llms.txt', renderIndex(input, input.pages, input.groups)],
  ]);

/**
 * Makes every file of the reference.
 *
 * @param input - The sources.
 * @param declarations - The declaration files of the build.
 * @param describe - Gives the size and the hash of a text.
 * @returns The text of each file by its name.
 */
export const allFiles = (
  input: ReferenceInput,
  declarations: Declarations,
  describe: (text: string) => Omit<FileFacts, 'path'>,
): Map<string, string> => {
  const files = textFiles(input);
  const types = renderTypes(declarations, input.areas);
  files.set('types.md', types);
  files.set(
    'llms-full.txt',
    renderFull([
      ...input.pages.map((page): [string, string] => [
        `${page.slug}.md`,
        renderPage(page, input.examples, referenceUrl),
      ]),
      ['examples.md', renderExamples(input.examples, input.exampleGroups, referenceUrl)],
      ['types.md', types],
    ]),
  );
  const facts = [...files].map(([path, text]) => ({ path, ...describe(text) }));
  files.set('manifest.json', renderManifest(input.version, facts));
  return files;
};

/**
 * Compares a fresh output with the committed files.
 *
 * @param fresh - The files the generator makes.
 * @param committed - The files of `llm/`.
 * @param unchecked - Files that may be committed although `fresh` does not have them.
 * @returns The names of the files that differ, are missing or should not be there, in order.
 */
export const differences = (
  fresh: ReadonlyMap<string, string>,
  committed: ReadonlyMap<string, string>,
  unchecked: string[] = [],
): string[] =>
  [...new Set([...fresh.keys(), ...committed.keys(), ...unchecked])]
    .filter((name) =>
      unchecked.includes(name) && !fresh.has(name)
        ? !committed.has(name)
        : fresh.get(name) !== committed.get(name),
    )
    .sort(compareText);
