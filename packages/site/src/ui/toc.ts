import { tags } from 'ecmact';
import { openWhen } from '@site/lib/disclosure';
import { text } from '@site/content/messages';
import type { Heading } from '@site/ui/blocks';

const { a, details, li, nav, strong, summary, ul } = tags;

/** The id of the title of the table of contents, which the skip link of the page moves the focus to. */
export const tocId = 'docs-toc';

/** The width from which the sections stay open beside the article: the complement of the `max-width: 1099px` rules. */
export const sectionsWide = '(width > 1099px)';

/** The share of the window height, from the top, under which a heading no longer counts as the one being read. */
const line = 0.35;

/**
 * Marks in the list the section being read and moves the mark as the page scrolls. The section being read is the last
 * heading that has reached the line at 35% of the window height, the first one while none has, and the last one
 * while the end of the article is in view, so a short last section is marked too. The observers only say when to
 * look again; the answer comes from the position of the headings. A mark is information, not decoration, so it
 * follows the page whatever the motion setting is. Where `IntersectionObserver` is missing the list stays plain.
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
    const end = document.querySelector('.docs > article')?.lastElementChild;
    let atEnd = false;
    /**
     * Moves the mark to the section being read.
     */
    const update = () => {
      let current: HTMLElement | undefined = targets[0];
      targets.forEach((target) => {
        if (target.getBoundingClientRect().top <= window.innerHeight * line) current = target;
      });
      if (atEnd) current = targets.at(-1);
      links.forEach((link, id) => {
        if (id === current?.id) link?.setAttribute('aria-current', 'location');
        else link?.removeAttribute('aria-current');
      });
    };
    /**
     * Looks again, or stops once the list has left the page.
     */
    const look = () => {
      if (toc.isConnected) update();
      else observers.forEach((observer) => observer.disconnect());
    };
    const headingObserver = new IntersectionObserver(look, { rootMargin: '-80px 0px -65% 0px' });
    const endObserver = new IntersectionObserver(
      (entries) => {
        atEnd = entries.some((entry) => entry.isIntersecting);
        look();
      },
      { threshold: 1 },
    );
    const observers = [headingObserver, endObserver];
    targets.forEach((target) => headingObserver.observe(target));
    if (end) endObserver.observe(end);
    update();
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
          openWhen(element, sectionsWide);
        },
      },
      summary(
        strong(
          {
            id: tocId,
            class: 'toc-title',
            tabindex: -1,
            /**
             * Opens the list when a skip link moves the focus here, so the next Tab reaches its links.
             *
             * @param event - The focus event.
             */
            onfocus: (event: FocusEvent) => {
              const box = (event.currentTarget as HTMLElement).closest(
                'details',
              ) as HTMLDetailsElement;
              box.open = true;
            },
          },
          text().docs.onThisPage,
        ),
      ),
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
