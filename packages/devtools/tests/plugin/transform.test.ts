import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, createServer, resolveConfig, transformWithOxc } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPlugin } from '@dev/plugin/plugin';
import { transformSource } from '@dev/plugin/transform';

/** A stand-in for `ecmact`: every factory gives an object that says what made it. */
const library = `
const make = (kind) => (...args) => ({ kind, args });
export const signal = make('signal');
export const computed = make('computed');
export const createStore = make('createStore');
export const createRouter = make('createRouter');
export const resource = make('resource');
export const em = new Proxy({}, { get: (_, tag) => (...args) => ({ tag, args }) });
`;

/** A fixture with every row of the table of G07 and the forms of the spike. The tag `[n]` marks a call that is made. */
const fixture = `import { signal, computed, createStore, createRouter, resource, em } from 'ecmact';
import { signal as s, em as tags } from 'ecmact';
import * as E from 'ecmact';
import { signal as own } from './reactive.mjs';

export const out: any[] = [];
const keep = <T>(value: T): T => (out.push(value), value);

const count = keep(signal(0));
`;

/** One row: a source fragment, and what the hook is told of the calls in it, `name` or `undefined` for none. */
type Row = [source: string, names: (string | undefined)[]];

/** The rows of the table of G07 and of the spike, each a statement of its own. */
const rows: Row[] = [
  // a declaration
  ['const a = signal(0);', ['a']],
  ['let b = signal<number>(0);', ['b']],
  ['var c = computed(() => 1);', ['c']],
  ['const d = createStore({});', ['d']],
  ['const e = createRouter({ routes: [] });', ['e']],
  ['const f = resource(() => 1);', ['f']],
  ['function g() { const inner = signal(1); return inner; } g();', ['inner']],
  ['for (const x of [1]) { const loop = signal(x); }', ['loop']],
  // an assignment and a class field
  ['let h: unknown; h = signal(0);', ['h']],
  ['let i: unknown; i ??= signal(0);', [undefined]],
  ['const j: any = {}; j.count = signal(0);', ['count']],
  [
    'class K { count = signal(0); #own = signal(1); static all = signal(2); "lit" = signal(3); set() { this.count = signal(4); this.#own = signal(5); } } new K().set();',
    ['all', 'count', '#own', 'lit', 'count', '#own'],
  ],
  // a property with a plain key
  ['const l = { count: signal(0), "quoted": signal(1), 7: signal(2) };', ['count', 'quoted', '7']],
  // every other direct call has a place and no name
  ['const items: unknown[] = []; items.push(signal(1));', [undefined]],
  ['const m = [signal(0)];', [undefined]],
  ['const n = () => signal(0); n();', [undefined]],
  ['const key = "k"; const o = { [key]: signal(0) };', [undefined]],
  ['const p: any = {}; p["k"] = signal(0);', [undefined]],
  ['const [q] = [signal(0)];', [undefined]],
  ['const { kind } = signal(0);', [undefined]],
  ['const r = true ? signal(0) : null;', [undefined]],
  ['class S { [Symbol.for("x")] = signal(0); } new S();', [undefined]],
  // a default value is one of the other calls
  ['const t = (value = signal(0)) => value; t();', [undefined]],
  ['const { u = signal(0) } = {} as any;', [undefined]],
  // wrappers of TypeScript and of parentheses
  ['const v = signal(0) as unknown;', ['v']],
  ['const w = signal(0) satisfies unknown;', ['w']],
  ['const x = signal(0)!;', ['x']],
  ['const y = (signal(0));', ['y']],
  ['const z = <unknown>signal(0);', ['z']],
  ['const aa = (signal as any)(0);', ['aa']],
  // another name and a namespace
  ['const bb = s(0);', ['bb']],
  ['const cc = E.signal(0);', ['cc']],
  ['const dd = E?.computed(() => 1);', ['dd']],
  // the elements of `em`
  ['const ee = em.Counter({}, "a");', [undefined]],
  ['const ff = tags.Card();', [undefined]],
  ['const gg = E.em.Box(em.Item());', [undefined, undefined]],
  ['const hh = em["Panel"]();', [undefined]],
  // nested calls
  ['const ii = createStore({ n: signal(0) });', ['ii', 'n']],
  ['const jj = signal(signal(0));', ['jj', undefined]],
  ['const kk = em.Box().args;', [undefined]],
  // calls that are not marked
  ['const { Counter } = em; const ll = Counter();', []],
  ['const mm = own(0);', []],
  ['const nn: any = null; const oo = nn?.signal(0);', []],
  ['const pp = (E as any)["signal"](0);', []],
  ['const qq = E.tags; const rr = new (Object as any)();', []],
  // a call in the middle of an optional chain keeps its short circuit
  ['const ss = (undefined as any)?.x; const tt = E?.em.Box().tag;', []],
  ['const uu = E?.em.Box();', [undefined]],
];

