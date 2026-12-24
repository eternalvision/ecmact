import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/*
 * Prints the four numbers of N04 from the build of the tools. The budgets are not fixed yet: the closing of release 1
 * turns them into a failing check.
 */

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

/**
 * Gzips a built file at level 9.
 *
 * @param {string} name - The file of the build.
 * @returns {number | undefined} The size, or `undefined` when no story has built the part yet.
 */
const gzip = (name) => {
  const file = join(dist, name);
  return existsSync(file) ? gzipSync(readFileSync(file), { level: 9 }).length : undefined;
};

/**
 * Adds up the bytes of the fonts of the build.
 *
 * @returns {number | undefined} The size, or `undefined` when the build holds no font.
 */
const fonts = () => {
  const files = existsSync(dist)
    ? readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) =>
        file.endsWith('.woff2'),
      )
    : [];
  if (files.length === 0) return undefined;
  return files.reduce((total, file) => total + statSync(join(dist, file)).size, 0);
};

const rows = [
  ['classic script (the agent), gzip', gzip('agent.js')],
  ['indicator with its copy of ECMact, gzip', gzip('ui.js')],
  ['panel, gzip', gzip('panel.js')],
  ['fonts', fonts()],
];

if (rows[0][1] === undefined || rows[1][1] === undefined) {
  console.error('no build to measure: run `npm run build --workspace packages/devtools` first');
  process.exit(1);
}
console.log('the sizes of ecmact-devtools, gzip at level 9, in bytes');
for (const [name, size] of rows) {
  console.log(
    `${String(size ?? '-').padStart(9)}  ${name}${size === undefined ? ' (not built yet)' : ''}`,
  );
}
