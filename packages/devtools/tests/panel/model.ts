import { signal } from 'ecmact';
import { vi } from 'vitest';
import type { PanelModel } from '@dev/panel/shell';
import type { Corner } from '@dev/shared/corner';
import type { Tab } from '@dev/shared/panelState';
import type { ThemeChoice } from '@dev/ui/theme';

/** A model of the panel over signals a test writes. */
export const model = () => {
  const tab = signal<Tab>('components');
  const errors = signal(0);
  const versions = signal<string[]>([]);
  const theme = signal<ThemeChoice>('auto');
  const corner = signal<Corner>('bottom-left');
  const close = vi.fn();
  const takesFocus = vi.fn(() => false);
  const panel: PanelModel = {
    tab: () => tab.value,
    select: (next) => (tab.value = next),
    corner: () => corner.value,
    errors: () => errors.value,
    versions: () => versions.value,
    theme: () => theme.value,
    choose: (next) => (theme.value = next),
    close,
    takesFocus,
  };
  return { panel, tab, errors, versions, theme, corner, close, takesFocus };
};