/** What the hook was told of one call. */
interface Mark {
  /** The declared name. */
  name: string | undefined;
  /** The file, from the root. */
  file: string;
  /** The line, from one. */
  line: number;
  /** The column, from one. */
  column: number;
}

/**
 * The position of an offset: the line and the column, both from one.
 *
 * @param code - The code.
 * @param offset - The offset.
 * @returns The position.
 */
const position = (code: string, offset: number): [number, number] => {
  const before = code.slice(0, offset).split('\n');
  return [before.length, (before.at(-1) as string).length + 1];
};

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Reads the mappings of a source map into segments of one source.
 *
 * @param mappings - The mappings.
 * @returns The segments: generated line and column, original line and column, from zero.
 */
const decode = (mappings: string): [number, number, number, number][] => {
  const segments: [number, number, number, number][] = [];
  let originalLine = 0;
  let originalColumn = 0;
  mappings.split(';').forEach((line, generatedLine) => {
    let generatedColumn = 0;
    for (const segment of line.split(',').filter(Boolean)) {
      const values: number[] = [];
      let value = 0;
      let shift = 0;
      for (const char of segment) {
        const digit = digits.indexOf(char);
        value += (digit & 31) << shift;
        if (digit & 32) {
          shift += 5;
          continue;
        }
        values.push(value & 1 ? -(value >>> 1) : value >>> 1);
        value = 0;
        shift = 0;
      }
      generatedColumn += values[0] as number;
      originalLine += (values[2] ?? 0) as number;
      originalColumn += (values[3] ?? 0) as number;
      segments.push([generatedLine, generatedColumn, originalLine, originalColumn]);
    }
  });
  return segments;
};

/** The tokens of a source, as a debugger would want them: words, strings, the longer operators and single characters. */
const tokens = /[\p{ID_Continue}$]+|"[^"\n]*"|'[^'\n]*'|=>|\?\?=|\?\.|\S/gu;

/**
 * Checks that every token of the original has a segment that points at it from the same token of the new code.
 *
 * @param original - The source.
 * @param code - The new code.
 * @param mappings - Its mappings.
 */
const expectExactMap = (original: string, code: string, mappings: string): void => {
  const segments = decode(mappings);
  const lines = code.split('\n');
  const found = new Map<string, string>();
  for (const [line, column, originalLine, originalColumn] of segments) {
    found.set(`${originalLine}:${originalColumn}`, (lines[line] as string).slice(column));
  }
  original.split('\n').forEach((text, line) => {
    for (const match of text.matchAll(tokens)) {
      expect(found.get(`${line}:${match.index}`), `${line + 1}: ${match[0]}`).toSatisfy(
        (after: string | undefined) =>
          after !== undefined && (after.startsWith(match[0]) || after.startsWith('__em_mark__(')),
      );
    }
  });
};

/**
 * Marks a fixture and gives the result, which must exist.
 *
 * @param code - The source.
 * @param id - The path.
 * @returns The new code and its parsed map.
 */
