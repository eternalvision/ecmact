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

/** The files of the app starter, plain variant, sorted. */
const appFiles = [
  '.editorconfig',
  '.gitignore',
  '.prettierignore',
  '.prettierrc',
  '.vscode/extensions.json',
  '.vscode/settings.json',
  'README.md',
  'eslint.config.ts',
  'index.html',
  'package.json',
  'public/favicon.png',
  'public/notes.json',
  'src/app.css',
  'src/components/counter.test.ts',
  'src/components/counter.ts',
  'src/main.ts',
  'src/pages/contact.test.ts',
  'src/pages/contact.ts',
  'src/pages/home.ts',
  'src/pages/layout.ts',
  'src/pages/notFound.ts',
  'src/pages/notes.test.ts',
  'src/pages/notes.ts',
  'src/reset.css',
  'src/router.ts',
  'src/setup.test.ts',
  'src/setup.ts',
  'src/styles.css',
  'tsconfig.json',
  'vite.config.ts',
];

/** The files of the widget starter as `main` wrote them before the router app (PAC-15), sorted. */
const widgetFiles = [
  '.editorconfig',
  '.gitignore',
  '.prettierignore',
  '.prettierrc',
  '.vscode/extensions.json',
  '.vscode/settings.json',
  'README.md',
  'eslint.config.ts',
  'index.html',
  'package.json',
  'public/favicon.png',
  'src/main.ts',
  'src/styles.css',
  'src/widget.test.ts',
  'src/widget.ts',
  'tsconfig.json',
  'vite.config.ts',
  'vite.widget.config.ts',
];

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
    expect(files).toEqual(appFiles);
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
    expect(await read('src/setup.ts')).toContain("import './tailwind.css';");
    expect(await read('src/setup.ts')).not.toContain('?inline');
    expect(await read('src/components/counter.ts')).toContain('bg-[var(--primary)]');
    expect(await read('src/pages/home.ts')).toContain('class:');
  });

  it('writes the same files with and without tailwind apart from the additions', async () => {
    const plain = await generate(false, 'plain');
    const styled = await generate(true, 'styled');
    expect(styled.filter((file) => !plain.includes(file))).toEqual(['src/tailwind.css']);
    expect(plain.filter((file) => !styled.includes(file))).toEqual([]);
  });

  it('writes a router app: a layout with links and an outlet, the pages and a not-found child', async () => {
    await generate(false);
    const router = await read('src/router.ts');
    expect(router).toContain('scrollRestoration: true');
    expect(router).toContain('viewTransition: true');
    expect(await read('src/pages/layout.ts')).toContain('router.link');
    expect(await read('src/pages/layout.ts')).toContain('router.outlet()');
    expect(router).toContain("path: '*'");
    expect(await read('src/pages/notes.ts')).toContain('defineRoute');
    expect(await read('src/pages/notes.ts')).toContain('match(');
    expect(await read('src/pages/contact.ts')).toContain('show(');
    expect(await read('src/pages/contact.ts')).toContain('bind:');
    expect(await read('src/app.css')).toContain('prefers-reduced-motion');
    expect(await read('src/setup.ts')).toContain('configure({ shadow: false })');
    expect(JSON.parse(await read('public/notes.json'))).toHaveLength(40);
  });

  it.each([false, true])(
    'keeps shadow roots out of the app files (tailwind: %s, PAC-14)',
    async (tailwind) => {
      const files = (await generate(tailwind)).filter(
        (file) => file.startsWith('src/') && file.endsWith('.ts'),
      );
      for (const file of files) {
        const text = await read(file);
        expect(text, file).not.toContain('shadow: true');
        expect(text, file).not.toContain('attachShadow');
        expect(text, file).not.toMatch(/\bcss:/);
      }
    },
  );

  it.each([false, true])(
    'loads the page stylesheets from main.ts (tailwind: %s)',
    async (tailwind) => {
      await generate(tailwind);
      const main = await read('src/main.ts');
      expect(main).toContain("import './styles.css';");
      expect(main).toContain("import './app.css';");
      expect(main).toContain('router.outlet()');
    },
  );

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

  it('writes the same files as before the router app (PAC-15)', async () => {
    expect(await widget()).toEqual(widgetFiles);
  });

  it('has no file of the router app and no light DOM setting (AC-04)', async () => {
    const files = await widget();
    for (const file of files.filter((name) => /\.(ts|css|json|html|md)$/.test(name))) {
      const text = await read(file);
      expect(text, file).not.toContain('shadow: false');
      expect(text, file).not.toContain('createRouter');
    }
    expect(files.filter((file) => /router|pages|notes|setup|app\./.test(file))).toEqual([]);
    expect(await read('src/widget.ts')).toContain('defineWidget');
  });

  it('removes the app files from the disk', async () => {
    await widget();
    const names = await readdir(join(directory, 'my-app', 'src'));
    expect(names.sort()).toEqual(['main.ts', 'styles.css', 'widget.test.ts', 'widget.ts']);
    expect(await readdir(join(directory, 'my-app', 'public'))).toEqual(['favicon.png']);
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
