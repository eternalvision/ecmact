import { type RouteContext, tags } from 'ecmact';

const { header, main, nav } = tags;

const link =
  'underline underline-offset-[0.2em] hover:decoration-2 aria-[current=page]:font-bold focus-visible:rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]';

/**
 * The layout around every page: the navigation, made of router links that mark the current page with
 * `aria-current`, and the outlet where the page of the current route appears.
 *
 * @param context - The route context; its router makes the links and the outlet.
 * @returns The layout.
 */
export const Layout = ({ router }: RouteContext) =>
  tags.div(
    { class: 'mx-auto min-h-screen max-w-[44rem] p-[clamp(1.4rem,5vw,2.75rem)]' },
    header(
      nav(
        {
          'aria-label': 'Main',
          class:
            'flex flex-wrap gap-x-[1.4rem] gap-y-[0.4rem] border-b border-[var(--border)] pb-[0.9rem] text-[0.95rem]',
        },
        router.link({ to: '/', class: link }, 'Home'),
        router.link({ to: '/notes', class: link }, 'Notes'),
        router.link({ to: '/contact', class: link }, 'Contact'),
      ),
    ),
    main({ class: 'pt-[1.6rem]' }, router.outlet()),
  );
