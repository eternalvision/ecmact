import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { options as checkedOptions } from '@site-tests/content/checkPlayable';

const mocks = vi.hoisted(() => {
  const markers: { severity: number }[] = [];
  const state = {
    markerListeners: [] as ((uris: { toString: () => string }[]) => void)[],
    workers: [] as { addEventListener: ReturnType<typeof vi.fn>; label: string }[],
    markers,
    workerCall: vi.fn(),
  };
  const contentListeners: ((event: { isFlush: boolean }) => void)[] = [];
  const model = {
    getValue: vi.fn(() => 'code'),
    setValue: vi.fn(),
    onDidChangeContent: (listener: (event: { isFlush: boolean }) => void) =>
      contentListeners.push(listener),
  };
  const editor = { focus: vi.fn() };
  return {
    state,
    contentListeners,
    model,
    editor,
    setCompilerOptions: vi.fn(),
    setExtraLibs: vi.fn(),
    createModel: vi.fn(() => model),
    create: vi.fn((_container: unknown, _options: unknown) => editor),
    setTheme: vi.fn(),
  };
});

vi.mock('monaco-editor/editor', () => ({
  Uri: { parse: (value: string) => ({ toString: () => value }) },
  MarkerSeverity: { Error: 8 },
  editor: {
    createModel: mocks.createModel,
    create: mocks.create,
    setTheme: mocks.setTheme,
    onDidChangeMarkers: (listener: (uris: { toString: () => string }[]) => void) =>
      mocks.state.markerListeners.push(listener),
    getModelMarkers: () => mocks.state.markers,
  },
}));
vi.mock('monaco-editor/features/register.all', () => ({}));
vi.mock('monaco-editor/languages/definitions/typescript/register', () => ({}));
vi.mock('monaco-editor/languages/features/typescript/register', () => ({
  typescriptDefaults: {
    setCompilerOptions: mocks.setCompilerOptions,
    setExtraLibs: mocks.setExtraLibs,
  },
  getTypeScriptWorker: () => mocks.state.workerCall(),
}));
vi.mock('monaco-editor/editor/editor.worker?worker', () => ({
  default: class {
    label = 'editor';
    addEventListener = vi.fn();
    constructor() {
      mocks.state.workers.push(this);
    }
  },
}));
vi.mock('monaco-editor/languages/features/typescript/ts.worker?worker', () => ({
  default: class {
    label = 'ts';
    addEventListener = vi.fn();
    constructor() {
      mocks.state.workers.push(this);
    }
  },
}));

import {
  compilerOptions,
  createEditor,
  extraLibs,
  loadTypes,
  errorProbeTimeout,
  probeTimeout,
  workerReady,
  type EditorOptions,
} from '@play/editor';

/**
 * Makes the function `getTypeScriptWorker` resolves to, whose worker answers a syntactic diagnostics call.
 *
 * @param answer - What the call does.
 * @returns The function.
 */
const answering =
  (
    answer: () => Promise<unknown> = () => Promise.resolve([]),
  ): (() => Promise<{ getSyntacticDiagnostics: () => Promise<unknown> }>) =>
  () =>
    Promise.resolve({ getSyntacticDiagnostics: answer });

let dark = false;
let change: (event: { matches: boolean }) => void = () => undefined;

const options = (over: Partial<EditorOptions> = {}): EditorOptions => ({
  container: document.createElement('div'),
  typesUrl: '/types.json',
  onErrors: vi.fn(),
  onFailure: vi.fn(),
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  mocks.state.markerListeners.length = 0;
  mocks.state.workers.length = 0;
  mocks.state.markers.length = 0;
  mocks.contentListeners.length = 0;
  mocks.state.workerCall.mockResolvedValue(answering());
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ 'index.d.ts': 'export {}' }))),
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: dark,
    addEventListener: (_type: string, listener: typeof change) => {
      change = listener;
    },
  }));
  dark = false;
});

