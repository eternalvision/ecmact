import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

/**
 * Reads every declaration file of a build of the library.
 *
 * @param dir - The `dist` folder of the library.
 * @returns The text of each `.d.ts` file under its path from that folder, with forward slashes.
 */
export const readDeclarations = (dir: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.d.ts'))
      .map((file) => [file.split(sep).join('/'), readFileSync(join(dir, file), 'utf8')]),
  );

/**
 * Writes `types.json`: the declarations in the order of their paths, so the same build always gives the same file.
 *
 * @param files - The declaration files by path.
 * @returns The text of the file.
 */
export const typesJson = (files: Record<string, string>): string =>
  JSON.stringify(Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))));

/**
 * Names the runtime by its content (D175), so a long cache never serves an old runtime to a new shell.
 *
 * @param runtime - The text of `index.js`.
 * @param types - The text of `types.json`.
 * @returns The first 12 hex digits of SHA-256 of the two texts in a row.
 */
export const runtimeHash = (runtime: string, types: string): string =>
  createHash('sha256').update(runtime).update(types).digest('hex').slice(0, 12);
