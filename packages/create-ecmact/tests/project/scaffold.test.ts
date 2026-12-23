import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scaffold } from '@create/project/scaffold';

const templateRoot = fileURLToPath(new URL('../../template', import.meta.url));

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'create-ecmact-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

const generate = (tailwind: boolean, name = 'my-app') =>
  scaffold({
    templateRoot,
    target: join(directory, name),
    name,
    tailwind,
    ecmactVersion: '2.3.0',
  });

const read = (path: string) => readFile(join(directory, 'my-app', path), 'utf8');

describe('scaffold', () => {
  it('writes the base template and returns the sorted file list', async () => {
    const files = await generate(false);
    expect(files).toEqual([
      '.editorconfig',
      '.gitignore',
      '.prettierignore',
      '.prettierrc',
      '.vscode/extensions.json',
      '.vscode/settings.json',
      'AGENTS.md',
      'CLAUDE.md',
      'README.md',
      'eslint.config.ts',
      'index.html',
      'package.json',
      'public/favicon.png',
      'src/app.ts',
      'src/components/counter.test.ts',
      'src/components/counter.ts',
      'src/components/logo.ts',
      'src/main.ts',
      'src/reset.css',
      'src/setup.ts',
      'src/styles.css',
      'tsconfig.json',
      'vite.config.ts',
    ]);
  });

  it('renames _gitignore to .gitignore', async () => {
    await generate(false);
    const names = await readdir(join(directory, 'my-app'));
    expect(names).toContain('.gitignore');
    expect(names).not.toContain('_gitignore');
  });

  it('ignores the files of Yarn in git, ESLint and Prettier', async () => {
    await generate(false);
    const gitignore = (await read('.gitignore')).split('\n');
    expect(gitignore).toEqual(
      expect.arrayContaining(['.pnp.*', '.yarn/*', '!.yarn/patches', '!.yarn/releases']),
    );
    expect((await read('.prettierignore')).split('\n')).toEqual(
      expect.arrayContaining(['.pnp.*', '.yarn']),
    );
    expect(await read('eslint.config.ts')).toContain(
      "globalIgnores(['dist', 'coverage', 'node_modules', '.pnp.*', '.yarn'])",
    );
  });

  it('tells the reader to start the scripts with yarn run, in the app, the tailwind app and the widget', async () => {
    await generate(false);
    expect(await read('README.md')).toContain('`yarn run check`');
    await generate(true, 'tailwind-app');
    expect(await readFile(join(directory, 'tailwind-app', 'README.md'), 'utf8')).toContain(
      '`yarn run check`',
    );
    await scaffold({
      templateRoot,
      target: join(directory, 'widget-app'),
      name: 'widget-app',
      tailwind: false,
      template: 'widget',
      ecmactVersion: '2.3.0',
    });
    expect(await readFile(join(directory, 'widget-app', 'README.md'), 'utf8')).toContain(
      '`yarn run`',
    );
  });

  it('keeps the ignore entries of Yarn in the tailwind and widget projects', async () => {
    await generate(true);
    expect(await read('.prettierignore')).toContain('.pnp.*');
    await scaffold({
      templateRoot,
      target: join(directory, 'widget'),
      name: 'widget',
      tailwind: false,
      template: 'widget',
      ecmactVersion: '2.3.0',
    });
    const widget = (path: string) => readFile(join(directory, 'widget', path), 'utf8');
    expect(await widget('.gitignore')).toContain('.yarn/*');
    expect(await widget('.prettierignore')).toContain('.yarn');
    expect(await widget('eslint.config.ts')).toContain("'.pnp.*'");
  });

  it('fills in the project name and the ecmact version', async () => {
    await generate(false);
    const pkg = JSON.parse(await read('package.json'));
    expect(pkg.name).toBe('my-app');
    expect(pkg.dependencies.ecmact).toBe('^2.3.0');
    expect(await read('index.html')).toContain('<title>my-app</title>');
    expect(await read('README.md')).toContain('# my-app');
  });

  it('leaves no placeholders behind', async () => {
    await generate(true);
    for (const file of ['package.json', 'index.html', 'README.md', 'src/setup.ts']) {
      expect(await read(file)).not.toContain('{{');
    }
  });

  it('does not include tailwind by default', async () => {
    await generate(false);
    const pkg = JSON.parse(await read('package.json'));
    expect(pkg.devDependencies.tailwindcss).toBeUndefined();
    expect(await read('src/setup.ts')).not.toContain('tailwind');
  });

  it('adds tailwind on top of the base template', async () => {
    const files = await generate(true);
    expect(files).toContain('src/tailwind.css');
    const pkg = JSON.parse(await read('package.json'));
    expect(pkg.devDependencies.tailwindcss).toBeDefined();
    expect(pkg.devDependencies['@tailwindcss/vite']).toBeDefined();
    expect(pkg.devDependencies.vite).toBeDefined();
    expect(pkg.scripts.dev).toBe('vite');
    expect(pkg.name).toBe('my-app');
    expect(await read('vite.config.ts')).toContain('tailwindcss()');
    expect(await read('src/setup.ts')).toContain("from './tailwind.css?inline'");
    expect(await read('src/components/counter.ts')).toContain('bg-[var(--bronze)]');
  });

  it('writes the same files with and without tailwind apart from the additions', async () => {
    const plain = await generate(false, 'plain');
    const styled = await generate(true, 'styled');
    expect(styled.filter((file) => !plain.includes(file))).toEqual(['src/tailwind.css']);
  });

  it('writes into a directory that already exists', async () => {
    await mkdir(join(directory, 'my-app'));
    await expect(generate(false)).resolves.toContain('package.json');
  });

  it('leaves files that are not part of the template alone', async () => {
    const target = join(directory, 'my-app');
    await mkdir(join(target, 'node_modules', 'pkg'), { recursive: true });
    await writeFile(join(target, 'notes.txt'), 'keep {{name}}');
    await writeFile(join(target, 'node_modules', 'pkg', 'index.js'), 'keep {{name}}');
    const files = await generate(false);
    expect(await read('notes.txt')).toBe('keep {{name}}');
    expect(await read('node_modules/pkg/index.js')).toBe('keep {{name}}');
    expect(files).not.toContain('notes.txt');
    expect(files).not.toContain('node_modules/pkg/index.js');
  });

  it('overwrites a template file that already exists', async () => {
    const target = join(directory, 'my-app');
    await mkdir(target);
    await writeFile(join(target, 'index.html'), 'old');
    await generate(false);
    expect(await read('index.html')).toContain('<title>my-app</title>');
  });
});

