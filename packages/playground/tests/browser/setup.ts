import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import { listen, serveAssets, serveOtherSite } from '@play-tests/browser/server';

const repository = fileURLToPath(new URL('../../../../', import.meta.url));
const workspace = fileURLToPath(new URL('../../', import.meta.url));

declare module 'vitest' {
  export interface ProvidedContext {
    /** The origin the playground is built for and served from. */
    playOrigin: string;
    /** The origin of the other site. */
    otherOrigin: string;
  }
}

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
 * Builds the library and the playground for a local origin and serves them (PG4). Each run has ports and a folder
 * of both builds of its own.
 *
 * @param project - The browser project.
 * @returns The function that stops the servers and removes the build.
 */
export const setup = async (project: TestProject): Promise<() => Promise<void>> => {
  const playground = await listen('localhost');
  const other = await listen('127.0.0.1').catch(async (error: unknown) => {
    await playground.stop();
    throw error;
  });
  const output = `.test-dist/${new URL(playground.origin).port}`;
  const library = `${workspace}${output}/library`;
  const site = `${workspace}${output}/site`;
  const remove = (): void => rmSync(`${workspace}${output}`, { recursive: true, force: true });
  // a run that ends early by an exit leaves no build behind; no run sweeps the folder of another
  process.once('exit', remove);
  const stop = async (): Promise<void> => {
    process.off('exit', remove);
    await Promise.all([playground.stop(), other.stop()]);
    remove();
  };

  try {
    // no trailing slash: with one the declarations plugin writes no `index.d.ts`
    // one folder of the Vite cache per run: `vite build` locks it
    build(repository, ['--', '--outDir', library], { ECMACT_OUT: `${workspace}${output}` });
    build(workspace, ['--', '--outDir', site], {
      ECMACT_OUT: `${workspace}${output}`,
      PLAY_ORIGIN: playground.origin,
      PLAY_LIBRARY: library,
    });
    serveAssets(playground, site);
    serveOtherSite(other, playground.origin);
  } catch (error) {
    await stop();
    throw error;
  }

  project.provide('playOrigin', playground.origin);
  project.provide('otherOrigin', other.origin);
  return stop;
};
