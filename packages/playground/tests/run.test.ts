import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Compiled } from '@play/compile';
import { messages, type Locale } from '@play/messages';
import {
  frameSandbox,
  readyTimeout,
  runAsITypeKey,
  setupRun,
  typingPause,
  type Runner,
} from '@play/run';

/** A shell with only what `setupRun` uses. */
const fakeShell = () => {
  document.body.innerHTML = '';
  const make = (tag: string): HTMLElement => document.body.appendChild(document.createElement(tag));
  const localeListeners: ((locale: Locale) => void)[] = [];
  let locale: Locale = 'en';
  return {
    shell: {
      previewHost: make('div'),
      consoleHost: make('div'),
      slots: {
        examples: make('span'),
        run: make('span'),
        reset: make('span'),
        share: make('span'),
        export: make('span'),
      },
      hooks: { run: () => undefined, share: () => undefined },
      showBar: vi.fn(),
      hideBar: vi.fn(),
      showResult: vi.fn(),
      locale: () => locale,
      onLocale: (listener: (locale: Locale) => void) => {
        localeListeners.push(listener);
        listener(locale);
      },
    },
    setLocale: (next: Locale) => {
      locale = next;
      for (const listener of localeListeners) listener(next);
    },
  };
};

/** The emitted module of the tests: three lines, the map says line 2 of it is line 3 of the source. */
const js = `a\nb\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify({ mappings: 'AAAA;AAEA' }))}`;

/** The windows of the frames of the tests: happy-dom has none for a frame it does not load. */
const windows = new WeakMap<object, { postMessage: ReturnType<typeof vi.fn> }>();

let code = 'source';
let compile: ReturnType<typeof vi.fn<(code: string) => Promise<Compiled>>>;
let changed: (() => void)[];
let parts: ReturnType<typeof fakeShell>;
let runner: Runner;
const recheck = vi.fn();

/**
 * Posts a message to the window of the shell as the frame `source` would.
 *
 * @param data - The message.
 * @param source - The sender; the current frame when omitted.
 */
const post = (data: unknown, source: unknown = frame()?.contentWindow): void => {
  window.dispatchEvent(new MessageEvent('message', { data, source: source as Window | null }));
};

/** @returns The frame of the run, or `undefined`. */
const frame = (): HTMLIFrameElement | undefined =>
  parts.shell.previewHost.querySelector('iframe') ?? undefined;

/** @returns The lines of the console. */
const lines = (): string[] =>
  [...parts.shell.consoleHost.querySelectorAll('.lines li')].map((line) => line.textContent ?? '');

/**
 * Sets the module up with a compile that gives `js`.
 *
 * @param storageBroken - Makes the storage of the page throw, as one that is blocked does.
 */
const setup = (storageBroken = false): void => {
  if (storageBroken) {
    // a blocked storage throws when the page reads `localStorage` at all
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
  }
  parts = fakeShell();
  changed = [];
  compile = vi.fn(() => Promise.resolve({ ok: true, js }));
  runner = setupRun({
    doc: document,
    shell: parts.shell,
    editor: {
      getCode: () => code,
      onChange: (listener) => changed.push(listener),
      recheck,
    },
    compile,
  });
};

