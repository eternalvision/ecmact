import { tags } from 'ecmact';
import { api, apiRu, areasRu } from '@site/content/api';
import { currentLocale } from '@site/lib/i18n';
import { parseInline } from '@site/lib/inline';
import { readPaused } from '@site/lib/motion';
import { minRoom, placeTip, type Box } from '@site/lib/placement';

const { div, p, span } = tags;

/** The id of the tooltip, which the hovered name points at with `aria-describedby`. */
export const tipId = 'code-tip';

/** The selector of a name in code that links to its guide. */
const linkSelector = 'a.code-link';

/** How long the pointer rests on a name before the tooltip opens, in milliseconds. */
const openDelay = 300;

/** How long the tooltip stays after the pointer leaves, so that the pointer can cross the gap to it, in milliseconds. */
const closeDelay = 120;

/** The height of the sticky header, when the style sheet does not say. */
const fallbackInset = 76;

/** The area and the summary of each documented export, by name. */
const entries = new Map(
  Object.entries(api).flatMap(([area, list]) =>
    list.map((entry) => [entry.name, { area, summary: entry.summary }] as const),
  ),
);

/** The tooltip that is running now, so that starting it twice does nothing more. */
let running: (() => void) | undefined;

/**
 * Reads the height of the sticky header from `--header`.
 *
 * @returns The height in pixels.
 */
const headerInset = () =>
  Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header')) ||
  fallbackInset;

/**
 * Picks the rectangle of a name that the tooltip points at. A name that wraps over two lines has two.
 *
 * @param link - The name.
 * @param point - Where the pointer is, when the pointer opened the tooltip.
 * @returns The rectangle under the pointer, else the first one.
 */
const anchorOf = (link: Element, point?: { x: number; y: number }): Box => {
  const rects = [...link.getClientRects()];
  const first = rects[0] ?? link.getBoundingClientRect();
  if (!point) return first;
  return (
    rects.find(
      (box) =>
        point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom,
    ) ?? first
  );
};

/**
 * Starts the tooltips of the names in code. One tooltip serves the whole document: a delegated listener shows it for
 * the name under a fine pointer after a short rest, or at once for a name that has the keyboard focus. It stays while
 * the pointer is on it, leaves on `Escape`, a scroll, a resize or a press, and says nothing on a touch screen, where
 * a tap follows the link. Where the browser has no popovers the links stay as they were.
 *
 * @returns The function that stops it and removes the tooltip.
 */
