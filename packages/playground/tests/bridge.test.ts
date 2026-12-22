import { describe, expect, it, vi } from 'vitest';
import { installBridge } from '@play/bridge';

const blob = 'blob:null/1';

/** A frame as the bridge sees it: opaque, framed, with a parent that records what it is posted. */
const fakeFrame = (origin = 'null', top = false) => {
  const listeners = new Map<string, (event: unknown) => void>();
  const posted: Record<string, unknown>[] = [];
  const console = { log: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const win = {
    origin,
    console,
    Blob,
    URL: { createObjectURL: vi.fn(() => blob) },
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
  } as unknown as Window & typeof globalThis;
  const parent = {
    postMessage: (message: Record<string, unknown>, target: string) => {
      expect(target).toBe('*');
      posted.push(message);
    },
  };
  Object.assign(win, { parent: top ? win : parent });
  const emit = (type: string, event: unknown): void => listeners.get(type)?.(event);
  const send = (data: unknown, source: unknown = win.parent): void =>
    emit('message', { data, source });
  return { win, posted, console, listeners, emit, send };
};

const run = { type: 'run', run: '7', js: 'export {};' };

/** A frame with the bridge of run 7 and a loader that succeeds. */
const installed = (load = vi.fn(async (_specifier: string): Promise<unknown> => ({}))) => {
  const frame = fakeFrame();
  const written = { ...frame.console };
  installBridge(frame.win, '7', load);
  return { ...frame, load, written };
};

/** Lets the promises of a run settle. */
const settled = () => new Promise((resolve) => setTimeout(resolve));

/** An error with a stack of the given text. */
const thrown = (stack: string, message = 'x'): Error =>
  Object.assign(new Error(message), { stack });

describe('installBridge (H06)', () => {
  it.each([
    ['the origin is not null', fakeFrame('https://play.ecmact.dev'), '7'],
    ['the page is not framed', fakeFrame('null', true), '7'],
    ['the address has no run id', fakeFrame(), null],
    ['the run id of the address is empty', fakeFrame(), ''],
  ])('does nothing when %s', (_case, frame, runId) => {
    const before = { ...frame.console };

    installBridge(frame.win, runId);

    expect(frame.posted).toEqual([]);
    expect(frame.listeners.size).toBe(0);
    expect(frame.console).toEqual(before);
    expect(frame.win.alert).toBeUndefined();
  });

  it('says once that it is ready', () => {
    expect(installed().posted).toEqual([{ type: 'ready', run: '7' }]);
  });

  it('loads the runtime and then the blob of the code', async () => {
    const { send, load, win } = installed();

    send(run);
    await settled();

    expect(load.mock.calls).toEqual([['ecmact'], [blob]]);
    expect(win.URL.createObjectURL).toHaveBeenCalledOnce();
  });

  it('runs one run message and ignores the next', async () => {
    const { send, load } = installed();

    send(run);
    send(run);
    await settled();

    expect(load).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['another source than the parent', run, {}],
    ['another run id', { ...run, run: '8' }, undefined],
    ['another type', { ...run, type: 'ready' }, undefined],
    ['no code', { type: 'run', run: '7' }, undefined],
    ['no data', null, undefined],
  ])('ignores a message with %s', async (_case, data, source) => {
    const { send, load } = installed();

    send(data, source);
    await settled();

    expect(load).not.toHaveBeenCalled();
  });
});

describe('the replaced dialogs (H07)', () => {
  it.each([
    ['alert', undefined],
    ['confirm', false],
    ['prompt', null],
    ['print', undefined],
    ['open', null],
  ] as const)('%s warns and returns what a blocked call returns', (name, value) => {
    const { win, posted, written } = installed();
    const replaced = win[name] as (argument: string) => unknown;

    expect(replaced('x')).toBe(value);

    const text = `\`${name}\` is not available in the playground`;
    expect(posted.at(-1)).toEqual({ type: 'console', run: '7', level: 'warn', text });
    expect(written.warn).toHaveBeenCalledWith(text);
  });
});

describe('the forwarded console (P04)', () => {
  it.each(['log', 'info', 'warn'] as const)('forwards %s and still writes it', (level) => {
    const { win, posted, written } = installed();

    win.console[level]('a', 1);

    expect(written[level]).toHaveBeenCalledWith('a', 1);
    expect(posted.at(-1)).toEqual({ type: 'console', run: '7', level, text: 'a 1' });
  });

  const circular: { self?: unknown } = {};
  circular.self = circular;

  it.each<[string, unknown, string]>([
    ['a plain object', { a: 1 }, '{"a":1}'],
    ['an array', [1, 'a'], '[1,"a"]'],
    ['an object without a prototype', Object.assign(Object.create(null), { a: 1 }), '{"a":1}'],
    ['an object that JSON refuses', circular, '[object Object]'],
    ['an object that JSON skips', { toJSON: () => undefined }, '[object Object]'],
    ['an instance', new Map(), '[object Map]'],
    ['nothing', undefined, 'undefined'],
    ['an error', new RangeError('no'), 'RangeError: no'],
    ['a value without text', Object.create(Object.create(null)), '{}'],
    [
      'a value that throws',
      {
        toJSON: () => {
          throw new Error();
        },
        toString: () => {
          throw new Error();
        },
      },
      '[unprintable]',
    ],
  ])('writes %s as text', (_case, value, text) => {
    const { win, posted } = installed();

    win.console.log(value);

    expect(posted.at(-1)).toMatchObject({ text });
  });

  it('names the line of an error written by the code of the run', async () => {
    const { win, send, posted } = installed();
    send(run);
    await settled();

    win.console.error(
      'failed',
      thrown(`Error: x\n at runtime (/runtime/a/index.js:9:9)\n at ${blob}:3:5`),
    );

    expect(posted.at(-1)).toMatchObject({ level: 'error', line: 3, column: 5 });
  });

  it('gives no line when no frame is of the run', () => {
    const { win, posted } = installed();

    win.console.error(thrown('Error: x\n at /runtime/a/index.js:9:9'));

    expect(posted.at(-1)).not.toHaveProperty('line');
  });
});

describe('the forwarded errors (P04)', () => {
  /** A frame whose run has started. */
  const running = async () => {
    const frame = installed();
    frame.send(run);
    await settled();
    return frame;
  };

  it('reports an error event with the position the event gives in the blob', async () => {
    const { emit, posted } = await running();

    emit('error', { error: new Error('x'), filename: blob, lineno: 2, colno: 11 });

    expect(posted.at(-1)).toEqual({
      type: 'error',
      run: '7',
      text: 'Error: x',
      line: 2,
      column: 11,
    });
  });

  it('takes the frame of the run when the event names the runtime', async () => {
    const { emit, posted } = await running();
    const error = thrown(`x@/runtime/a/index.js:9:9\n@${blob}:4:2`);

    emit('error', { error, filename: '/runtime/a/index.js', lineno: 9, colno: 9 });

    expect(posted.at(-1)).toMatchObject({ line: 4, column: 2 });
  });

  it('writes the message of an event that has no error', async () => {
    const { emit, posted } = await running();

    emit('error', { error: null, message: 'Script error.', filename: '', lineno: 0, colno: 0 });

    expect(posted.at(-1)).toEqual({ type: 'error', run: '7', text: 'Script error.' });
  });

  it('reports an unhandled rejection', async () => {
    const { emit, posted } = await running();

    emit('unhandledrejection', { reason: thrown(`@${blob}:1:6`, 'no') });

    expect(posted.at(-1)).toEqual({
      type: 'error',
      run: '7',
      text: 'Error: no',
      line: 1,
      column: 6,
    });
  });

  it('gives no line for a stack that cannot be read or has no position', async () => {
    const { emit, posted } = await running();
    const unreadable = Object.defineProperty(new Error('x'), 'stack', {
      get: () => {
        throw new Error();
      },
    });

    emit('unhandledrejection', { reason: unreadable });
    emit('unhandledrejection', { reason: thrown(`at ${blob}:`) });
    emit('unhandledrejection', { reason: 'text' });

    for (const message of posted.slice(1)) expect(message).not.toHaveProperty('line');
  });

  it('reports the top-level throw of the run, which is a rejection of the import', async () => {
    const load = vi.fn(async (specifier: string): Promise<unknown> => {
      if (specifier === blob) throw thrown(`Error: top\n    at ${blob}:2:7`, 'top');
      return {};
    });
    const { send, posted } = installed(load);

    send(run);
    await settled();

    expect(posted.at(-1)).toEqual({
      type: 'error',
      run: '7',
      text: 'Error: top',
      line: 2,
      column: 7,
    });
  });

  it('says that the runtime is missing and does not run the code (P11)', async () => {
    const load = vi.fn(async (): Promise<unknown> => {
      throw new TypeError('Failed to fetch dynamically imported module');
    });
    const { send, posted } = installed(load);

    send(run);
    await settled();

    expect(load).toHaveBeenCalledOnce();
    expect(posted.at(-1)).toEqual({ type: 'runtime-missing', run: '7' });
  });

  it('imports with the importmap of the page by default', async () => {
    const frame = fakeFrame();
    installBridge(frame.win, '7');

    frame.send(run);

    // there is no importmap here, so the runtime is missing
    await expect.poll(() => frame.posted.at(-1)?.type).toBe('runtime-missing');
  });
});
