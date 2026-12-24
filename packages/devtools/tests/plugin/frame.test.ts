import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { get as request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createServer, normalizePath, type InlineConfig, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFrame } from '@dev/plugin/frame';
import { createPlugin } from '@dev/plugin/plugin';

const origin = 'http://localhost:5173';

// the thrown line of every fixture file
const thrown = "  throw new Error('boom');";

// types and an enum above the thrown line, which the transform removes
const typed = [
  'interface Removed {',
  '  a: number;',
  '}',
  '',
  'export enum Kind {',
  '  One,',
  '}',
  '',
  'export const fail = (value: Removed): never => {',
  thrown,
  '};',
  '',
].join('\n');

let base: string;
let root: string;
let server: ViteDevServer;

/** Maps that a plugin of the fixture gives a file, by the name of the file. */
const maps: Record<string, object> = {
  'outside-source.js': { sources: ['../../secret.ts'], sourcesContent: ['secret'] },
  'no-content.js': { sources: ['gone.ts'] },
  'web-source.js': { sources: ['webpack://app/a.ts'], sourcesContent: ['a'] },
  'short-content.js': { sources: ['short.ts'], sourcesContent: ['one'], mappings: 'AAIA' },
  'rooted.js': { sourceRoot: 'deep', sources: ['r%20s.ts'], sourcesContent: ['r'] },
  'hash-source.js': { sources: ['a#b.ts'], sourcesContent: ['h'] },
  'bad-source.js': { sources: ['%E0%A4%A.ts'], sourcesContent: ['b'] },
  'no-source.js': { sources: ['a.ts'], mappings: 'ACAA' },
  'unmapped.js': { sources: ['a.ts'], mappings: '' },
};

const config = (more: InlineConfig = {}): InlineConfig => ({
  configFile: false,
  root,
  logLevel: 'silent',
  optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [
    {
      name: 'fixture-maps',
      // gives the files Vite would refuse to read a way into the graph, as a plugin's own `load` does
      load(id) {
        if (id.endsWith('/mapped.js')) {
          const map = { version: 3, names: [], mappings: 'AAAA', sources: ['app/src/typed.ts'] };
          return { code: 'export default 1;', map };
        }
        return /(secret|blocked)\.ts$/.test(id) ? typed : undefined;
      },
      transform(code, id) {
        const map = maps[id.slice(id.lastIndexOf('/') + 1)];
        if (!map) return undefined;
        return { code: `${code}\n`, map: { version: 3, names: [], mappings: 'AAAA', ...map } };
      },
    },
  ],
  server: { ws: false, watch: null, fs: { deny: ['**/blocked.ts'] } },
  ...more,
});

const write = async (path: string, content: string): Promise<void> => {
  await mkdir(dirname(join(base, path)), { recursive: true });
  await writeFile(join(base, path), content);
};

beforeAll(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'ecmact-devtools-frame-')));
  root = join(base, 'app');
  await write('package.json', '{ "name": "outside" }');
  await write('secret.ts', typed);
  await write('mapped.js', 'export default 1;');
  await write('linked/package.json', '{ "name": "linked", "type": "module", "main": "index.ts" }');
  await write('linked/index.ts', typed);
  await write('app/package.json', '{ "name": "app", "type": "module" }');
  await write('app/index.html', '<script type="module">throw new Error(1);</script>');
  await write('app/src/typed.ts', typed);
  await write('app/src/main.ts', "import { fail } from 'linked';\nexport const main = fail;\n");
  await write('app/src/blocked.ts', typed);
  await write('app/src/unserved.ts', typed);
  await write('app/src/plain.js', `export const plain = () => {\r\n${thrown}\r\n};\r\n`);
  await write('app/src/hot.ts', typed);
  await write('app/src/queried.ts', typed);
  for (const name of Object.keys(maps)) await write(`app/src/${name}`, 'export default 1;');
  await mkdir(join(root, 'node_modules'), { recursive: true });
  await symlink(join(base, 'linked'), join(root, 'node_modules/linked'), 'junction');
  await symlink(join(base, 'secret.ts'), join(root, 'src/link.ts'));

  vi.stubEnv('VITEST', undefined);
  server = await createServer(config());
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await server.close();
  await rm(base, { recursive: true, force: true });
});

const served = async (url: string, on = server): Promise<string> => {
  const result = await on.environments.client.transformRequest(url);
  if (!result) throw new Error(`not served: ${url}`);
  return result.code;
};

/** The place of the thrown `new Error` in the code the browser gets. */
const place = (code: string): { line: number; column: number } => {
  const lines = code.split(/\r?\n/);
  const line = lines.findIndex((text) => text.includes('new Error'));
  return { line: line + 1, column: (lines[line]?.indexOf('new Error') ?? 0) + 1 };
};

