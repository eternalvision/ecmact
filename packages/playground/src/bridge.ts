/**
 * The bridge of the preview page: it runs the code of one run inside the opaque frame and reports to the shell
 * (D173, H06, H07, P04). The build inlines it into `preview.html`, so it imports nothing.
 */

/** A place in the code of a run, as the browser counts it in the emitted module. */
interface Position {
  /** The line, from 1. */
  line: number;
  /** The column, from 1; engines differ in it. */
  column: number;
}

/** What the frame posts to the shell, without the run id. */
type Report =
  | { type: 'ready' }
  | { type: 'runtime-missing' }
  | ({ type: 'console'; level: Level; text: string } & Partial<Position>)
  | ({ type: 'error'; text: string } & Partial<Position>);

/** The methods of the console that the shell shows. */
type Level = 'log' | 'info' | 'warn' | 'error';

/** The functions of the window that the sandbox blocks. */
type Dialog = 'alert' | 'confirm' | 'prompt' | 'print' | 'open';

/**
 * Writes one value the way the console of the shell shows it: JSON for plain objects and arrays, else `String`.
 *
 * @param value - The value.
 * @returns Its text.
 */
const textOf = (value: unknown): string => {
  try {
    if (typeof value === 'object' && value !== null) {
      const prototype: object | null = Object.getPrototypeOf(value);
      // a plain object of any realm: its prototype is the last one
      if (Array.isArray(value) || prototype === null || Object.getPrototypeOf(prototype) === null) {
        try {
          const json = JSON.stringify(value) as string | undefined;
          if (json !== undefined) return json;
        } catch {
          // a cycle or a bigint: written as `String` writes it
        }
      }
    }
    return String(value);
  } catch {
    return '[unprintable]';
  }
};

/**
 * Finds the first frame of a stack that is in a module.
 *
 * @param value - The thrown value.
 * @param url - The address of the module.
 * @returns The position in the module, if the stack has one.
 */
const positionIn = (value: unknown, url: string): Position | undefined => {
  try {
    const stack = String((value as { stack?: unknown }).stack);
    const start = stack.indexOf(`${url}:`);
    if (start < 0) return undefined;
    const [, line, column] = /^:(\d+):(\d+)/.exec(stack.slice(start + url.length)) ?? [];
    return line === undefined ? undefined : { line: Number(line), column: Number(column) };
  } catch {
    return undefined;
  }
};

/**
 * Installs the bridge in a preview frame. It does nothing unless the page is opaque, framed and has a run id, so
 * the page alone runs nothing (H06). It takes one `run` message of its parent and runs its code once.
 *
 * @param win - The window of the frame.
 * @param runId - The run id of the address of the page.
 * @param load - Imports a module; the importmap of the page resolves `ecmact`.
 */
export const installBridge = (
  win: Window & typeof globalThis,
  runId: string | null,
  load: (specifier: string) => Promise<unknown> = (specifier) =>
    import(/* @vite-ignore */ specifier),
): void => {
  const parent = win.parent;
  if (win.origin !== 'null' || parent === win || !runId) return;

  // no address has been made before the run, and no stack holds this one
  let url = 'blob:none';
  let started = false;

  /**
   * Posts a report to the shell. The target is `*` because the frame has no origin to compare with.
   *
   * @param report - The report.
   */
  const post = (report: Report): void => {
    parent.postMessage({ ...report, run: runId }, '*');
  };

  /**
   * Makes a method of the console post what it is given before it writes it (P04).
   *
   * @param level - The method.
   */
  const forward = (level: Level): void => {
    const write = win.console[level];
    /**
     * Posts the values, then writes them.
     *
     * @param values - The arguments of the call.
     */
    const forwarded = (...values: unknown[]): void => {
      let position: Position | undefined;
      if (level === 'error') {
        // the line of an error that is written, else the line that writes
        for (const value of [...values, new Error()]) {
          position ??= positionIn(value, url);
        }
      }
      post({ type: 'console', level, text: values.map(textOf).join(' '), ...position });
      write?.apply(win.console, values);
    };
    win.console[level] = forwarded;
  };
  forward('log');
  forward('info');
  forward('warn');
  forward('error');

  /**
   * Replaces a dialog that the sandbox blocks with a function that says so (H07).
   *
   * @param name - The name of the function of the window.
   * @param result - What a blocked call returns.
   */
  const replace = (name: Dialog, result: unknown): void => {
    /**
     * Stands in for the dialog.
     *
     * @returns What a blocked call returns.
     */
    const blocked = (): unknown => {
      win.console.warn(`\`${name}\` is not available in the playground`);
      return result;
    };
    Object.assign(win, { [name]: blocked });
  };
  replace('alert', undefined);
  replace('confirm', false);
  replace('prompt', null);
  replace('print', undefined);
  replace('open', null);

  win.addEventListener('error', ({ error, message, filename, lineno, colno }) => {
    const position = filename === url ? { line: lineno, column: colno } : positionIn(error, url);
    post({ type: 'error', text: error == null ? message : textOf(error), ...position });
  });
  win.addEventListener('unhandledrejection', ({ reason }) => {
    post({ type: 'error', text: textOf(reason), ...positionIn(reason, url) });
  });

  /**
   * Runs the code: loads the runtime first, so that a missing one is told apart from an error of the code (P11),
   * then imports the code from a `blob:`. A throw at the top level of the code rejects that import and fires no
   * `error` event.
   *
   * @param js - The JavaScript of the run.
   */
  const run = async (js: string): Promise<void> => {
    try {
      await load('ecmact');
    } catch {
      post({ type: 'runtime-missing' });
      return;
    }
    url = win.URL.createObjectURL(new win.Blob([js], { type: 'text/javascript' }));
    try {
      await load(url);
    } catch (error) {
      post({ type: 'error', text: textOf(error), ...positionIn(error, url) });
    }
  };

  win.addEventListener('message', ({ source, data }) => {
    const message = data as { type?: unknown; run?: unknown; js?: unknown } | null;
    if (started || source !== parent) return;
    if (message?.type !== 'run' || message.run !== runId || typeof message.js !== 'string') return;
    started = true;
    void run(message.js);
  });

  post({ type: 'ready' });
};
