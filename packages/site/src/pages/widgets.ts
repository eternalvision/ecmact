import { text } from '@site/content/messages';
import { retiredTags, widgets } from '@site/content/widgets';
import { galleryClip } from '@site/lib/paths';
import { loadWidgetScript } from '@site/lib/widgetScript';
import { DeckPage } from '@site/ui/deckPage';
import { longestAddress } from '@site/widgets/qrShare';

/**
 * The gallery of widgets: the stage with the twenty-eight of them, with the list, the note, the embed block and the
 * reference in a dialog (D269). The public script of the widgets is added when the route is entered. An address with the tag
 * or with the old tag of a widget as its hash opens the dialog on its entry.
 *
 * @returns The page.
 */
export const widgetsPage = () => {
  loadWidgetScript();
  return DeckPage(
    {
      rows: widgets,
      retired: retiredTags,
      copy: text().deck,
      visit: {
        now: Date.now(),
        address: `${window.location.origin}${window.location.pathname}`,
        clip: galleryClip(),
      },
      longestAddress,
    },
    window.location.hash,
  );
};
