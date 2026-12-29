import { effect, signal, tags, type Router, type Signal } from 'ecmact';
import { docsFor, groups } from '@site/content/docs/index';
import { text } from '@site/content/messages';
import type { DocGroup, DocPage } from '@site/content/types';
import { currentLocale } from '@site/lib/i18n';
import { foldCard, foldKey } from '@site/ui/foldCard';

const { button, div, input, li, nav, p, ul } = tags;

/** The width from which the topics are open: the exact complement of the `max-width: 860px` rules of the stylesheet. */
export const topicsWide = '(width > 860px)';

/**
 * Makes a text comparable with a query: in lower case, without the marks of inline code and bold, and with the
 * Russian `ё` as `е`, which readers rarely type.
 *
 * @param value - The text.
 * @returns The comparable text.
 */
export const searchable = (value: string) =>
  value.toLowerCase().replace(/[`*]/g, '').replace(/ё/g, 'е').trim();

/**
 * Tells whether a page answers a query: by its title or by one of its headings.
 *
 * @param page - The page.
 * @param query - The query, as `searchable` makes it.
 * @returns `true` when it does, and for an empty query.
 */
export const matchesTopic = (page: DocPage, query: string) =>
  [
    page.title,
    ...page.blocks.flatMap((block) =>
      block.type === 'h2' || block.type === 'h3' ? [block.text] : [],
    ),
  ].some((value) => searchable(value).includes(query));

/**
 * The key under which an unfolded group is kept for the tab session.
 *
 * @param group - The group.
 * @returns The key.
 */
const groupKey = (group: DocGroup) => foldKey(`topics-${group.toLowerCase()}`);

/**
 * Tells whether the reader unfolded a group earlier. A storage that cannot be reached reads as "not".
 *
 * @param group - The group.
 * @returns `true` when the group was unfolded.
 */
const wasOpened = (group: DocGroup) => {
  try {
    return sessionStorage.getItem(groupKey(group)) === 'open';
  } catch {
    return false;
  }
};

/**
 * Keeps that the reader unfolded a group, and drops it when the group is folded. A storage that cannot be reached keeps
 * nothing.
 *
 * @param group - The group.
 * @param open - Whether the group is unfolded.
 */
const keepOpened = (group: DocGroup, open: boolean) => {
  try {
    if (open) sessionStorage.setItem(groupKey(group), 'open');
    else sessionStorage.removeItem(groupKey(group));
  } catch {
    // The choice lasts for this page only.
  }
};

/**
 * The navigation of the documentation: a card with a search field and every page, by group, under the title of the
 * group, which unfolds and folds it; the group of the current page is open, and so is every group the reader unfolded in
 * this tab. The search keeps the pages whose title or
 * whose headings hold the words, shows them also in a folded group, hides the groups left empty and says when nothing
 * is left; `Escape` clears it. The router marks the current page with `aria-current`. The card is open
 * from 861 px and folded below it, so the article starts on the first screen; following a topic there folds it again.
 *
 * @param router - The router.
 * @returns The `nav` element.
 */
export const Sidebar = (router: Router) => {
  const m = text().docs;
  const pages = docsFor(currentLocale());
  const path = router.location.value.path.replace(/\/$/, '');
  const current = pages.find((page) => path === `/docs/${page.slug}`);
  const query = signal('');

  /**
   * Tells whether a page stays under the query.
   *
   * @param page - The page.
   * @returns `true` when it does.
   */
  const found = (page: DocPage) => matchesTopic(page, searchable(query.value));

  const opened = new Map(
    groups.map((group) => [group, signal(group === current?.group || wasOpened(group))]),
  );

  /**
   * Tells whether the pages of a group are shown: when it was unfolded, and always while searching, so that no match
   * stays out of sight.
   *
   * @param group - The group.
   * @returns `true` when they are.
   */
  const unfolded = (group: DocGroup) =>
    searchable(query.value) !== '' || (opened.get(group) as Signal<boolean>).value;

  const items = pages.map((page) => ({
    page,
    // the router marks a link whose address is that of the page as it stands, so the current topic takes the one with
    // the trailing slash that the reader came by.
    item: li(
      router.link(
        { to: page === current ? router.location.value.path : `/docs/${page.slug}` },
        page.title,
      ),
    ),
  }));
  const sections = groups.map((group) => {
    const id = `topics-${group.toLowerCase()}`;
    const list = ul(
      { id },
      items.filter(({ page }) => page.group === group).map(({ item }) => item),
    );
    effect(() => {
      list.hidden = !unfolded(group);
    });
    return {
      group,
      section: div(
        { class: 'sidebar-group' },
        button(
          {
            type: 'button',
            class: 'sidebar-title',
            'aria-controls': id,
            /**
             * Tells assistive technology whether the group is unfolded.
             *
             * @returns `true` or `false`, as text.
             */
            'aria-expanded': () => String(unfolded(group)),
            /**
             * Unfolds or folds the group and keeps the choice. During a search every group is shown, so a press
             * changes nothing.
             */
            onclick: () => {
              if (searchable(query.value) !== '') return;
              const open = opened.get(group) as Signal<boolean>;
              open.value = !open.value;
              keepOpened(group, open.value);
            },
          },
          m.groups[group],
        ),
        list,
      ),
    };
  });
  const nothing = p({ class: 'sidebar-none', role: 'status' });
  effect(() => {
    items.forEach(({ page, item }) => {
      item.hidden = !found(page);
    });
    sections.forEach(({ group, section }) => {
      section.hidden = !pages.some((page) => page.group === group && found(page));
    });
    nothing.textContent = pages.some(found) ? '' : m.noTopics;
  });

  const card = foldCard({
    name: 'topics',
    title: m.topics,
    note: current?.title,
    openOn: topicsWide,
    body: [
      input({
        type: 'search',
        class: 'sidebar-search',
        'aria-label': m.search,
        placeholder: m.search,
        autocomplete: 'off',
        spellcheck: false,
        /**
         * Filters the topics by what is typed.
         *
         * @param event - The input.
         */
        oninput: (event: Event) => {
          query.value = (event.target as HTMLInputElement).value;
        },
        /**
         * Clears the search on `Escape`.
         *
         * @param event - The key.
         */
        onkeydown: (event: KeyboardEvent) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          (event.target as HTMLInputElement).value = '';
          query.value = '';
        },
      }),
      nothing,
      sections.map(({ section }) => section),
    ],
  });

  return nav(
    {
      class: 'sidebar',
      'aria-label': m.navLabel,
      /**
       * Folds the card again when a topic is followed on a narrow screen, so the new page starts at its top, without
       * keeping that as the choice of the visitor. It listens before the link does: the link builds the next page at
       * once, and its card reads the kept choice.
       *
       * @param element - The navigation.
       */
      ref: (element) => {
        element.addEventListener(
          'click',
          (event) => {
            const link = (event.target as Element).closest('a');
            if (link && !window.matchMedia(topicsWide).matches) card.fold();
          },
          true,
        );
      },
    },
    card.element,
  );
};
