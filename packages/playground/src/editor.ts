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

/** How long `types.json` may take before the editor opens without it (AC-10), in milliseconds. */
export const typesTimeout = 8000;

/** How long the worker may take to answer a probe, in milliseconds. */
export const probeTimeout = 15_000;

/** How long it may take to answer a probe that an `error` event of the worker started, in milliseconds. */
export const errorProbeTimeout = 3000;

/** How long the editor is still before the worker is probed again, in milliseconds. */
const probeDelay = 1500;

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
  /** Calls a function after every change the user makes to the code; `setCode` is not one. */
  onChange: (listener: () => void) => void;
  /** Counts the errors again after a worker that was reported dead has answered. */
  recheck: () => void;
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
    const response = await fetch(url, { signal: AbortSignal.timeout(typesTimeout) });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null ? (body as Record<string, string>) : null;
  } catch {
    return null;
  }
};

/**
 * Asks the TypeScript worker a question and waits for the answer: a worker that never started or that died
 * accepts the call and says nothing, so only an answer shows that it works. The TypeScript mode loads lazily,
 * and `getTypeScriptWorker` rejects before that (US0.1, item 1), so that is waited for.
 *
 * @param timeoutMs - How long the answer may take.
 * @returns Whether the worker answered in time.
 */
export const workerReady = async (timeoutMs = probeTimeout): Promise<boolean> => {
  for (let tries = 0; tries < 50; tries += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const attempt = (async () => {
        const client = await (await ts.getTypeScriptWorker())(monaco.Uri.parse(mainFile));
        await client.getSyntacticDiagnostics(mainFile);
      })();
      // A worker that never started leaves even the request for it pending, so the whole attempt is timed.
      attempt.catch(() => undefined);
      await Promise.race([
        attempt,
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error('no answer')), timeoutMs);
        }),
      ]);
      return true;
    } catch (error) {
      if (!String(error).includes('TypeScript not registered')) return false;
      await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
      clearTimeout(timer);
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
  const uri = monaco.Uri.parse(mainFile);
  const tsWorkers = new WeakSet<object>();

  /**
   * Reports a failure to the shell.
   *
   * @param failure - What does not work.
   */
  const fail = (failure: Failure): void => {
    if (failure === 'worker') failed = true;
    options.onFailure(failure);
  };

  /**
   * Counts the errors of the model.
   *
   * @returns The number of markers of the severity error.
   */
  const countErrors = (): number =>
    monaco.editor
      .getModelMarkers({ resource: uri })
      .filter((marker) => marker.severity === monaco.MarkerSeverity.Error).length;

  /**
   * Asks the worker for an answer. A worker that gives none is reported (E06); one that does gives the first count.
   *
   * @param timeoutMs - How long the answer may take.
   */
  const probe = async (timeoutMs: number): Promise<void> => {
    if (failed) return;
    const ready = await workerReady(timeoutMs);
    // Another probe may have reported the worker while this one waited.
    if (failed) return;
    if (ready) options.onErrors(countErrors());
    else fail('worker');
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
      const typescript = label === 'typescript' || label === 'javascript';
      const worker = typescript ? new TsWorker() : new EditorWorker();
      if (typescript) tsWorkers.add(worker);
      worker.addEventListener('error', (event) => {
        // A handled failure must not also surface as an unhandled error of the page.
        event.preventDefault();
        if (typescript) void probe(errorProbeTimeout);
      });
      return worker;
    },
  };

  // Monaco rethrows the failure of a worker's script as an uncaught `error` event of the worker itself.
  self.addEventListener('error', (event) => {
    if (!(event.error instanceof Event) || !(event.error.target instanceof Worker)) return;
    event.preventDefault();
    if (tsWorkers.has(event.error.target)) void probe(errorProbeTimeout);
  });

  ts.typescriptDefaults.setCompilerOptions(compilerOptions);
  const types = await loadTypes(options.typesUrl);
  if (types) ts.typescriptDefaults.setExtraLibs(extraLibs(types));
  else fail('types');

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
    options.onErrors(countErrors());
  });
  void probe(probeTimeout);
  let later: ReturnType<typeof setTimeout> | undefined;
  const changed: (() => void)[] = [];
  model.onDidChangeContent((event) => {
    clearTimeout(later);
    later = setTimeout(() => void probe(probeTimeout), probeDelay);
    // `setCode` is a flush: code the shell puts in (a link, a draft, an example) never runs by itself (Q10, PG13)
    if (event.isFlush) return;
    for (const listener of changed) listener();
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
    /**
     * Registers a function for the changes of the code.
     *
     * @param listener - The function.
     */
    onChange: (listener) => {
      changed.push(listener);
    },
    /** Asks the worker again, as a worker that answered after it was reported is alive. */
    recheck: () => {
      failed = false;
      void probe(probeTimeout);
    },
  };
};
