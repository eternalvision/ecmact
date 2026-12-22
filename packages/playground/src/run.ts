import { compile as compileCode, type Compiled } from '@play/compile';
import { createConsole, type ConsoleLevel } from '@play/console';
import type { EditorHandle } from '@play/editor';
import { messages, type PlayMessages } from '@play/messages';
import type { Shell } from '@play/shell';
import { originalLine, readSourceMap, type SourceMap } from '@play/sourceMap';

/** The key under which the shell remembers the switch "Run as I type" in its own `localStorage` (Q3). */
export const runAsITypeKey = 'ecmact-play:run-as-i-type';

/** How long the typing must pause before "Run as I type" runs, in milliseconds (Q3). */
export const typingPause = 600;

/** How long a frame may take to say `ready` before the shell tells the page is not loading (P11), in milliseconds. */
export const readyTimeout = 8000;

/** The sandbox of the frame: the same as the policy of the preview page says (H03, H05). */
export const frameSandbox = 'allow-scripts allow-forms';

/** What `setupRun` needs. */
export interface RunOptions {
  /** The document of the shell. */
  doc: Document;
  /** The shell: its hosts, slots and hooks. */
  shell: Pick<
    Shell,
    | 'previewHost'
    | 'consoleHost'
    | 'slots'
    | 'hooks'
    | 'onLocale'
    | 'showBar'
    | 'hideBar'
    | 'locale'
    | 'showResult'
  >;
  /** The editor. */
  editor: Pick<EditorHandle, 'getCode' | 'onChange' | 'recheck'>;
  /** Compiles the code; the worker of Monaco unless a test gives another. */
  compile?: (code: string) => Promise<Compiled>;
}

/** What `setupRun` returns. */
export interface Runner {
  /** Runs the code of the editor (P01). */
  run: () => Promise<void>;
  /** Removes the frame, the message and the console of the run (P09). */
  reset: () => void;
  /** Stops "Run as I type" from running while it is on, for code that has not been run by a click (Q10); an explicit run is not held. */
  hold: (on: boolean) => void;
  /** Calls a function at the start of each run, with the code of the editor (S06: the draft is written before a run). */
  onRun: (listener: (code: string) => void) => void;
  /** Calls a function after the Reset button removed the frame (PG11: US2.2 asks for the confirmation there). */
  onReset: (listener: () => void) => void;
}

/** The levels of the console that a frame may name. */
const levels: readonly string[] = ['log', 'info', 'warn', 'error'] satisfies ConsoleLevel[];

/**
 * Reads the position a message of the frame carries and maps it onto `main.ts`.
 *
 * @param data - The message.
 * @param map - The source map of the run.
 * @returns The line of `main.ts`, where the browser gave a position the map knows.
 */
const lineOf = (data: Record<string, unknown>, map: SourceMap | undefined): number | undefined => {
  if (!map || typeof data.line !== 'number') return undefined;
  return originalLine(map, data.line, typeof data.column === 'number' ? data.column : 1);
};

/**
 * Reads the switch "Run as I type" from the storage of the shell.
 *
 * @param win - The window of the shell.
 * @returns Whether it was left on; off when the storage cannot be read.
 */
const readSwitch = (win: Window): boolean => {
  try {
    return win.localStorage.getItem(runAsITypeKey) === '1';
  } catch {
    return false;
  }
};

/**
 * Remembers the switch; a storage that refuses is not an error of the page.
 *
 * @param win - The window of the shell.
 * @param on - The state of the switch.
 */
const writeSwitch = (win: Window, on: boolean): void => {
  try {
    win.localStorage.setItem(runAsITypeKey, on ? '1' : '0');
  } catch {
    // the switch then lasts until the page closes
  }
};

/**
 * Makes the run of US1.3: Run, the switch "Run as I type", Reset, the frame and the console (P01 to P11). The frame
 * of a run is made new, gets the JavaScript once, on its first `ready` (D199), and is removed by the next run or by
 * Reset, which ends its timers.
 *
 * @param options - The document, the shell and the editor.
 * @returns The run and the reset, for the keys and for tests.
 */
