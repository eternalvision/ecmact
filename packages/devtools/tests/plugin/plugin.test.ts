import { mkdir, mkdtemp, realpath, rm, writeFile, readFile, readdir } from 'node:fs/promises';
import { get as request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  build,
  createServer,
  preview,
  resolveConfig,
  type InlineConfig,
  type ViteDevServer,
} from 'vite';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlugin } from '@dev/plugin/plugin';
import { readFrame } from '@dev/plugin/frame';
import { transformSource } from '@dev/plugin/transform';
import type { DevtoolsPluginOptions } from '@dev/plugin/options';

vi.mock('@dev/plugin/frame', () => ({ readFrame: vi.fn() }));
vi.mock('@dev/plugin/transform', () => ({ transformSource: vi.fn() }));

const page = '<!doctype html><html><head><title>t</title></head><body></body></html>';
let root: string;
let files: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'ecmact-devtools-app-'));
  files = await mkdtemp(join(tmpdir(), 'ecmact-devtools-files-'));
  await writeFile(join(root, 'index.html'), page);
  await writeFile(join(root, 'main.ts'), 'export const a: number = 1;\n');
  await writeFile(join(files, 'agent.js'), '/* agent */\n');
  await writeFile(join(files, 'ui.js'), '/* ui */\n');
  // bytes that no text is made of: a font read as text would come out longer
  await writeFile(
    join(files, 'geist-latin.woff2'),
    Uint8Array.from([0x77, 0x4f, 0x46, 0x32, 0xff]),
  );
  await writeFile(join(files, 'geist-mono-latin.woff2'), 'wOF2');
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
  await rm(files, { recursive: true, force: true });
});

// The plugin leaves Vitest out, so the tests of what it does on a dev server hide that they run under it.
beforeEach(() => {
  vi.stubEnv('VITEST', undefined);
  vi.mocked(readFrame).mockReset();
  vi.mocked(transformSource).mockReset();
  return () => vi.unstubAllEnvs();
});

const config = (options?: DevtoolsPluginOptions, more: InlineConfig = {}): InlineConfig => ({
  configFile: false,
  root,
  logLevel: 'silent',
  mode: 'development',
  plugins: [createPlugin(files, options)],
  ...more,
  server: { host: '127.0.0.1', port: 0, ws: false },
});

const serve = async <T>(
  inline: InlineConfig,
  run: (server: ViteDevServer, origin: string) => Promise<T>,
): Promise<T> => {
  const server = await createServer(inline);
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('no address');
    return await run(server, `http://127.0.0.1:${address.port}`);
  } finally {
    await server.close();
  }
};

const html = (inline: InlineConfig): Promise<string> =>
  serve(inline, async (_server, origin) => (await fetch(`${origin}${inline.base ?? '/'}`)).text());

const headOf = (text: string): string[] =>
  [...text.slice(text.indexOf('<head>') + 6).matchAll(/<(script|meta|title)\b[^>]*>/gi)].map(
    ([tag]) => tag,
  );

const present = (command: 'serve' | 'build', mode: string, isPreview = false): Promise<boolean> =>
  resolveConfig(config(undefined, { mode }), command, mode, mode, isPreview).then((resolved) =>
    resolved.plugins.some(({ name }) => name === 'ecmact-devtools'),
  );