const mark = (
  code: string,
  id = '/app/src/a.ts',
): { code: string; map: { sources: string[]; sourcesContent: string[]; mappings: string } } => {
  const result = transformSource(code, id, '/app');
  if (!result) throw new Error('nothing marked');
  return { code: result.code, map: JSON.parse(result.map as string) };
};

let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'ecmact-devtools-transform-'));
  await mkdir(join(folder, 'node_modules', 'ecmact'), { recursive: true });
  await writeFile(
    join(folder, 'node_modules', 'ecmact', 'package.json'),
    '{"name":"ecmact","type":"module","exports":"./index.js"}',
  );
  await writeFile(join(folder, 'node_modules', 'ecmact', 'index.js'), library);
  await writeFile(join(folder, 'reactive.mjs'), "export { signal } from 'ecmact';\n");
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** The source of the whole fixture: the head, and every row inside a block of its own. */
const source = `${fixture}${rows.map(([row], index) => `{\n  out.push(${index});\n  ${row}\n}`).join('\n')}\n`;

/**
 * Writes a module of the fixture folder and imports it.
 *
 * @param name - The file name, without the extension.
 * @param code - The TypeScript code.
 * @returns What the module exports.
 */
const run = async (name: string, code: string): Promise<{ out: unknown[] }> => {
  const file = join(folder, `${name}.mjs`);
  await writeFile(file, (await transformWithOxc(code, `${name}.ts`)).code);
  return import(/* @vite-ignore */ pathToFileURL(file).href);
};

