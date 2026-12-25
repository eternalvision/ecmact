import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from 'ecmact-devtools';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** The strict policy of AC-18, on the one page that carries it. */
const strictPolicy: Plugin = {
  name: 'fixture-strict-policy',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (request.url?.startsWith('/strict.html')) {
        response.setHeader(
          'Content-Security-Policy',
          "default-src 'self'; require-trusted-types-for 'script'",
        );
      }
      next();
    });
  },
};

const page = (name: string): string => fileURLToPath(new URL(`${name}.html`, import.meta.url));

export default defineConfig({
  // `off` is the build the check compares with: the same app without the plugin
  plugins: [tailwindcss(), strictPolicy, process.env.FIXTURE_PLUGIN === 'off' ? [] : devtools()],
  // one folder per Vite version, so two servers never share pre-bundled files
  cacheDir: process.env.FIXTURE_CACHE ?? 'node_modules/.vite',
  // the comparison server watches nothing: tests save files of this folder, and a server without a client keeps the
  // full reload and gives it to the first page that connects
  server: { watch: process.env.FIXTURE_PLUGIN === 'off' ? null : undefined },
  // in one pass at the start, so the library and the app share one copy and no page reloads later
  optimizeDeps: { include: ['ecmact', 'ecmact-3-1-2', 'fixture-library'] },
  build: {
    rolldownOptions: { input: ['index', 'tailwind', 'library', 'old', 'strict'].map(page) },
  },
  test: { environment: 'happy-dom', include: ['tests/**/*.test.ts'] },
});
