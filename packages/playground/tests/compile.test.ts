import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  ready: vi.fn(() => Promise.resolve(true)),
  worker: {
    getSyntacticDiagnostics: vi.fn(),
    getEmitOutput: vi.fn(),
  },
}));

vi.mock('monaco-editor/editor', () => ({
  Uri: { parse: (value: string) => value },
}));
vi.mock('monaco-editor/languages/features/typescript/register', () => ({
  getTypeScriptWorker: () => Promise.resolve(() => Promise.resolve(mocks.worker)),
}));
vi.mock('@play/editor', () => ({
  mainFile: 'file:///main.ts',
  probeTimeout: 15_000,
  workerReady: mocks.ready,
}));

import { compile, compileTimeout, flatten, workerBackend, type Backend } from '@play/compile';

/**
 * Makes a worker that answers as the arguments say.
 *
 * @param overrides - What differs from a worker with no errors that emits `js`.
 * @returns The backend.
 */
const backend = (overrides: Partial<Backend> = {}): Backend => ({
  ready: () => Promise.resolve(true),
  syntactic: () => Promise.resolve([]),
  emit: () => Promise.resolve('js'),
  ...overrides,
});

describe('compile (P01, P06, P07)', () => {
  it('returns the emit of code that has no syntax error', async () => {
    expect(await compile('const a = 1;', backend())).toEqual({ ok: true, js: 'js' });
  });

  it('stops at the first syntax error and names its line (AC-14)', async () => {
    const emit = vi.fn(() => Promise.resolve('js'));

    const result = await compile(
      'const a = 1;\nconst x = ;\n',
      backend({
        syntactic: () => Promise.resolve([{ start: 23, messageText: 'Expression expected.' }]),
        emit,
      }),
    );

    expect(result).toEqual({
      ok: false,
      reason: 'syntax',
      message: 'Expression expected.',
      line: 2,
    });
    expect(emit).not.toHaveBeenCalled();
  });

  it('puts a diagnostic with no offset on line 1 and writes a chain of messages whole', async () => {
    const result = await compile(
      'x',
      backend({
        syntactic: () =>
          Promise.resolve([{ messageText: { messageText: 'a', next: [{ messageText: 'b' }] } }]),
      }),
    );

    expect(result).toMatchObject({ message: 'a b', line: 1 });
    expect(flatten({ messageText: 'only' })).toBe('only');
  });

  it('reports a worker that does not answer, one that throws and an emit with no JavaScript', async () => {
    const failed = { ok: false, reason: 'worker' };

    expect(await compile('x', backend({ ready: () => Promise.resolve(false) }))).toEqual(failed);
    expect(
      await compile('x', backend({ syntactic: () => Promise.reject(new Error('dead')) })),
    ).toEqual(failed);
    expect(await compile('x', backend({ emit: () => Promise.resolve(undefined) }))).toEqual(failed);
  });
});

describe('compile with a worker that stops answering', () => {
  it('gives up when the worker takes a call and never answers', async () => {
    vi.useFakeTimers();
    const pending = compile('x', backend({ syntactic: () => new Promise(() => undefined) }));

    await vi.advanceTimersByTimeAsync(compileTimeout);

    expect(await pending).toEqual({ ok: false, reason: 'worker' });
    vi.useRealTimers();
  });
});

describe('workerBackend', () => {
  it('asks the worker of Monaco, with a timeout, for the diagnostics and the emit of main.ts', async () => {
    mocks.worker.getSyntacticDiagnostics.mockResolvedValue([{ messageText: 'x' }]);
    mocks.worker.getEmitOutput.mockResolvedValue({
      outputFiles: [
        { name: 'main.d.ts', text: 'types' },
        { name: 'main.js', text: 'emitted' },
      ],
    });

    expect(await workerBackend.ready()).toBe(true);
    expect(mocks.ready).toHaveBeenCalledWith(compileTimeout);
    expect(await workerBackend.syntactic()).toEqual([{ messageText: 'x' }]);
    expect(mocks.worker.getSyntacticDiagnostics).toHaveBeenCalledWith('file:///main.ts');
    expect(await workerBackend.emit()).toBe('emitted');
    expect(await compile('x')).toEqual({ ok: false, reason: 'syntax', message: 'x', line: 1 });

    mocks.worker.getEmitOutput.mockResolvedValue({ outputFiles: [] });
    expect(await workerBackend.emit()).toBeUndefined();
  });
});
