/// <reference types="node" />
import { execFileSync, spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { createServer as createTcpServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';

// Imports only packages and Node: `scripts/check-build.mjs` runs this file with Node, which knows no alias.

const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const workspace = fileURLToPath(new URL('../../', import.meta.url));

/** Where the runs keep their folders, one per run (#412). */
const runs = join(workspace, '.test-fixture');

declare module 'vitest' {
  export interface ProvidedContext {
    /** The engine of this run, `ENGINE` of the script. */
    engine: string | undefined;
    /** The copy of the fixtures of this run. */
    fixture: string;
    /** The origin of the dev server of the fixture. */
    app: string;
    /** The origin of the server that frames the fixture. */
    other: string;
  }
}

/** What Vitest puts into the environment, which would turn the plugin off and change the builds. */
const setByVitest = /^(VITEST.*|NODE_ENV|TEST|MODE|DEV|PROD)$/;

/**
 * The environment of a child process: the one of this process as a developer's shell would have it.
 *
 * @param extra - Variables to add.
 * @returns The environment.
 */
export const environment = (extra: Record<string, string> = {}): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !setByVitest.test(name))),
  NO_COLOR: '1',
  FORCE_COLOR: '0',
  ...extra,
});

/**
 * Finds a program of an installed package.
 *
 * @param name - The package, or the alias it is installed under.
 * @param file - The program inside it.
 * @returns The full path.
 */
export const program = (name: string, file: string): string =>
  join(dirname(createRequire(import.meta.url).resolve(`${name}/package.json`)), file);

/**
 * Runs a command and shows only what went wrong.
 *
 * @param command - The program.
 * @param args - Its arguments.
 * @param cwd - Where.
 * @param env - Variables to add.
 * @returns What it printed.
 */
const run = (
  command: string,
  args: string[],
  cwd: string,
  env: Record<string, string> = {},
): string =>
  execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    env: environment({ NODE_ENV: 'production', ...env }),
  });

/** The part of a manifest the preparation reads and writes. */
interface Manifest {
  /** The scripts. */
  scripts?: Record<string, string>;
  /** The export map. */
  exports: Record<string, Record<string, unknown>>;
}

/**
 * Reads the manifest of a folder.
 *
 * @param folder - The folder of a package.
 * @returns The manifest.
 */
const manifest = (folder: string): Manifest =>
  JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as Manifest;

/**
 * Writes the sources of the source maps of a folder as a build into the root does: the path from the staging folder
 * would lead the installed package out of `node_modules`.
 *
 * @param folder - The folder of a build.
 */
const restoreSources = (folder: string): void => {
  for (const file of readdirSync(folder)) {
    if (!file.endsWith('.map')) continue;
    const path = join(folder, file);
    const map = JSON.parse(readFileSync(path, 'utf8')) as { sources: string[] };
    map.sources = map.sources.map((source) => source.replace(/^(\.\.\/)+(?=src\/)/, '../'));
    writeFileSync(path, JSON.stringify(map));
  }
};

/**
 * Builds a library, packs it and unpacks the tarball, so the app and its component library get one installed copy.
 * The builds go into a folder of their own, so the `dist` of the root is neither read nor written (#412).
 * A root with `build:dev` and no `development` condition keeps its development files out of the package: they are
 * copied in as `dist/dev/` and the condition is written into the unpacked manifest.
 *
 * @param root - The folder of the library.
 * @param target - The folder to unpack into.
 */
export const installLibrary = (root: string, target: string): void => {
  const scripts = manifest(root).scripts ?? {};
  // inside the folder of the run, or of the temporary case of a test
  const staging = `${target}.build`;
  const packed = mkdtempSync(join(tmpdir(), 'ecmact-devtools-pack-'));
  try {
    mkdirSync(staging, { recursive: true });
    // what the tarball takes beside the build
    for (const name of ['package.json', 'README.md', 'LICENSE', 'llm']) {
      if (existsSync(join(root, name))) {
        cpSync(join(root, name), join(staging, name), { recursive: true });
      }
    }
    run('npm', ['run', 'build'], root, { ECMACT_OUT: staging });
    if (scripts['build:dev']) run('npm', ['run', 'build:dev'], root, { ECMACT_OUT: staging });
    run('npm', ['pack', '--loglevel=warn', '--pack-destination', packed], staging);
    mkdirSync(target, { recursive: true });
    const [tarball] = readdirSync(packed);
    run('tar', ['-xzf', join(packed, tarball ?? ''), '--strip-components=1'], target);
    restoreSources(join(target, 'dist'));

    const unpacked = manifest(target);
    const entry = unpacked.exports['.'] ?? {};
    if (!scripts['build:dev'] || 'development' in entry) return;
    cpSync(join(staging, '.dev-dist'), join(target, 'dist', 'dev'), { recursive: true });
    restoreSources(join(target, 'dist', 'dev'));
    const { types, ...rest } = entry;
    // before `import` and `require`, or they would win
    unpacked.exports['.'] = {
      types,
      development: { import: './dist/dev/index.js', require: './dist/dev/index.cjs' },
      ...rest,
    };
    writeFileSync(join(target, 'package.json'), `${JSON.stringify(unpacked, null, 2)}\n`);
  } finally {
    rmSync(packed, { recursive: true, force: true });
    rmSync(staging, { recursive: true, force: true });
  }
};

