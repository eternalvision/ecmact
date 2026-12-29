import { tags } from 'ecmact';

/** The distance down a drag of the grip must reach to close the sheet; under 4 px it is a tap, as on the button. */
const closing = 40;

/**
 * The grip of the sheet, its close button: a tap, a key or a drag down closes (P07, B16).
 *
 * @param close - Closes the panel.
 * @returns The button, the first child of the box it drags.
 */
export const Grip = (close: () => void): HTMLButtonElement => {
  let from: { x: number; y: number; pointer: number } | undefined;
  let dragged = false;

  const button = tags.button({
    type: 'button',
    class: 'grip',
    'aria-label': 'Close dev tools',
  }) as HTMLButtonElement;

  /**
   * Moves the box the grip belongs to, down only.
   *
   * @param by - In pixels.
   */
  const slide = (by: number): void => {
    const box = button.parentElement as HTMLElement;
    box.style.transform = by > 0 ? `translateY(${by}px)` : '';
  };

  /** Puts the box back and forgets the drag. */
  const reset = (): void => {
    from = undefined;
    slide(0);
  };

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || from) return;
    from = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (event.pointerId !== from?.pointer) return;
    // the release never arrived: nothing is pressed any more
    if (event.buttons === 0) return reset();
    slide(event.clientY - from.y);
  });
  button.addEventListener('pointerup', (event) => {
    if (event.pointerId !== from?.pointer) return;
    const by = event.clientY - from.y;
    const moved = Math.hypot(event.clientX - from.x, by);
    reset();
    if (moved < 4) return;
    // the click that follows the release belongs to the drag; none may come, so this does not last
    dragged = true;
    setTimeout(() => (dragged = false));
    if (by >= closing) close();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, reset);
  }
  button.addEventListener('click', () => {
    if (!dragged) close();
  });
  return button;
};

/**
 * The sheet of the board `DevStates.dc.html`: below 600 px of viewport width the box lies over the lower part of the
 * page, with the grip, the tabs and a footer of the copy and the playground (P07). No header and no switch, as drawn.
 */
export const sheetStyles = `
  .grip {
    display: none;
  }
  @media not all and (min-width: 600px) {
    .panel[data-corner] {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: auto;
      height: min(380px, 60%);
      max-width: none;
      max-height: none;
      padding: 0 env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
      border-width: 1px 0 0;
      border-radius: 28px 28px 0 0;
      box-shadow: 0 -20px 40px -10px #000;
    }
    .grip {
      position: relative;
      z-index: 1;
      display: flex;
      flex: none;
      justify-content: center;
      align-self: center;
      width: 64px;
      height: 24px;
      margin-bottom: -6px;
      padding: 8px 0 0;
      border: 0;
      background: transparent;
      touch-action: none;
    }
    /* at the edge of a box that clips */
    .panel .grip:focus-visible {
      outline-offset: -2px;
    }
    /* the board draws the bar in its line colour, which no one can see (N06) */
    .grip::before {
      content: '';
      width: 40px;
      height: 4px;
      border-radius: 2px;
      background: var(--muted);
    }
    header, .theme, footer .docs {
      display: none;
    }
    .tabs {
      gap: 6px;
      padding: 6px 14px 12px;
    }
    footer {
      padding: 10px 14px;
      font-size: 12px;
    }
    .playground {
      margin-left: auto;
    }
  }
`;