describe('where the plugin acts', () => {
  it('acts on the dev server', async () => {
    await expect(present('serve', 'development')).resolves.toBe(true);
  });

  it('is left out of `vite build` and `vite preview`', async () => {
    await expect(present('build', 'production')).resolves.toBe(false);
    await expect(present('serve', 'production', true)).resolves.toBe(false);
  });

  it('is left out under Vitest, by the mode and by the variable', async () => {
    await expect(present('serve', 'test')).resolves.toBe(false);
    vi.stubEnv('VITEST', 'true');
    await expect(present('serve', 'development')).resolves.toBe(false);
  });

  it('leaves no trace and no message in a build or a preview, also with a bad option', async () => {
    await writeFile(
      join(root, 'index.html'),
      page.replace('<body>', '<body><script type="module" src="/main.ts"></script>'),
    );
    const bad = config({ shortcut: 'E' }, { mode: 'production' });
    await build(bad);
    const dist = join(root, 'dist');
    const names = await readdir(dist, { recursive: true });
    for (const name of names.filter((entry) => /\.(html|js)$/.test(entry))) {
      await expect(readFile(join(dist, name), 'utf8')).resolves.not.toContain('ecmact-devtools');
    }
    const previewed = await preview({ ...bad, preview: { host: '127.0.0.1', port: 0 } });
    try {
      const address = previewed.httpServer.address();
      if (!address || typeof address === 'string') throw new Error('no address');
      const text = await (await fetch(`http://127.0.0.1:${address.port}/`)).text();
      expect(text).not.toContain('ecmact-devtools');
    } finally {
      await previewed.close();
      await writeFile(join(root, 'index.html'), page);
    }
  });

  it('stops the dev server at its start on a bad shortcut', async () => {
    await expect(createServer(config({ shortcut: 'Alt+Shift' }))).rejects.toThrow(
      'invalid shortcut "Alt+Shift"',
    );
  });
});

describe('the tags', () => {
  it('puts the classic script and then the module first in <head>', async () => {
    const tags = headOf(await html(config()));
    expect(tags[0]).toMatch(
      /^<script data-root="[^"]*ecmact-devtools-app-[^"]*" src="\/__ecmact-devtools\/agent\.js">$/,
    );
    expect(tags[1]).toMatch(
      /^<script type="module" data-ecmact-devtools="" data-corner="bottom-left" data-shortcut="Alt\+Shift\+E" data-start="[0-9a-f-]{36}" src="\/__ecmact-devtools\/ui\.js">$/,
    );
    expect(tags.slice(2).join()).toContain('/@vite/client');
  });

  it('writes `base` once', async () => {
    const text = await html(config(undefined, { base: '/app/' }));
    expect(text).toContain('src="/app/__ecmact-devtools/agent.js"');
    expect(text).toContain('src="/app/__ecmact-devtools/ui.js"');
    expect(text).not.toContain('/app/app/');
  });

  it('tells the interface the corner, the shortcut and which start of the server this is', async () => {
    const tag = async (options?: DevtoolsPluginOptions): Promise<string> =>
      headOf(await html(config(options)))[1] as string;
    const first = await tag({ corner: 'top-right', shortcut: 'ctrl+alt+meta+shift+k' });
    expect(first).toContain('data-corner="top-right"');
    expect(first).toContain('data-shortcut="Ctrl+Alt+Shift+Meta+K"');
    const none = await tag({ shortcut: false });
    expect(none).not.toContain('data-shortcut');
    const start = /data-start="([^"]+)"/;
    expect(start.exec(none)?.[1]).not.toBe(start.exec(first)?.[1]);
  });

  it('gives the tags the nonce of `html.cspNonce`', async () => {
    const text = await html(config(undefined, { html: { cspNonce: 'n0nce' } }));
    for (const tag of headOf(text).filter((entry) => entry.includes('__ecmact-devtools'))) {
      expect(tag.match(/nonce="n0nce"/g)).toHaveLength(1);
    }
    expect(text.match(/__ecmact-devtools/g)).toHaveLength(2);
  });
});