describe('scaffold the widget template', () => {
  const widget = () =>
    scaffold({
      templateRoot,
      target: join(directory, 'my-app'),
      name: 'my-app',
      tailwind: false,
      template: 'widget',
      ecmactVersion: '2.3.0',
    });

  it('writes the widget files and drops the app files', async () => {
    const files = await widget();
    expect(files).toContain('src/widget.ts');
    expect(files).toContain('src/widget.test.ts');
    expect(files).toContain('vite.widget.config.ts');
    expect(files).toContain('index.html');
    ['src/app.ts', 'src/setup.ts', 'src/components/counter.ts'].forEach((file) =>
      expect(files).not.toContain(file),
    );
    expect(files).not.toContain('_remove');
  });

  it('removes the app files from the disk', async () => {
    await widget();
    const names = await readdir(join(directory, 'my-app', 'src'));
    expect(names.sort()).toEqual(['main.ts', 'styles.css', 'widget.test.ts', 'widget.ts']);
  });

  it('merges the widget scripts into package.json', async () => {
    await widget();
    const manifest = JSON.parse(await read('package.json')) as {
      scripts: Record<string, string>;
    };
    expect(manifest.scripts['build:widget']).toContain('vite.widget.config.ts');
    expect(manifest.scripts.dev).toBe('vite');
  });

  it('fills in the project name and leaves no placeholders', async () => {
    const files = await widget();
    expect(await read('index.html')).toContain('<title>my-app</title>');
    for (const file of files.filter((name) => /\.(ts|json|html|md)$/.test(name))) {
      expect(await read(file)).not.toContain('{{');
    }
  });

  it('includes the widget config in the type check', async () => {
    await widget();
    expect(await read('tsconfig.json')).toContain('vite.widget.config.ts');
  });

  it('ignores the tailwind option', async () => {
    await scaffold({
      templateRoot,
      target: join(directory, 'my-app'),
      name: 'my-app',
      tailwind: true,
      template: 'widget',
      ecmactVersion: '2.3.0',
    });
    expect(await readdir(join(directory, 'my-app', 'src'))).not.toContain('tailwind.css');
  });
});

