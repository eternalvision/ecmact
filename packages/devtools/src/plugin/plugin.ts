import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { HtmlTagDescriptor, Plugin, ViteDevServer } from 'vite';
import { readFrame } from '@dev/plugin/frame';
import { resolveOptions, type DevtoolsPluginOptions } from '@dev/plugin/options';
import { transformSource } from '@dev/plugin/transform';
import { formatShortcut } from '@dev/shared/shortcut';

/** The one path of the host services, under the `base` of the dev server. */
const services = '__ecmact-devtools/';

/** The scripts of the overlay a tag of the page asks for, in the order of the page. */
const scripts = ['agent.js', 'ui.js'];

/** The fonts of the panel, which it asks for when it first opens (DO11). */
const fonts = ['geist-latin.woff2', 'geist-mono-latin.woff2'];

/**
 * What the dev server hands out: those, the panel the interface loads and its fonts. No other file of the folder is
 * reachable.
 */
const served = [...scripts, 'panel.js', ...fonts];

/**
 * Sends one answer of a host service.
 *
 * @param response - The response of the request.
 * @param status - The status.
 * @param type - The content type.
 * @param body - The body.
 */
const send = (
  response: ServerResponse,
  status: number,
  type: string,
  body: string | Buffer,
): void => {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  response.end(body);
};

/**
 * Answers a request of a host service: a file of the overlay, or `frame`.
 *
 * @param server - The dev server.
 * @param folder - Where the built scripts lie.
 * @param name - What follows the path of the services.
 * @param url - The address of the request.
 * @param response - The response.
 */
const answer = async (
  server: ViteDevServer,
  folder: string,
  name: string,
  url: URL,
  response: ServerResponse,
): Promise<void> => {
  if (served.includes(name)) {
    const type = fonts.includes(name) ? 'font/woff2' : 'text/javascript; charset=utf-8';
    send(response, 200, type, await readFile(join(folder, name)));
    return;
  }
  const frame = name === 'frame' ? await readFrame(server, url) : undefined;
  if (frame) send(response, 200, 'application/json; charset=utf-8', JSON.stringify(frame));
  else send(response, 404, 'text/plain; charset=utf-8', 'Not found');
};

/**
 * The Vite plugin of the dev tools. It acts on the dev server only: `vite build`, `vite preview` and Vitest leave it
 * out, so none of its hooks runs there.
 *
 * @param folder - Where the built scripts of the overlay lie.
 * @param options - The options of the user.
 * @returns The plugin.
 */
export const createPlugin = (folder: string, options?: DevtoolsPluginOptions): Plugin => {
  let base = '/';
  let root = '';
  let cacheDir = '';
  let nonce: string | undefined;
  /** What the tag of the interface says besides its address. */
  let settings: Record<string, string> = {};
  /** Told apart from the start before it: "Hide until restart" lasts as long as the server (PO13). */
  const start = randomUUID();

  return {
    name: 'ecmact-devtools',
    // before the transforms of Vite, so the marks see the source as it is written
    enforce: 'pre',
    /**
     * Only the dev server: not `vite build`, not `vite preview`, not Vitest.
     *
     * @param _config - The config of the user.
     * @param env - What Vite is doing.
     * @returns Whether the plugin takes part.
     */
    apply: (_config, { command, mode, isPreview }) =>
      command === 'serve' && !isPreview && mode !== 'test' && !process.env.VITEST,
    /**
     * Checks the options, so a bad one stops the dev server at its start, and keeps what the tags need.
     *
     * @param config - The resolved config.
     */
    configResolved(config) {
      const { corner, shortcut } = resolveOptions(options);
      settings = {
        'data-ecmact-devtools': '',
        'data-corner': corner,
        ...(shortcut ? { 'data-shortcut': formatShortcut(shortcut) } : {}),
        'data-start': start,
      };
      ({ base, root, cacheDir } = config);
      nonce = config.html?.cspNonce;
    },
    /**
     * Adds the host services. They are registered here and not in the returned callback: after Vite's check of the
     * host, before `base` is cut off.
     *
     * @param server - The dev server.
     */
    configureServer(server) {
      server.middlewares.use(
        /**
         * Answers what lies under the path of the services and passes on the rest.
         *
         * @param request - The request.
         * @param response - The response.
         * @param next - The next middleware of Vite.
         */
        (request, response, next) => {
          const prefix = `${base}${services}`;
          if (!request.url?.startsWith(prefix)) {
            next();
            return;
          }
          const url = new URL(request.url, 'http://localhost');
          const name = url.pathname.slice(prefix.length);
          answer(server, folder, name, url, response).catch(next);
        },
      );
    },
    transformIndexHtml: {
      // `post` with `base` written here: with `pre` Vite adds `base` twice and moves the lines of inline modules
      order: 'post',
      /** @returns The two tags, first in `<head>`: the classic script before every module of the page. */
      handler: (): HtmlTagDescriptor[] =>
        scripts.map((name) => ({
          tag: 'script',
          attrs: {
            // the agent adds the root to the file of a mark before it opens the editor (D240)
            ...(name === 'ui.js' ? { type: 'module', ...settings } : { 'data-root': root }),
            src: `${base}${services}${name}`,
            ...(nonce ? { nonce } : {}),
          },
          injectTo: 'head-prepend',
        })),
    },
    transform: {
      // before every other transform, also of a `pre` plugin listed earlier, so the places are those of the source
      order: 'pre',
      /**
       * Marks a file of the project, before the transforms of Vite.
       *
       * @param code - The source of the file.
       * @param id - The path of the file.
       * @returns The marked file, or `undefined`, also for what Vite keeps in its cache.
       */
      handler: (code, id) =>
        id.startsWith(`${cacheDir}/`) ? undefined : transformSource(code, id, root),
    },
  };
};
