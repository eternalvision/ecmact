/** A keyboard shortcut of the tools: the modifiers that are held and the key. */
export interface Shortcut {
  /** Alt, Option on macOS. */
  alt: boolean;
  /** Shift. */
  shift: boolean;
  /** Control. */
  ctrl: boolean;
  /** Meta, Command on macOS. */
  meta: boolean;
  /** One letter or digit, upper case. */
  key: string;
}

/**
 * Reads a shortcut such as `Alt+Shift+E`: one or more of `Alt`, `Shift`, `Ctrl` and `Meta`, each once, and then one
 * letter or digit, joined by `+`, case ignored.
 *
 * @param value - The text of the shortcut.
 * @returns The shortcut, or `undefined` when the text is not one.
 */
export const parseShortcut = (value: string): Shortcut | undefined => {
  const parts = value.toLowerCase().split('+');
  const key = parts.splice(-1).join('');
  if (!/^[a-z0-9]$/.test(key) || parts.length === 0) return undefined;
  const shortcut = { alt: false, shift: false, ctrl: false, meta: false, key: key.toUpperCase() };
  for (const part of parts) {
    if (part !== 'alt' && part !== 'shift' && part !== 'ctrl' && part !== 'meta') return undefined;
    if (shortcut[part]) return undefined;
    shortcut[part] = true;
  }
  return shortcut;
};

/**
 * Writes a shortcut in one form, such as `Alt+Shift+E`, whatever way it was typed.
 *
 * @param shortcut - The shortcut.
 * @returns The text, which `parseShortcut` reads back.
 */
export const formatShortcut = ({ ctrl, alt, shift, meta, key }: Shortcut): string =>
  [ctrl && 'Ctrl', alt && 'Alt', shift && 'Shift', meta && 'Meta', key].filter(Boolean).join('+');
