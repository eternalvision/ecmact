/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { api } from '@site/content/api';
import { docsFor, groups } from '@site/content/docs/index';
import { demos, groups as exampleGroups } from '@site/demos/index';
import type { ReferenceInput } from '@site/llm/reference';

const repository = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const output = join(repository, 'llm');
const dist = join(repository, 'dist');
const site = join(repository, 'packages/site/dist');

/**
 * Lists what npm would put into the package.
 *
 * @returns The paths of the pack list. npm 11 and older answer with an array, npm 12 with an object keyed by name.
 */
export const readPackList = (): string[] => {
  const answer = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: repository,
    encoding: 'utf8',
  });
  const [pack] = Object.values(JSON.parse(answer) as Record<string, { files: { path: string }[] }>);
  return pack!.files.map((file) => file.path);
};

/**
 * Collects what the reference is made from: the content of the site and the facts of the root `package.json`.
 *
 * @returns The input of the generator.
 */
export const referenceInput = (): ReferenceInput => {
  const { version, description } = JSON.parse(
    readFileSync(join(repository, 'package.json'), 'utf8'),
  ) as { version: string; description: string };
  return {
    version,
    description,
    pages: docsFor('en'),
    groups,
    examples: demos,
    exampleGroups,
    areas: api,
  };
};

/**
 * Reads the declaration files of the build.
 *
 * @returns The text of each file by its path inside `dist`.
 */
export const readDeclarations = (): Map<string, string> =>
  new Map(
    readdirSync(dist, { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.d.ts'))
      .map((path) => [relative(dist, join(dist, path)), readFileSync(join(dist, path), 'utf8')]),
  );

/**
 * Reads the committed reference.
 *
 * @param folder - The folder of the reference.
 * @returns The text of each file by its name, without hidden files.
 */
export const readReference = (folder = output): Map<string, string> =>
  new Map(
    (existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : [])
      .filter((entry) => !entry.name.startsWith('.'))
      .map((entry) => [
        entry.name,
        entry.isFile() ? readFileSync(join(folder, entry.name), 'utf8') : '',
      ]),
  );

/**
 * Writes the reference and removes the files of `llm/` that it does not have.
 *
 * @param files - The text of each file by its name.
 * @param folder - The folder of the reference.
 */
export const writeReference = (files: ReadonlyMap<string, string>, folder = output): void => {
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) {
    if (!files.has(name)) rmSync(join(folder, name), { recursive: true });
  }
  for (const [name, text] of files) writeFileSync(join(folder, name), text);
};

/**
 * Reads a file of the built site.
 *
 * @param path - The path inside `packages/site/dist`.
 * @returns The bytes, or `undefined` when the build has no such file.
 */
export const readSite = (path: string): Buffer | undefined =>
  existsSync(join(site, path)) ? readFileSync(join(site, path)) : undefined;

/**
 * Lists the files that the built site holds under `llm/`.
 *
 * @returns Their names.
 */
export const listSiteReference = (): string[] =>
  existsSync(join(site, 'llm')) ? readdirSync(join(site, 'llm')) : [];

/**
 * Reads a file of the repository.
 *
 * @param path - The path from the root of the repository.
 * @returns The bytes.
 */
export const readRepository = (path: string): Buffer => readFileSync(join(repository, path));

/**
 * Imports the script of a Cloudflare Worker.
 *
 * @param name - The folder of the Worker.
 * @returns Its default export.
 */
export const importWorker = async (name: string): Promise<unknown> => {
  const url = pathToFileURL(join(repository, 'workers', name, 'index.js')).href;
  const module = (await import(/* @vite-ignore */ url)) as { default: unknown };
  return module.default;
};

/**
 * Tells the size and the hash of a text as it is written.
 *
 * @param text - The text.
 * @returns The size in bytes and the SHA-256 in hex.
 */
export const describeText = (text: string): { bytes: number; sha256: string } => ({
  bytes: Buffer.byteLength(text),
  sha256: createHash('sha256').update(text).digest('hex'),
});
