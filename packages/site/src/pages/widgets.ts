import { text } from '@site/content/messages';
import { retiredTags, widgets } from '@site/content/widgets';
import { scrollToHash } from '@site/lib/links';
import { galleryClip } from '@site/lib/paths';
import { loadWidgetScript } from '@site/lib/widgetScript';
import { anchorTarget, DeckPage } from '@site/ui/deckPage';
import { longestAddress } from '@site/widgets/qrShare';

/**
 * Scrolls to what the hash of the address names, once that part is in the page. The part under the stage is built in
 * tasks of its own (D263), so the page asks again until its target is there.
 *
 * @param page - The page.
 */
const followHash = (page: HTMLElement) => {
  const id = anchorTarget(window.location.hash, widgets, retiredTags);
  if (id === undefined) return;
  /** Scrolls to the target and ends the waiting, once the target is in the page. */
  const arrive = () => {
    if (scrollToHash(`#${id}`, 'instant')) observer.disconnect();
  };
  // the waiting ends when the target is there, or with the page.
  const observer = new MutationObserver(arrive);
  observer.observe(page, { childList: true, subtree: true });
  arrive();
};

/**
 * The gallery of widgets: the stage with the twenty-eight of them, and under it the list, the note, the embed block and
 * the reference (W23, W25). The public script of the widgets is added when the route is entered. An address with the tag
 * or with the old tag of a widget as its hash opens on its entry.
 *
 * @returns The page.
 */
export const widgetsPage = () => {
  loadWidgetScript();
  const page = DeckPage({
    rows: widgets,
    retired: retiredTags,
    copy: text().deck,
    visit: {
      now: Date.now(),
      address: `${window.location.origin}${window.location.pathname}`,
      clip: galleryClip(),
    },
    longestAddress,
  });
  // the router puts the page in the document after this returns.
  setTimeout(() => followHash(page));
  return page;
};
