import { type RouteContext, tags } from 'ecmact';

const { header, main, nav } = tags;

/**
 * The layout around every page: the navigation, made of router links that mark the current page with
 * `aria-current`, and the outlet where the page of the current route appears.
 *
 * @param context - The route context; its router makes the links and the outlet.
 * @returns The layout.
 */
export const Layout = ({ router }: RouteContext) =>
  tags.div(
    { class: 'layout' },
    header(
      nav(
        { 'aria-label': 'Main' },
        router.link({ to: '/' }, 'Home'),
        router.link({ to: '/notes' }, 'Notes'),
        router.link({ to: '/contact' }, 'Contact'),
      ),
    ),
    main(router.outlet()),
  );
