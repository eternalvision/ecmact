/// <reference types="node" />
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

/** The name of the global property of the hook. Production holds it nowhere (AC-04). */
const marker = '__ECMACT_DEVTOOLS__';

const repository = fileURLToPath(new URL('..', import.meta.url));

/**
 * Names the one file of a library build.
 *
 * @returns The file name.
 */
const outputName = (): string => 'index.js';

/** The two files of the library that run in production. */
const production = ['dist/index.js', 'dist/index.cjs'];

/** The root Vite by its path: `node_modules/.bin/vite` may link the floor Vite of the dev tools (#428). */
const vite = join(repository, 'node_modules/vite/bin/vite.js');

let failed = false;

/**
 * Prints a problem and marks the check as failed.
 *
 * @param message - The problem.
 */
const fail = (message: string): void => {
  console.error(message);
  failed = true;
};

/**
 * Reads a file that a build should have written.
 *
 * @param path - The path, relative to the repository.
 * @returns The text, or an empty string when the file is missing, which fails the check.
 */
const read = (path: string): string => {
  const full = join(repository, path);
  if (existsSync(full)) return readFileSync(full, 'utf8');
  fail(`missing ${path}: run "npm run build:all" and "npm run build:dev" first`);
  return '';
};

/**
 * Builds `src/index.ts` with no setting, as any other build that compiles the source does (DO19).
 *
 * @returns The code of the bundle.
 */
const buildWithNoSetting = async (): Promise<string> => {
  const outDir = mkdtempSync(join(tmpdir(), 'ecmact-hook-'));
  try {
    await build({
      configFile: false,
      logLevel: 'error',
      root: repository,
      publicDir: false,
      resolve: {
        alias: [
          { find: /^@em\/(.*)$/, replacement: join(repository, 'src/$1') },
          { find: /^@em$/, replacement: join(repository, 'src/index.ts') },
        ],
      },
      build: {
        outDir,
        lib: { entry: 'src/index.ts', formats: ['es'], fileName: outputName },
      },
    });
    return readFileSync(join(outDir, 'index.js'), 'utf8');
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
};

/**
 * Runs a command and gives back what it prints.
 *
 * @param cwd - Where to run it.
 * @param command - The program.
 * @param args - Its arguments.
 * @returns The standard output.
 */
const run = (cwd: string, command: string, ...args: string[]): string =>
  execFileSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 26 });

/** The two files of the development build. */
const developmentFiles = ['.dev-dist/index.js', '.dev-dist/index.cjs'];

/** AC-04: the production files hold no hook; only the hook module of the source may name the global. */
const widgets = 'packages/site/dist';
const bundle = existsSync(join(repository, widgets))
  ? (readdirSync(join(repository, widgets), { recursive: true }) as string[])
      .filter((file) => file.endsWith('ecmact-widgets.js'))
      .map((file) => join(widgets, file))
  : [];
if (bundle.length === 0) fail(`missing the embed bundle ecmact-widgets.js below ${widgets}`);
for (const path of [...production, ...bundle]) {
  if (read(path).includes(marker)) fail(`${path} holds ${marker}`);
}
if ((await buildWithNoSetting()).includes(marker)) {
  fail(`a build of src/index.ts with no setting holds ${marker}`);
}
const named = (readdirSync(join(repository, 'src'), { recursive: true }) as string[]).filter(
  (file) => file.endsWith('.ts') && read(`src/${file}`).includes(marker),
);
for (const file of named) {
  if (file !== 'devtools/hook.ts') fail(`src/${file} names ${marker}; only devtools/hook.ts may`);
}
if (!named.includes('devtools/hook.ts')) fail(`src/devtools/hook.ts does not name ${marker}`);
for (const path of developmentFiles) {
  if (!read(path).includes(marker)) fail(`${path} does not hold ${marker}`);
}

