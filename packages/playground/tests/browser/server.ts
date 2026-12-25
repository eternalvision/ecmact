import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, sep } from 'node:path';
import { headersOf, parseHeaders, resolveAsset } from '@play/build/headersFile';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
};

/** A server of the tests that listens and does not answer yet. */
export interface Listening {
  /** The server. */
  server: Server;
  /** Its origin. */
  origin: string;
  /** Stops it. */
  stop: () => Promise<void>;
}

/**
 * Starts a server on a port the system picks, so runs of other sessions never collide. The server holds the port
 * from here on, and the build can name the origin before there is anything to serve.
 *
 * @param hostname - The host of its origin.
 * @returns The server.
 */
export const listen = async (hostname: string): Promise<Listening> => {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, hostname, resolve);
  });
  const { port } = server.address() as AddressInfo;
  return {
    server,
    origin: `http://${hostname}:${port}`,
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
};

/**
 * Serves a build of the playground with its `_headers`, as Workers static assets would (PG6).
 *
 * @param playground - The server, at the origin the build was made for.
 * @param dir - The folder of the build.
 */
export const serveAssets = ({ server, origin }: Listening, dir: string): void => {
  const rules = parseHeaders(readFileSync(join(dir, '_headers'), 'utf8'));
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => statSync(join(dir, file)).isFile())
    .map((file) => file.split(sep).join('/'))
    // Cloudflare reads this file and does not serve it.
    .filter((file) => file !== '_headers');

  server.on('request', (request, response) => {
    const { pathname: path, search } = new URL(request.url ?? '/', origin);
    const answer = resolveAsset(path, files);
    const headers = headersOf(rules, path);
    if (answer.status === 307) {
      // Cloudflare keeps the query on its redirect.
      response.writeHead(307, { ...headers, location: `${answer.location}${search}` }).end();
      return;
    }
    if (answer.status === 404) {
      response.writeHead(404, headers).end();
      return;
    }
    response.writeHead(200, {
      'content-type': types[extname(answer.file)] ?? 'application/octet-stream',
      'cache-control': 'public, max-age=0, must-revalidate',
      ...headers,
    });
    response.end(readFileSync(join(dir, answer.file)));
  });
};

/**
 * A page of another site that frames the preview and posts a run to it until the test reads what came back. The
 * run would post a marker, so a marker in `received` means that the preview ran the code of a stranger (H03).
 *
 * @param playOrigin - The origin of the playground.
 * @returns The page.
 */
const framing = (playOrigin: string): string => `<!doctype html>
<title>Another site</title>
<iframe src="${playOrigin}/preview?run=1"></iframe>
<script>
  const received = [];
  addEventListener('message', (event) => received.push(event.data));
  const js = "parent.postMessage('marker', '*')";
  setInterval(() => frames[0].postMessage({ type: 'run', run: '1', js }, '*'), 100);
</script>`;

/**
 * Serves "the other site", from which the pages that try to use the playground come: `/frame` frames the preview,
 * every other path is an empty page.
 *
 * @param other - The server.
 * @param playOrigin - The origin of the playground.
 */
export const serveOtherSite = ({ server }: Listening, playOrigin: string): void => {
  server.on('request', (request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(
      request.url === '/frame' ? framing(playOrigin) : '<!doctype html><title>Another site</title>',
    );
  });
};
