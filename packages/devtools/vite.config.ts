import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import dts from 'vite-plugin-dts';
import type { Plugin, UserConfig } from 'vite';
import { defineConfig } from 'vitest/config';

const entry = (name: string): string => fileURLToPath(new URL(name, import.meta.url));

/** The two scripts of the overlay, each one bundle in the form its tag asks for: a classic script and a module. */
const scripts = {
  agent: { entry: 'src/agent/main.ts', format: 'iife' },
  ui: { entry: 'src/ui/main.ts', format: 'es' },
} as const;

/** The folder a test run builds into and keeps the Vite cache in, with its build lock (#412). */
const base = process.env.ECMACT_OUT;
const outDir = base ? `${base}/dist` : 'dist';

/** The fonts of the panel and their licence, taken from the site as they are (PO11). */
const panelFonts: Plugin = {
  name: 'ecmact-devtools-fonts',
  /** Adds the files to the build of the interface. */
  generateBundle() {
    for (const fileName of ['geist-latin.woff2', 'geist-mono-latin.woff2', 'OFL.txt']) {
      this.emitFile({
        type: 'asset',
        fileName,
        source: readFileSync(entry(`../site/public/fonts/${fileName}`)),
      });
    }
  },
};

/**
 * The build of one script of the overlay, beside the plugin in `dist`.
 *
 * @param name - The script, which is also the file name.
 * @returns The config of the build.
 */
const scriptBuild = (name: keyof typeof scripts): UserConfig => ({
  plugins: name === 'ui' ? [panelFonts] : [],
  build: {
    outDir,
    emptyOutDir: false,
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    lib: {
      entry: entry(scripts[name].entry),
      formats: [scripts[name].format],
      name: 'ecmactDevtools',
      fileName: () => `${name}.js`,
    },
    // the interface has one more file, the panel, loaded when it first opens (PO11). It takes the copy of ECMact
    // and what else it shares from `ui.js`, so there is no third file and no second copy
    ...(name === 'ui'
      ? {
          rolldownOptions: {
            preserveEntrySignatures: 'allow-extension' as const,
            output: { chunkFileNames: 'panel.js' },
          },
        }
      : {}),
  },
});

/** The interface is built with its own production copy of the library, from the source (PO12). */
const library = { find: /^ecmact$/, replacement: entry('../../src/index.ts') };

export default defineConfig(({ mode }) => ({
  ...(base ? { cacheDir: `${base}/.vite` } : {}),
  publicDir: false,
  resolve: { tsconfigPaths: true, alias: mode === 'ui' ? [library] : [] },
  ...(mode === 'agent' || mode === 'ui'
    ? scriptBuild(mode)
    : {
        plugins: [
          dts({
            entryRoot: 'src',
            include: [
              'src/index.ts',
              'src/plugin',
              'src/shared/corner.ts',
              'src/shared/shortcut.ts',
            ],
            tsconfigPath: 'tsconfig.json',
          }),
        ],
        build: {
          outDir,
          ssr: true,
          target: 'node22',
          rolldownOptions: {
            input: entry('src/index.ts'),
            output: { entryFileNames: 'index.js' },
          },
        },
      }),
  test: {
    projects: [
      {
        extends: true as const,
        test: {
          name: 'unit',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/browser/**', 'tests/ui/**', 'tests/panel/**'],
        },
      },
      {
        // the alias stands here alone: the transform tests run files that import a stand-in `ecmact`
        extends: true as const,
        resolve: { alias: [library] },
        test: { name: 'ui', include: ['tests/{ui,panel}/**/*.test.ts'] },
      },
      {
        extends: true as const,
        test: {
          name: 'browser',
          include: ['tests/browser/**/*.test.ts'],
          globalSetup: 'tests/browser/setup.ts',
          provide: { engine: process.env.ENGINE },
          // one dev server and one copy of the fixture per engine: tests save files into it (PO8)
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 90_000,
          expect: { poll: { timeout: 25_000 } },
        },
      },
    ],
    coverage: {
      provider: 'v8' as const,
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
}));
