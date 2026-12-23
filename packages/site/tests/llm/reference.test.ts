/// <reference types="node" />
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { allFiles, builtFiles, differences, textFiles } from '@site/llm/reference';
import { overBudget } from '@site/llm/manifest';
import { exportedNames, references } from '@site/llm/types';
import {
  describeText,
  importWorker,
  listSiteReference,
  readPackList,
  readRepository,
  readSite,
  readDeclarations,
  readReference,
  referenceInput,
  writeReference,
} from '@tests/llm/disk';

const mode = process.env.ECMACT_LLM;
const command = 'npm run build && npm run llm';

const declarations = new Map([
  ['index.d.ts', "export { signal } from './signal';"],
  ['signal.d.ts', 'export declare const signal: 1;'],
]);

const input = {
  ...referenceInput(),
  areas: { Signals: [{ name: 'signal' }] },
};

/**
 * Makes the message of a failed comparison.
 *
 * @param changed - The files that differ.
 * @returns The message: the files and the command that rewrites them.
 */
const stale = (changed: string[]) =>
  `Not up to date: ${changed.map((name) => `llm/${name}`).join(', ')}. Run: ${command}`;

/**
 * Lists the size of every file.
 *
 * @param files - The files.
 * @returns The path and the size of each.
 */
const sizes = (files: ReadonlyMap<string, string>) =>
  [...files].map(([path, text]) => ({ path, bytes: describeText(text).bytes }));

describe('textFiles', () => {
  it('has a file per guide, the examples and the index', () => {
    expect([...textFiles(input).keys()]).toEqual([
      ...input.pages.map((page) => `${page.slug}.md`),
      'examples.md',
      'llms.txt',
    ]);
  });
});

describe('allFiles', () => {
  it('adds the declarations, the full text and the manifest of the other files', () => {
    const files = allFiles(input, declarations, describeText);
    const manifest = JSON.parse(files.get('manifest.json')!) as { files: { path: string }[] };
    expect(manifest.files.map((file) => file.path).sort()).toEqual(
      [...files.keys()].filter((name) => name !== 'manifest.json').sort(),
    );
    expect(files.get('llms-full.txt')).toContain('export declare const signal: 1;');
    expect(files.get('llms-full.txt')).not.toMatch(/\]\([\w-]+\.md/);
  });

  it('writes the same bytes twice, with no path of the machine', () => {
    const [first, second] = [1, 2].map(() => allFiles(input, declarations, describeText));
    expect(second).toEqual(first);
    for (const text of first!.values()) expect(text).not.toContain(process.cwd());
  });
});

describe('differences', () => {
  const fresh = new Map([
    ['a.md', '1'],
    ['b.md', '2'],
  ]);

  it('names a changed, a missing and an extra file', () => {
    const committed = new Map([
      ['a.md', 'old'],
      ['c.md', '3'],
    ]);
    expect(differences(fresh, committed)).toEqual(['a.md', 'b.md', 'c.md']);
  });

  it('asks only for the presence of a file that is not made', () => {
    const committed = new Map([...fresh, ['types.md', 'any']]);
    expect(differences(fresh, committed, ['types.md', 'manifest.json'])).toEqual(['manifest.json']);
  });
});

describe('the folder', () => {
  it('is written and read without what does not belong to it', () => {
    const folder = mkdtempSync(join(tmpdir(), 'llm-'));
    writeFileSync(join(folder, 'old.md'), 'old');
    writeFileSync(join(folder, '.DS_Store'), '');
    mkdirSync(join(folder, 'sub'));
    expect([...readReference(folder)].sort()).toEqual([
      ['old.md', 'old'],
      ['sub', ''],
    ]);
    writeReference(new Map([['new.md', 'new']]), folder);
    expect([...readReference(folder)]).toEqual([['new.md', 'new']]);
    rmSync(folder, { recursive: true });
  });
});

