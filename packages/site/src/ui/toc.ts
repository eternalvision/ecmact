import { signal, tags, type Signal } from 'ecmact';
import { text } from '@site/content/messages';
import type { Heading } from '@site/ui/blocks';
import { foldCard } from '@site/ui/foldCard';

const { a, li, nav, progress, ul } = tags;

/** The id of the table of contents, which the skip link of the page moves the focus to. */
export const tocId = 'docs-toc';

/** The width from which the sections are open beside the article: the complement of the `max-width: 1099px` rules. */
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
 * @param endOf - Finds the element whose coming into view means the end of the page.
 * @param title - Holds the text of the heading being read.
 */
const markSection = (
  toc: HTMLElement,
  headings: Heading[],
  endOf: () => Element | null | undefined,
  title: Signal<string>,
) => {
  if (typeof IntersectionObserver === 'undefined') return;
  setTimeout(() => {
    if (!toc.isConnected) return;
    const targets = headings.flatMap((heading) => document.getElementById(heading.id) ?? []);
    const links = new Map(
      headings.map((heading) => [heading.id, toc.querySelector(`a[href="#${heading.id}"]`)]),
    );
    const end = endOf();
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
      title.value = headings.find((heading) => heading.id === current?.id)?.text ?? '';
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
 * Keeps the share of the page that is read: how far the window has scrolled of what it can scroll, from 0 to 100. A
 * page that fits the window is read whole. It stops once the list has left the page.
 *
 * @param toc - The table of contents.
 * @param read - Holds the share.
 */
const measure = (toc: HTMLElement, read: Signal<number>) => {
  /**
   * Reads the scroll position, or stops once the list has left the page.
   */
  const update = () => {
    if (!toc.isConnected) {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      return;
    }
    const room = document.documentElement.scrollHeight - window.innerHeight;
    read.value = room > 0 ? Math.round(Math.min(1, Math.max(0, window.scrollY / room)) * 100) : 100;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  setTimeout(update);
};

/**
 * Finds the last element of the article of a guide.
 *
 * @returns The element, or nothing where the page has no article.
 */
const endOfArticle = () => document.querySelector('.docs > article')?.lastElementChild;

/** What changes a table of contents from the one beside a guide. */
export interface TocOptions {
  /** The query under which the card is open while the visitor has not chosen; `sectionsWide` by default. */
  openOn?: string;
  /** The name the choice of the card is kept under; `sections` by default. */
  name?: string;
  /** A class next to `toc`. */
  className?: string;
  /** Finds the element whose coming into view means the end of the page; the end of the article by default. */
  endOf?: () => Element | null | undefined;
}

/**
 * The table of contents of a page as a card that unfolds and folds: its headings as links to anchors with the one in
 * view marked, the heading being read beside the title while folded, and how far the page is read under the button.
 * Anchors are plain `#id` links, so the browser scrolls to them without the router. The card is open from 1100 px and
 * folded below it, until the visitor chooses. A skip link that moves the focus to it unfolds it, so the next Tab
 * reaches its links.
 *
 * @param headings - The headings of the page.
 * @param options - What differs from the card of a guide.
 * @returns The navigation element.
 */
export const Toc = (
  headings: Heading[],
  {
    openOn = sectionsWide,
    name = 'sections',
    className = '',
    endOf = endOfArticle,
  }: TocOptions = {},
) => {
  const m = text().docs;
  const title = signal('');
  const read = signal(0);
  const card = foldCard({
    name,
    title: m.onThisPage,
    /**
     * Gives the heading being read, shown while the card is folded.
     *
     * @returns Its text without the marks of the inline markup.
     */
    note: () => title.value.replace(/[`*]/g, ''),
    openOn,
    strip: progress({
      class: 'toc-read',
      max: 100,
      'aria-label': m.read,
      /**
       * Gives the share of the page that is read.
       *
       * @returns The share, from 0 to 100.
       */
      value: () => read.value,
    }),
    body: ul(
      headings.map((heading) =>
        li(
          { class: heading.level === 3 && 'toc-sub' },
          a({ href: `#${heading.id}` }, heading.text.replace(/[`*]/g, '')),
        ),
      ),
    ),
  });
  return nav(
    {
      class: `toc ${className}`.trim(),
      id: tocId,
      tabindex: -1,
      'aria-label': m.onThisPage,
      /**
       * Starts marking the section in view and measuring what is read.
       *
       * @param element - The navigation element.
       */
      ref: (element: HTMLElement) => {
        markSection(element, headings, endOf, title);
        measure(element, read);
      },
      /**
       * Unfolds the card when the focus lands on the navigation itself, which only the skip link does: focus does not
       * bubble from what is inside it.
       */
      onfocus: () => {
        card.set(true);
      },
    },
    card.element,
  );
};
