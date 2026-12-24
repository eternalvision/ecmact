import { fileURLToPath } from 'node:url';
import dts from 'vite-plugin-dts';
import type { UserConfig } from 'vite';
import { defineConfig } from 'vitest/config';

const entry = (name: string): string => fileURLToPath(new URL(name, import.meta.url));

/** The two scripts of the overlay, each one bundle in the form its tag asks for: a classic script and a module. */
const scripts = {
  agent: { entry: 'src/agent/main.ts', format: 'iife' },
  ui: { entry: 'src/ui/main.ts', format: 'es' },
} as const;

/**
 * The build of one script of the overlay, beside the plugin in `dist`.
 *
 * @param name - The script, which is also the file name.
 * @returns The config of the build.
 */
const scriptBuild = (name: keyof typeof scripts): UserConfig => ({
  build: {
    emptyOutDir: false,
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    lib: {
      entry: entry(scripts[name].entry),
      formats: [scripts[name].format],
      name: 'ecmactDevtools',
      fileName: () => `${name}.js`,
    },
  },
});

export default defineConfig(({ mode }) => ({
  publicDir: false,
  resolve: { tsconfigPaths: true },
  ...(mode === 'agent' || mode === 'ui'
    ? scriptBuild(mode)
    : {
        plugins: [
          dts({
            entryRoot: 'src',
            include: ['src/index.ts', 'src/plugin', 'src/shared/shortcut.ts'],
            tsconfigPath: 'tsconfig.json',
          }),
        ],
        build: {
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
        test: { name: 'unit', include: ['tests/**/*.test.ts'], exclude: ['tests/browser/**'] },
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
