/* global Buffer, fetch */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { environment, prepareFixture, program, serveFixture } from '../tests/browser/setup.ts';

/*
 * The checks of a build (G02): `vite build` of the fixture with and without the plugin gives the same files and no
 * trace of the tools, `vite preview` serves no overlay, and the fixture's own tests pass with the plugin in its config.
 */

// a signal ends the check like an exit, which removes the folder of the run
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1));

const { fixture } = prepareFixture();

/**
 * Runs a program of the fixture and shows what went wrong.
 *
 * @param {string[]} args - The script and its arguments.
 * @param {Record<string, string>} [env] - Extra variables.
 */
const node = (args, env) => {
  execFileSync(process.execPath, args, {
    cwd: fixture,
    env: environment(env),
    stdio: ['ignore', 'ignore', 'inherit'],
  });
};

/**
 * Builds the fixture and reads what came out.
 *
 * @param {string} out - The folder of the build.
 * @param {string[]} args - More arguments of the build.
 * @param {Record<string, string>} [env] - Extra variables.
 * @returns {Map<string, Buffer>} The files of the build by their path.
 */
const build = (out, args, env) => {
  const folder = join(fixture, out);
  node([program('vite', 'bin/vite.js'), 'build', '--outDir', folder, ...args], env);
  return new Map(
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((file) => statSync(join(folder, file)).isFile())
      .sort()
      .map((file) => [file, readFileSync(join(folder, file))]),
  );
};

/**
 * Ends the check with a problem.
 *
 * @param {boolean} holds - Whether the requirement holds.
 * @param {string} message - What does not.
 */
const demand = (holds, message) => {
  if (!holds) throw new Error(`test:build: ${message}`);
};

/**
 * Lists the files of a build with their sizes.
 *
 * @param {Map<string, Buffer>} files - The build.
 * @returns {string} One line per file.
 */
const sizes = (files) => [...files].map(([name, data]) => `${data.length} ${name}`).join('\n');

node([program('typescript', 'bin/tsc'), '-p', '.']);
console.log('the fixture passes the type check');

for (const args of [[], ['--mode', 'development']]) {
  const label = `vite build ${args.join(' ')}`.trim();
  const withPlugin = build('dist-with', args);
  const without = build('dist-without', args, { FIXTURE_PLUGIN: 'off' });
  demand(withPlugin.size > 5, `${label} wrote only ${withPlugin.size} files`);
  for (const [name, data] of withPlugin) {
    const trace = /ecmact-devtools|__ECMACT_DEVTOOLS__|__em_mark__/.exec(data.toString('utf8'));
    demand(!trace, `${label}: ${name} holds "${trace?.[0]}"`);
  }
  demand(
    sizes(withPlugin) === sizes(without),
    `${label} differs with the plugin:\n${sizes(withPlugin)}\nwithout it:\n${sizes(without)}`,
  );
  console.log(`${label}: ${withPlugin.size} files, the same sizes without the plugin, no trace`);
}

build('dist', []);
const preview = await serveFixture(fixture, 'preview');
try {
  const page = await (await fetch(preview.origin)).text();
  demand(!page.includes('ecmact-devtools'), 'vite preview puts the overlay into the page');
  const script = await fetch(`${preview.origin}/__ecmact-devtools/agent.js`);
  demand(
    !script.headers.get('content-type')?.includes('javascript'),
    'vite preview serves a script of the overlay',
  );
} finally {
  await preview.stop();
}
console.log('vite preview: no overlay');

node([program('vitest', 'vitest.mjs'), 'run']);
console.log('the tests of the fixture pass with the plugin in its config');