describe('compilerOptions (E01)', () => {
  it('has the starter template options, the target, the libraries and no project-only option', () => {
    expect(compilerOptions).toMatchObject({
      target: 9,
      module: 200,
      moduleResolution: 100,
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      isolatedModules: true,
      verbatimModuleSyntax: true,
      skipLibCheck: true,
    });
    expect(compilerOptions.lib).toContain('lib.dom.d.ts');
    expect(compilerOptions).not.toHaveProperty('noEmit');
    expect(compilerOptions).not.toHaveProperty('types');
  });

  it('is what the site checks the blocks marked play against (drift of US3.1)', () => {
    // the options `checkPlayable` adds for a program that is never emitted or resolved by the worker
    const onlyChecker = ['noEmit', 'types', 'baseUrl', 'paths', 'pathsBasePath'];
    // the options that only the worker needs
    const onlyWorker = ['allowNonTsExtensions', 'inlineSourceMap', 'outDir'];
    const shared = Object.fromEntries(
      Object.entries(checkedOptions).filter(([name]) => !onlyChecker.includes(name)),
    );
    const worker = Object.fromEntries(
      Object.entries(compilerOptions).filter(([name]) => !onlyWorker.includes(name)),
    );

    expect(worker).toEqual(shared);
    // the numbers are the enums of this TypeScript
    expect(compilerOptions.target).toBe(ts.ScriptTarget.ES2022);
    expect(compilerOptions.module).toBe(ts.ModuleKind.Preserve);
    expect(compilerOptions.moduleResolution).toBe(ts.ModuleResolutionKind.Bundler);
  });
});

describe('extraLibs (E02)', () => {
  it('puts a package.json and every declaration under node_modules/ecmact', () => {
    expect(extraLibs({ 'index.d.ts': 'a', 'core/x.d.ts': 'b' })).toEqual([
      {
        filePath: 'file:///node_modules/ecmact/package.json',
        content: '{"name":"ecmact","types":"./dist/index.d.ts"}',
      },
      { filePath: 'file:///node_modules/ecmact/dist/index.d.ts', content: 'a' },
      { filePath: 'file:///node_modules/ecmact/dist/core/x.d.ts', content: 'b' },
    ]);
  });
});

describe('loadTypes', () => {
  it('reads the declarations', async () => {
    expect(await loadTypes('/types.json')).toEqual({ 'index.d.ts': 'export {}' });
  });

  it.each([
    ['has no address', undefined, () => Promise.resolve(Response.json({}))],
    ['answers 404', '/t', () => Promise.resolve(new Response('', { status: 404 }))],
    ['fails', '/t', () => Promise.reject(new Error('offline'))],
    ['is not an object', '/t', () => Promise.resolve(Response.json(null))],
  ])('gives null when the file %s', async (_name, url, answer) => {
    vi.stubGlobal('fetch', vi.fn(answer));

    expect(await loadTypes(url)).toBeNull();
  });
});

describe('workerReady', () => {
  it('is true when the worker answers', async () => {
    expect(await workerReady()).toBe(true);
  });

  it('waits while the TypeScript mode has not registered', async () => {
    vi.useFakeTimers();
    mocks.state.workerCall
      .mockRejectedValueOnce(new Error('TypeScript not registered!'))
      .mockResolvedValue(answering());

    const ready = workerReady();
    await vi.advanceTimersByTimeAsync(100);

    expect(await ready).toBe(true);
    vi.useRealTimers();
  });

  it('is false on another failure', async () => {
    mocks.state.workerCall.mockRejectedValue(new Error('boom'));

    expect(await workerReady()).toBe(false);
  });

  it('is false when the worker takes the call and never answers (E06)', async () => {
    vi.useFakeTimers();
    mocks.state.workerCall.mockResolvedValue(answering(() => new Promise(() => undefined)));

    const ready = workerReady(1000);
    await vi.advanceTimersByTimeAsync(1000);

    expect(await ready).toBe(false);
    vi.useRealTimers();
  });

  it('gives up after fifty waits', async () => {
    vi.useFakeTimers();
    mocks.state.workerCall.mockRejectedValue(new Error('TypeScript not registered!'));

    const ready = workerReady();
    await vi.advanceTimersByTimeAsync(5100);

    expect(await ready).toBe(false);
    vi.useRealTimers();
  });
});

/** The environment Monaco is given, as `createEditor` sets it. */
interface Environment {
  /** Starts a worker. */
  getWorker: (
    id: string,
    label: string,
  ) => { label: string; addEventListener: ReturnType<typeof vi.fn> };
}

/**
 * Reads the environment of Monaco.
 *
 * @returns The environment.
 */
