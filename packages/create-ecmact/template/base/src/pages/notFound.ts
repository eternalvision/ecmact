import { type RouteContext, tags } from 'ecmact';

const { h1, p, section } = tags;

/**
 * The page for an address that no route matches. It is the `*` child of the layout, so the navigation stays.
 *
 * @param context - The route context; its router makes the link back.
 * @returns The page.
 */
export const NotFound = ({ router }: RouteContext) =>
  section(
    { class: 'page' },
    h1('Page not found'),
    p('Nothing lives at this address.'),
    p(router.link({ to: '/' }, 'Back to the start')),
  );
