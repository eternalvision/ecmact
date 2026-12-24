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

/** The copy of the fixtures the tests and the build check work in. */
export const fixture = join(workspace, '.test-fixture');

declare module 'vitest' {
  export interface ProvidedContext {
    /** The engine of this run, `ENGINE` of the script. */
    engine: string | undefined;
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
 * @returns What it printed.
 */
const run = (command: string, args: string[], cwd: string): string =>
  execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    env: environment({ NODE_ENV: 'production' }),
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
 * Builds a library, packs it and unpacks the tarball, so the app and its component library get one installed copy.
 * A root with `build:dev` and no `development` condition keeps its development files out of the package: they are
 * copied in as `dist/dev/` and the condition is written into the unpacked manifest.
 *
 * @param root - The folder of the library.
 * @param target - The folder to unpack into.
 */
export const installLibrary = (root: string, target: string): void => {
  const scripts = manifest(root).scripts ?? {};
  run('npm', ['run', 'build'], root);
  if (scripts['build:dev']) run('npm', ['run', 'build:dev'], root);

  const packed = mkdtempSync(join(tmpdir(), 'ecmact-devtools-pack-'));
  try {
    run('npm', ['pack', '--loglevel=warn', '--pack-destination', packed], root);
    mkdirSync(target, { recursive: true });
    const [tarball] = readdirSync(packed);
    run('tar', ['-xzf', join(packed, tarball ?? ''), '--strip-components=1'], target);
  } finally {
    rmSync(packed, { recursive: true, force: true });
  }

  const unpacked = manifest(target);
  const entry = unpacked.exports['.'] ?? {};
  if (!scripts['build:dev'] || 'development' in entry) return;
  cpSync(join(root, '.dev-dist'), join(target, 'dist', 'dev'), { recursive: true });
  const { types, ...rest } = entry;
  // before `import` and `require`, or they would win
  unpacked.exports['.'] = {
    types,
    development: { import: './dist/dev/index.js', require: './dist/dev/index.cjs' },
    ...rest,
  };
  writeFileSync(join(target, 'package.json'), `${JSON.stringify(unpacked, null, 2)}\n`);
};

/**
 * Copies the fixtures into a fresh folder, builds the tools and installs the library of this commit there. A clone
 * without any build is enough.
 */
export const prepareFixture = (): void => {
  rmSync(fixture, { recursive: true, force: true });
  cpSync(join(workspace, 'fixtures'), fixture, { recursive: true });
  cpSync(join(fixture, 'library'), join(fixture, 'node_modules', 'fixture-library'), {
    recursive: true,
  });
  installLibrary(repository, join(fixture, 'node_modules', 'ecmact'));
  run('npm', ['run', 'build'], workspace);
  if (!existsSync(join(workspace, 'dist', 'ui.js'))) throw new Error('the tools were not built');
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
 * @param command - `dev` or `preview`.
 * @param options - The program of another Vite version, more arguments and variables.
 * @returns The server.
 * @throws When the server ends or does not answer within a minute.
 */
export const serveFixture = async (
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
    { cwd: fixture, env: environment(env), stdio: ['ignore', 'pipe', 'pipe'] },
  );
  // a run that ends early, by a failed check or a signal, leaves no server behind
  const kill = (): boolean => child.kill();
  process.once('exit', kill);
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
 * @param app - The origin of the fixture.
 * @returns The server.
 */
const serveOtherOrigin = async (app: string): Promise<Served> => {
  const page = readFileSync(join(fixture, 'other', 'frame.html'), 'utf8').replace('{{app}}', app);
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
  prepareFixture();
  const app = await serveFixture('dev');
  const other = await serveOtherOrigin(app.origin);
  project.provide('app', app.origin);
  project.provide('other', other.origin);

  return async () => {
    await Promise.all([other.stop(), app.stop()]);
  };
};
