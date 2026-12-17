import { createRouter, type Route, type RouteContext, type Router } from 'ecmact';
import { docs, findDoc } from '@site/content/docs/index';
import { atlasRoute } from '@site/demos/atlas';
import { currentLocale } from '@site/lib/i18n';
import { basePath, starterRoute } from '@site/lib/paths';
import { docsPage } from '@site/pages/docs';
import { atlasPage, examples } from '@site/pages/examples';
import { home } from '@site/pages/home';
import { notFound } from '@site/pages/notFound';
import { starterPreview } from '@site/pages/starterPreview';
import { widgetsPage } from '@site/pages/widgets';

/**
 * Lists the routes of the site: the home page, the examples, the branch of the atlas example, the starter page, the documentation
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
   * Shows the gallery of demos.
   *
   * @returns The page.
   */
  const examplesView = () => examples(router());

  /**
   * Shows the atlas, the example that is a branch of these routes, in its own page.
   *
   * @param stage - The map of the atlas, which its route made.
   * @returns The page.
   */
  const atlasView = (stage: Node) => atlasPage(router(), stage);

  /**
   * Shows the gallery of widgets.
   *
   * @returns The page.
   */
  const widgetsView = () => widgetsPage();

  /**
   * Shows the starter in a page of the site.
   *
   * @returns The page.
   */
  const starterView = () => starterPreview();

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
    { path: '/examples', view: examplesView },
    atlasRoute(atlasView),
    { path: '/widgets', view: widgetsView },
    { path: starterRoute, view: starterView },
    { path: '/docs', view: notFoundView, beforeEnter: firstDoc },
    { path: '/docs/:slug', view: docView },
  ];
};

/**
 * Creates the router of the site: the home page, the examples, the documentation and a page for anything else.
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
