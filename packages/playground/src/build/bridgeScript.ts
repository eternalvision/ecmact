import { build, type Plugin, type Rolldown } from 'vite';

/** The id of the module that starts the bridge in the page. */
const entry = 'virtual:ecmact-playground-bridge';

/**
 * Makes the plugin that gives the bundle its entry: the call that starts the bridge of `source`.
 *
 * @param source - The path of `src/bridge.ts`.
 * @returns The plugin.
 */
const entryPlugin = (source: string): Plugin => {
  /**
   * Claims the id of the entry.
   *
   * @param id - The imported id.
   * @returns The id of the virtual module, for the entry only.
   */
  const resolveId = (id: string): string | undefined => (id === entry ? `\0${entry}` : undefined);

  /**
   * Writes the text of the entry.
   *
   * @param id - The resolved id.
   * @returns The code, for the entry only.
   */
  const load = (id: string): string | undefined =>
    id === `\0${entry}`
      ? `import { installBridge } from ${JSON.stringify(source)};
installBridge(window, new URLSearchParams(location.search).get('run'));`
      : undefined;

  return { name: 'ecmact-playground-bridge', enforce: 'pre', resolveId, load };
};

/**
 * Bundles the bridge into the minified classic script that `preview.html` carries inline and starts it with the run
 * id of the address of the page.
 *
 * @param source - The path of `src/bridge.ts`.
 * @param target - The browsers the script is written for.
 * @returns The text of the script.
 */
export const bridgeScript = async (source: string, target: string[]): Promise<string> => {
  const result = (await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: 'silent',
    // the aliases of the project, for what the bridge may import later
    resolve: { tsconfigPaths: true },
    plugins: [entryPlugin(source)],
    build: {
      write: false,
      target,
      minify: true,
      modulePreload: false,
      rolldownOptions: { input: entry, output: { format: 'iife' } },
    },
  })) as Rolldown.RolldownOutput;

  return result.output[0].code.trim();
};
