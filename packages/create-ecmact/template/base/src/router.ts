import { createRouter } from 'ecmact';
import { contactRoute } from './pages/contact';
import { Home } from './pages/home';
import { Layout } from './pages/layout';
import { NotFound } from './pages/notFound';
import { notesRoute } from './pages/notes';

/**
 * The router of the app. The layout is a route with children: it draws the navigation and places the page
 * with an outlet. The `*` child shows the "not found" page inside the layout. Back and forward restore the
 * scroll position, and a navigation runs in a view transition where the browser has them.
 */
export const router = createRouter({
  scrollRestoration: true,
  viewTransition: true,
  routes: [
    {
      path: '/',
      view: Layout,
      children: [
        { path: '/', view: Home },
        notesRoute,
        contactRoute,
        { path: '*', view: NotFound },
      ],
    },
  ],
});
