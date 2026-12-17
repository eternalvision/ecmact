import { tags } from 'ecmact';
import { text } from '@site/content/messages';
import { starterFrame, starterOut } from '@site/ui/starterDialog';

const { h1, main, p } = tags;

/**
 * The page of the route `/starter-preview`: the live starter in a frame, and the link that opens it in a new tab.
 *
 * @returns The page.
 */
export const starterPreview = () => {
  const m = text().starter;
  const page = main({ class: 'wrap preview-page' });
  const { body, load } = starterFrame(page, 'starter-body frame-box');
  page.append(h1(m.heading), p({ class: 'lead' }, m.lead), p(starterOut()), body);
  load();
  return page;
};
