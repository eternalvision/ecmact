import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

/** The budgets of PG15, in bytes of gzip at level 9: the measured numbers of US0.1 and US4.1 plus 10%. */
const budgets = {
  shell: 38_400,
  firstLoad: 1_330_000,
  editorWorker: 110_000,
  typescriptWorker: 1_640_000,
};

const workspace = fileURLToPath(new URL('..', import.meta.url));
// the newest of the two builds: `.test-dist` of the browser tests may be older than `dist`, or the other way
const folder = ['dist', '.test-dist']
  .filter((name) => existsSync(join(workspace, name, 'index.html')))
  .sort(
    (a, b) =>
      statSync(join(workspace, b, 'index.html')).mtimeMs -
      statSync(join(workspace, a, 'index.html')).mtimeMs,
  )[0];
if (!folder && process.argv.includes('--if-built')) {
  console.log('size: no build of the playground here, the budgets are not checked');
  process.exit(0);
}
if (!folder) {
  console.error('no build to measure: run `npm run build --workspace packages/playground` first');
  process.exit(1);
}
const root = join(workspace, folder);

/**
 * Lists the files below a folder.
 *
 * @param {string} directory - The folder.
 * @returns {string[]} The paths relative to the build.
 */
const files = (directory = root) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(directory, entry.name))
      : [join(directory, entry.name).slice(root.length + 1)],
  );

/**
 * Gzips a text at level 9.
 *
 * @param {Uint8Array | string} data - The bytes.
 * @returns {number} The size.
 */
const gzip = (data) => gzipSync(data, { level: 9 }).length;

const sized = files().map((file) => ({ file, size: gzip(readFileSync(join(root, file))) }));
/**
 * Adds up the sizes of a group.
 *
 * @param {{ size: number }[]} list - The group.
 * @returns {number} The total.
 */
const sum = (list) => list.reduce((total, item) => total + item.size, 0);
const editorWorker = sized.filter(({ file }) => /^assets\/editor\.worker-/.test(file));
const typescriptWorker = sized.filter(({ file }) => /^assets\/ts\.worker-/.test(file));
const runtime = sized.filter(({ file }) => /^runtime\/[^/]+\/index\.js$/.test(file));
const firstLoad = sized.filter(
  ({ file }) =>
    file === 'index.html' ||
    (file.startsWith('assets/') && !/^assets\/(editor|ts)\.worker-/.test(file)) ||
    /^runtime\/[^/]+\/types\.json$/.test(file),
);

// The shell without Monaco and the SDK: the same build with both left out of the entry chunk.
const result = await build({
  root: workspace,
  logLevel: 'silent',
  build: {
    write: false,
    rolldownOptions: { external: [/^monaco-editor/, /^@stackblitz\/sdk/] },
  },
});
const output = (Array.isArray(result) ? result[0] : result).output;
const shell = output.filter(
  (item) => item.type === 'chunk' && item.isEntry && item.name === 'index',
);
const shellSize = sum(shell.map((item) => ({ size: gzip(item.code) })));

const rows = [
  ['shell without Monaco', shellSize, budgets.shell],
  ['first load, main thread (without the two workers)', sum(firstLoad), budgets.firstLoad],
  ['editor worker', sum(editorWorker), budgets.editorWorker],
  ['TypeScript worker', sum(typescriptWorker), budgets.typescriptWorker],
  ['runtime (loaded by a run)', sum(runtime), undefined],
];
let breached = false;
// a renamed chunk would leave a group empty and its budget would pass at 0
for (const [name, size] of rows.slice(0, 4)) {
  if (size === 0) {
    console.error(`size: nothing matched for "${name}"`);
    breached = true;
  }
}
console.log(`gzip level 9 of ${folder}/ in ${workspace}`);
for (const [name, size, budget] of rows) {
  const over = budget !== undefined && size > budget;
  breached ||= over;
  const limit = budget === undefined ? '' : `  budget ${budget}${over ? '  OVER' : ''}`;
  console.log(`${String(size).padStart(9)}  ${name}${limit}`);
}
if (breached) {
  console.error('a budget of PG15 is breached: take it to the owner with options');
  process.exit(1);
}
