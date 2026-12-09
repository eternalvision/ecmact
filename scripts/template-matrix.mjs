/**
 * The package managers that `npm run test:template` and CI check the starter with.
 *
 * `minimum` is an exact version, the oldest one the starter is known to work with. `latest` is not listed:
 * the check resolves it from the `latest` tag of `package` on the registry and prints the version it got.
 * Every manager is installed from its npm `package` into a folder of its own, so no global install and no
 * corepack are needed (corepack is not part of Node 25 and later).
 */
export const managers = {
  npm: { name: 'npm', package: 'npm', minimum: '10.0.0' },
  pnpm: { name: 'pnpm', package: 'pnpm', minimum: '10.0.0' },
  yarn1: { name: 'Yarn 1', package: 'yarn', minimum: '1.22.0' },
  yarn4: { name: 'Yarn 4', package: '@yarnpkg/cli-dist', minimum: '4.11.0' },
  bun: { name: 'Bun', package: 'bun', minimum: '1.1.0' },
};

/** The kinds of project the check scaffolds. */
export const variants = ['plain', 'tailwind', 'widget'];

/** The two ends of the version range of every manager. */
export const ranges = ['minimum', 'latest'];