const environment = (): Environment =>
  (self as unknown as { MonacoEnvironment: Environment }).MonacoEnvironment;

/**
 * Fires the listener of a worker's `error` event.
 *
 * @param worker - The mocked worker.
 * @returns The event, to read whether the listener cancelled it.
 */
const fail = (worker: { addEventListener: ReturnType<typeof vi.fn> }): Event => {
  const call = worker.addEventListener.mock.calls[0] as unknown as [string, (event: Event) => void];
  const event = new Event('error', { cancelable: true });
  call[1](event);
  return event;
};

describe('createEditor', () => {
  it('sets the options and the types before it opens the model main.ts', async () => {
    const order: string[] = [];
    mocks.setCompilerOptions.mockImplementation(() => order.push('options'));
    mocks.setExtraLibs.mockImplementation(() => order.push('libs'));
    mocks.createModel.mockImplementation(() => {
      order.push('model');
      return mocks.model;
    });

    await createEditor(options());

    expect(order).toEqual(['options', 'libs', 'model']);
    expect(mocks.createModel).toHaveBeenCalledWith(
      expect.stringContaining("from 'ecmact'"),
      'typescript',
      expect.objectContaining({ toString: expect.any(Function) }),
    );
    expect(mocks.create.mock.calls[0]?.[1]).toMatchObject({
      minimap: { enabled: false },
      theme: 'vs',
      automaticLayout: true,
    });
  });

  it('tells a listener of every change of the code', async () => {
    const handle = await createEditor(options());
    const listener = vi.fn();
    handle.onChange(listener);

    for (const changed of mocks.contentListeners) changed({ isFlush: false });

    expect(listener).toHaveBeenCalledOnce();
  });

  it('does not tell a listener of a flush, which is what setCode makes', async () => {
    const handle = await createEditor(options());
    const listener = vi.fn();
    handle.onChange(listener);

    for (const changed of mocks.contentListeners) changed({ isFlush: true });

    expect(listener).not.toHaveBeenCalled();
  });

  it('follows the colour scheme (E04)', async () => {
    dark = true;

    await createEditor(options());
    expect(mocks.create.mock.calls[0]?.[1]).toMatchObject({ theme: 'vs-dark' });
    change({ matches: false });
    change({ matches: true });

    expect(mocks.setTheme.mock.calls).toEqual([['vs'], ['vs-dark']]);
  });

  it('counts the errors of main.ts and ignores other markers and other files (E03)', async () => {
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalledWith(0));
    vi.mocked(opened.onErrors).mockClear();
    const [listener] = mocks.state.markerListeners;
    mocks.state.markers.push({ severity: 8 }, { severity: 4 }, { severity: 8 });

    listener?.([{ toString: () => 'file:///other.ts' }]);
    expect(opened.onErrors).not.toHaveBeenCalled();
    listener?.([{ toString: () => 'file:///main.ts' }]);

    expect(opened.onErrors).toHaveBeenCalledWith(2);
  });

  it('gives the first count only after the worker has answered', async () => {
    vi.useFakeTimers();
    mocks.state.workerCall.mockResolvedValue(answering(() => new Promise(() => undefined)));
    const opened = options();

    await createEditor(opened);
    await vi.advanceTimersByTimeAsync(probeTimeout);

    expect(opened.onErrors).not.toHaveBeenCalled();
    expect(opened.onFailure).toHaveBeenCalledWith('worker');
    vi.useRealTimers();
  });

  it('reports a missing types.json and does not set libraries (AC-10)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('', { status: 404 }))),
    );
    const opened = options();

    await createEditor(opened);

    expect(opened.onFailure).toHaveBeenCalledWith('types');
    expect(mocks.setExtraLibs).not.toHaveBeenCalled();
    expect(mocks.createModel).toHaveBeenCalled();
  });

  it('gives types.json a limit of time, so a stalled request does not keep the editor shut (AC-10)', async () => {
    await createEditor(options());

    const init = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('reports a worker that fails to answer, once (E06)', async () => {
    mocks.state.workerCall.mockRejectedValue(new Error('boom'));
    const opened = options();

    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onFailure).toHaveBeenCalledWith('worker'));
    const worker = environment().getWorker('1', 'typescript');
    expect(fail(worker).defaultPrevented).toBe(true);
    await Promise.resolve();

    expect(opened.onFailure).toHaveBeenCalledTimes(1);
  });

  it('counts again after recheck, once the worker that was reported has come back', async () => {
    mocks.state.workerCall.mockRejectedValue(new Error('boom'));
    const opened = options();
    const handle = await createEditor(opened);
    await vi.waitFor(() => expect(opened.onFailure).toHaveBeenCalledWith('worker'));
    expect(opened.onErrors).not.toHaveBeenCalled();

    mocks.state.workerCall.mockReset();
    mocks.state.workerCall.mockResolvedValue(answering(() => Promise.resolve([])));
    handle.recheck();

    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalledWith(0));
  });

  it('does not report a TypeScript worker that has an error and still answers', async () => {
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalled());

    fail(environment().getWorker('1', 'typescript'));
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalledTimes(2));

    expect(opened.onFailure).not.toHaveBeenCalled();
  });

  it('reports a TypeScript worker with an error that then does not answer (AC-10)', async () => {
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalled());
    vi.useFakeTimers();
    mocks.state.workerCall.mockResolvedValue(answering(() => new Promise(() => undefined)));

    fail(environment().getWorker('1', 'typescript'));
    await vi.advanceTimersByTimeAsync(errorProbeTimeout);

    expect(opened.onFailure).toHaveBeenCalledWith('worker');
    vi.useRealTimers();
  });

  it('reports a worker once when two probes both find it silent', async () => {
    vi.useFakeTimers();
    mocks.state.workerCall.mockResolvedValue(answering(() => new Promise(() => undefined)));
    const opened = options();
    await createEditor(opened);

    fail(environment().getWorker('1', 'typescript'));
    await vi.advanceTimersByTimeAsync(probeTimeout);

    expect(opened.onFailure).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('says nothing of an editor worker that has an error, and does not let it surface', async () => {
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalled());

    const event = fail(environment().getWorker('3', 'editorWorkerService'));

    expect(event.defaultPrevented).toBe(true);
    expect(opened.onFailure).not.toHaveBeenCalled();
  });

  it('catches a failure that Monaco rethrows, and no other error (E06)', async () => {
    // the mocked workers are not instances of `Worker`, so `Object` stands in for it
    vi.stubGlobal('Worker', Object);
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalled());
    const rethrown = (label: string | null): ErrorEvent => {
      const inner = new Event('error');
      if (label)
        Object.defineProperty(inner, 'target', { value: environment().getWorker('1', label) });
      return new ErrorEvent('error', { error: inner, cancelable: true });
    };
    const plain = new ErrorEvent('error', { error: new Error('x'), cancelable: true });
    const noTarget = rethrown(null);
    const editorWorker = rethrown('editor');

    for (const event of [plain, noTarget, editorWorker]) self.dispatchEvent(event);
    expect([plain, noTarget, editorWorker].map((event) => event.defaultPrevented)).toEqual([
      false,
      false,
      true,
    ]);
    expect(opened.onFailure).not.toHaveBeenCalled();

    mocks.state.workerCall.mockRejectedValue(new Error('boom'));
    const tsWorker = rethrown('typescript');
    self.dispatchEvent(tsWorker);

    expect(tsWorker.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(opened.onFailure).toHaveBeenCalledWith('worker'));
  });

  it('hands out the TypeScript worker for typescript and javascript and the editor worker for the rest', async () => {
    await createEditor(options());
    const env = environment();

    expect(env.getWorker('1', 'typescript').label).toBe('ts');
    expect(env.getWorker('2', 'javascript').label).toBe('ts');
    expect(env.getWorker('3', 'editorWorkerService').label).toBe('editor');
  });

  it('asks the worker again a moment after the code changed, and only once for a burst', async () => {
    const opened = options();
    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onErrors).toHaveBeenCalledTimes(1));
    vi.useFakeTimers();

    for (const listener of mocks.contentListeners) {
      listener({ isFlush: false });
      listener({ isFlush: false });
    }
    await vi.advanceTimersByTimeAsync(2000);

    expect(opened.onErrors).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('reads, replaces and focuses', async () => {
    const handle = await createEditor(options());

    expect(handle.getCode()).toBe('code');
    handle.setCode('x');
    handle.focus();

    expect(mocks.model.setValue).toHaveBeenCalledWith('x');
    expect(mocks.editor.focus).toHaveBeenCalled();
  });
});
