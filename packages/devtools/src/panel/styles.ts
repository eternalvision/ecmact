import { sheetStyles } from '@dev/panel/sheet';

/**
 * The stylesheet of the panel, adopted by its own shadow root: the box, the tabs, the empty states and the footer of
 * the board `DevPanel.dc.html`, in the tokens of the host. The box of the board stands beside the corner of the
 * indicator and never leaves less than 24 px to the edges of the viewport (P02); the sheet of a narrow one follows.
 */
export const panelStyles = `
  :host {
    display: contents;
  }
  *, *::before, *::after {
    box-sizing: border-box;
  }
  .panel {
    position: fixed;
    left: calc(24px + env(safe-area-inset-left, 0px));
    bottom: calc(84px + env(safe-area-inset-bottom, 0px));
    width: 452px;
    height: 596px;
    max-width: calc(100% - 48px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
    /* 84 px to the side of the button and 24 px to the far edge */
    max-height: calc(100% - 108px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
    color-scheme: var(--scheme);
    animation: pop 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: 28px;
    background: var(--panel);
    color: var(--text);
    font: 400 13px/normal var(--sans);
    text-align: left;
    box-shadow: 0 40px 80px -30px #000000cc, 0 12px 24px -12px #00000066;
  }
  .panel[data-corner$='right'] {
    right: calc(24px + env(safe-area-inset-right, 0px));
    left: auto;
  }
  .panel[data-corner^='top'] {
    top: calc(84px + env(safe-area-inset-top, 0px));
    bottom: auto;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.98);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panel {
      animation: none;
    }
  }
  button {
    appearance: none;
    margin: 0;
    cursor: pointer;
  }
  .panel:focus {
    outline: none;
  }
  .panel :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 3px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 12px 4px 20px;
  }
  .title {
    flex: 1;
    color: var(--muted);
    font: 400 12px/normal var(--mono);
  }
  .close {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
  }
  .close:hover {
    border-color: var(--line-2);
    color: var(--text);
  }
  .tabs {
    display: flex;
    flex: none;
    gap: 4px;
    /* the list scrolls, so it clips: the top holds the ring of focus of a tab */
    padding: 6px 16px 14px;
    overflow-x: auto;
  }
  .pill {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 11px;
    border: 1px solid var(--line-2);
    border-radius: 999px;
    background: transparent;
    color: var(--hot);
    font: 500 12.5px/1 var(--sans);
    white-space: nowrap;
  }
  .pill[aria-selected='true'] {
    border-color: var(--hot);
    background: var(--hot);
    color: var(--on);
  }
  .count {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font: 700 10.5px/1 var(--mono);
  }
  .view {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
    border-top: 1px solid var(--line);
  }
  .panel .view:focus-visible {
    outline-offset: -3px;
  }
  .empty {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 32px;
    text-align: center;
  }
  .empty p {
    margin: 0;
  }
  .empty-title {
    font: 700 22px/1.1 var(--sans);
    letter-spacing: -0.04em;
  }
  .empty-text {
    max-width: 300px;
    color: var(--muted);
    font-size: 13.5px;
    line-height: 1.5;
  }
  .empty code {
    padding: 8px 12px;
    border: 1px dashed var(--line-2);
    border-radius: 10px;
    color: var(--muted);
    font: 400 12.5px/normal var(--mono);
  }
  footer {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 14px 10px 20px;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 12.5px;
  }
  .version {
    font-family: var(--mono);
  }
  footer a {
    color: var(--hot);
  }
  footer a:hover {
    color: var(--text);
  }
  .theme {
    display: inline-flex;
    margin-left: auto;
    padding: 2px;
    border: 1px solid var(--line-2);
    border-radius: 999px;
  }
  .theme button {
    height: 26px;
    padding: 0 10px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--muted);
    font: 500 11.5px/1 var(--sans);
  }
  .theme button[aria-pressed='true'] {
    background: var(--hot);
    color: var(--on);
  }
  ${sheetStyles}`;
