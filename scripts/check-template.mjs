import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { managers, ranges, variants } from './template-matrix.mjs';

/*
 * Scaffolds the starter in every variant, then installs, checks and builds it with the minimum and the
 * latest version of every package manager of the matrix. Environment variables:
 *   ECMACT_TEMPLATE_STRICT=1      a manager or version that cannot be fetched fails the run (CI sets it);
 *                                 without it, that cell is skipped with a message.
 *   ECMACT_TEMPLATE_MANAGERS=a,b  only these managers (npm, pnpm, yarn1, yarn4, bun).
 *   ECMACT_TEMPLATE_RANGES=a,b    only these ends of the range (minimum, latest).
 *   ECMACT_TEMPLATE_VARIANTS=a,b  only these variants (plain, tailwind, widget).
 * Everything needs the network: the managers, the starter's dependencies and `npm view` for `latest`.
 * The npm cache makes a second run faster.
 */

const repository = fileURLToPath(new URL('..', import.meta.url));
const scaffolder = join(repository, 'packages/create-ecmact/bin/create-ecmact.mjs');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const strict = process.env.ECMACT_TEMPLATE_STRICT === '1';
// The real path: Yarn PnP cannot find files of its zip archives when the project is under a symlink
// (`/var` and `/tmp` on macOS).
const work = mkdtempSync(join(realpathSync(tmpdir()), 'ecmact-template-'));

/**
 * Reads a comma separated list from the environment and checks it against the known names.
 *
 * @param {string} name - The environment variable.
 * @param {string[]} known - The names it may hold.
 * @returns {string[]} The chosen names, all of `known` when the variable is empty.
 */
const choose = (name, known) => {
  const value = process.env[name]?.split(',').filter(Boolean) ?? [];
  const unknown = value.filter((item) => !known.includes(item));
  if (unknown.length > 0) {
    throw new Error(`${name}: unknown ${unknown.join(', ')}; use ${known.join(', ')}`);
  }
  return value.length > 0 ? value : known;
};

/**
 * Tells whether an environment variable is one that `npm run` sets for its scripts. They make pnpm, Yarn
 * and Bun act as if npm had started them. The settings a user made (`npm_config_registry`) stay.
 *
 * @param {string} key - The name of the variable.
 * @returns {boolean} Whether to leave it out.
 */
const setByNpmRun = (key) =>
  /^npm_(execpath|node_execpath|command|lifecycle_.*|package_.*|config_user_agent)$/.test(
    key.toLowerCase(),
  );

/**
 * Builds the environment of a command: the one of this process without what `npm run` adds.
 *
 * @param {Record<string, string>} extra - Variables to add.
 * @returns {Record<string, string | undefined>} The environment.
 */
const cleanEnvironment = (extra = {}) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !setByNpmRun(key))),
  CI: 'true',
  YARN_ENABLE_IMMUTABLE_INSTALLS: 'false',
  YARN_GLOBAL_FOLDER: join(work, 'yarn-global'),
  YARN_CACHE_FOLDER: join(work, 'yarn1-cache'),
  npm_config_store_dir: join(work, 'pnpm-store'),
  pnpm_config_store_dir: join(work, 'pnpm-store'),
  BUN_INSTALL_CACHE_DIR: join(work, 'bun-cache'),
  ...extra,
});

/**
 * Runs a command and shows its output.
 *
 * @param {string} command - The program to run.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - The directory to run it in.
 * @param {Record<string, string>} [environment] - Extra environment variables.
 */
const run = (command, args, cwd, environment) => {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit', env: cleanEnvironment(environment) });
};

/**
 * Runs a command and returns what it printed.
 *
 * @param {string} command - The program to run.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - The directory to run it in.
 * @returns {string} The output without the trailing line break.
 */
const read = (command, args, cwd) =>
  execFileSync(command, args, { cwd, encoding: 'utf8', env: cleanEnvironment() }).trim();

/**
 * Resolves the latest version of a manager from the registry: the newest of its major line where the matrix
 * names one, else the `latest` tag.
 *
 * @param {string} id - The key in the matrix.
 * @returns {string} The version.
 */
const latest = (id) => {
  const { package: packageName, line } = managers[id];
  if (!line) return read(npm, ['view', packageName, 'dist-tags.latest'], work);
  const found = JSON.parse(
    read(npm, ['view', `${packageName}@${line}`, 'version', '--json'], work),
  );
  const versions = (Array.isArray(found) ? found : [found]).filter((version) =>
    /^\d+\.\d+\.\d+$/.test(version),
  );
  return versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[
    versions.length - 1
  ];
};

/** A manager that reports another version than the one asked for: always a failure, never a skip. */
class VersionMismatch extends Error {}

const failures = [];
const skipped = [];
let passed = 0;

/**
 * Installs one version of a package manager into its own folder and returns how to run it.
 *
 * @param {string} id - The key in the matrix.
 * @param {string} version - The exact version.
 * @returns {(args: string[], cwd: string) => void} A function that runs the manager.
 */
