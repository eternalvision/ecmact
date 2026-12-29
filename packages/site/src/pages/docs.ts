import { effect, em, signal, tags, type Router, type Signal } from 'ecmact';
import { neighbours } from '@site/content/docs/index';
import { text } from '@site/content/messages';
import type { DocPage } from '@site/content/types';
import { startDocsCast } from '@site/lib/docsCast';
import { currentLocale } from '@site/lib/i18n';
import { external, followInternalLinks, outside } from '@site/lib/links';
import { followPause, readPaused, writePaused } from '@site/lib/motion';
import { renderBlocks } from '@site/ui/blocks';
import { Sidebar } from '@site/ui/sidebar';
import { SkipLinks } from '@site/ui/skipLinks';
import { Toc, tocId } from '@site/ui/toc';

const { article, button, canvas, div, h1, main, nav, p, span } = tags;

/** The id of the title of the article, which the skip link moves the focus to. */
const articleId = 'docs-article';

/**
 * Moves the focus to the title of the article. After a keyboard user opens a topic or the next page the link they
 * used is gone with the old page, and the focus would fall back to the top of the document. Focusing without
 * scrolling would also cancel the router's own scroll to the top in WebKit, so the page goes to the top at once.
 */
const focusArticle = () => {
  document.getElementById(articleId)?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
};

/**
 * The back of the page: one canvas that covers the window behind the content, with the CSS lights under it that show
 * where the shader does not (D221). The band is drawn while the page is in the document and stops when it leaves; the
 * pause control of the page changes what it does.
 *
 * @param paused - Whether the motion is paused.
 * @returns The element.
 */
const docsBack = (paused: Signal<boolean>) =>
  em.MotionControl(
    {
      shadow: false,
      /**
       * Runs the band while the page is in the document.
       *
       * @param host - The component, inside the page.
       * @returns The function that stops it.
       */
      mounted: (host) => {
        const band = startDocsCast(host.closest('main') as HTMLElement, () => paused.value);
        const follow = effect(() => {
          // The pause control changes what the band does: one still frame, or the band moving again.
          void paused.value;
          band.refresh();
        });
        return () => {
          follow();
          band.stop();
        };
      },
    },
    div({ class: 'docs-back', 'aria-hidden': 'true' }, canvas({ class: 'docs-gl' })),
  );

/**
 * The pause control of the band: a button with its state in `aria-pressed` that keeps the choice, which the home page
 * shares (WCAG 2.2.2).
 *
 * @param paused - Whether the motion is paused.
 * @param label - Its name.
 * @returns The element.
 */
const pauseControl = (paused: Signal<boolean>, label: string) =>
  button(
    {
      type: 'button',
      class: 'docs-pause',
      /**
       * Tells assistive technology whether the motion is paused.
       *
       * @returns `true` or `false`.
       */
      'aria-pressed': () => String(paused.value),
      /**
       * Pauses the band, or lets it go on, and keeps the choice.
       */
      onclick: () => {
        paused.value = !paused.value;
        writePaused(paused.value);
      },
    },
    label,
  );

/**
 * A documentation page: the sidebar, the article and the table of contents, with the links to the pages around it.
 * Skip links lead a keyboard user from the sidebar into the article and to the sections of the page.
 *
 * @param router - The router.
 * @param page - The page to show.
 * @returns The page.
 */
export const docsPage = (router: Router, page: DocPage) => {
  const { nodes, headings } = renderBlocks(page.blocks, `/docs/${page.slug}`);
  const m = text().docs;
  const { previous, next } = neighbours(page.slug, currentLocale());

  const sections = headings.length > 1;
  const paused = signal(readPaused());

  const view: HTMLElement = main(
    {
      class: 'wrap docs',
      /**
       * Hands the focus to the new article when a topic or the previous or next page was opened through the router.
       *
       * @param event - The click, after the link handled it.
       */
      onclick: (event: MouseEvent) => {
        const link =
          event.target instanceof Element && event.target.closest('.sidebar a, .pager a');
        if (link && event.defaultPrevented) setTimeout(focusArticle);
      },
    },
    SkipLinks([
      { label: m.skipArticle, target: articleId },
      ...(sections ? [{ label: m.skipToc, target: tocId }] : []),
    ]),
    Sidebar(router),
    article(
      {
        class: 'prose',
        /**
         * Makes the links inside the text navigate through the router.
         *
         * @param element - The article.
         */
        ref: (element) => {
          followInternalLinks(element, router, focusArticle);
        },
      },
      p({ class: 'eyebrow' }, m.groups[page.group]),
      h1({ id: articleId, tabindex: -1 }, page.title),
      p({ class: 'lead' }, page.summary),
      nodes,
      nav(
        { class: 'pager', 'aria-label': m.pagerLabel },
        previous
          ? router.link(
              { to: `/docs/${previous.slug}`, class: 'pager-link' },
              `← ${previous.title}`,
            )
          : span(),
        next
          ? router.link({ to: `/docs/${next.slug}`, class: 'pager-link next' }, `${next.title} →`)
          : span(),
      ),
      p(
        { class: 'muted edit' },
        pauseControl(paused, m.pause),
        outside(
          `${external.github}/blob/main/packages/site/src/content/docs/${page.slug}.ts`,
          m.edit,
        ),
      ),
    ),
    sections ? Toc(headings) : span(),
    docsBack(paused),
  );
  followPause(view, paused);
  return view;
};
