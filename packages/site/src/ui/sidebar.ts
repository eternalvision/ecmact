import { effect, signal, tags, type Router, type Signal } from 'ecmact';
import { docsFor, groups } from '@site/content/docs/index';
import { text } from '@site/content/messages';
import type { DocGroup, DocPage } from '@site/content/types';
import { currentLocale } from '@site/lib/i18n';
import { foldCard } from '@site/ui/foldCard';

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
 * The navigation of the documentation: a card with a search field and every page, by group, under the title of the
 * group, which unfolds and folds it; the group of the current page is open. The search keeps the pages whose title or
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
  const current = pages.find((page) => router.location.value.path === `/docs/${page.slug}`);
  const query = signal('');

  /**
   * Tells whether a page stays under the query.
   *
   * @param page - The page.
   * @returns `true` when it does.
   */
  const found = (page: DocPage) => matchesTopic(page, searchable(query.value));

  const opened = new Map(groups.map((group) => [group, signal(group === current?.group)]));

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
    item: li(router.link({ to: `/docs/${page.slug}` }, page.title)),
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
             * Unfolds or folds the group.
             */
            onclick: () => {
              const open = opened.get(group) as Signal<boolean>;
              open.value = !open.value;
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