describe('scaffold AGENTS.md and CLAUDE.md', () => {
  const variants = [
    { label: 'app', template: 'base', tailwind: false },
    { label: 'tailwind app', template: 'base', tailwind: true },
    { label: 'widget', template: 'widget', tailwind: false },
  ] as const;
  const generateVariant = async (variant: (typeof variants)[number]) => {
    const target = join(directory, 'agent-app');
    const files = await scaffold({
      templateRoot,
      target,
      name: 'agent-app',
      tailwind: variant.tailwind,
      template: variant.template === 'widget' ? 'widget' : undefined,
      ecmactVersion: '2.3.0',
    });
    return { files, target };
  };
  const guides = [
    'getting-started',
    'signals',
    'lifecycle',
    'security',
    'api',
    'components',
    'widgets',
  ];

  variants.forEach((variant) => {
    describe(variant.label, () => {
      it('holds both files, with the name filled in and Markdown that Prettier keeps', async () => {
        const { files, target } = await generateVariant(variant);
        expect(files).toEqual(expect.arrayContaining(['AGENTS.md', 'CLAUDE.md']));
        const agents = await readFile(join(target, 'AGENTS.md'), 'utf8');
        expect(agents.startsWith('# agent-app\n')).toBe(true);
        expect(agents).not.toContain('{{');
        expect(await readFile(join(target, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n');
        expect(agents).not.toMatch(/[^\n -~]/);
      });

      it('links the reference on ecmact.dev and the guide of every rule', async () => {
        const { target } = await generateVariant(variant);
        const agents = await readFile(join(target, 'AGENTS.md'), 'utf8');
        expect(agents).toContain('https://ecmact.dev/llms.txt');
        expect(agents).toContain('https://ecmact.dev/llms-full.txt');
        guides.forEach((guide) => expect(agents).toContain(`https://ecmact.dev/llm/${guide}.md`));
        const rules = (agents.split('## Common mistakes')[1] ?? '')
          .split('\n## ')[0]!
          .split('\n')
          .filter((line) => line.startsWith('- '));
        expect(rules).toHaveLength(6);
        const expected = [
          ['count.value', 'getting-started', 'signals'],
          ['timer', 'lifecycle'],
          ['element.remove()', 'lifecycle'],
          ['srcdoc', 'security'],
          ['@since', 'api'],
          ['defineWidget', 'components', 'widgets'],
        ];
        expected.forEach(([phrase, ...guide], index) => {
          expect(rules[index]).toContain(phrase);
          guide.forEach((name) => expect(rules[index]).toContain(`llm/${name}.md`));
        });
      });

      it('names show and match only with their version', async () => {
        const { target } = await generateVariant(variant);
        const agents = await readFile(join(target, 'AGENTS.md'), 'utf8');
        const line = agents.split('\n').find((text) => text.includes('`show`')) ?? '';
        expect(line).toContain('From 3.2');
        expect(agents).not.toContain('em.Counter');
        expect(agents).toContain('`em.Card` with the default prefix is right');
        expect(agents).toContain('claude plugin marketplace add eternalvision/ecmact-claude');
        expect(agents).toContain('claude plugin install ecmact@ecmact');
        expect(agents).not.toContain('github.io');
      });

      it('names only files and scripts that the project has', async () => {
        const { files, target } = await generateVariant(variant);
        const agents = await readFile(join(target, 'AGENTS.md'), 'utf8');
        const manifest = JSON.parse(await readFile(join(target, 'package.json'), 'utf8')) as {
          scripts: Record<string, string>;
        };
        const spans = [...agents.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? '');
        const paths = spans.filter((span) => /^(src\/|[\w.-]+\.(ts|html)$)/.test(span));
        expect(paths.length).toBeGreaterThan(2);
        paths.forEach((path) =>
          expect(
            files.some(
              (file) => file === path || file.startsWith(path) || file.endsWith(`/${path}`),
            ),
            path,
          ).toBe(true),
        );
        spans
          .filter((span) => span.startsWith('npm run '))
          .forEach((span) => expect(manifest.scripts).toHaveProperty(span.slice(8)));
        spans
          .filter((span) => span === 'npm test')
          .forEach(() => expect(manifest.scripts).toHaveProperty('test'));
      });
    });
  });

  it('gives the widget its own AGENTS.md and the app one to the tailwind project unchanged', async () => {
    const plain = await generateVariant(variants[0]);
    const plainAgents = await readFile(join(plain.target, 'AGENTS.md'), 'utf8');
    await rm(plain.target, { recursive: true, force: true });
    const styled = await generateVariant(variants[1]);
    expect(await readFile(join(styled.target, 'AGENTS.md'), 'utf8')).toBe(plainAgents);
    await rm(styled.target, { recursive: true, force: true });
    const widget = await generateVariant(variants[2]);
    const widgetAgents = await readFile(join(widget.target, 'AGENTS.md'), 'utf8');
    expect(widgetAgents).toContain('`src/widget.ts`');
    expect(widgetAgents).not.toContain('`src/app.ts`');
    expect(plainAgents).toContain('`src/app.ts`');
  });

  it('tells the truth about Tailwind for the project made with it', async () => {
    const { target } = await generateVariant(variants[1]);
    expect(await readFile(join(target, 'src/setup.ts'), 'utf8')).toContain('styles: [tailwind');
    expect(await readFile(join(target, 'AGENTS.md'), 'utf8')).toContain(
      'shares its Tailwind stylesheet with every component through `configure({ styles })`',
    );
  });
});
