import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { DevtoolsPluginOptions } from '@dev/plugin/options';
import { createPlugin } from '@dev/plugin/plugin';

export type { DevtoolsPluginOptions };

/**
 * The dev tools of ECMact for Vite: `plugins: [devtools()]` is the whole setup.
 *
 * @param options - Where the indicator starts and which shortcut opens the panel.
 * @returns The plugin, which acts on the dev server only.
 */
export const devtools = (options?: DevtoolsPluginOptions): Plugin =>
  createPlugin(dirname(fileURLToPath(import.meta.url)), options);
