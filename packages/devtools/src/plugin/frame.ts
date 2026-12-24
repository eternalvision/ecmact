import { readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, dirname } from 'node:path';
import {
  isFileServingAllowed,
  normalizePath,
  type EnvironmentModuleNode,
  type ViteDevServer,
} from 'vite';
import { originalPosition } from '@dev/plugin/sourceMap';

/** What the host service `frame` answers. */
export interface Frame {
  /** The source file, absolute, with forward slashes. */
  file: string;
  /** The same file from the root of the project. */
  path: string;
  /** The line in the source, from 1. */
  line: number;
  /** The column in it, from 1. */
  column: number;
  /** The number of the first of `lines`. */
  first: number;
  /** Up to five lines of the source around `line`, or none when the dev server does not have them. */
  lines: string[];
}

/** A place of a source, with what the source map holds of its text. */
interface Source {
  /** The file, absolute. */
  file: string;
  /** The line, from 1. */
  line: number;
  /** The column, from 1. */
  column: number;
  /** The text of the file, when the dev server has it. */
  content: string | undefined;
}

/** How many lines of a source are answered before and after the line of the frame. */
const around = 2;

/**
 * Reads a whole number from 1 out of a parameter of the query.
 *
 * @param value - The parameter.
 * @returns The number, or `undefined` when the parameter is not one.
 */
const count = (value: string | null): number | undefined =>
  value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : undefined;

/**
 * Reads the address of a stack frame down to what the dev server knows a module by: the path below `base` and the
 * query. The host of the address plays no part.
 *
 * @param server - The dev server.
 * @param address - The address, as the engine wrote it.
 * @returns The path and the query, or `undefined` when the address is not below `base`.
 */
const moduleAddress = (
  server: ViteDevServer,
  address: string,
): { path: string; search: string } | undefined => {
  try {
    const { pathname, search } = new URL(address, 'http://localhost');
    // Vite holds `base` encoded
    const { base } = server.config;
    if (!pathname.startsWith(base)) return undefined;
    // Vite keys a module by its decoded address, the query included
    return { path: decodeURI(pathname.slice(base.length - 1)), search: decodeURI(search) };
  } catch {
    return undefined;
  }
};

/**
 * Tells whether a module of the graph is one the browser got as code of a file.
 *
 * @param module - The module.
 * @returns Whether it has code and is not an inline script of a page.
 */
const served = (module: EnvironmentModuleNode | undefined): module is EnvironmentModuleNode =>
  module?.type === 'js' &&
  !!module.transformResult &&
  !/[?&]html-proxy\b/.test(module.url) &&
  isAbsolute(String(module.file));

/**
 * Finds the served module of an address: by the address, and without a query also by its file, because WebKit drops
 * the query from the addresses of a stack. Several served modules of one file cannot be told apart, so they give
 * nothing. Nothing is loaded for it.
 *
 * @param server - The dev server.
 * @param address - The path and the query.
 * @returns The module, or `undefined` when the dev server has not served it.
 */
const findModule = async (
  server: ViteDevServer,
  { path, search }: { path: string; search: string },
): Promise<EnvironmentModuleNode | undefined> => {
  const graph = server.environments.client.moduleGraph;
  const module = await graph.getModuleByUrl(`${path}${search}`);
  if (served(module) || search) return served(module) ? module : undefined;
  const file = path.startsWith('/@fs/')
    ? path.slice('/@fs'.length).replace(/^\/(?=[a-z]:)/i, '')
    : join(server.config.root, path);
  const [found, ...others] = [...(graph.getModulesByFile(normalizePath(file)) ?? [])].filter(
    served,
  );
  return others.length ? undefined : found;
};

/**
 * Tells whether `server.fs` of the dev server lets a file be served.
 *
 * @param server - The dev server.
 * @param file - The file, absolute.
 * @returns Whether it does. A `?` or `#` in the path, which Vite's check would cut the path at, is refused.
 */
