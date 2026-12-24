import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import type { Page } from 'playwright';
import dts from 'vite-plugin-dts';

/** The text of a message of the browser console, with its type. */
interface ConsoleEntry {
  /** The type of the message: `error`, `warning`, `log` and so on. */
  type: string;
  /** The text of the message. */
  text: string;
}

/** The console messages of each page, collected since the last `takeConsole`. */
const consoleBuffers = new WeakMap<object, ConsoleEntry[]>();

/**
 * The commands a browser test can call to read what the browser wrote to its console, for example the message
 * Firefox logs when the invalid field of a form is not focusable.
 */
const commands = {
  /**
   * Starts to collect the console messages of the page of the test, once per page.
   *
   * @param ctx - The context of the command.
   */
  watchConsole: (ctx: { page: Page }) => {
    if (consoleBuffers.has(ctx.page)) return;
    const buffer: ConsoleEntry[] = [];
    consoleBuffers.set(ctx.page, buffer);
    ctx.page.on('console', (message) =>
      buffer.push({ type: message.type(), text: message.text() }),
    );
  },
  /**
   * Returns the console messages collected since the last call and clears the buffer.
   *
   * @param ctx - The context of the command.
   * @returns The messages.
   */
  takeConsole: (ctx: { page: Page }) => consoleBuffers.get(ctx.page)?.splice(0) ?? [],
};

/** The one swap of the development build (DO19): the flag module becomes its switched twin. */
const switchedFlag = {
  find: /^@em\/devtools\/flag$/,
  replacement: fileURLToPath(new URL('./src/devtools/flagOn.ts', import.meta.url)),
};

export default defineConfig(({ mode }) => ({
  publicDir: false,
  resolve: { tsconfigPaths: true, alias: mode === 'hook' ? [switchedFlag] : [] },
  // The declarations of the two builds are the same, so only the production build writes them.
  plugins:
    mode === 'hook'
      ? []
      : [dts({ entryRoot: 'src', include: ['src'], tsconfigPath: 'tsconfig.json' })],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'happy-dom',
          environmentOptions: {
            happyDOM: { settings: { navigation: { disableMainFrameNavigation: true } } },
          },
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/browser/**'],
        },
      },
      {
        extends: true,
        // The dom tests a second time over the development copy, with nothing on the global (AC-07).
        resolve: { alias: [switchedFlag] },
        test: {
          name: 'dom-dev',
          provide: { copy: 'development' },
          environment: 'happy-dom',
          environmentOptions: {
            happyDOM: { settings: { navigation: { disableMainFrameNavigation: true } } },
          },
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/browser/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['tests/**/*.test.ts'],
          setupFiles: ['tests/historyBudget.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            commands,
            instances: [
              { browser: 'chromium', name: 'chromium', provide: { engine: 'chromium' } },
              { browser: 'firefox', name: 'firefox', provide: { engine: 'firefox' } },
              { browser: 'webkit', name: 'webkit', provide: { engine: 'webkit' } },
            ],
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/types/**'],
      reporter: ['text', 'lcov'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
  build: {
    // The development build (PO3) goes beside `dist`, which `npm run build` alone writes until the switch-on (PO1).
    outDir: mode === 'hook' ? '.dev-dist' : 'dist',
    // The list Vite 8.3.8 resolves its default `baseline-widely-available` to, written out so that a new Vite
    // cannot move the syntax floor of 3.x by itself.
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    sourcemap: true,
    minify: false,
    rolldownOptions: { output: { comments: { jsdoc: false } } },
    lib: {
      entry: 'src/index.ts',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
    },
  },
}));
