import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const markers: { severity: number }[] = [];
  const state = {
    markerListeners: [] as ((uris: { toString: () => string }[]) => void)[],
    workers: [] as { addEventListener: ReturnType<typeof vi.fn>; label: string }[],
    markers,
    workerCall: vi.fn(),
  };
  const model = { getValue: vi.fn(() => 'code'), setValue: vi.fn() };
  const editor = { focus: vi.fn() };
  return {
    state,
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
  workerReady,
  type EditorOptions,
} from '@play/editor';

/**
 * Fires the `error` listener a worker was given.
 *
 * @param worker - The mocked worker, or nothing.
 */
const fire = (worker: { addEventListener: ReturnType<typeof vi.fn> } | undefined): void => {
  const listener = (
    worker?.addEventListener.mock.calls[0] as unknown as [string, (event: Event) => void]
  )[1];
  const event = new Event('error', { cancelable: true });
  listener(event);
  expect(event.defaultPrevented).toBe(true);
};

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
  mocks.state.workerCall.mockResolvedValue(() => Promise.resolve({}));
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
      .mockResolvedValue(() => Promise.resolve({}));

    const ready = workerReady();
    await vi.advanceTimersByTimeAsync(100);

    expect(await ready).toBe(true);
    vi.useRealTimers();
  });

  it('is false on another failure', async () => {
    mocks.state.workerCall.mockRejectedValue(new Error('boom'));

    expect(await workerReady()).toBe(false);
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
    const [listener] = mocks.state.markerListeners;
    mocks.state.markers.push({ severity: 8 }, { severity: 4 }, { severity: 8 });

    listener?.([{ toString: () => 'file:///other.ts' }]);
    expect(opened.onErrors).not.toHaveBeenCalled();
    listener?.([{ toString: () => 'file:///main.ts' }]);

    expect(opened.onErrors).toHaveBeenCalledWith(2);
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

  it('reports a worker that fails to answer, once (E06)', async () => {
    mocks.state.workerCall.mockRejectedValue(new Error('boom'));
    const opened = options();

    await createEditor(opened);
    await vi.waitFor(() => expect(opened.onFailure).toHaveBeenCalledWith('worker'));
    const getWorker = (
      self as unknown as {
        MonacoEnvironment: { getWorker: (id: string, label: string) => unknown };
      }
    ).MonacoEnvironment.getWorker;
    getWorker('1', 'typescript');
    const worker = mocks.state.workers[0];
    fire(worker);

    expect(opened.onFailure).toHaveBeenCalledTimes(1);
  });

  it('catches the failure of a worker that Monaco rethrows, and no other error (E06)', async () => {
    class FakeWorker {
      readonly fake = true;
    }
    vi.stubGlobal('Worker', FakeWorker);
    const opened = options();
    await createEditor(opened);
    const rethrown = new Event('error');
    Object.defineProperty(rethrown, 'target', { value: new FakeWorker() });

    const other = new ErrorEvent('error', { error: new Error('x'), cancelable: true });
    const unrelated = new ErrorEvent('error', { error: new Event('error'), cancelable: true });
    const mine = new ErrorEvent('error', { error: rethrown, cancelable: true });
    for (const event of [other, unrelated, mine]) self.dispatchEvent(event);

    expect([other, unrelated, mine].map((event) => event.defaultPrevented)).toEqual([
      false,
      false,
      true,
    ]);
    expect(opened.onFailure).toHaveBeenCalledTimes(1);
    expect(opened.onFailure).toHaveBeenCalledWith('worker');
  });

  it('hands out the TypeScript worker for typescript and javascript and the editor worker for the rest', async () => {
    await createEditor(options());
    const env = (
      self as unknown as {
        MonacoEnvironment: {
          getWorker: (
            id: string,
            label: string,
          ) => { label: string; addEventListener: ReturnType<typeof vi.fn> };
        };
      }
    ).MonacoEnvironment;

    expect(env.getWorker('1', 'typescript').label).toBe('ts');
    expect(env.getWorker('2', 'javascript').label).toBe('ts');
    const other = env.getWorker('3', 'editorWorkerService');
    expect(other.label).toBe('editor');
  });

  it('reports a worker script that fails to load (AC-10)', async () => {
    const opened = options();
    await createEditor(opened);
    const env = (
      self as unknown as {
        MonacoEnvironment: {
          getWorker: (id: string, label: string) => { addEventListener: ReturnType<typeof vi.fn> };
        };
      }
    ).MonacoEnvironment;

    const worker = env.getWorker('1', 'typescript');
    fire(worker);

    expect(opened.onFailure).toHaveBeenCalledWith('worker');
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
