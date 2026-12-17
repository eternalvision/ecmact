import { tags } from 'ecmact';
import { openWhen } from '@site/lib/disclosure';
import { text } from '@site/content/messages';
import type { Heading } from '@site/ui/blocks';

const { a, details, li, nav, strong, summary, ul } = tags;

/** The id of the title of the table of contents, which the skip link of the page moves the focus to. */
export const tocId = 'docs-toc';

/** The width from which the sections stay open beside the article, as in the stylesheet. */
const wide = '(min-width: 1100px)';

/**
 * Marks in the list the section that is in view and moves the mark as the page scrolls. The first heading in view is
 * the one marked, and the mark stays on the last one while none is in view. A mark is information, not decoration, so
 * it follows the page whatever the motion setting is. Where `IntersectionObserver` is missing the list stays plain.
 * The headings are looked up after the page has been put together, and the watching stops when the list has left the
 * page.
 *
 * @param toc - The table of contents.
 * @param headings - The headings of the page, in order.
 */
const markSection = (toc: HTMLElement, headings: Heading[]) => {
  if (typeof IntersectionObserver === 'undefined') return;
  setTimeout(() => {
    if (!toc.isConnected) return;
    const targets = headings.flatMap((heading) => document.getElementById(heading.id) ?? []);
    const links = new Map(
      headings.map((heading) => [heading.id, toc.querySelector(`a[href="#${heading.id}"]`)]),
    );
    const inView = new Set<string>();
    /**
     * Moves the mark to the first heading in view, or leaves it where it was.
     */
    const update = () => {
      const first = targets.find((target) => inView.has(target.id));
      if (!first) return;
      links.forEach((link, id) => {
        if (id === first.id) link?.setAttribute('aria-current', 'location');
        else link?.removeAttribute('aria-current');
      });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!toc.isConnected) {
          observer.disconnect();
          return;
        }
        entries.forEach((entry) => {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        });
        update();
      },
      { rootMargin: '-80px 0px -65% 0px' },
    );
    targets.forEach((target) => observer.observe(target));
  });
};

/**
 * The table of contents of a page: its headings as links to anchors, with the one in view marked. Anchors are plain
 * `#id` links, so the browser scrolls to them without the router. The list sits in a `details`: from 1100 px it is
 * open beside the article, below it it is a closed disclosure.
 *
 * @param headings - The headings of the page.
 * @returns The navigation element.
 */
export const Toc = (headings: Heading[]) =>
  nav(
    {
      class: 'toc',
      'aria-label': text().docs.onThisPage,
      /**
       * Starts marking the section in view.
       *
       * @param element - The navigation element.
       */
      ref: (element: HTMLElement) => {
        markSection(element, headings);
      },
    },
    details(
      {
        class: 'toc-box',
        /**
         * Opens the details from 1100 px and closes them below it.
         *
         * @param element - The details element.
         */
        ref: (element: HTMLDetailsElement) => {
          openWhen(element, wide);
        },
      },
      summary(strong({ id: tocId, class: 'toc-title', tabindex: -1 }, text().docs.onThisPage)),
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
