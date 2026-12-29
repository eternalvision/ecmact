import { referenceUrl, siteUrl } from '@site/llm/links';

/** The other files of the reference that the note points to, with what each holds. */
const others: [string, string][] = [
  ['llms.txt', 'The index of the guides.'],
  ['widgets.md', 'The guide to widgets.'],
  ['components.md', 'The guide to components.'],
  ['types.md', 'The public declarations with their documentation comments.'],
  ['llms-full.txt', 'Every file of the reference in one.'],
];

/**
 * Writes `examples.md`. The examples of the site are gone and the widgets took their place (D275), but the address
 * of the file keeps answering, since tools read it.
 *
 * @returns The text of the file.
 */
export const renderExamples = (): string =>
  `${[
    '# Examples',
    `The examples are now the widgets. They run at [${siteUrl}/widgets](${siteUrl}/widgets), each with its reference.`,
    'Other files of this reference:',
    others.map(([name, holds]) => `- [${name}](${referenceUrl}${name}): ${holds}`).join('\n'),
  ].join('\n\n')}\n`;
