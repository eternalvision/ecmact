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
    { class: 'grid gap-4' },
    h1(
      { class: 'text-[clamp(1.8rem,5.5vw,2.6rem)] leading-[1.05] font-bold tracking-[-0.05em]' },
      'Page not found',
    ),
    p('Nothing lives at this address.'),
    p(router.link({ to: '/', class: 'underline underline-offset-[0.2em]' }, 'Back to the start')),
  );