beforeEach(() => {
  // a frame of the test is not loaded, and happy-dom writes an error for each; every other error is still written
  const write = console.error.bind(console);
  vi.spyOn(console, 'error').mockImplementation((...values: unknown[]) => {
    if (!String(values[0]).includes('Iframe page loading is disabled')) write(...values);
  });
  localStorage.clear();
  vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockImplementation(function (
    this: HTMLIFrameElement,
  ) {
    if (!windows.has(this)) windows.set(this, { postMessage: vi.fn() });
    return windows.get(this) as unknown as Window;
  });
  code = 'source';
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the run (P01, P02, H05)', () => {
  it('puts a new sandboxed, titled frame in the preview and sends the code on its first ready only', async () => {
    setup();
    await runner.run();
    const first = frame() as HTMLIFrameElement;
    const send = (first.contentWindow as unknown as { postMessage: ReturnType<typeof vi.fn> })
      .postMessage;

    post({ type: 'ready', run: '1' });
    post({ type: 'ready', run: '1' });

    expect(compile).toHaveBeenCalledWith('source');
    expect(first.getAttribute('sandbox')).toBe(frameSandbox);
    expect(frameSandbox).toBe('allow-scripts allow-forms');
    expect(first.title).toBe('Preview of the code');
    expect(first.getAttribute('src')).toBe('/preview?run=1');
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith({ type: 'run', run: '1', js }, '*');
  });

  it('replaces the frame at the next run and gives it the next run id', async () => {
    setup();
    await runner.run();
    const first = frame();
    await runner.run();

    expect(frame()).not.toBe(first);
    expect(first?.isConnected).toBe(false);
    expect(parts.shell.previewHost.querySelectorAll('iframe')).toHaveLength(1);
    expect(frame()?.getAttribute('src')).toBe('/preview?run=2');
  });

  it('runs on the key of the shell and on the button of its slot (P02)', async () => {
    setup();

    parts.shell.hooks.run();
    await vi.waitFor(() => expect(frame()).toBeDefined());
    frame()?.remove();
    (parts.shell.slots.run.querySelector('button') as HTMLElement).click();
    await vi.waitFor(() => expect(frame()).toBeDefined());

    expect(compile).toHaveBeenCalledTimes(2);
  });

  it('shows the Result tab on Run and on the key, and not when it runs as I type (US2.1)', async () => {
    setup();

    parts.shell.hooks.run();
    expect(parts.shell.showResult).toHaveBeenCalledTimes(1);
    (parts.shell.slots.run.querySelector('button') as HTMLElement).click();
    expect(parts.shell.showResult).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(frame()).toBeDefined());

    (parts.shell.slots.run.querySelector('input') as HTMLInputElement).click();
    changed.forEach((listener) => listener());
    await vi.advanceTimersByTimeAsync(typingPause);
    expect(compile).toHaveBeenCalledTimes(3);
    expect(parts.shell.showResult).toHaveBeenCalledTimes(2);
  });

  it('drops a compile that a newer run or a Reset overtook', async () => {
    setup();
    let finish: (value: Compiled) => void = () => undefined;
    compile.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));

    const slow = runner.run();
    runner.reset();
    finish({ ok: true, js });
    await slow;

    expect(frame()).toBeUndefined();
  });
});

describe('a frame that never says ready (P11)', () => {
  it('shows the bar of the runtime after the timeout, and not once the frame was ready, reset or replaced', async () => {
    setup();
    await runner.run();
    vi.advanceTimersByTime(readyTimeout);
    expect(parts.shell.showBar).toHaveBeenCalledWith('runtime');

    parts.shell.showBar.mockClear();
    await runner.run();
    post({ type: 'ready', run: '2' });
    vi.advanceTimersByTime(readyTimeout);
    await runner.run();
    runner.reset();
    vi.advanceTimersByTime(readyTimeout);
    await runner.run();
    await runner.run();
    vi.advanceTimersByTime(readyTimeout);

    // only the last frame is waited for
    expect(parts.shell.showBar).toHaveBeenCalledTimes(1);
  });
});

describe('code typed during the compile', () => {
  it('compiles again, so the code that runs is the code of the editor', async () => {
    setup();
    compile
      .mockImplementationOnce(() => {
        code = 'typed later';
        return Promise.resolve({ ok: true, js: 'old' });
      })
      .mockResolvedValueOnce({ ok: true, js: 'new' });

    await runner.run();

    expect(compile.mock.calls.map(([source]) => source)).toEqual(['source', 'typed later']);
    expect(frame()).toBeDefined();
  });
});

describe('the messages of the frame (P04, P05, P08)', () => {
  it('shows console and error messages of the current frame with the line of main.ts', async () => {
    setup();
    await runner.run();

    post({ type: 'console', run: '1', level: 'log', text: '{"a":1}' });
    post({ type: 'console', run: '1', level: 'warn', text: 'careful', line: 2, column: 1 });
    post({ type: 'error', run: '1', text: 'Error: x', line: 2, column: 4 });
    post({ type: 'error', run: '1', text: 'no position' });
    post({ type: 'error', run: '1', text: 'no column', line: 2 });

    expect(lines()).toEqual([
      '{"a":1}',
      'careful (line 3)',
      'Error: x (line 3)',
      'no position',
      'no column (line 3)',
    ]);
  });

  it('ignores a message of another run, of another window and of a wrong shape (AC-15)', async () => {
    setup();
    await runner.run();
    const stranger = { postMessage: vi.fn() };

    post({ type: 'console', run: '0', level: 'log', text: 'old run' });
    post({ type: 'console', run: '1', level: 'log', text: 'stranger' }, stranger);
    post({ type: 'console', run: '1', level: 'log', text: 'no source' }, null);
    post({ type: 'console', run: '1', level: 'debug', text: 'bad level' });
    post({ type: 'console', run: '1', level: 'log', text: 5 });
    post({ type: 'error', run: '1', text: 5 });
    post({ type: 'unknown', run: '1' });
    post('text');
    post(null);

    expect(lines()).toEqual([]);
  });

  it('hears nothing before a frame exists and after Reset', async () => {
    setup();
    post({ type: 'console', run: '1', level: 'log', text: 'early' }, window);
    await runner.run();
    const gone = frame()?.contentWindow;
    runner.reset();

    post({ type: 'console', run: '1', level: 'log', text: 'late' }, gone);

    expect(lines()).toEqual([]);
  });

  it('tells a missing runtime with the bar of P11 and nothing else (AC-17)', async () => {
    setup();
    await runner.run();

    post({ type: 'runtime-missing', run: '1' });

    expect(parts.shell.showBar).toHaveBeenCalledWith('runtime');
    expect(lines()).toEqual([]);
  });

  it('maps no line when the emit had no map or the browser gave no line', async () => {
    setup();
    compile.mockResolvedValueOnce({ ok: true, js: 'plain' });
    await runner.run();

    post({ type: 'error', run: '1', text: 'e', line: 2, column: 1 });

    expect(lines()).toEqual(['e']);
  });
});

