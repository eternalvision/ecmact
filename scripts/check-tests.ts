/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { KnownFailure } from '@tests/knownFailures';

const repository = fileURLToPath(new URL('..', import.meta.url));

/** The folder of the browser-only tests, relative to `tests/` of the library (D24). */
const browserDir = 'browser';

/** The folder of `create-ecmact` that tests the files of its template, which have no source in `src`, and its closed list (D118). */
const templateDir = 'template';
const templateTests = ['tokens.test.ts'];

/** The closed list of browser-only test files (B07): a new name needs a decision of the owner. */
const browserOnly = [
  'adopted-sheets.test.ts',
  'commands.test.ts',
  'copies.test.ts',
  'focus.test.ts',
  'forms.test.ts',
  'lifecycle.test.ts',
  'navigation.test.ts',
  'nesting.test.ts',
  'parse-warning.test.ts',
  'trusted-html.test.ts',
  'virtual-list.test.ts',
];

/** The workspace with its own browser project and closed list (D180), and that list (PG5). */
const playgroundDir = join(repository, 'packages', 'playground');
const playgroundBrowser = [
  'access.test.ts',
  'editor.test.ts',
  'examples.test.ts',
  'export.test.ts',
  'isolation.test.ts',
  'run.test.ts',
  'share.test.ts',
  'server.ts',
  'setup.ts',
  'shell.ts',
];

/** The dev tools workspace, with a browser project and a closed list of its own (D233), and that list (PO8). */
const devtoolsDir = join(repository, 'packages', 'devtools');
const devtoolsBrowser = [
  'access.test.ts',
  'components.test.ts',
  'errors.test.ts',
  'failure.test.ts',
  'floor.test.ts',
  'indicator.test.ts',
  'network.test.ts',
  'page.ts',
  'panel.test.ts',
  'plugin.test.ts',
  'router.test.ts',
  'setup.ts',
  'signals.test.ts',
  'store.test.ts',
];

/**
 * Lists all files below a directory, recursively.
 *
 * @param dir - The directory to walk.
 * @returns The paths of the files.
 */
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

/**
 * Lists the files with a given suffix below a directory of a package, relative to that directory.
 * A missing directory counts as empty.
 *
 * @param root - The package root.
 * @param dir - The directory inside it, `src` or `tests`.
 * @param suffix - The file name suffix to keep.
 * @returns The matching paths.
 */
const files = (root: string, dir: string, suffix: string): string[] => {
  const base = join(root, dir);
  return existsSync(base)
    ? walk(base)
        .filter((file) => file.endsWith(suffix))
        .map((file) => relative(base, file))
    : [];
};

const packagesDir = join(repository, 'packages');
const roots = [
  repository,
  ...(existsSync(packagesDir)
    ? readdirSync(packagesDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(packagesDir, entry.name))
    : []),
];

let failed = false;

/**
 * Prints a problem of the tree and marks the check as failed.
 *
 * @param message - The problem, with the path it concerns.
 */
const fail = (message: string): void => {
  console.error(message);
  failed = true;
};

/** Tests mirror src in every package; the browser-only folders and the template folder of `create-ecmact` have no sources. */
let total = 0;
for (const root of roots) {
  const label = relative(repository, root) || '.';
  const expected = new Set(
    files(root, 'src', '.ts').map((file) => file.replace(/\.ts$/, '.test.ts')),
  );
  const actual = new Set(
    files(root, 'tests', '.test.ts').filter(
      (file) =>
        (![repository, playgroundDir, devtoolsDir].includes(root) ||
          !file.startsWith(`${browserDir}/`)) &&
        (root !== join(repository, 'packages', 'create-ecmact') ||
          !templateTests.map((name) => `${templateDir}/${name}`).includes(file)),
    ),
  );
  total += expected.size;

  for (const file of expected) {
    if (!actual.has(file)) fail(`missing test: ${join(label, 'tests', file)}`);
  }
  for (const file of actual) {
    if (!expected.has(file)) fail(`test without a source file: ${join(label, 'tests', file)}`);
  }
}

/** Every file in a browser-only folder is on the closed list of that folder (B07, PG5). */
const testsDir = join(repository, 'tests');
const closedLists = [
  { root: repository, list: browserOnly },
  { root: playgroundDir, list: playgroundBrowser },
  { root: devtoolsDir, list: devtoolsBrowser },
].map(({ root, list }) => {
  const found = files(root, join('tests', browserDir), '');
  for (const file of found) {
    if (!list.includes(file)) {
      const path = join(relative(repository, root), 'tests', browserDir, file);
      fail(`browser-only test not on the closed list: ${path}`);
    }
  }
  return `${found.length} of ${list.length}`;
});

/** Every registry entry is used by exactly one test of its file, and every use has an entry (K03). */
const registryFile = join(testsDir, 'knownFailures.ts');
const { knownFailures } = (await import(pathToFileURL(registryFile).href)) as {
  knownFailures: KnownFailure[];
};
const uses = new Map<number, string[]>();
/** A file of the registry and of its uses: of the library relative to `tests/`, of the playground to the repository. */
const testFiles = [
  ...files(repository, 'tests', '.ts').map((file) => join(testsDir, file)),
  ...[playgroundDir, devtoolsDir].flatMap((dir) =>
    files(dir, 'tests', '.ts').map((file) => join(dir, 'tests', file)),
  ),
];
/**
 * Names a test file the way the registry does.
 *
 * @param path - The full path of the file.
 * @returns The name.
 */
const registryName = (path: string): string =>
  relative(path.startsWith(`${testsDir}/`) ? testsDir : repository, path);
for (const path of testFiles) {
  if (path === registryFile) continue;
  const source = readFileSync(path, 'utf8');
  for (const match of source.matchAll(/\bknownFailure\(\s*(\d+)\s*\)/g)) {
    const issue = Number(match[1]);
    uses.set(issue, [...(uses.get(issue) ?? []), registryName(path)]);
  }
}

const entries = new Map<number, KnownFailure>();
for (const entry of knownFailures) {
  if (entries.has(entry.issue)) {
    fail(`known failure #${entry.issue} is listed twice in tests/knownFailures.ts`);
    continue;
  }
  entries.set(entry.issue, entry);
  const found = uses.get(entry.issue) ?? [];
  const path = join(entry.file.startsWith('packages/') ? repository : testsDir, entry.file);
  if (found.length === 0) {
    fail(`known failure #${entry.issue} is not used by any test (${entry.file})`);
  } else if (found.length > 1) {
    fail(`known failure #${entry.issue} is used by ${found.length} tests: ${found.join(', ')}`);
  } else if (found[0] !== entry.file) {
    fail(`known failure #${entry.issue} is listed for ${entry.file} but used in ${found[0]}`);
  } else if (!readFileSync(path, 'utf8').includes(entry.test)) {
    fail(`known failure #${entry.issue}: no test "${entry.test}" in ${entry.file}`);
  }
}
for (const [issue, found] of uses) {
  if (!entries.has(issue)) {
    fail(`knownFailure(${issue}) has no entry in tests/knownFailures.ts: ${found.join(', ')}`);
  }
}

if (failed) process.exit(1);

console.log(`tests mirror src: ${total} files in ${roots.length} packages`);
console.log(
  `browser-only files: ${closedLists.join(', ')}, known failures: ${knownFailures.length}`,
);