const install = (id, version) => {
  const { package: packageName } = managers[id];
  const folder = join(work, 'tools', `${id}-${version}`);
  run(
    npm,
    ['install', '--prefix', folder, '--no-audit', '--no-fund', `${packageName}@${version}`],
    work,
  );
  const manifest = JSON.parse(
    readFileSync(join(folder, 'node_modules', packageName, 'package.json'), 'utf8'),
  );
  const packageFolder = join(folder, 'node_modules', packageName);
  if (existsSync(join(packageFolder, 'install.js'))) {
    // npm 12 and later skip install scripts unless allowed, and Bun and pnpm 12 fetch their binary in one.
    run(process.execPath, ['install.js'], packageFolder);
  }
  const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin[managers[id].bin];
  const file = join(packageFolder, bin);
  const [command, prefix] = /\.[cm]?js$/.test(file) ? [process.execPath, [file]] : [file, []];
  /**
   * Runs this manager.
   *
   * @param {string[]} args - Its arguments.
   * @param {string} cwd - The directory to run it in.
   * @returns {void}
   */
  const manager = (args, cwd) => run(command, [...prefix, ...args], cwd);
  const reported = read(command, [...prefix, '--version'], work);
  console.log(`${id} ${version} reports ${reported}`);
  if (reported !== version) {
    throw new VersionMismatch(`asked for ${id} ${version} but got ${reported}`);
  }
  return manager;
};

try {
  run(npm, ['pack', '--pack-destination', work, '--silent'], repository);
  const tarball = join(work, readdirSync(work).find((file) => file.endsWith('.tgz')) ?? '');

  /** @type {{ id: string, range: string, version: string }[]} */
  const cells = [];
  for (const id of choose('ECMACT_TEMPLATE_MANAGERS', Object.keys(managers))) {
    for (const range of choose('ECMACT_TEMPLATE_RANGES', ranges)) {
      try {
        const version = range === 'minimum' ? managers[id].minimum : latest(id);
        cells.push({ id, range, version });
      } catch (error) {
        if (strict) throw error;
        skipped.push(`${id} ${range}: the version could not be resolved`);
      }
    }
  }
  console.log(`\nmatrix (${new Date().toISOString()}):`);
  for (const { id, range, version } of cells) {
    console.log(`  ${managers[id].name} ${range}: ${version}`);
  }

  for (const { id, range, version } of cells) {
    const label = `${managers[id].name} ${version} (${range})`;
    let manager;
    try {
      manager = install(id, version);
    } catch (error) {
      if (strict || error instanceof VersionMismatch) {
        failures.push(`${label}: could not be installed (${error.message})`);
      } else {
        skipped.push(`${label}: could not be installed (${error.message})`);
      }
      continue;
    }

    for (const variant of choose('ECMACT_TEMPLATE_VARIANTS', variants)) {
      const flags =
        variant === 'widget'
          ? ['--template', 'widget']
          : ['--template', 'app', variant === 'tailwind' ? '--tailwind' : '--no-tailwind'];
      const project = join(work, `${id}-${version}`, variant);
      console.log(`\n=== ${label}, ${variant}`);
      try {
        run(process.execPath, [scaffolder, project, ...flags, '--yes'], repository);
        // The packed library replaces the published one, which may not exist yet; then the install is
        // the command a user types.
        const manifestPath = join(project, 'package.json');
        const projectManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        projectManifest.dependencies.ecmact = `file:${tarball}`;
        writeFileSync(manifestPath, `${JSON.stringify(projectManifest, null, 2)}\n`);
        manager(id === 'npm' ? ['install', '--no-audit', '--no-fund'] : ['install'], project);
        manager(['run', 'check'], project);
        manager(['run', 'build'], project);
        if (variant === 'widget' && !existsSync(join(project, 'dist/widget/price-widget.js'))) {
          throw new Error('the widget build did not write dist/widget/price-widget.js');
        }
        passed += 1;
      } catch (error) {
        failures.push(`${label}, ${variant}: ${error.message}`);
      } finally {
        rmSync(join(work, `${id}-${version}`), { recursive: true, force: true });
      }
    }
  }

  for (const message of skipped) console.log(`skipped ${message}`);
  if (failures.length > 0) {
    console.error(`\nfailed:\n${failures.map((failure) => `  ${failure}`).join('\n')}`);
    process.exitCode = 1;
  } else if (passed === 0) {
    console.error('\nno cell ran, so nothing was checked');
    process.exitCode = 1;
  } else if (skipped.length > 0) {
    console.log(
      `\n${passed} cells pass, ${skipped.length} skipped (set ECMACT_TEMPLATE_STRICT=1 to fail on a skip)`,
    );
  } else {
    console.log('\nall variants of the template pass lint, format, typecheck, tests and build');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
