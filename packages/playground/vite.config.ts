import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import type { Engine } from '@tests/knownFailures';
import { bridgeScript } from './src/build/bridgeScript.ts';
import { headers } from './src/build/headers.ts';
import { inlineScriptHashes, previewPage, shellPage } from './src/build/preview.ts';
import { readDeclarations, runtimeHash, typesJson } from './src/build/runtime.ts';

// The browser tests name a build of their own, so runs at the same time do not share one folder.
const library = process.env.PLAY_LIBRARY ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const entry = (name: string): string => fileURLToPath(new URL(name, import.meta.url));
const rootPackage = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

/**
 * The short commit of the build (Q4).
 *
 * @returns The commit, `GITHUB_SHA` when the checkout is not a repository, else `unknown`.
 */
const commit = (): string => {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return process.env.GITHUB_SHA?.slice(0, 7) ?? 'unknown';
  }
};
const siteSource = fileURLToPath(new URL('../site/src/', import.meta.url));
const target = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

/**
 * Adds to a build what the playground is served with (D175, PG3): the runtime and the declarations of the build of
 * the library under a hash of their content, the importmap and the inline bridge of the preview page, and
 * `_headers` with the hashes of these two scripts. The library must be built first; `PLAY_ORIGIN` names the origin of the policies (PG7).
 *
 * @returns The plugin.
 */
const playgroundAssets = (): Plugin => {
  let runtime = '';
  let types = '';
  let folder = '';
  let bridge = '';
  return {
    name: 'ecmact-playground-assets',
    apply: 'build',
    buildStart: async () => {
      bridge = await bridgeScript(entry('src/bridge.ts'), target);
      runtime = readFileSync(join(library, 'index.js'), 'utf8');
      types = typesJson(readDeclarations(library));
      folder = `runtime/${runtimeHash(runtime, types)}`;
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html, { filename }) =>
        filename === entry('preview.html')
          ? previewPage(html, `/${folder}/index.js`, bridge)
          : shellPage(html, {
              types: `/${folder}/types.json`,
              version: rootPackage.version,
              commit: commit(),
              docs: process.env.PLAY_DOCS ?? 'https://ecmact.dev/',
            }),
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle['preview.html'];
        if (page?.type !== 'asset') throw new Error('the build wrote no preview.html');
        const previewHashes = inlineScriptHashes(String(page.source));
        if (previewHashes.length !== 2)
          throw new Error('the built preview.html has no importmap and bridge');
        const asset = (fileName: string, source: string): void => {
          this.emitFile({ type: 'asset', fileName, source });
        };
        const runtimeFiles = [`/${folder}/index.js`, `/${folder}/types.json`];
        asset(`${folder}/index.js`, runtime);
        // `index.js` names its map, so a missing one would be a cached 404 for a year.
        if (existsSync(join(library, 'index.js.map'))) {
          asset(`${folder}/index.js.map`, readFileSync(join(library, 'index.js.map'), 'utf8'));
          runtimeFiles.push(`/${folder}/index.js.map`);
        }
        asset(`${folder}/types.json`, types);
        asset(
          '_headers',
          headers({
            origin: process.env.PLAY_ORIGIN ?? 'https://play.ecmact.dev',
            previewHashes,
            runtimeFiles,
          }),
        );
      },
    },
  };
};

/**
 * Serves `virtual:examples`: the data of the examples of the gallery, made at build time from the site's `playable`
 * module (PG9, X04). The module is read with Vite's own runner, so its `?raw` sources and its aliases resolve as they
 * do in the site, and it runs no library code.
 *
 * @returns The plugin.
 */
const examplesData = (): Plugin => {
  const id = 'virtual:examples';
  return {
    name: 'ecmact-playground-examples',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    async load(loaded) {
      if (loaded !== `\0${id}`) return undefined;
      const { module, dependencies } = await runnerImport<typeof import('@site/demos/playable')>(
        `${siteSource}demos/playable.ts`,
        { configFile: false, resolve: { alias: { '@site': siteSource } } },
      );
      // an edit of a demo in `npm run dev` makes the module new
      this.addWatchFile(`${siteSource}demos/playable.ts`);
      for (const file of dependencies) this.addWatchFile(file);
      return `export default ${JSON.stringify({ examples: module.playable, groupTitles: module.groupTitles })};`;
    },
  };
};

/** The folder a test run keeps the Vite cache in, so that two runs do not share the build lock of Vite (#428). */
const base = process.env.ECMACT_OUT;

export default defineConfig({
  ...(base ? { cacheDir: `${base}/.vite` } : {}),
  plugins: [playgroundAssets(), examplesData()],
  resolve: { tsconfigPaths: true },
  build: {
    target,
    rolldownOptions: { input: { index: entry('index.html'), preview: entry('preview.html') } },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'happy-dom',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/browser/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['tests/browser/**/*.test.ts'],
          globalSetup: 'tests/browser/setup.ts',
          provide: { engine: process.env.ENGINE as Engine | undefined },
          testTimeout: 60_000,
          // the default of 1 s is shorter than a cold runner needs to start Monaco and a frame
          expect: { poll: { timeout: 25_000 } },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
