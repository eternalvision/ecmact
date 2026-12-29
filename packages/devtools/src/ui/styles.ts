import { tokens } from '@dev/ui/theme';

/**
 * The stylesheet of the overlay, adopted by its shadow root (PO11). The host is out of the page: no page style reaches
 * it, because its own important declarations win over them, and it has no size. The button and its states are those of
 * the board, dark in both palettes as the boards draw it; the ring of focus takes the accent of the palette (B15).
 */
export const styles = `${tokens}
  :host {
    all: initial !important;
    display: block !important;
    position: fixed !important;
    left: 0 !important;
    bottom: 0 !important;
    width: 0 !important;
    height: 0 !important;
    z-index: 2147483647 !important;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  [data-corner^='top'] {
    top: calc(24px + env(safe-area-inset-top, 0px));
  }
  [data-corner^='bottom'] {
    bottom: calc(24px + env(safe-area-inset-bottom, 0px));
  }
  [data-corner$='left'] {
    left: calc(24px + env(safe-area-inset-left, 0px));
  }
  [data-corner$='right'] {
    right: calc(24px + env(safe-area-inset-right, 0px));
  }
  .fab {
    position: fixed;
    width: 44px;
    height: 44px;
    margin: 0;
    padding: 0;
    border: 1px solid #2e261d;
    border-radius: 50%;
    background: #18140f;
    display: grid;
    place-items: center;
    cursor: pointer;
    box-shadow: 0 10px 24px -10px #000;
    touch-action: none;
  }
  .fab svg {
    display: block;
  }
  .fab[data-errors] {
    border: 2px solid #c6ad88;
  }
  .fab[data-state='updated'] {
    border-color: #5f9c8f;
  }
  .fab:focus-visible, .menu button:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 3px;
  }
  .badge {
    position: absolute;
    top: -8px;
    right: -8px;
    display: flex;
    align-items: center;
    gap: 3px;
    height: 20px;
    padding: 0 6px;
    border-radius: 6px;
    background: #c6ad88;
    color: #1a120a;
    font: 700 11px/1 var(--mono);
  }
  .hmr {
    position: absolute;
    bottom: -6px;
    right: -6px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #5f9c8f;
    display: grid;
    place-items: center;
  }
  .spin {
    animation: spin 1s linear infinite;
    transform-origin: 50% 50%;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
  }
  /* the sheet of the panel lies over a bottom corner, where the button then takes no focus unseen */
  @media not all and (min-width: 600px) {
    ecmact-devtools-panel ~ .fab[data-corner^='bottom'] {
      visibility: hidden;
    }
  }
  .menu {
    position: fixed;
    display: flex;
    flex-direction: column;
    min-width: 188px;
    padding: 6px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--panel);
    color: var(--text);
    font: 500 13px/1 var(--sans);
    box-shadow: 0 20px 40px -16px #000;
  }
  .menu[data-corner^='bottom'] {
    bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  }
  .menu[data-corner^='top'] {
    top: calc(76px + env(safe-area-inset-top, 0px));
  }
  .menu button {
    appearance: none;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 32px;
    margin: 0;
    padding: 0 10px 0 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .menu button::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  .menu button[aria-checked='true']::before {
    background: var(--hot);
  }
  .menu button:hover, .menu button:focus {
    background: var(--panel-2);
  }
  .menu .hide {
    margin-top: 6px;
    border-top: 1px solid var(--line);
    border-radius: 0 0 8px 8px;
  }
  .live {
    position: fixed;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
