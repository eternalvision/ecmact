import { tags } from 'ecmact';
import { text } from '@site/content/messages';
import type { Block, HeadingBlock, TableBlock } from '@site/content/types';
import { anchorIds, headingAliases } from '@site/lib/anchors';
import { parseInline } from '@site/lib/inline';
import { CodeBlock } from '@site/ui/codeBlock';
import { headingLink } from '@site/ui/headingLink';
import { WidgetFrame } from '@site/ui/widgetFrame';

const { aside, div, li, p, span, strong, table, tbody, td, th, thead, tr } = tags;

/** An entry of the table of contents of a page. */
export interface Heading {
  /** The id of the heading element, for the anchor. */
  id: string;
  /** The text of the heading. */
  text: string;
  /** 2 for a section, 3 for a subsection. */
  level: 2 | 3;
}

/** What `renderBlocks` produces. */
export interface Rendered {
  /** The nodes of the page, in order. */
  nodes: Node[];
  /** The headings, for the table of contents. */
  headings: Heading[];
}

/**
 * Keeps a table wrapper reachable by keyboard only while it scrolls. A wrapper that overflows takes the focus, so a
 * keyboard user can scroll it, and it is a region named by the heading above the table (or by a generic label when
 * there is none). The check runs again when the wrapper or its table changes size.
 *
 * @param wrap - The wrapper.
 * @param labelledBy - The id of the heading above the table, if there is one.
 */
const watchOverflow = (wrap: HTMLElement, labelledBy?: string) => {
  const grid = wrap.firstElementChild as HTMLElement;

  /**
   * Gives the wrapper or takes from it the focus and the region role. Stops watching a wrapper that left the page. The
   * width that counts is the table's: the canvas of the gradient can be wider for a moment after the window narrows.
   */
  const update = () => {
    if (!wrap.isConnected) {
      observer?.disconnect();
    } else if (grid.offsetWidth > wrap.clientWidth) {
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('role', 'region');
      if (labelledBy) wrap.setAttribute('aria-labelledby', labelledBy);
      else wrap.setAttribute('aria-label', text().docs.table);
    } else {
      ['tabindex', 'role', 'aria-labelledby', 'aria-label'].forEach((name) => {
        wrap.removeAttribute(name);
      });
    }
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined;
  if (observer) {
    observer.observe(wrap);
    observer.observe(grid);
  } else {
    // Without observers the table is judged once, when it is in place.
    requestAnimationFrame(update);
  }
};

/**
 * Renders a table block.
 *
 * @param block - The block.
 * @param labelledBy - The id of the heading above the table, which names it when it scrolls.
 * @returns A wrapper that scrolls sideways, with the table.
 */
export const renderTable = (block: TableBlock, labelledBy?: string) => {
  // a narrow screen lays the rows out as blocks, which takes the roles of the table from some browsers: they are named.
  const names = block.head.map((cell) =>
    parseInline(cell)
      .map((part) => (typeof part === 'string' ? part : part.textContent))
      .join(''),
  );
  const wrap = div(
    { class: 'table-wrap' },
    table(
      { role: 'table' },
      thead(
        { role: 'rowgroup' },
        tr(
          { role: 'row' },
          block.head.map((cell) => th({ role: 'columnheader' }, parseInline(cell))),
        ),
      ),
      tbody(
        { role: 'rowgroup' },
        block.rows.map((row) =>
          tr(
            { role: 'row' },
            row.map((cell, at) =>
              td({ role: 'cell', 'data-label': names[at] as string }, parseInline(cell)),
            ),
          ),
        ),
      ),
    ),
  );
  watchOverflow(wrap, labelledBy);
  return wrap;
};

/**
 * Renders the blocks of a page into DOM nodes and collects the headings. A heading has the id of its text, a `#` that
 * copies the link to it and an empty `span` for each of its aliases, so that an old link still lands on it. A widget that has no source to show is left
 * out.
 *
 * @param blocks - The blocks.
 * @param here - The path of the guide that the blocks belong to, so that its code does not link to itself.
 * @returns The nodes and the headings.
 */
export const renderBlocks = (blocks: Block[], here?: string): Rendered => {
  const headings: Heading[] = [];
  const headingBlocks = blocks.filter(
    (block): block is HeadingBlock => block.type === 'h2' || block.type === 'h3',
  );
  const ids = anchorIds(headingBlocks.map((block) => block.text));
  const aliases = headingAliases(
    ids,
    headingBlocks.map((block) => block.aliases),
  );
  let position = 0;
  let lastHeading: string | undefined;

  /**
   * Renders one block.
   *
   * @param block - The block.
   * @returns The node, or `undefined` for a widget that has no source to show.
   */
  const render = (block: Block): Node | undefined => {
    switch (block.type) {
      case 'h2':
      case 'h3': {
        const at = position++;
        const id = ids[at] as string;
        lastHeading = id;
        headings.push({
          id,
          text: block.text.replace(/`/g, ''),
          level: block.type === 'h2' ? 2 : 3,
        });
        const content = parseInline(block.text);
        const title = content
          .map((part) => (typeof part === 'string' ? part : part.textContent))
          .join('');
        return tags[block.type](
          { id, tabindex: -1, 'aria-label': title },
          headingLink(id, title),
          (aliases[at] as string[]).map((alias) =>
            span({ id: alias, class: 'anchor', tabindex: -1 }),
          ),
          content,
        );
      }
      case 'p':
        return p(parseInline(block.text));
      case 'ul':
      case 'ol':
        return tags[block.type](block.items.map((item) => li(parseInline(item))));
      case 'code':
        return CodeBlock({
          code: block.code,
          language: block.language,
          title: block.title,
          here,
          play: block.play,
        });
      case 'widget':
        return WidgetFrame(block.tag);
      case 'callout':
        return aside(
          { class: `callout callout-${block.tone}` },
          strong(text().docs.callouts[block.tone]),
          p(parseInline(block.text)),
        );
      case 'table':
        return renderTable(block, lastHeading);
    }
  };

  const nodes = blocks.map(render).filter((node) => node !== undefined);
  return { nodes, headings };
};