describe('api.md', () => {
  it('lists every export of the guide api once, with its guide', () => {
    const whole = referenceInput();
    const text = textFiles(whole).get('api.md')!;
    for (const entry of Object.values(whole.areas).flat()) {
      const rows = text.split('\n').filter((line) => line.startsWith(`| \`${entry.name}\` |`));
      expect(rows, entry.name).toHaveLength(1);
      expect(rows[0]).toMatch(/\| \[docs\]\([\w-]+\.md\) \|$/);
    }
  });
});

describe('the reference in llm/', () => {
  it.runIf(mode === undefined)('matches the sources that need no build', () => {
    const changed = differences(textFiles(referenceInput()), readReference(), builtFiles);
    expect(changed, stale(changed)).toEqual([]);
    expect(overBudget(sizes(readReference()))).toEqual([]);
  });

  it.runIf(mode !== 'write')('has the version of the package', () => {
    const manifest = JSON.parse(readReference().get('manifest.json')!) as { version: string };
    expect(manifest.version, `Run: ${command}`).toBe(referenceInput().version);
  });

  it.runIf(mode === 'full')('ships with the package, without the full text', () => {
    const paths = readPackList();
    const shipped = [...readReference().keys()].filter((name) => name !== 'llms-full.txt');
    expect(paths.filter((path) => path.startsWith('llm/')).sort()).toEqual(
      shipped.map((name) => `llm/${name}`).sort(),
    );
    const other = paths.filter(
      (path) => !/^(llm\/|dist\/|(package\.json|README\.md|LICENSE)$)/.test(path),
    );
    expect(other).toEqual([]);
  });

  it.runIf(mode === 'full')('matches the sources and the build', () => {
    const files = allFiles(referenceInput(), readDeclarations(), describeText);
    const changed = differences(files, readReference());
    expect(changed, stale(changed)).toEqual([]);
    expect(overBudget(sizes(files))).toEqual([]);
  });

  it.runIf(mode === 'full')('has one entry per export and keeps its links and marks', () => {
    const built = readDeclarations();
    const files = allFiles(referenceInput(), built, describeText);
    const types = files.get('types.md')!;
    const entries = [...types.matchAll(/^### `(\w+)`$/gm)].map((match) => match[1]!);
    expect(entries.sort()).toEqual(exportedNames(built).sort());
    for (const name of ['show', 'match', 'virtualList', 'defineRoute']) {
      const block = types.split(`### \`${name}\`\n`)[1]!.split('\n### ')[0]!;
      expect(block, name).toContain('@since 3.2.0');
    }
    for (const name of ['VirtualListOptions', 'DataRoute', 'DataContext', 'LoadContext']) {
      const block = types.split(`### \`${name}\`\n`)[1]!.split('\n### ')[0]!;
      expect(block, name).toContain('@since 3.2.0');
    }
    const broken: string[] = [];
    for (const [name, text] of files) {
      if (!name.endsWith('.md')) continue;
      for (const [, file, id] of text.matchAll(/\]\(([\w-]+\.md)(?:#([\w-]+))?\)/g)) {
        const target = files.get(file!);
        if (!target || (id && !target.includes(`<a id="${id}"></a>`))) {
          broken.push(`${name} -> ${file}#${id ?? ''}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it.runIf(mode === 'full')('shows every declaration of the build that a block refers to', () => {
    const built = readDeclarations();
    const declared = new Set(
      [...built].flatMap(([path, text]) =>
        ts
          .createSourceFile(path, text, ts.ScriptTarget.Latest, true)
          .statements.flatMap((statement) => {
            if (ts.isVariableStatement(statement)) {
              return statement.declarationList.declarations.map((item) => item.name.getText());
            }
            const name = (statement as ts.DeclarationStatement).name;
            return name && ts.isIdentifier(name) && !ts.isModuleDeclaration(statement)
              ? [name.text]
              : [];
          }),
      ),
    );
    const exported = new Set(exportedNames(built));
    const types = allFiles(referenceInput(), built, describeText).get('types.md')!;
    const missing = new Set<string>();
    for (const [, code] of types.matchAll(/^```ts\n([\s\S]*?)\n```$/gm)) {
      const source = ts.createSourceFile('block.d.ts', code!, ts.ScriptTarget.Latest, true);
      const own = new Set(
        [...code!.matchAll(/\b(?:type|interface|class|const|function) (\w+)/g)].map((m) => m[1]),
      );
      const parameters = new Set<string>();
      const visit = (node: ts.Node): void => {
        if (ts.isTypeParameterDeclaration(node)) parameters.add(node.name.text);
        ts.forEachChild(node, visit);
      };
      visit(source);
      for (const { name } of references(source)) {
        if (declared.has(name) && !exported.has(name) && !own.has(name) && !parameters.has(name)) {
          missing.add(name);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it.runIf(mode === 'write')('is written', () => {
    const files = allFiles(referenceInput(), readDeclarations(), describeText);
    writeReference(files);
    expect(overBudget(sizes(files))).toEqual([]);
  });
});

describe.runIf(mode === 'full')('the reference in the built site', () => {
  const index = readSite('index.html');
  if (!index && process.env.ECMACT_LLM_SITE !== 'required') {
    console.warn('packages/site/dist is missing, the built site is not checked: npm run build:all');
    it.skip('is not checked: packages/site/dist is missing, run `npm run build:all`', () => {});
    return;
  }
  const base = process.env.SITE_BASE ?? '/';
  const rebuild = 'packages/site/dist is stale. Run: npm run build --workspace packages/site';

  it('is read from a build under the base of this run', () => {
    expect(index?.toString(), 'Run: npm run build:all').toContain(`src="${base}assets/`);
  });

  it('serves every file of llm/ byte for byte, the two indexes at the root too', () => {
    const names = [...readReference().keys()];
    expect(listSiteReference().sort(), rebuild).toEqual([...names].sort());
    const served = [...names.map((name) => `llm/${name}`), 'llms.txt', 'llms-full.txt'];
    const changed = served.filter((path) => {
      const source = path.startsWith('llm/') ? path : `llm/${path}`;
      return !readSite(path)?.equals(readRepository(source));
    });
    expect(changed, rebuild).toEqual([]);
  });

  it('resolves every link of llms.txt', () => {
    const links = [
      ...readReference()
        .get('llms.txt')!
        .matchAll(/\]\(https:\/\/ecmact\.dev\/([^)#]+)/g),
    ];
    expect(links.length).toBeGreaterThan(0);
    expect(
      links.map((link) => link[1]!).filter((path) => !readSite(path)),
      rebuild,
    ).toEqual([]);
  });
});

describe('the docs Worker', () => {
  /** The script of the Worker, as far as a test calls it. */
  interface Worker {
    fetch: (request: Request, env: { ASSETS: { fetch: () => Response } }) => Promise<Response>;
  }

  const answer = async (asset: Response) => {
    const worker = (await importWorker('docs')) as Worker;
    const request = new Request('https://ecmact.dev/llm/x.md');
    return worker.fetch(request, { ASSETS: { fetch: () => asset } });
  };

  it('passes a file of the reference on', async () => {
    const asset = new Response('# Signals', { headers: { 'content-type': 'text/markdown' } });
    expect(await answer(asset)).toBe(asset);
  });

  it('passes on an answer without a content type, such as a 304', async () => {
    const asset = new Response(null, { status: 304 });
    expect(await answer(asset)).toBe(asset);
  });

  it('answers 404 where the assets fall back to the page of the app', async () => {
    const page = new Response('<!doctype html>', {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    const response = await answer(page);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('runs before the assets for the reference only', () => {
    const config = readRepository('workers/docs/wrangler.jsonc').toString();
    expect(config).toContain('"main": "./index.js"');
    expect(config).toContain('"binding": "ASSETS"');
    expect(config).toContain('"run_worker_first": ["/llm/*"]');
  });

  it('has its build checked in CI, where a missing site fails the run', () => {
    expect(readRepository('.github/workflows/ci.yml').toString()).toContain(
      'ECMACT_LLM_SITE: required',
    );
  });
});