export const setupRun = (options: RunOptions): Runner => {
  const { doc, shell, editor, compile = compileCode } = options;
  const win = doc.defaultView as Window;
  /** @returns The labels of the language in use. */
  const text = (): PlayMessages => messages[shell.locale()];
  const view = createConsole(doc, shell.consoleHost, text);

  let latest = 0;
  let counter = 0;
  let runId = '';
  let frame: HTMLIFrameElement | undefined;
  let sent = false;
  /** Whether a frame said that `ecmact` did not load; the bar then stays until a reload. */
  let runtimeMissing = false;
  let js = '';
  let map: SourceMap | undefined;
  let pause: ReturnType<typeof setTimeout> | undefined;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let failure: { message: string; line: number } | undefined;
  const runListeners: ((code: string) => void)[] = [];
  const resetListeners: (() => void)[] = [];
  let held = false;

  const failureBar = doc.createElement('p');
  failureBar.className = 'run-error';
  failureBar.setAttribute('role', 'alert');
  failureBar.hidden = true;
  shell.previewHost.prepend(failureBar);

  /** Writes the message of a syntax error again, in the language in use. */
  const writeFailure = (): void => {
    failureBar.textContent = failure ? `${failure.message} (${text().atLine(failure.line)})` : '';
  };

  /**
   * Shows or hides the message of a syntax error; the old preview stays, dimmed, while it shows (P06).
   *
   * @param next - The error, or `undefined` to clear it.
   */
  const setFailure = (next: typeof failure): void => {
    failure = next;
    failureBar.hidden = !next;
    shell.previewHost.dataset.stale = String(Boolean(next));
    writeFailure();
  };

  /** Removes the frame of the run, which ends what runs in it. */
  const removeFrame = (): void => {
    clearTimeout(waiting);
    frame?.remove();
    frame = undefined;
  };

  /**
   * Makes the frame of a new run (P01).
   *
   * @param code - The JavaScript to send it.
   */
  const start = (code: string): void => {
    removeFrame();
    view.clear();
    counter += 1;
    runId = String(counter);
    js = code;
    sent = false;
    map = readSourceMap(code);
    const next = doc.createElement('iframe');
    next.setAttribute('sandbox', frameSandbox);
    next.title = text().previewTitle;
    next.src = `/preview?run=${runId}`;
    frame = next;
    shell.previewHost.append(next);
    // a page that does not load has no bridge to say so: an offline tab or an old deployment (P11)
    waiting = setTimeout(() => shell.showBar('runtime'), readyTimeout);
  };

  /**
   * Runs the code of the editor: the diagnostics and the emit, then a new frame (P01).
   *
   * @returns Resolves when the frame is in the page, or when the run is dropped.
   */
  const run = async (): Promise<void> => {
    clearTimeout(pause);
    latest += 1;
    const mine = latest;
    const code = editor.getCode();
    for (const listener of runListeners) listener(code);
    const result = await compile(code);
    // a newer run or a Reset took over while the worker worked
    if (mine !== latest) return;
    // the worker reads the live model, so code typed during the compile is not the code that was checked
    if (editor.getCode() !== code) return run();
    // any answer of the worker, even a syntax error, says that it is alive
    if ((result.ok || result.reason === 'syntax') && shell.hideBar('worker')) editor.recheck();
    if (result.ok) {
      setFailure(undefined);
      start(result.js);
    } else if (result.reason === 'syntax') {
      setFailure({ message: result.message, line: result.line });
    } else {
      shell.showBar('worker');
    }
  };

  /** Removes the frame at once, then the message and the console (P09, PG11). */
  const reset = (): void => {
    clearTimeout(pause);
    // a compile that is still under way must not start a frame after the reset
    latest += 1;
    removeFrame();
    setFailure(undefined);
    view.clear();
  };

  win.addEventListener('message', (event) => {
    // only the current frame of the current run is heard (P04); an older run's frame is gone, and its id is not ours
    if (!frame || !event.source || event.source !== frame.contentWindow) return;
    const data = event.data as Record<string, unknown> | null;
    if (typeof data !== 'object' || data === null || data.run !== runId) return;
    if (data.type === 'ready') {
      // the frame says ready once for each document; a run that reloads it gets nothing (D199)
      if (sent) return;
      sent = true;
      clearTimeout(waiting);
      // the page of the frame did load: a bar that said it would not is out of date
      // a runtime that the frame said is missing is not back because the page loaded again
      if (!runtimeMissing) shell.hideBar('runtime');
      frame.contentWindow?.postMessage({ type: 'run', run: runId, js }, '*');
    } else if (data.type === 'runtime-missing') {
      runtimeMissing = true;
      shell.showBar('runtime');
    } else if (data.type === 'console') {
      if (
        typeof data.text === 'string' &&
        typeof data.level === 'string' &&
        levels.includes(data.level)
      ) {
        view.add(data.level as ConsoleLevel, data.text, lineOf(data, map));
      }
    } else if (data.type === 'error' && typeof data.text === 'string') {
      view.add('error', data.text, lineOf(data, map));
    }
  });

  const runButton = doc.createElement('button');
  runButton.type = 'button';
  /** Runs for Run and for the key: on a narrow screen the result is what the person wants to see next. */
  const runAndShow = (): void => {
    shell.showResult();
    void run();
  };
  runButton.addEventListener('click', runAndShow);
  const resetButton = doc.createElement('button');
  resetButton.type = 'button';
  resetButton.addEventListener('click', () => {
    reset();
    for (const listener of resetListeners) listener();
  });
  const toggle = doc.createElement('input');
  toggle.type = 'checkbox';
  toggle.setAttribute('role', 'switch');
  toggle.checked = readSwitch(win);
  const toggleText = doc.createElement('span');
  const toggleLabel = doc.createElement('label');
  toggleLabel.className = 'switch';
  toggleLabel.append(toggle, toggleText);
  toggle.addEventListener('change', () => {
    writeSwitch(win, toggle.checked);
    if (!toggle.checked) clearTimeout(pause);
  });
  shell.slots.run.append(runButton, toggleLabel);
  shell.slots.reset.append(resetButton);

  editor.onChange(() => {
    if (!toggle.checked || held) return;
    clearTimeout(pause);
    pause = setTimeout(() => void run(), typingPause);
  });
  /** @returns Nothing; the run goes on by itself. */
  shell.hooks.run = runAndShow;

  shell.onLocale(() => {
    runButton.textContent = text().run;
    resetButton.textContent = text().reset;
    toggleText.textContent = text().runAsIType;
    view.relabel();
    writeFailure();
    if (frame) frame.title = text().previewTitle;
  });

  return {
    run,
    reset,
    /** @param on - Whether typing is held. */
    hold: (on) => {
      held = on;
    },
    /** @param listener - The function to call at the start of a run. */
    onRun: (listener) => {
      runListeners.push(listener);
    },
    /** @param listener - The function to call after the button's reset. */
    onReset: (listener) => {
      resetListeners.push(listener);
    },
  };
};
