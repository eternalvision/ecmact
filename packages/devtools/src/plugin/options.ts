import { parseShortcut, type Shortcut } from '@dev/shared/shortcut';

/** Where the indicator can start. */
const corners = ['bottom-left', 'bottom-right', 'top-left', 'top-right'] as const;

/** The options of the plugin. */
export interface DevtoolsPluginOptions {
  /** Where the indicator starts. The developer's own choice in the browser wins. */
  corner?: (typeof corners)[number];
  /** The shortcut that opens the panel, such as `Alt+Shift+E` (the default), or `false` for none. */
  shortcut?: string | false;
}

/** The options of the plugin, checked and with the defaults filled in. */
export interface ResolvedOptions {
  /** Where the indicator starts. */
  corner: (typeof corners)[number];
  /** The shortcut that opens the panel, or `false` for none. */
  shortcut: Shortcut | false;
}

/**
 * Checks the options and fills in the defaults.
 *
 * @param options - What the user passed to the plugin.
 * @returns The options.
 * @throws {Error} When the corner or the shortcut is not one.
 */
export const resolveOptions = (options: DevtoolsPluginOptions = {}): ResolvedOptions => {
  const { corner = 'bottom-left', shortcut = 'Alt+Shift+E' } = options;
  if (!corners.includes(corner)) {
    throw new Error(
      `[ecmact-devtools] invalid corner "${corner}": use one of ${corners.join(', ')}.`,
    );
  }
  if (shortcut === false) return { corner, shortcut };
  const parsed = typeof shortcut === 'string' ? parseShortcut(shortcut) : undefined;
  if (!parsed) {
    throw new Error(
      `[ecmact-devtools] invalid shortcut "${shortcut}": use one or more of Alt, Shift, Ctrl and Meta and then one letter or digit, joined by "+", or false.`,
    );
  }
  return { corner, shortcut: parsed };
};
