import { linkAddress, siteUrl } from '@site/llm/links';
import { fence, type ExampleName } from '@site/llm/page';

/** An example of the registry, as far as the reference shows it. */
export interface Example extends ExampleName {
  /** What it shows, in a sentence. */
  description: string;
  /** The slug of the guide to read. */
  page: string;
  /** The task it is listed under. */
  group: string;
  /** The files, the entry first. */
  files: { name: string; source: string }[];
}

/**
 * Writes the examples as Markdown, group by group: the title, one line with the description, the guide and the
 * address of the running example, then one block per file.
 *
 * @param examples - The examples, in the order of the registry.
 * @param groups - The groups, in order.
 * @param base - What stands before the name of a guide file.
 * @returns The text of the file.
 */
export const renderExamples = (
  examples: Example[],
  groups: readonly string[],
  base = '',
): string => {
  const parts = groups.flatMap((group) => [
    `## ${group}`,
    ...examples
      .filter((example) => example.group === group)
      .flatMap((example) => [
        `<a id="${example.id}"></a>\n### ${example.title}`,
        `${example.description} Guide: [${example.page}](${linkAddress(`/docs/${example.page}`, base)}). Running: ${siteUrl}/examples#${example.id}`,
        ...example.files.map((file) => fence('ts', file.source, file.name)),
      ]),
  ]);
  return `${['# Examples', ...parts].join('\n\n')}\n`;
};
