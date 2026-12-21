import type { Block, DocPage, HeadingBlock } from '@site/content/types';
import { anchorIds } from '@site/lib/anchors';
import { linkText } from '@site/llm/links';

/**
 * Tells a heading from the other blocks.
 *
 * @param block - The block.
 * @returns Whether it is a heading.
 */
const isHeading = (block: Block): block is HeadingBlock =>
  block.type === 'h2' || block.type === 'h3';

/** What a demo block needs to know about the example it names. */
export interface ExampleName {
  /** The id of the example. */
  id: string;
  /** The title. */
  title: string;
  /** The ids of earlier examples that this one answers for. */
  answers: string[];
}

/**
 * Writes a fenced block of code, with a fence longer than any run of backticks inside.
 *
 * @param language - The language of the block.
 * @param code - The source.
 * @param title - A file name or a caption.
 * @returns The block.
 */
export const fence = (language: string, code: string, title?: string): string => {
  const runs = [...code.matchAll(/`+/g)].map((run) => run[0].length);
  const marks = '`'.repeat(Math.max(3, ...runs.map((length) => length + 1)));
  const info = title === undefined ? language : `${language} title="${title}"`;
  return `${marks}${info}\n${code}\n${marks}`;
};

/**
 * Writes the text of a table cell so that Markdown reads it as the site does: a backslash outside a code span stands
 * for itself, and a pipe does not end the cell.
 *
 * @param text - The text of the cell.
 * @returns The text to put into the row.
 */
const escapeCell = (text: string): string =>
  text
    .split(/(`[^`]*`)/)
    .map((part) =>
      part.startsWith('`') ? part.split('|').join('\\|') : part.replace(/[\\|]/g, '\\$&'),
    )
    .join('');

/**
 * Writes the rows of a Markdown table.
 *
 * @param rows - The head, then the rows.
 * @param base - What stands before the name of a guide file.
 * @returns The table.
 */
const table = (rows: string[][], base: string): string => {
  const lines = rows.map(
    (cells) => `| ${cells.map((cell) => escapeCell(linkText(cell, base))).join(' | ')} |`,
  );
  lines.splice(1, 0, `|${' --- |'.repeat((rows[0] as string[]).length)}`);
  return lines.join('\n');
};

/**
 * Writes one block that is not a heading.
 *
 * @param block - The block.
 * @param demos - The examples of the registry.
 * @param base - What stands before the name of a file of the reference.
 * @returns The Markdown of the block.
 */
const render = (
  block: Exclude<Block, HeadingBlock>,
  demos: ExampleName[],
  base: string,
): string => {
  switch (block.type) {
    case 'p':
      return linkText(block.text, base);
    case 'ul':
      return block.items.map((item) => `- ${linkText(item, base)}`).join('\n');
    case 'ol':
      return block.items.map((item, index) => `${index + 1}. ${linkText(item, base)}`).join('\n');
    case 'code':
      return fence(block.language, block.code, block.title);
    case 'callout': {
      const tone = block.tone.charAt(0).toUpperCase() + block.tone.slice(1);
      return `> **${tone}.** ${linkText(block.text, base)}`;
    }
    case 'table':
      return table([block.head, ...block.rows], base);
    case 'demo': {
      const demo = demos.find((item) => item.id === block.id || item.answers.includes(block.id));
      return demo
        ? `[Example: ${demo.title}](${base}examples.md#${demo.id})`
        : `Example: \`${block.id}\``;
    }
  }
};

/**
 * Writes a guide as Markdown: the title, the summary as a quote, then the blocks. Every heading has its anchor with
 * the id that the site gives it on the line before.
 *
 * @param page - The guide.
 * @param demos - The examples of the registry.
 * @param base - What stands before the name of a file of the reference.
 * @returns The text of the file.
 */
export const renderPage = (page: DocPage, demos: ExampleName[], base = ''): string => {
  const ids = anchorIds(page.blocks.filter(isHeading).map((block) => block.text));
  let heading = 0;
  const parts = page.blocks.map((block) => {
    if (!isHeading(block)) return render(block, demos, base);
    const marks = block.type === 'h2' ? '##' : '###';
    return `<a id="${ids[heading++]}"></a>\n${marks} ${linkText(block.text, base)}`;
  });
  return `${[`# ${page.title}`, `> ${linkText(page.summary, base)}`, ...parts].join('\n\n')}\n`;
};
