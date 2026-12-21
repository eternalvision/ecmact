import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, sep } from 'node:path';
import { headersOf, parseHeaders, resolveAsset } from '@play/build/headersFile';
import { otherOrigin, playOrigin } from '@play-tests/browser/shell';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
};

/**
 * Starts a server on the port of an origin.
 *
 * @param server - The server.
 * @param origin - The origin it answers at.
 * @returns The function that stops it.
 */
const listen = async (server: Server, origin: string): Promise<() => Promise<void>> => {
  const { hostname, port } = new URL(origin);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(port), hostname, resolve);
  });
  return () =>
    new Promise((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
};

/**
 * Serves a build of the playground at `playOrigin` with its `_headers`, as Workers static assets would (PG6).
 *
 * @param dir - The folder of the build.
 * @returns The function that stops the server.
 */
export const serveAssets = (dir: string): Promise<() => Promise<void>> => {
  const rules = parseHeaders(readFileSync(join(dir, '_headers'), 'utf8'));
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => statSync(join(dir, file)).isFile())
    .map((file) => file.split(sep).join('/'))
    // Cloudflare reads this file and does not serve it.
    .filter((file) => file !== '_headers');

  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', playOrigin).pathname;
    const answer = resolveAsset(path, files);
    const headers = headersOf(rules, path);
    if (answer.status === 307) {
      response.writeHead(307, { ...headers, location: answer.location }).end();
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

  return listen(server, playOrigin);
};

/**
 * Serves "the other site" at `otherOrigin`, from which the pages that try to use the playground come.
 *
 * @returns The function that stops the server.
 */
export const serveOtherSite = (): Promise<() => Promise<void>> =>
  listen(
    createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end('<!doctype html><title>Another site</title>');
    }),
    otherOrigin,
  );