export const watchCodeTips = () => {
  if (running) return running;
  if (typeof HTMLElement.prototype.showPopover !== 'function') return () => undefined;

  const tip = div({ id: tipId, class: 'tip', role: 'tooltip' });
  tip.setAttribute('popover', 'manual');
  let open = false;
  let current: Element | undefined;
  let before: string | null = null;
  let pointerDriven = false;
  let opener: 'pointer' | 'keyboard' = 'keyboard';
  let overTip = false;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Cancels the waits for opening and closing.
   */
  const cancel = () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
  };

  /**
   * Gives the name that the tooltip described its own `aria-describedby` back.
   */
  const release = () => {
    if (before === null) current?.removeAttribute('aria-describedby');
    else current?.setAttribute('aria-describedby', before);
  };

  /**
   * Closes the tooltip and releases the name.
   */
  const hide = () => {
    cancel();
    release();
    current = undefined;
    overTip = false;
    if (open) tip.hidePopover();
    open = false;
  };

  /**
   * Fills the tooltip from a name: the name, its area and what it is for, in the language of the page, with the code
   * spans of the summary as `code`.
   *
   * @param name - The exported name.
   * @returns `false` when the name is not a documented export.
   */
  const fill = (name: string) => {
    const entry = entries.get(name);
    if (!entry) return false;
    const ru = currentLocale() === 'ru';
    tip.replaceChildren(
      span(
        { class: 'tip-head' },
        span({ class: 'tip-name' }, name),
        span({ class: 'tip-area' }, ru ? (areasRu[entry.area] as string) : entry.area),
      ),
      p({ class: 'tip-text' }, ...parseInline(ru ? (apiRu[name] as string) : entry.summary)),
    );
    return true;
  };

  /**
   * Measures the tooltip and puts it next to the name it describes, without touching its content or the waits. Closes
   * it when the room on the chosen side is too small to show the name and a line of text.
   *
   * @param point - Where the pointer is, when the pointer opened the tooltip.
   */
  const place = (point?: { x: number; y: number }) => {
    tip.style.removeProperty('max-height');
    const rect = tip.getBoundingClientRect();
    const root = document.documentElement;
    const spot = placeTip({
      anchor: anchorOf(current as Element, point),
      size: { width: rect.width, height: rect.height },
      viewport: { width: root.clientWidth, height: root.clientHeight },
      inset: headerInset(),
    });
    if (spot.maxHeight !== undefined && spot.maxHeight < minRoom) {
      hide();
      return;
    }
    if (spot.maxHeight !== undefined) tip.style.maxHeight = `${spot.maxHeight}px`;
    tip.dataset.side = spot.side;
    tip.style.left = `${spot.left}px`;
    tip.style.top = `${spot.top}px`;
    tip.style.setProperty('--tip-arrow', `${spot.arrow}px`);
  };

  /**
   * Shows the tooltip for a name, or moves it there from the name it was on.
   *
   * @param link - The name.
   * @param by - What opened it, which decides how it answers a scroll.
   * @param point - Where the pointer is, when the pointer opened it.
   */
  const show = (link: Element, by: 'pointer' | 'keyboard', point?: { x: number; y: number }) => {
    cancel();
    if (!fill(link.textContent)) {
      hide();
      return;
    }
    if (current !== link) release();
    if (current !== link) before = link.getAttribute('aria-describedby');
    current = link;
    opener = by;
    link.setAttribute('aria-describedby', tipId);
    if (!tip.isConnected) document.body.append(tip);
    tip.toggleAttribute('data-still', readPaused());
    if (!open) tip.showPopover();
    open = true;
    place(point);
  };

  /**
   * Finds the name that an event came from.
   *
   * @param event - The event.
   * @returns The name, or `undefined` when it came from somewhere else.
   */
  const linkOf = (event: Event) =>
    event.target instanceof Element ? (event.target.closest(linkSelector) ?? undefined) : undefined;

  /**
   * Tells whether an event came from the tooltip itself.
   *
   * @param event - The event.
   * @returns `true` when it did.
   */
  const inTip = (event: Event) => tip.contains(event.target as Node | null);

  /**
   * Waits a moment, then closes the tooltip.
   */
  const later = () => {
    cancel();
    hideTimer = setTimeout(hide, closeDelay);
  };

  /**
   * Opens the tooltip for a name under a fine pointer: at once when it is already open, else after a rest.
   *
   * @param event - The `pointerover` event.
   */
  const onOver = (event: PointerEvent) => {
    if (inTip(event)) {
      overTip = true;
      cancel();
      return;
    }
    const link = linkOf(event);
    if (!link || event.pointerType === 'touch' || !window.matchMedia('(pointer: fine)').matches)
      return;
    cancel();
    const point = { x: event.clientX, y: event.clientY };
    if (open && link === current) return;
    if (open) show(link, 'pointer', point);
    else showTimer = setTimeout(() => show(link, 'pointer', point), openDelay);
  };

  /**
   * Closes the tooltip after a short grace when the pointer leaves a name or the tooltip, unless the keyboard opened
   * it and the name still has the focus.
   *
   * @param event - The `pointerout` event.
   */
  const onOut = (event: PointerEvent) => {
    const fromTip = inTip(event);
    if (fromTip) overTip = false;
    const keptByFocus = opener === 'keyboard' && !!current && document.activeElement === current;
    if ((fromTip || linkOf(event)) && !keptByFocus) later();
  };

  /**
   * Opens the tooltip at once for a name that the keyboard reached, and closes an open one when the focus lands
   * anywhere else (a page that moves the focus to its heading when the link is followed). A name focused by a press
   * does not open it.
   *
   * @param event - The `focusin` event.
   */
  const onFocusIn = (event: FocusEvent) => {
    const link = linkOf(event);
    if (!link) {
      if (open) hide();
      return;
    }
    if (!pointerDriven) show(link, 'keyboard');
  };

  /**
   * Closes the tooltip when the focus leaves the name, unless the pointer is on the tooltip.
   *
   * @param event - The `focusout` event.
   */
  const onFocusOut = (event: FocusEvent) => {
    if (linkOf(event) && !overTip) later();
  };

  /**
   * Closes the tooltip when a name is followed: the browsers that fire no `focusout` for a link that goes away leave
   * it open otherwise.
   *
   * @param event - The `click` event.
   */
  const onClick = (event: Event) => {
    if (linkOf(event)) hide();
  };

  /**
   * Remembers that the pointer, and not the keyboard, is in use, and closes the tooltip, unless the press is on it.
   *
   * @param event - The `pointerdown` event.
   */
  const onPress = (event: Event) => {
    pointerDriven = true;
    if (!inTip(event)) hide();
  };

  /**
   * Closes a tooltip that the pointer opened on a scroll. A tooltip that the keyboard opened follows its name (the
   * browser scrolls a focused name into view) and closes when the name has left the window or the page. A scroll
   * inside the tooltip (its text, when it has a maximum height) is not the page moving and changes nothing.
   *
   * @param event - The `scroll` event.
   */
  const onScroll = (event: Event) => {
    if (inTip(event)) return;
    const box = current?.getBoundingClientRect();
    if (
      !current ||
      !box ||
      !current.isConnected ||
      opener === 'pointer' ||
      box.bottom < headerInset() ||
      box.top > document.documentElement.clientHeight
    )
      hide();
    else place();
  };

  /**
   * Remembers that the keyboard is in use, and closes the tooltip on `Escape`.
   *
   * @param event - The `keydown` event.
   */
  const onKey = (event: KeyboardEvent) => {
    pointerDriven = false;
    if (event.key === 'Escape' && open) hide();
  };

  const listeners: [EventTarget, string, EventListener, boolean?][] = [
    [document, 'pointerover', onOver as EventListener],
    [document, 'pointerout', onOut as EventListener],
    [document, 'focusin', onFocusIn as EventListener],
    [document, 'focusout', onFocusOut as EventListener],
    [document, 'pointerdown', onPress],
    [document, 'click', onClick],
    [document, 'keydown', onKey as EventListener],
    [document, 'scroll', onScroll as EventListener, true],
    [window, 'resize', hide],
  ];
  listeners.forEach(([target, type, listener, capture]) =>
    target.addEventListener(type, listener, capture ? { capture, passive: true } : undefined),
  );

  /**
   * Stops the tooltips: closes the open one, takes the listeners off and removes the element.
   */
  running = () => {
    hide();
    listeners.forEach(([target, type, listener, capture]) =>
      target.removeEventListener(type, listener, capture),
    );
    tip.remove();
    running = undefined;
  };
  return running;
};
