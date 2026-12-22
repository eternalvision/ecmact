import { tags } from 'ecmact';

const { div, p, span } = tags;

/** The sizes of a card, in CSS pixels (D135): the default, and the range in which its layout holds. */
export const cardSize = {
  width: 260,
  height: 360,
  minWidth: 240,
  maxWidth: 360,
  minHeight: 360,
  maxHeight: 470,
} as const;

/**
 * The custom properties that every card reads (L05), in the order the documentation lists them. A widget documents
 * the ones it reads and falls back to its own look for each.
 */
export const cardProperties = [
  '--w-bg',
  '--w-fg',
  '--w-accent',
  '--w-on-accent',
  '--w-font',
  '--w-display',
  '--w-radius',
  '--w-shadow',
] as const;

/**
 * The rules of the shell of a card, to put after `widgetCss` in the stylesheet of a card widget. The host is 260 by
 * 360 pixels unless the page sizes it; the surface, radius, padding and shadow are the widget's, so a rule of the page
 * cannot reach them through the shadow root. The layout is a column: the label on top, the one big element in the
 * middle, the caption or the one action at the bottom. Every colour has a neutral fallback that a family replaces.
 */
export const cardCss = `
  :host {
    display: block;
    box-sizing: border-box;
    width: ${cardSize.width}px;
    height: ${cardSize.height}px;
    min-width: ${cardSize.minWidth}px;
    max-width: 100%;
    min-height: ${cardSize.minHeight}px;
    color-scheme: normal;
  }
  .card {
    all: initial;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    height: 100%;
    padding: 20px;
    overflow: hidden;
    border-radius: var(--w-radius, 28px);
    background: var(--w-bg, #ffffff);
    color: var(--w-fg, #18140f);
    box-shadow: var(--w-shadow, 0 18px 40px -16px #18140f66, 0 2px 6px #18140f26);
    font-family: var(--w-font, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif);
    font-size: 15px;
    line-height: 1.4;
  }
  .label {
    flex: none;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.72;
    padding-inline-end: 24px;
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .clamp {
    flex: none;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .caption {
    flex: none;
    margin: 0;
    font-size: 13px;
  }
`;

/**
 * Builds the shell of a card: the label on top, the body in the middle and, when there is one, the caption at the
 * bottom. The texts are set as text, never as markup. The label and the caption keep to two lines: a longer text is shortened
 * with an ellipsis and stays whole in the page and in `title` (L06).
 *
 * @param label - The small label on top of the card.
 * @param body - The one big element of the card, or a list of nodes.
 * @param caption - The caption at the bottom; the card has none when it is empty or absent.
 * @returns The element to return from the render function of the widget.
 */
export const card = (
  label: string | (() => string),
  body: Node | Node[],
  caption?: string | (() => string),
) =>
  div(
    { class: 'card' },
    span({ class: 'label clamp', title: label }, label),
    div({ class: 'body' }, body),
    caption === undefined || caption === ''
      ? null
      : p({ class: 'caption clamp', title: caption }, caption),
  );