describe('a syntax error, the worker and Reset (P06, P07, P09)', () => {
  it('keeps the old frame dimmed with the message and its line, then clears both on the next good run (AC-14)', async () => {
    setup();
    await runner.run();
    const old = frame();
    compile.mockResolvedValueOnce({
      ok: false,
      reason: 'syntax',
      message: 'Expression expected.',
      line: 1,
    });

    await runner.run();

    expect(frame()).toBe(old);
    expect(parts.shell.previewHost.dataset.stale).toBe('true');
    const bar = parts.shell.previewHost.querySelector('.run-error') as HTMLElement;
    expect(bar.hidden).toBe(false);
    expect(bar.textContent).toBe('Expression expected. (line 1)');

    await runner.run();

    expect(frame()).not.toBe(old);
    expect(parts.shell.previewHost.dataset.stale).toBe('false');
    expect(bar.hidden).toBe(true);
    expect(bar.textContent).toBe('');
  });

  it('shows the bar of the worker when it does not answer', async () => {
    setup();
    compile.mockResolvedValueOnce({ ok: false, reason: 'worker' });

    await runner.run();

    expect(parts.shell.showBar).toHaveBeenCalledWith('worker');
    expect(frame()).toBeUndefined();
  });

  it('removes the frame, the message and the console at once on Reset and keeps the code', async () => {
    setup();
    await runner.run();
    post({ type: 'console', run: '1', level: 'log', text: 'hi' });
    compile.mockResolvedValueOnce({ ok: false, reason: 'syntax', message: 'bad', line: 1 });
    await runner.run();

    (parts.shell.slots.reset.querySelector('button') as HTMLElement).click();

    expect(frame()).toBeUndefined();
    expect(lines()).toEqual([]);
    expect(parts.shell.previewHost.querySelector<HTMLElement>('.run-error')?.hidden).toBe(true);
    expect(parts.shell.previewHost.dataset.stale).toBe('false');
    expect(code).toBe('source');
  });
});

describe('the hooks of the session (S06, PG11)', () => {
  it('tells every listener the code at the start of each run, before it compiles', async () => {
    setup();
    const heard: string[] = [];
    runner.onRun((now) => heard.push(now));
    runner.onRun((now) => heard.push(`${now}!`));

    await runner.run();

    expect(heard).toEqual(['source', 'source!']);
    expect(compile).toHaveBeenCalledOnce();
  });

  it('tells every listener after the Reset button removed the frame, and not for the reset of a test', async () => {
    setup();
    await runner.run();
    const heard: (boolean | undefined)[] = [];
    runner.onReset(() => heard.push(frame() === undefined));
    runner.onReset(() => heard.push(true));

    runner.reset();
    expect(heard).toEqual([]);
    (parts.shell.slots.reset.querySelector('button') as HTMLElement).click();

    expect(heard).toEqual([true, true]);
  });
});

describe('hold (Q10, PG13)', () => {
  it('keeps "Run as I type" from running while code that was not run by a click is shown, and not an explicit run', async () => {
    setup();
    (parts.shell.slots.run.querySelector('input') as HTMLInputElement).click();
    runner.hold(true);

    for (const listener of changed) listener();
    vi.advanceTimersByTime(typingPause * 2);
    expect(compile).not.toHaveBeenCalled();

    await runner.run();
    expect(compile).toHaveBeenCalledOnce();
    runner.hold(false);
    for (const listener of changed) listener();
    vi.advanceTimersByTime(typingPause);
    expect(compile).toHaveBeenCalledTimes(2);
  });
});

