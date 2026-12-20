import { tags } from 'ecmact';

const { a, div, li, ul } = tags;

/**
 * Draws one slot of a deck page (D156): the card, and under it the name of its tag as a link to its entry in the
 * reference. The card is no Tab stop of its own, so a card with no control is reached through the link. The page
 * writes the tag on the element, so that a card whose element is not defined yet shows a plain box with that name.
 *
 * @param tag - The tag of the widget.
 * @param index - The place of the slot in its fan, from zero; the fan reads it to tilt the card.
 * @param element - The element of the card; a new element of the tag by default.
 * @returns The list item.
 */
export const Slot = (
  tag: string,
  index: number,
  element: Element = document.createElement(tag),
) => {
  element.setAttribute('data-tag', tag);
  return li(
    { class: 'deck-slot', style: { '--i': index } },
    div({ class: 'deck-card' }, element),
    a({ class: 'deck-name', href: `#${tag}` }, tag),
  );
};

/** The attribute that marks the slot that a touch has lifted: a touch screen has no hover, and a card with no control takes no focus. */
const lifted = 'data-lifted';

/**
 * Lifts the slot that a finger or a pen presses, and puts it down at the next press anywhere else, so that a card that
 * a neighbour covers can be reached by touch: the first tap lifts its slot and the second reaches the control. A mouse
 * lifts a slot by hovering it, so it is left alone.
 *
 * @param event - The `pointerdown` on the fan.
 */
const liftByTouch = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') return;
  const slot = (event.target as Element).closest('.deck-slot');
  if (!slot) return;
  slot.setAttribute(lifted, '');
  document.addEventListener('pointerdown', () => slot.removeAttribute(lifted), {
    capture: true,
    once: true,
  });
};

/**
 * Draws a fan of cards: a list of slots that the stylesheet `deck.css` lays out as a fan, and under 1000 pixels as a
 * row that scrolls sideways. The fan holds as many slots as it is given; five and six are the ones the set uses.
 *
 * @param list - The tags of the widgets, in order.
 * @param label - The accessible name of the list.
 * @param make - Makes the element of a card; a new element of the tag by default.
 * @returns The list.
 */
export const Fan = (
  list: string[],
  label: string,
  make: (tag: string) => Element = (tag) => document.createElement(tag),
) =>
  ul(
    {
      class: 'deck-fan',
      role: 'list',
      'aria-label': label,
      style: { '--count': list.length },
      onpointerdown: liftByTouch,
      /**
       * In the row, brings the whole slot that took the focus into view, not only the part that holds the control or
       * the link: a browser may leave a link at the edge of the row with most of its card out of sight.
       *
       * @param event - The focus, which a widget retargets to its element.
       */
      onfocusin: (event: FocusEvent) => {
        const list = event.currentTarget as HTMLElement;
        if (list.scrollWidth <= list.clientWidth) return;
        (event.target as Element)
          .closest('.deck-slot')
          ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      },
    },
    list.map((tag, index) => Slot(tag, index, make(tag))),
  );
