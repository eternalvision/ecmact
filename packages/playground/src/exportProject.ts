import sdk, { type OpenOptions, type Project } from '@stackblitz/sdk';

/** The title of a project exported from code that no example names (X05). */
export const defaultTitle = 'ECMact playground';

/** The signature of `openProject` of the SDK, so that a test can pass a spy. */
export type OpenProject = (project: Project, options?: OpenOptions) => void;

/**
 * `openProject` of the SDK: it submits a hidden form with `target="_blank"` and opens no frame (AC-29).
 *
 * @param project - The project.
 * @param options - The options of the SDK.
 */
export const openProject: OpenProject = (project, options) => {
  sdk.openProject(project, options);
};

/**
 * Escapes text for an HTML element.
 *
 * @param text - The text.
 * @returns The text with `&`, `<`, `>` and `"` written as entities.
 */
const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/**
 * Makes the project of D176: a Vite project of four files reduced from the template `base` of `create-ecmact`, with
 * its compiler options. The code is `src/main.ts` as it is.
 *
 * @param code - The code of the editor.
 * @param title - The title of the example, or `defaultTitle`.
 * @param version - The version of `ecmact` of the build; the project asks for `^<version>`, or `latest` for a dev server that has none.
 * @returns The project for the template `node`.
 */
export const projectOf = (
  code: string,
  title: string,
  version: string,
): Project & { description: string } => ({
  title,
  description: 'A project exported from the ECMact playground.',
  template: 'node',
  files: {
    'index.html': `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${escapeHtml(title)}</title>\n  </head>\n  <body>\n    <div id="app"></div>\n    <script type="module" src="/src/main.ts"></script>\n  </body>\n</html>\n`,
    'package.json': `${JSON.stringify(
      {
        name: 'ecmact-playground',
        private: true,
        version: '0.0.0',
        type: 'module',
        scripts: { dev: 'vite', build: 'tsc && vite build', preview: 'vite preview' },
        dependencies: { ecmact: /^\d/.test(version) ? `^${version}` : 'latest' },
        devDependencies: { typescript: '~6.0.3', vite: '^8.3.7' },
      },
      null,
      2,
    )}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          module: 'Preserve',
          moduleResolution: 'Bundler',
          strict: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          isolatedModules: true,
          verbatimModuleSyntax: true,
          skipLibCheck: true,
          noEmit: true,
          types: ['vite/client'],
        },
        include: ['src'],
      },
      null,
      2,
    )}\n`,
    'src/main.ts': code,
  },
});

/**
 * Opens the code as a project on stackblitz.com in a new tab (X05). The playground stays as it was; a blocked tab
 * is not detectable, so the caller offers Copy code beside it (X06).
 *
 * @param code - The code of the editor.
 * @param title - The title of the project.
 * @param version - The version of `ecmact` of the build.
 * @param open - `openProject` of the SDK, or a stand-in.
 * @returns `false` when the SDK threw, else `true`.
 */
export const exportCode = (
  code: string,
  title: string,
  version: string,
  open: OpenProject = openProject,
): boolean => {
  try {
    open(projectOf(code, title, version), { newWindow: true });
    return true;
  } catch {
    return false;
  }
};

/**
 * Copies the code to the clipboard (X06).
 *
 * @param clipboard - The clipboard of the page, if it has one.
 * @param code - The code.
 * @returns Whether the clipboard took it.
 */
export const copyCode = async (
  clipboard: Clipboard | undefined,
  code: string,
): Promise<boolean> => {
  try {
    await (clipboard as Clipboard).writeText(code);
    return true;
  } catch {
    return false;
  }
};
