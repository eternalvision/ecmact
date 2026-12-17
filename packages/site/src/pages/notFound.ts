import { tags, type Router } from 'ecmact';
import { text } from '@site/content/messages';

const { div, h1, main, p } = tags;

/**
 * The page for an address that matches nothing.
 *
 * @param router - The router.
 * @returns The page.
 */
export const notFound = (router: Router) => {
  const m = text().notFound;
  return main(
    { class: 'wrap nf' },
    div({ class: 'nf-code', 'aria-hidden': 'true' }, '404'),
    h1(m.title),
    p({ class: 'lead' }, m.lead),
    p(
      { class: 'nf-actions' },
      router.link({ to: '/', class: 'pill solid' }, m.home),
      router.link({ to: '/docs', class: 'pill ghost' }, m.docs),
    ),
  );
};
