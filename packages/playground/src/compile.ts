import * as monaco from 'monaco-editor/editor';
import * as ts from 'monaco-editor/languages/features/typescript/register';
import { mainFile, probeTimeout, workerReady } from '@play/editor';

/** How long the worker may take to answer before a run gives up on it: as long as the editor allows it, in milliseconds. */
export const compileTimeout = probeTimeout;

/** A diagnostic of the worker, as far as the run reads it. */
export interface Diagnostic {
  /** Where it starts in the code, as a character offset. */
  start?: number;
  /** Its text, or the chain of texts that TypeScript writes for a long message. */
  messageText: string | { messageText: string; next?: Diagnostic['messageText'][] };
}

/** What a run needs from the TypeScript worker (D172). */
export interface Backend {
  /** Whether the worker answers (a worker that never started takes a call and says nothing). */
  ready: () => Promise<boolean>;
  /** The syntactic diagnostics of `main.ts`. */
  syntactic: () => Promise<Diagnostic[]>;
  /** The emit of `main.ts`, with its source map inline (PG10). */
  emit: () => Promise<string | undefined>;
}

/** The result of a compile. */
export type Compiled =
  | { ok: true; js: string }
  | { ok: false; reason: 'syntax'; message: string; line: number }
  | { ok: false; reason: 'worker' };

/** The worker of Monaco, which holds the model of `main.ts`. */
export const workerBackend: Backend = {
  /** @returns Whether the worker answered in time. */
  ready: () => workerReady(compileTimeout),
  /** @returns The syntactic diagnostics of the model. */
  syntactic: async () => {
    const client = await (await ts.getTypeScriptWorker())(monaco.Uri.parse(mainFile));
    return client.getSyntacticDiagnostics(mainFile);
  },
  /** @returns The emitted JavaScript, or `undefined` when the worker emitted none. */
  emit: async () => {
    const client = await (await ts.getTypeScriptWorker())(monaco.Uri.parse(mainFile));
    const output = await client.getEmitOutput(mainFile);
    return output.outputFiles.find((file) => file.name.endsWith('.js'))?.text;
  },
};

/**
 * Writes the text of a diagnostic, whole.
 *
 * @param text - The `messageText` of the diagnostic.
 * @returns One line of text; the parts of a chain are joined by a space.
 */
export const flatten = (text: Diagnostic['messageText']): string =>
  typeof text === 'string' ? text : [text.messageText, ...(text.next ?? []).map(flatten)].join(' ');

/**
 * Runs the first steps of P01: the syntactic diagnostics, and when there are none the emit. A type error does not
 * stop a run (P07), so the semantic diagnostics are not asked for here; the editor shows them.
 *
 * @param code - The code of the editor, from which the line of an error is counted.
 * @param backend - The worker.
 * @returns The JavaScript, the first syntax error, or that the worker does not work.
 */
export const compile = async (
  code: string,
  backend: Backend = workerBackend,
): Promise<Compiled> => {
  const failed: Compiled = { ok: false, reason: 'worker' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  // a worker that dies after its probe takes a call and never answers, so the whole compile is timed
  const late = new Promise<Compiled>((resolve) => {
    timer = setTimeout(() => resolve(failed), compileTimeout);
  });
  /**
   * Asks the worker, step by step.
   *
   * @returns What the compile gives.
   */
  const steps = async (): Promise<Compiled> => {
    try {
      if (!(await backend.ready())) return failed;
      const [first] = await backend.syntactic();
      if (first) {
        const start = first.start ?? 0;
        return {
          ok: false,
          reason: 'syntax',
          message: flatten(first.messageText),
          line: code.slice(0, start).split('\n').length,
        };
      }
      const js = await backend.emit();
      return js === undefined ? failed : { ok: true, js };
    } catch {
      return failed;
    }
  };
  try {
    return await Promise.race([steps(), late]);
  } finally {
    clearTimeout(timer);
  }
};