describe('run as I type (Q3)', () => {
  it('is off by default and does not run a half-typed loop', () => {
    setup();
    const toggle = parts.shell.slots.run.querySelector('input') as HTMLInputElement;

    for (const listener of changed) listener();
    vi.advanceTimersByTime(typingPause * 2);

    expect(toggle.checked).toBe(false);
    expect(compile).not.toHaveBeenCalled();
  });

  it('runs once after a pause in typing when it is on, and remembers the switch', async () => {
    setup();
    const toggle = parts.shell.slots.run.querySelector('input') as HTMLInputElement;
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));

    for (const listener of changed) listener();
    vi.advanceTimersByTime(typingPause - 1);
    for (const listener of changed) listener();
    vi.advanceTimersByTime(typingPause - 1);
    expect(compile).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    await vi.waitFor(() => expect(compile).toHaveBeenCalledOnce());
    expect(localStorage.getItem(runAsITypeKey)).toBe('1');
  });

  it('stops a waiting run when it is switched off, and reads a remembered switch back', () => {
    setup();
    const toggle = parts.shell.slots.run.querySelector('input') as HTMLInputElement;
    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    for (const listener of changed) listener();

    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    vi.advanceTimersByTime(typingPause * 2);

    expect(compile).not.toHaveBeenCalled();
    expect(localStorage.getItem(runAsITypeKey)).toBe('0');
    localStorage.setItem(runAsITypeKey, '1');
    setup();
    expect((parts.shell.slots.run.querySelector('input') as HTMLInputElement).checked).toBe(true);
  });

  it('works with a storage that refuses to be read or written', () => {
    setup(true);
    const toggle = parts.shell.slots.run.querySelector('input') as HTMLInputElement;

    expect(toggle.checked).toBe(false);
    toggle.checked = true;
    expect(() => toggle.dispatchEvent(new Event('change'))).not.toThrow();
  });
});

describe('the labels follow the language', () => {
  it('writes the buttons, the switch, the frame title and the open message again', async () => {
    setup();
    await runner.run();
    compile.mockResolvedValueOnce({ ok: false, reason: 'syntax', message: 'm', line: 2 });
    await runner.run();

    parts.setLocale('ru');

    expect(parts.shell.slots.run.querySelector('button')?.textContent).toBe(messages.ru.run);
    expect(parts.shell.slots.run.querySelector('label')?.textContent).toBe(messages.ru.runAsIType);
    expect(parts.shell.slots.reset.textContent).toBe(messages.ru.reset);
    expect(frame()?.title).toBe(messages.ru.previewTitle);
    expect(parts.shell.previewHost.querySelector('.run-error')?.textContent).toBe('m (строка 2)');
  });
});

describe('bars that outlive their cause', () => {
  it('takes the runtime bar away when a frame says ready, once', async () => {
    setup();
    await runner.run();
    post({ type: 'ready', run: '1' });
    post({ type: 'ready', run: '1' });

    expect(parts.shell.hideBar.mock.calls.filter(([kind]) => kind === 'runtime')).toHaveLength(1);
  });

  it('takes the worker bar away when the worker answers, with code or with a syntax error', async () => {
    setup();
    compile.mockResolvedValueOnce({ ok: false, reason: 'worker' });
    await runner.run();
    expect(parts.shell.hideBar).not.toHaveBeenCalledWith('worker');

    // a bar was there: the editor counts again
    parts.shell.hideBar.mockReturnValue(true);
    await runner.run();
    expect(parts.shell.hideBar).toHaveBeenCalledWith('worker');
    expect(recheck).toHaveBeenCalledTimes(1);

    // no bar was there: nothing to recount
    parts.shell.hideBar.mockReturnValue(false);
    await runner.run();
    expect(recheck).toHaveBeenCalledTimes(1);

    parts.shell.hideBar.mockClear();
    compile.mockResolvedValueOnce({ ok: false, reason: 'syntax', message: 'bad', line: 1 });
    await runner.run();
    expect(parts.shell.hideBar).toHaveBeenCalledWith('worker');
  });
});

describe('a runtime that is missing stays reported', () => {
  it('keeps the bar when a frame that loads again says ready after runtime-missing', async () => {
    setup();
    await runner.run();
    post({ type: 'ready', run: '1' });
    post({ type: 'runtime-missing', run: '1' });
    parts.shell.hideBar.mockClear();

    await runner.run();
    post({ type: 'ready', run: '2' });

    expect(parts.shell.hideBar.mock.calls.filter(([kind]) => kind === 'runtime')).toHaveLength(0);
  });
});
