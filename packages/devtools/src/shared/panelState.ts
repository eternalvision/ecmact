/** The tabs of the panel that are built (DO17), in the order the board draws them. */
export const tabs = ['components', 'signals', 'errors'] as const;

/** One tab of the panel. */
export type Tab = (typeof tabs)[number];

/** What is kept of the panel over a reload of the page (DO13, P06). */
export interface PanelState {
  /** Whether it is open. */
  open: boolean;
  /** The selected tab. */
  tab: Tab;
}

/**
 * Reads the kept state. Text that is missing or is not the state gives a closed panel on the first tab.
 *
 * @param text - What the storage holds.
 * @returns The state.
 */
export const readPanelState = (text: string | null): PanelState => {
  let kept: Partial<PanelState> | null = null;
  try {
    kept = JSON.parse(text ?? 'null') as Partial<PanelState> | null;
  } catch {
    // not ours
  }
  const tab = tabs.find((name) => name === kept?.tab) ?? tabs[0];
  return { open: kept?.open === true, tab };
};
