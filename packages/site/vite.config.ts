import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const library = fileURLToPath(new URL('../../src/index.ts', import.meta.url));
const widgetsConfig = fileURLToPath(new URL('./vite.widgets.config.ts', import.meta.url));
const widgetFonts = fileURLToPath(new URL('./widget-public/fonts/', import.meta.url));

/**
 * Keeps the widgets bundle that the host pages in `public/hosts` load, `embed/ecmact-widgets.js`, in step with the
 * site: every production build also builds it, so a plain `vite build` cannot ship a site without it, and the dev
 * server answers that address with a script that loads the widgets from source, so the gallery works while developing.
 * The dev server also answers the font addresses `.../embed/fonts/<file>` from `widget-public/fonts/` (PL6): the
 * stylesheet of the site names a face with a url relative to the built stylesheet, `../embed/fonts/<file>`, which the
 * dev server resolves against the page, so it answers any path that ends in `embed/fonts/<file>`. A build leaves the
 * url as written, and the docs Worker has no `embed/fonts/` (D225): a face of a deployed page names the address of
 * the embed Worker.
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
      server.middlewares.use(async (request, response, next) => {
        const file = /\/embed\/fonts\/([\w-]+\.(?:woff2|txt))$/.exec(
          String(request.url ?? '/')
            .split(/[?#]/, 1)
            .join(''),
        )?.[1];
        if (file === undefined) return next();
        try {
          const body = await readFile(`${widgetFonts}${file}`);
          response.setHeader('Content-Type', file.endsWith('.woff2') ? 'font/woff2' : 'text/plain');
          response.end(body);
        } catch {
          response.statusCode = 404;
          response.end();
        }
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
 * built by `scripts/build-worker.mjs` and served by the starter Worker, whose address the build of the site is given, so the plugin applies to `serve` only and a build gains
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
      const path = String(request.url ?? '/')
        .split(/[?#]/, 1)
        .join('');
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

const referenceFolder = fileURLToPath(new URL('../../llm/', import.meta.url));

const referenceTypes: Record<string, string> = {
  md: 'text/markdown',
  txt: 'text/plain',
  json: 'application/json',
};

/**
 * Serves the committed reference for language models, `llm/` (L01): `<base>llms.txt` and `<base>llms-full.txt`, and
 * every file of the folder under `<base>llm/`. A build copies the files into its output, and the dev server answers
 * the same addresses, with a 404 for an unknown file under `llm/` instead of the page of the app. Nothing is
 * generated here: `npm run llm` writes the folder.
 *
 * @returns The plugin.
 */
const referenceFiles = (): Plugin => ({
  name: 'ecmact-reference',
  async generateBundle() {
    for (const name of await readdir(referenceFolder)) {
      if (name.startsWith('.')) continue;
      const source = await readFile(`${referenceFolder}${name}`);
      this.emitFile({ type: 'asset', fileName: `llm/${name}`, source });
      if (name === 'llms.txt' || name === 'llms-full.txt') {
        this.emitFile({ type: 'asset', fileName: name, source });
      }
    }
  },
  configureServer: (server) => {
    const base = server.config.base;
    server.middlewares.use(async (request, response, next) => {
      const path = String(request.url ?? '/')
        .split(/[?#]/, 1)
        .join('');
      if (!path.startsWith(base)) return next();
      const rest = path.slice(base.length);
      const root = rest === 'llms.txt' || rest === 'llms-full.txt';
      if (!root && !rest.startsWith('llm/')) return next();
      const name = root ? rest : /^llm\/([\w-]+\.(?:md|txt|json))$/.exec(rest)?.[1];
      try {
        const body = await readFile(`${referenceFolder}${name}`);
        const type = referenceTypes[String(name).split('.').pop() ?? ''];
        response.setHeader('Content-Type', `${type}; charset=utf-8`);
        response.end(body);
      } catch {
        response.statusCode = 404;
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.end('Not found\n');
      }
    });
  },
});

export default defineConfig({
  plugins: [widgetsBundle(), starterPreview(), referenceFiles()],
  base: process.env.SITE_BASE ?? '/',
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