const query = (address: string, line: string | number = 1, column: string | number = 1): URL => {
  const url = new URL('http://localhost/__ecmact-devtools/frame');
  url.searchParams.set('url', address);
  url.searchParams.set('line', String(line));
  url.searchParams.set('column', String(column));
  return url;
};

const frame = (path: string, line?: string | number, column?: string | number, on = server) =>
  readFrame(on, query(`${origin}${path}`, line, column));

const fs = (path: string): string => `/@fs${normalizePath(join(base, path))}`;

describe('what is refused', () => {
  it.each([
    '/etc/passwd',
    '/../../package.json',
    '/%2e%2e/package.json',
    '/..%2fpackage.json',
    '/@fs/etc/passwd',
    '/package.json',
    '/src/unserved.ts',
    '/src/unserved.ts?t=1',
    '/src/nothing.ts',
    '/%E0%A4%A.ts',
  ])('answers nothing for %s', async (path) => {
    await expect(frame(path)).resolves.toBeUndefined();
  });

  // each of these modules was transformed, so only the rule of `server.fs` refuses it
  it.each([
    ['a file outside the allowed folders', () => fs('secret.ts')],
    ['a file `server.fs.deny` names', () => '/src/blocked.ts'],
    ['a link in the project to a file outside', () => '/src/link.ts'],
  ])('answers nothing for %s', async (_name, path) => {
    const code = await served(path());
    const { line, column } = place(code);
    await expect(frame(path(), line, column)).resolves.toBeUndefined();
  });

  it('answers nothing for a module outside whose map leads to a file inside', async () => {
    await served(fs('mapped.js'));
    await expect(frame(fs('mapped.js'))).resolves.toBeUndefined();
  });

  it('answers nothing for a source that is an address, also when every file is allowed', async () => {
    const open = await createServer(config({ server: { ws: false, fs: { strict: false } } }));
    try {
      await served('/src/web-source.js', open);
      await expect(frame('/src/web-source.js', 1, 1, open)).resolves.toBeUndefined();
    } finally {
      await open.close();
    }
  });

  it('answers the same file outside when `server.fs` lets it be served', async () => {
    const open = await createServer(config({ server: { ws: false, fs: { strict: false } } }));
    try {
      const { line, column } = place(await served(fs('secret.ts'), open));
      await expect(frame(fs('secret.ts'), line, column, open)).resolves.toMatchObject({ line: 10 });
    } finally {
      await open.close();
    }
  });

  it.each([
    'outside-source.js',
    'web-source.js',
    'hash-source.js',
    'bad-source.js',
    'no-source.js',
    'unmapped.js',
  ])('answers nothing when the map of %s does not lead to a file it may show', async (name) => {
    await served(`/src/${name}`);
    await expect(frame(`/src/${name}`)).resolves.toBeUndefined();
  });

  it.each([
    ['no address', undefined, '1', '1'],
    ['an address that is none', 'http://[', '1', '1'],
    ['no line', '/src/typed.ts', undefined, '1'],
    ['no column', '/src/typed.ts', '1', undefined],
    ['the line 0', '/src/typed.ts', '0', '1'],
    ['a column that is no number', '/src/typed.ts', '1', 'a'],
    ['a part of a line', '/src/typed.ts', '1.5', '1'],
    ['a line the module does not have', '/src/typed.ts', '9999', '1'],
  ])('answers nothing for %s', async (_name, address, line, column) => {
    await served('/src/typed.ts');
    const url = new URL('http://localhost/__ecmact-devtools/frame');
    if (address) url.searchParams.set('url', address);
    if (line) url.searchParams.set('line', line);
    if (column) url.searchParams.set('column', column);
    await expect(readFrame(server, url)).resolves.toBeUndefined();
  });

  it('answers nothing for an inline script, with its query and without', async () => {
    const html = await server.transformIndexHtml(
      '/index.html',
      '<script type="module">throw new Error(1);</script>',
    );
    const inline = /src="([^"]*html-proxy[^"]*)"/.exec(html)?.[1]?.replace('&amp;', '&');
    expect(inline).toBeDefined();
    await served(inline as string);
    await expect(frame(inline as string)).resolves.toBeUndefined();
    await expect(frame('/index.html')).resolves.toBeUndefined();
  });

  it('answers nothing for an address of an older version of a module', async () => {
    const { line, column } = place(await served('/src/hot.ts'));
    const graph = server.environments.client.moduleGraph;
    const module = await graph.getModuleByUrl('/src/hot.ts');
    if (!module) throw new Error('no module');
    await expect(frame('/src/hot.ts', line, column)).resolves.toMatchObject({ line: 10 });

    graph.invalidateModule(module, new Set(), 1700000005000, true);
    // between the change and the next request there is no code to map with
    await expect(frame('/src/hot.ts?t=1700000005000', line, column)).resolves.toBeUndefined();
    await served('/src/hot.ts');
    await expect(frame('/src/hot.ts?t=1700000004000', line, column)).resolves.toBeUndefined();
    await expect(frame('/src/hot.ts', line, column)).resolves.toBeUndefined();
    await expect(frame('/src/hot.ts?t=1700000005000', line, column)).resolves.toMatchObject({
      line: 10,
    });
  });
});

