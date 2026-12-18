import { tags, type Router } from 'ecmact';
import { docsFor, groups } from '@site/content/docs/index';
import { text } from '@site/content/messages';
import { openWhen } from '@site/lib/disclosure';
import { currentLocale } from '@site/lib/i18n';

const { details, div, li, nav, strong, summary, ul } = tags;

/** The width from which the topics stay open: the exact complement of the `max-width: 860px` rules of the stylesheet. */
export const topicsWide = '(width > 860px)';

/**
 * The navigation of the documentation: every page, by group, as lists under the title of the group. The router
 * marks the current page with `aria-current`. Below 860 px the lists sit in a closed `details` named "Topics"
 * with the current page in its summary, so the article starts on the first screen; on a wide one it stays open and
 * its summary is hidden.
 *
 * @param router - The router.
 * @returns The `nav` element.
 */
export const Sidebar = (router: Router) => {
  const m = text().docs;
  const pages = docsFor(currentLocale());
  const current = pages.find((page) => router.location.value.path === `/docs/${page.slug}`);
  return nav(
    { class: 'sidebar', 'aria-label': m.navLabel },
    details(
      {
        class: 'sidebar-topics',
        /**
         * Opens the details from 861 px and closes them below it.
         *
         * @param element - The details element.
         */
        ref: (element: HTMLDetailsElement) => {
          openWhen(element, topicsWide);
        },
      },
      summary(current ? `${m.topics}: ${current.title}` : m.topics),
      groups.map((group) =>
        div(
          { class: 'sidebar-group' },
          strong({ class: 'sidebar-title' }, m.groups[group]),
          ul(
            pages
              .filter((page) => page.group === group)
              .map((page) => li(router.link({ to: `/docs/${page.slug}` }, page.title))),
          ),
        ),
      ),
    ),
  );
};
