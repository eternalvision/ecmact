import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sdk from '@stackblitz/sdk';
import { describe, expect, it, vi } from 'vitest';
import { defaultTitle, exportCode, copyCode, projectOf } from '@play/exportProject';

/**
 * Reads a JSON file of the template `base` of `create-ecmact`, which the export is reduced from (D176).
 *
 * @param name - The file.
 * @returns Its content.
 */
const template = (name: string): Record<string, never> =>
  JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../create-ecmact/template/base', name), 'utf8'),
  ) as Record<string, never>;

describe('projectOf (X05, AC-27)', () => {
  const project = projectOf("console.log('hi');\n", 'Gels', '3.1.2');

  it('holds the four files of D176 and the code as src/main.ts', () => {
    expect(Object.keys(project.files).sort()).toEqual([
      'index.html',
      'package.json',
      'src/main.ts',
      'tsconfig.json',
    ]);
    expect(project.files['src/main.ts']).toBe("console.log('hi');\n");
    expect(project.files['index.html']).toContain('<div id="app"></div>');
    expect(project.files['index.html']).toContain('src="/src/main.ts"');
    expect(project.files['index.html']).toContain('<title>Gels</title>');
  });

  it('names the title, the template node and a description', () => {
    expect(project.title).toBe('Gels');
    expect(project.template).toBe('node');
    expect(project.description.length).toBeGreaterThan(0);
  });

  it('writes package.json with ecmact ^<version>, vite, typescript and the three scripts', () => {
    const pkg = JSON.parse(project.files['package.json'] as string) as {
      name: string;
      type: string;
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.type).toBe('module');
    expect(pkg.dependencies.ecmact).toBe('^3.1.2');
    const base = template('package.json') as unknown as {
      devDependencies: Record<string, string>;
    };
    expect(pkg.devDependencies).toEqual({
      typescript: base.devDependencies.typescript,
      vite: base.devDependencies.vite,
    });
    expect(pkg.scripts).toEqual({
      dev: 'vite',
      build: 'tsc && vite build',
      preview: 'vite preview',
    });
  });

  it('writes tsconfig.json with the options of the template that include src', () => {
    const config = JSON.parse(project.files['tsconfig.json'] as string) as {
      compilerOptions: Record<string, unknown>;
      include: string[];
    };
    expect(config.compilerOptions).toEqual(template('tsconfig.json').compilerOptions);
    expect(config.include).toEqual(['src']);
  });

  it('asks for latest when the build has no version number', () => {
    const pkg = JSON.parse(projectOf('', 't', 'dev').files['package.json'] as string) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies.ecmact).toBe('latest');
  });

  it('escapes a title that carries markup', () => {
    expect(projectOf('', '<b>&"x"', '1.0.0').files['index.html']).toContain(
      '<title>&lt;b&gt;&amp;&quot;x&quot;</title>',
    );
  });

  it('uses "ECMact playground" when there is no example', () => {
    expect(defaultTitle).toBe('ECMact playground');
  });
});

describe('exportCode (X05, X06, AC-27, AC-29)', () => {
  it('opens the project in a new window through the SDK', () => {
    const open = vi.fn();
    exportCode('let a = 1;', 'Gels', '3.1.2', open);
    expect(open).toHaveBeenCalledTimes(1);
    const [project, options] = open.mock.calls[0] as [ReturnType<typeof projectOf>, unknown];
    expect(project).toEqual(projectOf('let a = 1;', 'Gels', '3.1.2'));
    expect(options).toEqual({ newWindow: true });
  });

  it('does not throw when the SDK does, and says so', () => {
    const open = vi.fn(() => {
      throw new Error('blocked');
    });
    expect(exportCode('', 't', '1.0.0', open)).toBe(false);
  });

  it('says it opened when the SDK returned', () => {
    expect(exportCode('', 't', '1.0.0', vi.fn())).toBe(true);
  });

  it('defaults to openProject of the SDK', () => {
    const spy = vi.spyOn(sdk, 'openProject').mockImplementation(() => undefined);
    exportCode('x', 't', '1.0.0');
    expect(spy).toHaveBeenCalledWith(projectOf('x', 't', '1.0.0'), { newWindow: true });
    spy.mockRestore();
  });
});

describe('copyCode (X06)', () => {
  it('writes the code to the clipboard and says yes', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    expect(await copyCode({ writeText } as unknown as Clipboard, 'code')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('code');
  });

  it('says no when the clipboard refuses', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('no')));
    expect(await copyCode({ writeText } as unknown as Clipboard, 'code')).toBe(false);
  });

  it('says no when there is no clipboard', async () => {
    expect(await copyCode(undefined, 'code')).toBe(false);
  });
});