describe('what is mapped', () => {
  it('answers the line of a `.ts` file whose types were removed above it, with the lines around', async () => {
    const code = await served('/src/typed.ts');
    const { line, column } = place(code);
    expect(line).not.toBe(10);
    await expect(frame('/src/typed.ts', line, column)).resolves.toEqual({
      file: normalizePath(join(root, 'src/typed.ts')),
      path: 'src/typed.ts',
      line: 10,
      column: thrown.indexOf('new Error') + 1,
      first: 8,
      lines: ['', 'export const fail = (value: Removed): never => {', thrown, '};', ''],
    });
  });

  it('answers a module of a linked package outside the root', async () => {
    await served('/src/main.ts');
    const { line, column } = place(await served(fs('linked/index.ts')));
    await expect(frame(fs('linked/index.ts'), line, column)).resolves.toMatchObject({
      file: normalizePath(join(base, 'linked/index.ts')),
      path: '../linked/index.ts',
      line: 10,
    });
  });

  it('answers under `base`, and nothing for an address outside it', async () => {
    const based = await createServer(config({ base: '/app/' }));
    try {
      const { line, column } = place(await served('/src/typed.ts', based));
      await expect(frame('/app/src/typed.ts', line, column, based)).resolves.toMatchObject({
        path: 'src/typed.ts',
        line: 10,
      });
      await expect(frame('/src/typed.ts', line, column, based)).resolves.toBeUndefined();
      await expect(frame('/xyz/src/typed.ts', line, column, based)).resolves.toBeUndefined();
    } finally {
      await based.close();
    }
  });

  it('takes a path for an address and the timestamp of a first load', async () => {
    const { line, column } = place(await served('/src/typed.ts'));
    await expect(readFrame(server, query('/src/typed.ts', line, column))).resolves.toMatchObject({
      line: 10,
    });
  });

  it('finds a module by its file when the address has no query', async () => {
    const { line, column } = place(await served('/src/queried.ts?v=abc'));
    await expect(frame('/src/queried.ts', line, column)).resolves.toMatchObject({ line: 10 });
    await expect(frame(fs('app/src/queried.ts'), line, column)).resolves.toMatchObject({
      line: 10,
    });
    await expect(frame('/src/queried.ts?v=other', line, column)).resolves.toBeUndefined();
  });

  it('counts a module without a map as its own source and ends the lines at the file', async () => {
    await served('/src/plain.js');
    await expect(frame('/src/plain.js', 2, 9)).resolves.toMatchObject({
      line: 2,
      column: 9,
      first: 1,
      lines: ['export const plain = () => {', thrown, '};', ''],
    });
  });

  it.each([
    ['no-content.js', 'src/gone.ts', 1, []],
    ['short-content.js', 'src/short.ts', 5, []],
    ['rooted.js', 'src/deep/r s.ts', 1, ['r']],
  ])('answers %s from its map', async (name, path, line, lines) => {
    await served(`/src/${name}`);
    await expect(frame(`/src/${name}`)).resolves.toMatchObject({ path, line, lines });
  });
});

describe('over HTTP', () => {
  const ask = (
    port: number,
    headers: Record<string, string>,
  ): Promise<{ status?: number; allow?: string }> => {
    const path = `/__ecmact-devtools/frame${query(`${origin}/src/typed.ts`).search}`;
    return new Promise((resolve) => {
      request({ host: '127.0.0.1', port, path, headers }, (response) => {
        response.resume();
        resolve({
          status: response.statusCode,
          allow: response.headers['access-control-allow-origin'],
        });
      });
    });
  };

  it('answers no foreign host and lets no foreign origin read the answer', async () => {
    vi.stubEnv('VITEST', undefined);
    const http = await createServer(
      config({
        plugins: [createPlugin(root)],
        server: { host: '127.0.0.1', port: 0, ws: false },
      }),
    );
    vi.unstubAllEnvs();
    try {
      await http.listen();
      const address = http.httpServer?.address();
      if (!address || typeof address === 'string') throw new Error('no address');
      await served('/src/typed.ts', http);
      const local = `127.0.0.1:${address.port}`;
      await expect(ask(address.port, { Host: local })).resolves.toMatchObject({ status: 200 });
      await expect(ask(address.port, { Host: 'evil.example' })).resolves.toMatchObject({
        status: 403,
      });
      const foreign = await ask(address.port, { Host: local, Origin: 'http://evil.example' });
      expect(foreign.allow).toBeUndefined();
    } finally {
      await http.close();
    }
  });
});
