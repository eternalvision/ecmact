import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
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

/** The query that marks a module of a further copy of the library in the browser run. */
const copyQuery = /[?&](ecmact-copy=[\w-]+)/;

/**
 * Gives the browser run further copies of the library (AC-09): what a module with `?ecmact-copy=<name>` imports keeps
 * that query, so it is evaluated anew, as a development copy with the switched flag.
 *
 * @returns The plugin.
 */
const libraryCopies = (): Plugin => ({
  name: 'ecmact:copies',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const copy = importer && copyQuery.exec(importer)?.[1];
    if (!copy) return undefined;
    const target = source === '@em/devtools/flag' ? '@em/devtools/flagOn' : source;
    const found = await this.resolve(target, importer, { ...options, skipSelf: true });
    if (!found) return undefined;
    // Only a module of the source is evaluated anew: `package.json` stays the one module that Vite can serve.
    const [id] = found.id.split('?');
    return id?.endsWith('.ts') ? `${id}?${copy}` : found.id;
  },
});

/**
 * The folder a test run builds into and keeps the Vite cache in, so that two runs share neither the output nor the
 * build lock of Vite (#412). A variable, not `--outDir`, which would reach only the last build of a compound script.
 */
const base = process.env.ECMACT_OUT;

export default defineConfig(({ mode }) => ({
  ...(base ? { cacheDir: `${base}/.vite` } : {}),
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
        // The dom tests a second time over the development copy, with a tool on the global (AC-07).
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
          setupFiles: ['tests/devTap.ts'],
        },
      },
      {
        extends: true,
        plugins: [libraryCopies()],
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
    outDir: `${base ? `${base}/` : ''}${mode === 'hook' ? '.dev-dist' : 'dist'}`,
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
