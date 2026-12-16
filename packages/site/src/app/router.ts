import { createRouter, tags, type Route, type RouteContext, type Router } from 'ecmact';
import { docs, findDoc } from '@site/content/docs/index';
import { currentLocale } from '@site/lib/i18n';
import { basePath, withBase } from '@site/lib/paths';
import { docsPage } from '@site/pages/docs';
import { home } from '@site/pages/home';
import { notFound } from '@site/pages/notFound';
import { widgetsPage } from '@site/pages/widgets';
import { text } from '@site/content/messages';
import { external } from '@site/ui/header';

/**
 * Lists the routes of the site: the home page, the widgets, the documentation
 * and the redirect from `/docs` to the first page of the documentation.
 *
 * @param router - Returns the router that the pages link with. It is a function, because the routes are needed to create the router.
 * @returns The routes.
 */
export const siteRoutes = (router: () => Router): Route[] => {
  /**
   * Shows the home page.
   *
   * @returns The page.
   */
  const homeView = () => home(router());

  /**
   * Shows the gallery of widgets.
   *
   * @returns The page.
   */
  const widgetsView = () => widgetsPage();

  /**
   * Opens the interactive starter inside the site's navigation and history.
   *
   * @returns The page with the starter.
   */
  const starterView = () => {
    const title = text().nav.starter;
    return tags.main(
      { class: 'wrap page-simple starter-page' },
      tags.h1(title),
      tags.iframe({ class: 'starter-frame', src: withBase(external.starter), title }),
    );
  };

  /**
   * Shows the page for an address that matches nothing. The redirect of `/docs` normally comes first.
   *
   * @returns The page.
   */
  const notFoundView = () => notFound(router());

  /**
   * Sends `/docs` to the first page of the documentation and keeps the query and the hash, so `?lang=ru` survives.
   *
   * @param to - Where the navigation was going.
   * @returns The path to go to instead.
   */
  const firstDoc = ({ query, hash }: RouteContext) => {
    const search = query.toString();
    return `/docs/${docs[0]?.slug}${search ? `?${search}` : ''}${hash}`;
  };

  /**
   * Redirects old gallery bookmarks to the widgets and preserves locale preferences.
   *
   * @param context - The requested location.
   * @returns The widget gallery address.
   */
  const formerExamples = ({ query }: RouteContext) => {
    const search = query.toString();
    return search ? `/widgets?${search}` : '/widgets';
  };

  /**
   * Shows a documentation page, or the not found page for a slug that does not exist.
   *
   * @param context - The matched parameters.
   * @returns The page.
   */
  const docView = ({ params }: RouteContext) => {
    const page = findDoc(params.slug as string, currentLocale());
    return page ? docsPage(router(), page) : notFound(router());
  };

  return [
    { path: '/', view: homeView },
    { path: '/examples/*', view: widgetsView, beforeEnter: formerExamples },
    { path: '/widgets', view: widgetsView },
    { path: '/starter-preview', view: starterView },
    { path: '/docs', view: notFoundView, beforeEnter: firstDoc },
    { path: '/docs/:slug', view: docView },
  ];
};

/**
 * Creates the router of the site: the home page, the widgets, the documentation and a page for anything else.
 * `/docs` redirects to the first page of the documentation.
 *
 * @returns The router.
 */
export const createSiteRouter = (): Router => {
  /**
   * Shows the page for an address that matches nothing.
   *
   * @returns The page.
   */
  const missing = () => notFound(router);

  /**
   * Reads the router that is being created, for the pages that link with it.
   *
   * @returns The router.
   */
  const self = () => router;

  const router: Router = createRouter({
    base: basePath(),
    routes: siteRoutes(self),
    notFound: missing,
  });
  return router;
};
