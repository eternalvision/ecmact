import type { ViteDevServer } from 'vite';

/**
 * Maps the address of a stack frame to a file, a line and a column and reads the lines around it. Answers no address
 * yet.
 *
 * @param _server - The dev server.
 * @param _url - The address of the request, with the frame in its query.
 * @returns The answer of the host service, or `undefined` when the frame has none.
 */
export const readFrame = async (_server: ViteDevServer, _url: URL): Promise<object | undefined> =>
  undefined;