const allowed = (server: ViteDevServer, file: string): boolean =>
  !/[?#]/.test(file) && isFileServingAllowed(server.config, normalizePath(file));

/** An address with a scheme, such as `webpack://...`, which names no file. A drive of Windows is no scheme. */
const scheme = /^[a-z][\w+.-]+:/i;

/**
 * Takes a module without a source map for its own source. The code Vite serves differs from the file, in the addresses
 * of the imports, so the lines are read from the file, which has passed `server.fs`. A plugin that changed the number
 * of lines without a map leaves no way back.
 *
 * @param file - The file of the module.
 * @param code - The code of the module.
 * @param line - The line in the code, from 1.
 * @param column - The column in it, from 1.
 * @returns The place, or `undefined` when the file does not have the lines of the code.
 */
const unmapped = async (
  file: string,
  code: string,
  line: number,
  column: number,
): Promise<Source | undefined> => {
  const content = await readFile(file, 'utf8');
  const length = content.split('\n').length;
  if (code.split('\n').length !== length || line > length) return undefined;
  return { file, line, column, content };
};

/**
 * Leads a place of the code of a module back to its source.
 *
 * @param module - The served module.
 * @param line - The line in the code, from 1.
 * @param column - The column in it, from 1.
 * @returns The place in the source, or `undefined` when the map does not lead to a file.
 */
const toSource = async (
  { file, transformResult }: EnvironmentModuleNode,
  line: number,
  column: number,
): Promise<Source | undefined> => {
  const { code, map } = transformResult as NonNullable<typeof transformResult>;
  if (!map) return unmapped(file as string, code, line, column);
  // a map with no sources is how a plugin says that it has none
  if (!('sources' in map)) return undefined;
  const position = originalPosition(map.mappings, line - 1, column - 1);
  if (!position) return undefined;
  const source = map.sources[position.source];
  const { sourceRoot = '' } = map as { sourceRoot?: string };
  if (!source || scheme.test(source) || scheme.test(sourceRoot)) return undefined;
  // the source of a module asked with a query carries the query
  const name = decodeURI(source).replace(/\?.*$/, '');
  const content: unknown = map.sourcesContent?.[position.source];
  return {
    file: resolve(dirname(file as string), sourceRoot, name),
    line: position.line + 1,
    column: position.column + 1,
    content: typeof content === 'string' ? content : undefined,
  };
};

/**
 * Maps the address of a stack frame to a file, a line and a column and returns the lines around it. It answers only
 * for a module the dev server has served, in its present version, and only when `server.fs` lets both the module and
 * its source file be served. The lines are those of the
 * source map the dev server holds; only for a module without a map is its own file read.
 *
 * @param server - The dev server.
 * @param url - The address of the request, with `url`, `line` and `column` of the frame in its query.
 * @returns The answer of the host service, or `undefined` when the frame has none.
 */
const mapFrame = async (server: ViteDevServer, url: URL): Promise<object | undefined> => {
  const line = count(url.searchParams.get('line'));
  const column = count(url.searchParams.get('column'));
  const address = url.searchParams.get('url');
  const parsed = address && moduleAddress(server, address);
  if (!line || !column || !parsed) return undefined;
  const module = await findModule(server, parsed);
  if (!module || !allowed(server, module.file as string)) return undefined;
  // after a hot update, a frame of the code from before it would map with the new map
  const stamp = module.lastHMRTimestamp;
  if (stamp && Number(new URLSearchParams(parsed.search).get('t')) !== stamp) return undefined;
  const source = await toSource(module, line, column);
  if (!source || !allowed(server, source.file)) return undefined;
  const text = source.content?.split(/\r?\n/) ?? [];
  const first = Math.max(source.line - around, 1);
  return {
    file: normalizePath(source.file),
    path: normalizePath(relative(server.config.root, source.file)),
    line: source.line,
    column: source.column,
    first,
    lines: source.line > text.length ? [] : text.slice(first - 1, source.line + around),
  } satisfies Frame;
};

/**
 * The host service `frame`: the answer of `mapFrame`, and none for a map or a plugin that makes it throw.
 *
 * @param server - The dev server.
 * @param url - The address of the request.
 * @returns The answer, or `undefined`.
 */
export const readFrame = (server: ViteDevServer, url: URL): Promise<object | undefined> =>
  mapFrame(server, url).catch(() => undefined);
