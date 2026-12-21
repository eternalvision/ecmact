import type { DocGroup, DocPage } from '@site/content/types';
import { linkText, referenceUrl } from '@site/llm/links';

/** What the index says about the package. */
export interface PackageFacts {
  /** The description of `package.json`. */
  description: string;
  /** The version of `package.json`. */
  version: string;
}

/**
 * Writes `llms.txt` in the format of llmstxt.org: the guides by group of the sidebar, then the types and examples.
 *
 * @param facts - The package.
 * @param pages - The guides, in reading order.
 * @param groups - The groups of the sidebar, in order.
 * @returns The text of the file.
 */
export const renderIndex = (facts: PackageFacts, pages: DocPage[], groups: DocGroup[]): string => {
  const sections = groups.map((group) => {
    const lines = pages
      .filter((page) => page.group === group)
      .map(
        (page) =>
          `- [${page.title}](${referenceUrl}${page.slug}.md): ${linkText(page.summary, referenceUrl)}`,
      );
    return `## ${group}\n\n${lines.join('\n')}`;
  });
  return `${[
    '# ECMact',
    `> ${facts.description}`,
    `This is the reference of ecmact ${facts.version}.`,
    ...sections,
    `## Types and examples\n\n- [Types](${referenceUrl}types.md): The public declarations with their documentation comments.\n- [Examples](${referenceUrl}examples.md): The source of the live examples.`,
  ].join('\n\n')}\n`;
};

/**
 * Writes `llms-full.txt`: the files of the reference one after another, each under its absolute address.
 *
 * @param files - The name and the text of each file, with absolute links.
 * @returns The text of the file.
 */
export const renderFull = (files: [string, string][]): string =>
  files.map(([name, text]) => `<${referenceUrl}${name}>\n\n${text}`).join('\n');
