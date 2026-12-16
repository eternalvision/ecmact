import { tags } from 'ecmact';
import { text } from '@site/content/messages';
import { icon, siteIcons } from '@site/lib/dom';
import type { Heading } from '@site/ui/blocks';

const { a, details, li, nav, summary, ul } = tags;

/** The id of the title of the table of contents, which the skip link of the page moves the focus to. */
export const tocId = 'docs-toc';

/**
 * The table of contents of a page, expanded by default when there is room for a third column. The browser
 * follows the heading anchors without the router.
 *
 * @param headings - The headings of the page.
 * @returns The navigation element.
 */
export const Toc = (headings: Heading[]) =>
  nav(
    { class: 'toc', 'aria-label': text().docs.onThisPage },
    details(
      { open: !window.matchMedia('(max-width: 1199px)').matches },
      summary({ id: tocId, class: 'toc-title' }, icon(siteIcons.list), text().docs.onThisPage),
      ul(
        headings.map((heading) =>
          li(
            { class: heading.level === 3 && 'toc-sub' },
            a({ href: `#${heading.id}` }, heading.text),
          ),
        ),
      ),
    ),
  );