/**
 * Builds the tools into the `node_modules` of a fixture, where the config of the app finds them before the workspace.
 *
 * @param target - The folder of the installed package.
 */
const installTools = (target: string): void => {
  mkdirSync(target, { recursive: true });
  cpSync(join(workspace, 'package.json'), join(target, 'package.json'));
  run('npm', ['run', 'build'], workspace, { ECMACT_OUT: target });
  if (!existsSync(join(target, 'dist', 'ui.js'))) throw new Error('the tools were not built');
};

/** The folders of one run. */
export interface Run {
  /** The copy of the fixtures. */
  fixture: string;
  /** Removes all the run has written. */
  remove: () => void;
}

/**
 * Copies the fixtures into a folder of this run, builds the tools and installs the library of this commit there. A
 * clone without any build is enough, and runs of one checkout at the same time share nothing they write (#412).
 *
 * @returns The folders, which are also removed when the process exits.
 */
export const prepareFixture = (): Run => {
  mkdirSync(runs, { recursive: true });
  const folder = mkdtempSync(join(runs, 'run-'));
  const remove = (): void => rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
  // a run that ends early by an exit leaves no folder behind; no run sweeps the folder of another
  process.once('exit', remove);

  const fixture = join(folder, 'app');
  cpSync(join(workspace, 'fixtures'), fixture, { recursive: true });
  cpSync(join(fixture, 'library'), join(fixture, 'node_modules', 'fixture-library'), {
    recursive: true,
  });
  installLibrary(repository, join(fixture, 'node_modules', 'ecmact'));
  installTools(join(fixture, 'node_modules', 'ecmact-devtools'));
  return { fixture, remove };
};

/** A server the tests started. */
export interface Served {
  /** Its origin. */
  origin: string;
  /** Stops it. */
  stop: () => Promise<void>;
}

/**
 * Asks the system for a port nobody listens on, so runs of other sessions never collide.
 *
 * @returns The port.
 */
const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createTcpServer();
    probe.listen(0, 'localhost', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

/**
 * Serves the fixture with Vite in a process of its own: inside Vitest the plugin would leave itself out.
 *
 * @param folder - The copy of the fixtures.
 * @param command - `dev` or `preview`.
 * @param options - The program of another Vite version, more arguments and variables.
 * @returns The server.
 * @throws When the server ends or does not answer within a minute.
 */
export const serveFixture = async (
  folder: string,
  command: 'dev' | 'preview',
  {
    vite = program('vite', 'bin/vite.js'),
    args = [],
    env = {},
  }: { vite?: string; args?: string[]; env?: Record<string, string> } = {},
): Promise<Served> => {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [vite, command, '--port', String(port), '--strictPort', ...args],
    { cwd: folder, env: environment(env), stdio: ['ignore', 'pipe', 'pipe'] },
  );
  // a run that ends early, by a failed check or a signal, leaves no server behind
  const kill = (): boolean => child.kill();
  // before the removal of the folder of the run, which the server writes into
  process.prependOnceListener('exit', kill);
  let output = '';
  child.stdout.on('data', (data: Buffer) => (output += data.toString()));
  child.stderr.on('data', (data: Buffer) => (output += data.toString()));
  const ended = new Promise<void>((resolve) => child.once('exit', () => resolve()));
  const stop = async (): Promise<void> => {
    process.off('exit', kill);
    kill();
    await ended;
  };

  const origin = `http://localhost:${port}`;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && child.exitCode === null) {
    try {
      if ((await fetch(origin)).ok) return { origin, stop };
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await stop();
  throw new Error(`vite ${command} did not start:\n${output}`);
};

/**
 * Serves the page of another origin, which frames the fixture.
 *
 * @param folder - The copy of the fixtures.
 * @param app - The origin of the fixture.
 * @returns The server.
 */
const serveOtherOrigin = async (folder: string, app: string): Promise<Served> => {
  const page = readFileSync(join(folder, 'other', 'frame.html'), 'utf8').replace('{{app}}', app);
  const server: Server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(page);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    stop: () => new Promise((resolve) => server.close(() => resolve())),
  };
};

/**
 * Prepares the fixture and serves it for the whole run of one engine.
 *
 * @param project - The browser project.
 * @returns The function that stops the servers.
 */
export const setup = async (project: TestProject): Promise<() => Promise<void>> => {
  const { fixture, remove } = prepareFixture();
  const app = await serveFixture(fixture, 'dev');
  const other = await serveOtherOrigin(fixture, app.origin);
  project.provide('fixture', fixture);
  project.provide('app', app.origin);
  project.provide('other', other.origin);

  return async () => {
    await Promise.all([other.stop(), app.stop()]);
    remove();
  };
};
