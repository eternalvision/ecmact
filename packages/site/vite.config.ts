import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const library = fileURLToPath(new URL('../../src/index.ts', import.meta.url));
const widgetsConfig = fileURLToPath(new URL('./vite.widgets.config.ts', import.meta.url));

/**
 * Keeps the widgets bundle that the host pages in `public/hosts` load, `embed/ecmact-widgets.js`, in step with the
 * site: every production build also builds it, so a plain `vite build` cannot ship a site without it, and the dev
 * server answers that address with a script that loads the widgets from source, so the gallery works while developing.
 *
 * @returns The plugin.
 */
const widgetsBundle = (): Plugin => {
  let production = false;
  return {
    name: 'ecmact-widgets-bundle',
    configResolved: (config) => {
      production = config.command === 'build';
    },
    configureServer: (server) => {
      const base = server.config.base;
      server.middlewares.use(`${base}embed/ecmact-widgets.js`, (_request, response) => {
        response.setHeader('Content-Type', 'text/javascript');
        response.end(`import('${base}src/widgets/bundle.ts');`);
      });
    },
    closeBundle: async () => {
      if (production) await build({ configFile: widgetsConfig, logLevel: 'warn' });
    },
  };
};

const template = fileURLToPath(new URL('../create-ecmact/template/base/', import.meta.url));

/**
 * Answers the address of the live starter, `<base>starter/`, with the scaffold template of the repository, so the
 * starter dialog and `/starter-preview` show the real first screen while developing. In production the starter is
 * built by `pages.yml` and deployed under that address, so the plugin applies to `serve` only and a build gains
 * nothing from it (`vite preview` serves a build, so it does not answer the address either). The entry and the icon of the template are read from the file system, because `/src/main.ts` of
 * the site is another file.
 *
 * @returns The plugin.
 */
const starterPreview = (): Plugin => ({
  name: 'ecmact-starter-preview',
  apply: 'serve',
  configureServer: (server) => {
    const address = `${server.config.base}starter/`;
    server.middlewares.use(address, async (request, response, next) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname;
      if (path !== '/' && path !== '/index.html') return next();
      try {
        const page = (await readFile(`${template}index.html`, 'utf8'))
          .replace('{{name}}', 'ECMact starter')
          .replace('"/src/main.ts"', `"/@fs${template}src/main.ts"`)
          .replace('"/favicon.png"', `"/@fs${template}public/favicon.png"`);
        response.setHeader('Content-Type', 'text/html');
        response.end(await server.transformIndexHtml(address, page));
      } catch (error) {
        next(error);
      }
    });
  },
});

export default defineConfig({
  plugins: [widgetsBundle(), starterPreview()],
  base: process.env.SITE_BASE ?? '/ecmact/',
  resolve: {
    tsconfigPaths: true,
    alias: [{ find: /^ecmact$/, replacement: library }],
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
  build: { sourcemap: false, rolldownOptions: { output: { comments: { jsdoc: false } } } },
});
