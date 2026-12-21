import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveAssets, serveOtherSite } from '@play-tests/browser/server';
import { playOrigin } from '@play-tests/browser/shell';

const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const workspace = fileURLToPath(new URL('../../', import.meta.url));
const output = '.test-dist';

/**
 * Builds with npm in a folder, the way a release builds.
 *
 * @param cwd - The package to build.
 * @param args - More arguments of the build.
 * @param env - More variables of the environment.
 */
const build = (cwd: string, args: string[] = [], env: Record<string, string> = {}): void => {
  execFileSync('npm', ['run', 'build', ...args], {
    cwd,
    stdio: ['ignore', 'ignore', 'inherit'],
    // Vitest sets NODE_ENV to "test", which would make Vite build for development.
    env: { ...process.env, NODE_ENV: 'production', ...env },
  });
};

/**
 * Builds the library and the playground for the local origin and serves them (PG4).
 *
 * @returns The function that stops the servers.
 */
export const setup = async (): Promise<() => Promise<void>> => {
  build(repository);
  build(workspace, ['--', '--outDir', output], { PLAY_ORIGIN: playOrigin });

  const stops = await Promise.all([serveAssets(`${workspace}${output}`), serveOtherSite()]);

  return async () => {
    await Promise.all(stops.map((stop) => stop()));
  };
};
