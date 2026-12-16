import { docs, groups } from '@site/content/docs/index';
import type { DocPage } from '@site/content/types';
import { demos, findDemo } from '@site/demos/index';
import { widgets } from '@site/content/widgets';
import { anchorIds } from '@site/lib/anchors';

const languages = ['ts', 'html', 'css', 'bash', 'json', 'text'];

const texts = (page: DocPage) =>
  page.blocks.flatMap((block) => {
    switch (block.type) {
      case 'h2':
      case 'h3':
      case 'p':
      case 'callout':
        return [block.text];
      case 'ul':
      case 'ol':
        return block.items;
      case 'table':
        return [...block.head, ...block.rows.flat()];
      default:
        return [];
    }
  });

/**
 * Lists the ids that a documentation page answers to: its headings and their aliases.
 *
 * @param slug - The slug of the page.
 * @returns The ids, or an empty list for an unknown page.
 */
const idsOf = (slug: string) => {
  const blocks = docs.find((doc) => doc.slug === slug)?.blocks ?? [];
  const headings = blocks.flatMap((block) =>
    block.type === 'h2' || block.type === 'h3' ? [block] : [],
  );
  return [
    ...anchorIds(headings.map((heading) => heading.text)),
    ...headings.flatMap((heading) => heading.aliases ?? []),
  ];
};

/**
 * Checks the fragment of a link: a section of a guide, a current example id or a current widget tag has to exist.
 *
 * @param path - The path of the link.
 * @param fragment - The part after the hash.
 * @returns Whether the fragment points at something.
 */
const fragmentExists = (path: string, fragment: string) => {
  if (path === '/examples') return demos.some((demo) => demo.id === fragment);
  if (path === '/widgets') return widgets.some((widget) => widget.tag === fragment);
  if (path.startsWith('/docs/')) return idsOf(path.slice('/docs/'.length)).includes(fragment);
  return false;
};

export const validatePage = (page: DocPage, slug: string) => {
  const problems: string[] = [];
  const known = new Set([
    '/',
    '/examples',
    '/widgets',
    '/starter-preview',
    ...docs.map((doc) => `/docs/${doc.slug}`),
  ]);
  if (page.slug !== slug) problems.push(`slug is ${page.slug}, expected ${slug}`);
  if (page.title.trim() === '') problems.push('empty title');
  if (!page.summary.endsWith('.')) problems.push('the summary does not end with a full stop');
  if (!groups.includes(page.group)) problems.push(`unknown group ${page.group}`);
  if (page.blocks.length === 0) problems.push('no blocks');

  const headings = page.blocks.flatMap((block) => (block.type === 'h2' ? [block.text] : []));
  if (new Set(headings).size !== headings.length) problems.push('duplicate h2 headings');

  page.blocks.forEach((block, index) => {
    if (block.type === 'demo' && !findDemo(block.id))
      problems.push(`block ${index}: no demo ${block.id}`);
    if (block.type === 'code') {
      if (block.code.trim() === '') problems.push(`block ${index}: empty code`);
      if (!languages.includes(block.language))
        problems.push(`block ${index}: language ${block.language}`);
    }
    if (block.type === 'table') {
      if (block.rows.length === 0) problems.push(`block ${index}: table without rows`);
      block.rows.forEach((row) => {
        if (row.length !== block.head.length)
          problems.push(`block ${index}: row ${row[0]} has ${row.length} cells`);
      });
    }
    if ((block.type === 'ul' || block.type === 'ol') && block.items.length === 0) {
      problems.push(`block ${index}: empty list`);
    }
  });

  texts(page).forEach((text) => {
    if ((text.match(/`/g) ?? []).length % 2 !== 0)
      problems.push(`unbalanced backticks in: ${text}`);
    for (const link of text.matchAll(/\]\((\/[^)#]*)(?:#([^)]*))?\)/g)) {
      const path = link[1] as string;
      const fragment = link[2];
      if (!known.has(path)) problems.push(`broken link ${path}`);
      else if (fragment !== undefined && !fragmentExists(path, fragment))
        problems.push(`broken link ${path}#${fragment}`);
    }
  });
  return problems;
};
