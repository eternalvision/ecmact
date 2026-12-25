// The benchmark of the hook (N02, AC-59): creating a signal and writing one with an effect, in the development copy
// without a hook against the production copy. With `--agent` it also measures the development copy with the page agent
// of the dev tools attached against the production copy (N03). A run is the median of nine rounds of 100 000 operations in a process of
// its own; the number of a copy is the median of five runs. Exits with 1 when the development copy is over the limit.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInThisContext } from 'node:vm';

const rounds = 9;
const operations = 100_000;
const runs = 5;
/** How many nanoseconds more an operation of the development copy may take (N02). */
const limit = 15;
/** The same for a copy with the page agent attached (N03). */
const agentLimits = { create: 1000, write: 60 };

/**
 * Puts the built page agent on the global, which the copy of the library attaches to when it is evaluated. The window
 * it asks for stands only while it installs itself.
 */
const installAgent = () => {
  const script = fileURLToPath(new URL('../packages/devtools/dist/agent.js', import.meta.url));
  const page = { window: globalThis, top: globalThis, document: { currentScript: null } };
  /**
   * The agent only listens here, and there is nothing to hear.
   *
   * @returns {undefined} Nothing.
   */
  const addEventListener = () => undefined;
  const stand = { ...page, addEventListener };
  Object.assign(globalThis, stand);
  runInThisContext(readFileSync(script, 'utf8'));
  for (const name of Object.keys(stand)) Reflect.deleteProperty(globalThis, name);
  if (!globalThis.__ECMACT_DEVTOOLS__?.ecmactOverlay) throw new Error('the agent stayed off');
};

const steps = ['create', 'write'];

/**
 * The middle value of a list.
 *
 * @param {number[]} values - The numbers.
 * @returns {number} The median.
 */
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * One run over one copy of the library.
 *
 * @param {string} file - The library file.
 * @returns {Promise<{ create: number; write: number }>} The nanoseconds per operation of each step.
 */
const measure = async (file) => {
  const { signal, effect } = await import(pathToFileURL(file).href);
  /**
   * Times an action over the rounds.
   *
   * @param {() => void} action - Does the operations of one round.
   * @returns {number} The median nanoseconds per operation.
   */
  const time = (action) => {
    const samples = [];
    // The first round warms the code up and is not counted.
    for (let round = 0; round <= rounds; round++) {
      globalThis.gc();
      const start = process.hrtime.bigint();
      action();
      if (round > 0) samples.push(Number(process.hrtime.bigint() - start) / operations);
    }
    return median(samples);
  };
  const made = new Array(operations);
  const create = time(() => {
    for (let index = 0; index < operations; index++) made[index] = signal(index);
  });
  const source = signal(0);
  let seen = 0;
  effect(() => void (seen = source.value));
  let next = 0;
  const write = time(() => {
    for (let index = 0; index < operations; index++) source.value = ++next;
  });
  if (seen !== next || made.length !== operations) throw new Error('the benchmark did not run');
  return { create, write };
};

if (process.argv[2] === '--run') {
  if (process.argv[4] === '--agent') installAgent();
  console.log(JSON.stringify(await measure(process.argv[3])));
} else {
  const repository = fileURLToPath(new URL('..', import.meta.url));
  const agent = process.argv.includes('--agent');
  const copies = {
    production: 'dist/index.js',
    development: '.dev-dist/index.js',
    ...(agent ? { agent: '.dev-dist/index.js' } : {}),
  };
  const results = Object.fromEntries(Object.keys(copies).map((name) => [name, []]));
  for (let run = 0; run < runs; run++) {
    for (const [name, path] of Object.entries(copies)) {
      const file = `${repository}${path}`;
      if (!existsSync(file)) throw new Error(`missing ${path}: build it first`);
      const printed = execFileSync(
        process.execPath,
        [
          '--expose-gc',
          fileURLToPath(import.meta.url),
          '--run',
          file,
          ...(name === 'agent' ? ['--agent'] : []),
        ],
        { encoding: 'utf8' },
      );
      results[name].push(JSON.parse(printed));
    }
  }

  console.log(`Node ${process.version}, ${process.platform} ${process.arch}, ns per operation\n`);
  console.log('| operation | production | development, no hook | difference |');
  console.log('| --- | --- | --- | --- |');
  let breached = false;
  for (const step of steps) {
    const [production, development] = ['production', 'development'].map((name) =>
      median(results[name].map((result) => result[step])),
    );
    const difference = development - production;
    if (difference > limit) breached = true;
    /**
     * The lowest and the highest run of a copy.
     *
     * @param {string} name - The copy.
     * @returns {string} The two numbers.
     */
    const spread = (name) => {
      const values = results[name].map((result) => result[step]);
      return `${Math.min(...values).toFixed(1)} to ${Math.max(...values).toFixed(1)}`;
    };
    console.log(
      `| ${step} | ${production.toFixed(1)} (${spread('production')}) | ${development.toFixed(1)} (${spread('development')}) | ${difference.toFixed(1)} |`,
    );
  }
  if (agent) {
    console.log('\n| operation | production | with the agent | difference |');
    console.log('| --- | --- | --- | --- |');
    for (const step of steps) {
      const [production, attached] = ['production', 'agent'].map((name) =>
        median(results[name].map((result) => result[step])),
      );
      if (attached - production > agentLimits[step]) breached = true;
      console.log(
        `| ${step} | ${production.toFixed(1)} | ${attached.toFixed(1)} | ${(attached - production).toFixed(1)} |`,
      );
    }
  }
  if (breached) {
    console.error('\nover the limit of N02 or N03');
    process.exit(1);
  }
}