describe('the host services', () => {
  const get = (path: string, base = '/'): Promise<{ status: number; type: string; body: string }> =>
    serve(config(undefined, { base }), async (_server, origin) => {
      const response = await fetch(`${origin}${path}`);
      return {
        status: response.status,
        type: response.headers.get('content-type') ?? '',
        body: await response.text(),
      };
    });

  it.each(['/', '/app/', '/my app/'])('serves the two scripts under %s', async (base) => {
    await expect(get(`${base}__ecmact-devtools/agent.js`, base)).resolves.toEqual({
      status: 200,
      type: 'text/javascript; charset=utf-8',
      body: '/* agent */\n',
    });
    await expect(get(`${base}__ecmact-devtools/ui.js?v=1`, base)).resolves.toMatchObject({
      status: 200,
      body: '/* ui */\n',
    });
  });

  it('serves the two fonts of the panel as the bytes they are', async () => {
    await serve(config(), async (_server, origin) => {
      const response = await fetch(`${origin}/__ecmact-devtools/geist-latin.woff2`);
      expect(response.headers.get('content-type')).toBe('font/woff2');
      expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
        0x77, 0x4f, 0x46, 0x32, 0xff,
      ]);
      const mono = await fetch(`${origin}/__ecmact-devtools/geist-mono-latin.woff2`);
      expect(mono.status).toBe(200);
    });
  });

  it('serves the script of its own tag under a `base` that is encoded in the address', async () => {
    await serve(config(undefined, { base: '/my app/' }), async (_server, origin) => {
      const text = await (await fetch(`${origin}/my%20app/`)).text();
      const src = /src="([^"]*agent\.js)"/.exec(text)?.[1];
      await expect((await fetch(`${origin}${src}`)).text()).resolves.toBe('/* agent */\n');
    });
  });

  // the list of the scripts is closed, so no other file of the folder or beside it is reachable
  it.each(['nothing.js', '', 'plugin.ts', 'agent.js.map', '..%2fagent.js'])(
    'answers 404 for %j',
    async (name) => {
      await expect(get(`/__ecmact-devtools/${name}`)).resolves.toMatchObject({ status: 404 });
    },
  );

  it('stands behind the host check of Vite', async () => {
    await serve(config(), async (_server, origin) => {
      const status = await new Promise((resolve) => {
        const options = { headers: { Host: 'evil.example' } };
        request(`${origin}/__ecmact-devtools/agent.js`, options, (response) => {
          response.resume();
          resolve(response.statusCode);
        });
      });
      expect(status).toBe(403);
    });
  });

  it('leaves every other address to the dev server', async () => {
    await expect(get('/main.ts')).resolves.toMatchObject({ status: 200 });
  });

  it('answers `frame` with what the reader gives, and 404 without it', async () => {
    await expect(get('/__ecmact-devtools/frame?url=a')).resolves.toMatchObject({ status: 404 });
    vi.mocked(readFrame).mockResolvedValue({ line: 2 });
    await expect(get('/__ecmact-devtools/frame?url=a')).resolves.toEqual({
      status: 200,
      type: 'application/json; charset=utf-8',
      body: '{"line":2}',
    });
    expect(vi.mocked(readFrame).mock.lastCall?.[1].searchParams.get('url')).toBe('a');
  });

  it('answers 500 when a file cannot be read or the reader fails', async () => {
    vi.mocked(readFrame).mockRejectedValue(new Error('broken'));
    await expect(get('/__ecmact-devtools/frame')).resolves.toMatchObject({ status: 500 });
  });
});

describe('the transform', () => {
  it('asks for every module before the others and keeps its answer', async () => {
    vi.mocked(transformSource).mockImplementation((code) =>
      code.includes('const a') ? { code: 'export const a = 2;', map: null } : undefined,
    );
    await serve(config(), async (server) => {
      const result = await server.transformRequest('/main.ts');
      expect(result?.code).toContain('a = 2');
      expect(transformSource).toHaveBeenCalledWith(
        'export const a: number = 1;\n',
        expect.stringMatching(/main\.ts$/),
        server.config.root,
      );
    });
  });

  it('marks before an earlier `pre` plugin has moved the lines, and leaves the cache of Vite', async () => {
    const seen: string[] = [];
    const shift = {
      name: 'shift',
      enforce: 'pre' as const,
      transform: (code: string) => `// moved\n${code}`,
    };
    vi.mocked(transformSource).mockImplementation((code, id) => {
      seen.push(`${id.split('/').slice(-2).join('/')} ${code.split('\n')[0]}`);
      return undefined;
    });
    // as Vite gives the ids: without the links of the system's folder for temporary files
    const cacheDir = join(await realpath(root), 'cache');
    await mkdir(cacheDir, { recursive: true });
    await writeFile(join(cacheDir, 'dep.ts'), 'export const b = 1;\n');
    const inline = config(undefined, { cacheDir });
    await serve({ ...inline, plugins: [shift, createPlugin(files)] }, async (server) => {
      await server.transformRequest('/main.ts');
      await server.transformRequest('/cache/dep.ts');
    });
    expect(seen).toContainEqual(expect.stringMatching(/main\.ts export const a: number = 1;$/));
    expect(seen.filter((entry) => entry.startsWith('cache/'))).toEqual([]);
  });
});