/** The fields of `package.json` other than the version that a development file must not carry (PC-02). */
const manifest = JSON.parse(read('package.json')) as {
  version: string;
  description: string;
  repository: { url: string };
};
for (const path of developmentFiles) {
  const text = read(path);
  for (const field of [manifest.description, manifest.repository.url, 'devDependencies']) {
    if (text.includes(field)) fail(`${path} holds more of package.json than the version`);
  }
}

/** Attaches to a development file as a tool does, or with `broken` as one that fails, and makes a signal to tell of. */
const attachScript = `
  const [file, mode] = process.argv.slice(1);
  const seen = [];
  globalThis.__ECMACT_DEVTOOLS__ = {
    protocol: 1,
    attach: (copy) => {
      if (mode === 'broken') throw new Error('broken tool');
      seen.push(copy.version);
      return { signal: () => seen.push('signal'), change: () => seen.push('change') };
    },
  };
  const library = file.endsWith('.cjs')
    ? (await import('node:module')).createRequire(file)(file)
    : await import((await import('node:url')).pathToFileURL(file).href);
  library.signal(0).value = 1;
  console.log(seen.join(' '));
`;

/**
 * Loads a development file in a process of its own, with a tool on the global.
 *
 * @param path - The file, relative to the repository.
 * @param mode - `working` for a tool that records, `broken` for one whose `attach` throws.
 * @returns The exit status and what the process printed.
 */
const attach = (path: string, mode: 'working' | 'broken') =>
  spawnSync(
    process.execPath,
    ['--input-type=module', '--eval', attachScript, join(repository, path), mode],
    { cwd: repository, encoding: 'utf8' },
  );

/** PC-01, PC-02: each development file attaches and names the version; a failed attach is said once and stops nothing. */
for (const path of developmentFiles.filter((file) => existsSync(join(repository, file)))) {
  const working = attach(path, 'working');
  const expected = `${manifest.version} signal change`;
  if (working.stdout.trim() !== expected) {
    fail(`${path} told a tool "${working.stdout.trim()}", not "${expected}"\n${working.stderr}`);
  }
  const broken = attach(path, 'broken');
  const warnings = broken.stderr.split('\n').filter((line) => line.includes('"attach"'));
  if (broken.status !== 0 || broken.stdout.trim() !== '' || warnings.length !== 1) {
    fail(`${path} did not survive a tool whose attach throws\n${broken.stderr}`);
  }
}

/**
 * AC-05: the two production files and every size row equal those of `ref`, which is built outside the repository from
 * `git archive`, with the installed packages linked in.
 *
 * @param ref - The commit to compare with, usually the merge base.
 */
const compare = (ref: string): void => {
  const work = mkdtempSync(join(tmpdir(), 'ecmact-base-'));
  try {
    execFileSync('sh', ['-c', `git archive "$1" | tar -x -C "$2"`, 'sh', ref, work], {
      cwd: repository,
    });
    symlinkSync(join(repository, 'node_modules'), join(work, 'node_modules'));
    run(work, process.execPath, vite, 'build', '--logLevel', 'error');
    // The tree as it is now is built too, so a stale `dist` cannot pass for the base.
    const current = join(work, 'current');
    run(repository, process.execPath, vite, 'build', '--logLevel', 'error', '--outDir', current);
    for (const path of production) {
      const equal = readFileSync(join(current, path.replace('dist/', ''))).equals(
        readFileSync(join(work, path)),
      );
      console.log(`${path}: ${equal ? 'identical to' : 'DIFFERS from'} ${ref}`);
      if (!equal) failed = true;
    }
    const before = run(work, process.execPath, 'scripts/size.mjs');
    const after = run(repository, process.execPath, 'scripts/size.mjs');
    console.log(after);
    if (before !== after) fail(`the size rows differ from ${ref}:\n${before}`);
    else console.log(`size: every row equals ${ref}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

const flag = process.argv.indexOf('--base');
if (flag !== -1) {
  const ref = process.argv[flag + 1];
  if (ref) compare(ref);
  else fail('--base needs a ref');
}

if (failed) process.exit(1);
console.log('the production files hold no hook');
