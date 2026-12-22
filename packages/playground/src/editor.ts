import * as monaco from 'monaco-editor/editor';
import 'monaco-editor/features/register.all';
import 'monaco-editor/languages/definitions/typescript/register';
import * as ts from 'monaco-editor/languages/features/typescript/register';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/languages/features/typescript/ts.worker?worker';

/** The address of the model the editor edits (E01). */
export const mainFile = 'file:///main.ts';

/** The folder the declarations of `ecmact` are put under, where the worker looks for a package (D175). */
export const libraryRoot = 'file:///node_modules/ecmact/';

/** The code the editor starts with until an example replaces it (US2.1). */
export const starterCode =
  "import { signal } from 'ecmact';\n\nconst count = signal(0);\nconsole.log(count.value);\n";

/** The font of the editor: the monospace of the site (E04). */
export const editorFont = "'Geist Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

/**
 * The compiler options of the starter template without those that only make sense for a project (`noEmit`, `types`),
 * plus the target and libraries of E01. The numbers are the enums of TypeScript: `module` 200 is `Preserve`,
 * `moduleResolution` 100 is `Bundler`, `target` 9 is ES2022. `outDir` keeps the worker from reporting that the
 * declarations of the package would be overwritten (US0.1, item 1); `inlineSourceMap` is for PG10.
 */
export const compilerOptions = {
  target: 9,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  module: 200,
  moduleResolution: 100,
  allowNonTsExtensions: true,
  strict: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  isolatedModules: true,
  verbatimModuleSyntax: true,
  skipLibCheck: true,
  inlineSourceMap: true,
  outDir: 'file:///out',
};

/** What the editor reports to the shell that it cannot do. */
export type Failure = 'types' | 'worker';

/** What the editor needs from the shell. */
export interface EditorOptions {
  /** The element that holds the editor. */
  container: HTMLElement;
  /** The address of `types.json`, or `undefined` when the build has none. */
  typesUrl: string | undefined;
  /** Called with the number of errors of the model whenever it changes (E03). */
  onErrors: (count: number) => void;
  /** Called once for each thing that does not work (AC-10, E06). */
  onFailure: (failure: Failure) => void;
}

/** The editor that `createEditor` returns. */
export interface EditorHandle {
  /** Reads the code. */
  getCode: () => string;
  /** Replaces the code. */
  setCode: (code: string) => void;
  /** Puts the focus into the editor. */
  focus: () => void;
}

/**
 * Turns the declarations of the build into the extra libraries of the worker (D175).
 *
 * @param types - The text of each declaration file under its path from `dist`.
 * @returns The libraries, `package.json` first, so `import 'ecmact'` resolves to `index.d.ts`.
 */
export const extraLibs = (
  types: Record<string, string>,
): { filePath: string; content: string }[] => [
  {
    filePath: `${libraryRoot}package.json`,
    content: JSON.stringify({ name: 'ecmact', types: './dist/index.d.ts' }),
  },
  ...Object.entries(types).map(([path, content]) => ({
    filePath: `${libraryRoot}dist/${path}`,
    content,
  })),
];

/**
 * Loads the declarations of the build.
 *
 * @param url - The address of `types.json`, or `undefined`.
 * @returns The declarations, or `null` when there is no address, the answer is not a success or it is not an object.
 */
export const loadTypes = async (
  url: string | undefined,
): Promise<Record<string, string> | null> => {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null ? (body as Record<string, string>) : null;
  } catch {
    return null;
  }
};

/**
 * Waits until the TypeScript mode has loaded: `getTypeScriptWorker` rejects before that (US0.1, item 1).
 *
 * @returns Whether the worker answers.
 */
export const workerReady = async (): Promise<boolean> => {
  for (let tries = 0; tries < 50; tries += 1) {
    try {
      await (
        await ts.getTypeScriptWorker()
      )(monaco.Uri.parse(mainFile));
      return true;
    } catch (error) {
      if (!String(error).includes('TypeScript not registered')) return false;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  return false;
};

/**
 * Opens the editor (E01 to E04): the types first, then the model, so the first diagnostics already know `ecmact`.
 *
 * @param options - The element, the address of the types and the reports.
 * @returns The editor.
 */
export const createEditor = async (options: EditorOptions): Promise<EditorHandle> => {
  let failed = false;

  /**
   * Reports a failure to the shell; a worker is reported once, however many of its signs come.
   *
   * @param failure - What does not work.
   */
  const fail = (failure: Failure): void => {
    if (failure === 'worker') {
      if (failed) return;
      failed = true;
    }
    options.onFailure(failure);
  };

  self.MonacoEnvironment = {
    /**
     * Starts the worker of a language: the TypeScript one for TypeScript and JavaScript.
     *
     * @param _id - The id Monaco gives the worker; unused.
     * @param label - The language of the worker.
     * @returns The worker, which reports its failure to load or its death.
     */
    getWorker: (_id, label) => {
      const worker =
        label === 'typescript' || label === 'javascript' ? new TsWorker() : new EditorWorker();
      worker.addEventListener('error', (event) => {
        // A handled failure must not also surface as an unhandled error of the page.
        event.preventDefault();
        fail('worker');
      });
      return worker;
    },
  };

  // Monaco rethrows the failure of a worker's script as an uncaught `error` event of the worker itself.
  self.addEventListener('error', (event) => {
    if (!(event.error instanceof Event) || !(event.error.target instanceof Worker)) return;
    event.preventDefault();
    fail('worker');
  });

  ts.typescriptDefaults.setCompilerOptions(compilerOptions);
  const types = await loadTypes(options.typesUrl);
  if (types) ts.typescriptDefaults.setExtraLibs(extraLibs(types));
  else fail('types');

  const uri = monaco.Uri.parse(mainFile);
  const model = monaco.editor.createModel(starterCode, 'typescript', uri);
  const dark = self.matchMedia('(prefers-color-scheme: dark)');
  const editor = monaco.editor.create(options.container, {
    model,
    theme: dark.matches ? 'vs-dark' : 'vs',
    fontFamily: editorFont,
    minimap: { enabled: false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
  });
  dark.addEventListener('change', (event) => {
    monaco.editor.setTheme(event.matches ? 'vs-dark' : 'vs');
  });

  monaco.editor.onDidChangeMarkers((resources) => {
    if (!resources.some((resource) => resource.toString() === mainFile)) return;
    options.onErrors(
      monaco.editor
        .getModelMarkers({ resource: uri })
        .filter((marker) => marker.severity === monaco.MarkerSeverity.Error).length,
    );
  });
  void workerReady().then((ready) => {
    if (!ready) fail('worker');
  });

  return {
    /** @returns The code of the model. */
    getCode: () => model.getValue(),
    /**
     * Replaces the code of the model.
     *
     * @param code - The new code.
     */
    setCode: (code) => {
      model.setValue(code);
    },
    /** Puts the focus into the editor. */
    focus: () => {
      editor.focus();
    },
  };
};
