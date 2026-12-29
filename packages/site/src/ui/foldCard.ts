import { effect, signal, tags, type Child, type Signal } from 'ecmact';
import { whileConnected } from '@site/lib/whileConnected';
import { svg } from '@site/ui/logo';

const { button, div, span } = tags;

/** What `foldCard` is built from. */
export interface FoldCardInput {
  /** The name of the card: the choice of the visitor is kept under it for the tab session. */
  name: string;
  /** The title on the button. */
  title: string;
  /** A line beside the title, shown while the card is folded. */
  note?: Child;
  /** The media query under which the card is open while the visitor has not chosen. */
  openOn: string;
  /** What stays under the button whether the card is open or folded. */
  strip?: Child;
  /** What the card unfolds to. */
  body: Child;
}

/** A card with a button that unfolds and folds it. */
export interface FoldCard {
  /** The card. */
  element: HTMLElement;
  /** Whether the card is open. */
  open: Signal<boolean>;
  /** Unfolds or folds the card and keeps the choice. */
  set: (open: boolean) => void;
  /** Folds the card without a choice of the visitor: a kept "open" is dropped, so the next card follows the width. */
  fold: () => void;
}

/**
 * The key under which the choice of a card is kept.
 *
 * @param name - The name of the card.
 * @returns The key.
 */
export const foldKey = (name: string) => `ecmact-site-card-${name}`;

/**
 * Reads the choice of the visitor. A storage that cannot be reached reads as "not chosen".
 *
 * @param name - The name of the card.
 * @returns `true` for open, `false` for folded, or `undefined`.
 */
const readChoice = (name: string) => {
  try {
    const value = sessionStorage.getItem(foldKey(name));
    return value === 'open' || value === 'folded' ? value === 'open' : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Draws the arrow of the button.
 *
 * @returns The svg element, hidden from assistive technology.
 */
const chevron = () => {
  const root = svg('svg', {
    class: 'fold-chevron',
    viewBox: '0 0 24 24',
    width: '18',
    height: '18',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(svg('path', { d: 'M6 9l6 6 6-6' }));
  return root;
};

/**
 * A card of the brand that unfolds and folds from its button, which says so by `aria-expanded`. While the visitor has
 * not chosen, it is open where the media query matches and follows the width; after a choice it keeps the choice for
 * the tab session, on every page that shows a card of the same name. It listens to the width only while the card is
 * in the page.
 *
 * @param input - The name, the texts, the query and the content.
 * @returns The card, its state and the function that changes it.
 */
export const foldCard = ({ name, title, note, openOn, strip, body }: FoldCardInput): FoldCard => {
  const media = window.matchMedia(openOn);
  const open = signal(readChoice(name) ?? media.matches);
  const id = `fold-${name}`;

  /**
   * Unfolds or folds the card and keeps the choice. A storage that cannot be reached keeps nothing.
   *
   * @param next - Whether the card is to be open.
   */
  const set = (next: boolean) => {
    open.value = next;
    try {
      sessionStorage.setItem(foldKey(name), next ? 'open' : 'folded');
    } catch {
      // The choice lasts for this page only.
    }
  };

  /**
   * Folds the card without keeping a choice.
   */
  const fold = () => {
    open.value = false;
    try {
      if (readChoice(name) === true) sessionStorage.removeItem(foldKey(name));
    } catch {
      // The choice lasts for this page only.
    }
  };

  const content = div({ class: 'fold-body', id }, body);
  const element = div(
    {
      class: 'fold',
      /**
       * Tells the stylesheet whether the card is open.
       *
       * @returns `true` or `false`, as text.
       */
      'data-open': () => String(open.value),
    },
    button(
      {
        type: 'button',
        class: 'fold-head',
        'aria-controls': id,
        /**
         * Tells assistive technology whether the card is open.
         *
         * @returns `true` or `false`, as text.
         */
        'aria-expanded': () => String(open.value),
        /**
         * Unfolds or folds the card.
         */
        onclick: () => {
          set(!open.value);
        },
      },
      span({ class: 'fold-title' }, title),
      note === undefined ? undefined : span({ class: 'fold-note' }, note),
      chevron(),
    ),
    strip,
    content,
    whileConnected(() => {
      /**
       * Follows the width while the visitor has not chosen.
       */
      const onChange = () => {
        if (readChoice(name) === undefined) open.value = media.matches;
      };
      media.addEventListener('change', onChange);
      return () => {
        media.removeEventListener('change', onChange);
      };
    }),
  );
  effect(() => {
    content.hidden = !open.value;
  });

  return { element, open, set, fold };
};