describe('the table of G07', () => {
  it('tells the hook the name, the file and the place of each call', async () => {
    const marked = mark(source);
    const told: Mark[] = [];
    const got: unknown[] = [];
    vi.stubGlobal('__ECMACT_DEVTOOLS__', {
      mark: (value: unknown, name: string, file: string, line: number, column: number) => {
        got.push(value);
        told.push({ name, file, line, column });
      },
    });
    await run('hooked', marked.code);
    vi.unstubAllGlobals();

    const expected = rows.flatMap(([, names]) => names);
    const lines = source.split('\n');
    const byRow = rows.map(([row, names], index) => {
      const line = lines.indexOf(`  out.push(${index});`) + 2;
      expect(lines[line - 1]).toBe(`  ${row}`);
      return { line, names };
    });
    const sorted = (list: unknown[]): string[] => list.map(String).sort();
    for (const { line, names } of byRow) {
      const ofRow = told.filter((entry) => entry.line === line);
      expect(sorted(ofRow.map((entry) => entry.name)), lines[line - 1]).toEqual(sorted(names));
      for (const entry of ofRow) {
        expect(entry.file).toBe('src/a.ts');
        expect((lines[line - 1] as string).slice(entry.column - 1)).toMatch(
          /^[(<]*(signal|s|computed|createStore|createRouter|resource|em|tags|E)\b/,
        );
      }
    }
    // the head of the fixture has one call too
    expect(told).toHaveLength(expected.length + 1);
    expect(got.every((value) => typeof value === 'object')).toBe(true);
  });

  it('places a call by its line and column, from one', () => {
    const marked = mark("import { signal } from 'ecmact';\nconst count = signal(0);\n");
    expect(marked.code).toContain('__em_mark__(signal(0),"count",2,15)');
    expect(position("import { signal } from 'ecmact';\nconst count = signal(0);\n", 47)).toEqual([
      2, 15,
    ]);
  });

  it('gives the same values with no hook on the global and throws nothing', async () => {
    const original = await run('original', source);
    const marked = await run('marked', mark(source).code);
    expect(marked.out).toEqual(original.out);
    expect(marked.out.length).toBeGreaterThan(rows.length);
  });

  it('gives the values back with a hook of another tool that has no `mark`', async () => {
    const original = await run('bare', source);
    vi.stubGlobal('__ECMACT_DEVTOOLS__', { protocol: 1 });
    const marked = await run('foreign', mark(source).code);
    vi.unstubAllGlobals();
    expect(marked.out).toEqual(original.out);
  });
});

describe('the source map', () => {
  it('leads from every token to its own line and column', () => {
    const marked = mark(source);
    expect(marked.map.sources).toEqual(['/app/src/a.ts']);
    expect(marked.map.sourcesContent).toEqual([source]);
    expectExactMap(source, marked.code, marked.map.mappings);
  });

  it('counts a surrogate pair and `\\r\\n` as the source does', () => {
    const code =
      "import { signal } from 'ecmact';\r\nconst 𝑥 = '🙂'; const a = signal(𝑥);\r\nsignal('é');";
    const marked = mark(code);
    expect(marked.code).toContain('__em_mark__(signal(𝑥),"a",2,28)');
    expectExactMap(code, marked.code, marked.map.mappings);
  });

  it('keeps the helper on a line of its own after a trailing comment', () => {
    const code = "import { signal } from 'ecmact';\nsignal(0); // end";
    expect(mark(code).code.split('\n').at(-2)).toMatch(/^;function __em_mark__/);
  });

  it('survives the transforms of Vite on the dev server', async () => {
    const root = await mkdtemp(join(folder, 'served-'));
    const code =
      "import { signal } from 'ecmact';\ninterface A {\n  a: number;\n}\nconst count: A = signal(0) as never; export { count };\n";
    await writeFile(join(root, 'a.ts'), code);
    vi.stubEnv('VITEST', undefined);
    const server = await createServer({
      configFile: false,
      root,
      mode: 'development',
      logLevel: 'silent',
      plugins: [createPlugin(folder)],
      resolve: { alias: { ecmact: join(folder, 'node_modules', 'ecmact', 'index.js') } },
      server: { middlewareMode: true, ws: false },
    });
    try {
      const result = await server.transformRequest('/a.ts');
      const mappings = (result?.map as { mappings: string }).mappings;
      const lines = (result?.code as string).split('\n');
      const at = lines.findIndex((line) => line.includes('__em_mark__(signal(0)'));
      const column = (lines[at] as string).indexOf('signal(0)');
      const segment = decode(mappings)
        .filter(([line, from]) => line === at && from <= column)
        .at(-1) as [number, number, number, number];
      expect([segment[2], segment[3]]).toEqual([4, 17]);
    } finally {
      await server.close();
      vi.unstubAllEnvs();
    }
  });
});

describe('what is left alone', () => {
  const imports = "import { signal } from 'ecmact';\n";

  it('leaves a file with nothing to mark', () => {
    for (const code of [
      'const count = signal(0);',
      "import { signal } from './own';\nsignal(0);",
      "import type { signal } from 'ecmact';\nsignal(0);",
      "import { type signal } from 'ecmact';\nsignal(0);",
      "import { effect } from 'ecmact';\neffect(() => 1);",
      "import ecmact from 'ecmact';\necmact.signal(0);",
      `${imports}export { signal };`,
    ]) {
      expect(transformSource(code, '/app/a.ts', '/app'), code).toBeUndefined();
    }
  });

  it('leaves a file that does not parse, so the dev server goes on', () => {
    expect(transformSource(`${imports}const = signal(0);`, '/app/a.ts', '/app')).toBeUndefined();
  });

  it('marks the files of the project only, by their extension', () => {
    const code = `${imports}signal(0);`;
    for (const id of [
      '/app/node_modules/lib/a.ts',
      '/app/a.css',
      '/app/a.vue',
      '/app/index.html?html-proxy&index=0.js',
      '\0virtual.js',
      'virtual:entry.js',
    ]) {
      expect(transformSource(code, id, '/app'), id).toBeUndefined();
    }
    for (const id of ['/app/a.tsx?t=1', '/app/a.js', '/app/a.jsx', '/app/a.mts', '/app/a.mjs']) {
      expect(transformSource(code, id, '/app'), id).toBeDefined();
    }
  });

  it('names a file outside the root by its way from the root', () => {
    expect(mark(`${imports}signal(0);`, '/packages/shared/a.ts').code).toContain(
      '"../packages/shared/a.ts"',
    );
  });

  it('reads JSX in a `.tsx` file', () => {
    const code = `${imports}const a = <b>{signal(0)}</b>;`;
    expect(mark(code, '/app/a.tsx').code).toContain('__em_mark__(signal(0)');
  });

  it('gives no name to a form that is not in the table', () => {
    const forms = [
      'let a: any = 0; a += signal(0);',
      'const b = ([c]: any = signal(0)) => c;',
      'const d = signal(0)();',
    ];
    const marked = mark(`${imports}${forms.join('\n')}`);
    expect(marked.code.match(/__em_mark__\(signal\(0\),void 0/g)).toHaveLength(forms.length);
  });

  it('marks an accessor field under its name', () => {
    const code = `${imports}class A { accessor count = signal(0); }`;
    expect(mark(code).code).toContain('__em_mark__(signal(0),"count",');
  });

  it('reads an import under a quoted name, and leaves other members and calls of a call', () => {
    const code = `import { 'signal' as q, em } from 'ecmact';\nimport * as E from 'ecmact';\nq(0);\n(E as any)['em'].Box();\n(E as any).other.Box();\nq()();`;
    const marked = mark(code).code;
    expect(marked).toContain('__em_mark__(q(0),void 0,3,1)');
    expect(marked).toContain('__em_mark__(q(),void 0,6,1)');
    expect(marked.match(/__em_mark__\(/g)).toHaveLength(3);
  });

  it('keeps a space between a keyword and the mark', async () => {
    const code = `${imports}export const f = () => { if (1) return(signal)(0); };\nexport default(signal)(1);\nexport const t = typeof(signal)(2);\n`;
    const marked = mark(code);
    expect(marked.code).toContain('return __em_mark__(');
    expect(marked.code).toContain('default __em_mark__(');
    expectExactMap(code, marked.code, marked.map.mappings);
    const made = (await run('spaced', marked.code)) as unknown as { f: () => unknown; t: string };
    expect([made.f(), made.t]).toEqual([{ kind: 'signal', args: [0] }, 'object']);
  });

  it('leaves a file that is marked already, as with the plugin listed twice', () => {
    const marked = mark(`${imports}signal(0);`).code;
    expect(transformSource(marked, '/app/a.ts', '/app')).toBeUndefined();
  });

  it('leaves a tree too deep to walk, and the dev server goes on', () => {
    const code = `${imports}signal(0);\nconst long = ${"'x' + ".repeat(20000)}'x';`;
    expect(() => transformSource(code, '/app/a.ts', '/app')).not.toThrow();
  });

  it('marks a parameter that shadows a factory, which changes nothing', () => {
    const code = `${imports}const f = (signal: () => number) => signal();`;
    expect(mark(code).code).toContain('__em_mark__(signal(),void 0,');
  });
});

describe('a build', () => {
  it('gets no transform', async () => {
    const root = await mkdtemp(join(folder, 'built-'));
    await writeFile(join(root, 'index.html'), '<script type="module" src="/a.ts"></script>');
    await writeFile(join(root, 'a.ts'), source);
    await writeFile(join(root, 'reactive.mjs'), "export { signal } from 'ecmact';\n");
    vi.stubEnv('VITEST', undefined);
    const config = {
      configFile: false as const,
      root,
      logLevel: 'silent' as const,
      mode: 'production',
      plugins: [createPlugin(folder)],
      build: { rolldownOptions: { external: ['ecmact'] } },
    };
    const resolved = await resolveConfig(config, 'build', 'production', 'production');
    await build(config);
    vi.unstubAllEnvs();
    expect(resolved.plugins.some(({ name }) => name === 'ecmact-devtools')).toBe(false);
    const dist = join(root, 'dist');
    const built = (await readdir(dist, { recursive: true })).filter((name) => name.endsWith('.js'));
    expect(built).not.toHaveLength(0);
    for (const name of built) {
      await expect(readFile(join(dist, name), 'utf8')).resolves.not.toContain('__em_mark__');
    }
  });
});
