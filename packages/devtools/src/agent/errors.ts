import { isObject } from '@dev/agent/marks';
import { mask } from '@dev/shared/mask';
import type { ErrorEntry } from '@dev/shared/messages';
import type { DevtoolsTap } from '@em/types/devtools';

/** The record of an error. */
type Args = Parameters<NonNullable<DevtoolsTap['error']>>;

/** The longest text of an error that is kept (E06). */
const longest = 2000;
/** The most lines of a stack that are kept (E08). */
const deepest = 50;
/** The most entries of the list (E02). */
const most = 100;

/**
 * Reads one property of a thrown value, which may be anything, also one whose getter throws.
 *
 * @param value - The thrown value.
 * @param key - The property.
 * @returns What it holds, or `undefined`.
 */
const part = (value: unknown, key: string): unknown => {
  try {
    return (value as Record<string, unknown>)[key];
  } catch {
    return undefined;
  }
};

/**
 * Turns a value into the text that is kept: without secrets, and only then cut, so a cut cannot leave half of one.
 *
 * @param value - Any value.
 * @returns At most 2 000 characters.
 */
const text = (value: unknown): string => {
  try {
    return mask(String(value)).slice(0, longest);
  } catch {
    return '[unprintable]';
  }
};

/**
 * Says whether a thrown value is an `Error`.
 *
 * @param value - The thrown value.
 * @returns Whether it is one; a value that cannot be asked is not.
 */
const isError = (value: unknown): boolean => {
  try {
    return value instanceof Error;
  } catch {
    return false;
  }
};

/**
 * Takes the frames out of a stack. V8 starts it with a header that repeats the message, which may be long or hold a line
 * that looks like a frame; the other engines give the frames alone, and a short message may well be part of an address.
 *
 * @param stack - The stack of the error.
 * @param message - Its message.
 * @returns The frames, without secrets; whole lines, so no number of a line is cut in two.
 */
const framesOf = (stack: unknown, message: unknown): string => {
  if (typeof stack !== 'string') return '';
  const v8 = /\n {4}at /.test(stack);
  const header = v8 && typeof message === 'string' && message !== '' ? stack.indexOf(message) : -1;
  const body = header < 0 ? stack : stack.slice(header + (message as string).length);
  const frame = v8 ? /^ {4}at / : /@|:\d+$/;
  const frames = body.split('\n').filter((line) => frame.test(line));
  const masked = mask(frames.slice(0, deepest).join('\n'), true);
  if (masked.length <= longest) return masked;
  return masked.slice(0, Math.max(masked.lastIndexOf('\n', longest), 0));
};

/**
 * What is kept of an error, from the value alone: its name, message and stack, and the code and status of an
 * `HttpError`. `config`, `response`, `request` and `cause` are never read, and nothing enumerates the value (E08).
 *
 * @param error - The thrown value.
 * @returns The texts of an entry.
 */
const describe = (error: unknown) => {
  if (!isError(error)) return { name: '', message: text(error), stack: '' };
  const raw = part(error, 'message') ?? '';
  const code = part(error, 'code');
  const status = part(error, 'status');
  const http = part(error, 'isHttpError') === true;
  return {
    name: text(part(error, 'name') ?? ''),
    message: text(raw),
    stack: framesOf(part(error, 'stack'), raw),
    ...(http && typeof code === 'string' ? { code: text(code) } : {}),
    ...(http && typeof status === 'number' ? { status } : {}),
  };
};

/** An entry of the list with what the agent alone needs of it. */
interface Kept {
  /** What the interface gets. */
  entry: ErrorEntry;
  /** The message and the top frame, by which errors are one (E02). */
  key: string;
  /** The element it came from, weakly. */
  element: WeakRef<Element> | undefined;
}

/**
 * The list of the errors of a page. It holds no strong reference to an error or an element.
 *
 * @param changed - Called when the list changes.
 * @param own - The path of the scripts of the tools, whose own errors do not enter the list (E07).
 * @returns The list.
 */
export const createErrors = (changed: () => void, own: string | undefined) => {
  let kept: Kept[] = [];
  let ids = 0;
  /** The errors the library reported: the window shows them again when nothing takes them. */
  const reported = new WeakSet<object>();
  /** The same for a value that is not an object, by its text, for the task it was reported in (E01). */
  const shown = new Set<string>();

  /**
   * Puts an error first in the list, or counts it on the entry it is one with.
   *
   * @param described - What is kept of the value.
   * @param where - The element, the phase and the event, when the library reported it.
   */
  const add = (
    described: ReturnType<typeof describe>,
    where?: { element: Element; phase: ErrorEntry['phase']; event?: string },
  ): void => {
    const time = Date.now();
    const top = described.stack.split('\n', 1)[0];
    // the first frame with an address: a builtin such as `JSON.parse (<anonymous>)` may stand above it
    const at = described.stack.split('\n').find((line) => /:\d+:\d+\)?$/.test(line));
    if (own !== undefined && at?.includes(own)) return;
    const key = `${described.message}\n${top}`;
    const before = kept.find((other) => other.key === key);
    const tag = where && part(where.element, 'localName');
    const entry: ErrorEntry = {
      id: before ? before.entry.id : (ids += 1),
      ...described,
      count: (before?.entry.count ?? 0) + 1,
      time,
      ...(typeof tag === 'string' ? { tag } : {}),
      ...(where ? { phase: where.phase } : {}),
      ...(where?.event === undefined ? {} : { event: text(where.event) }),
    };
    const element = where && isObject(where.element) ? new WeakRef(where.element) : undefined;
    kept = [{ entry, key, element }, ...kept.filter((other) => other !== before)].slice(0, most);
    changed();
  };

  return {
    /**
     * Takes an error that reached `report` of a copy.
     *
     * @param error - The error as it was thrown.
     * @param info - Where it happened.
     */
    report(error: unknown, info: Args[1]): void {
      const described = describe(error);
      add(described, info);
      if (isObject(error)) reported.add(error);
      else {
        shown.add(described.message);
        setTimeout(() => shown.clear());
      }
    },
    /**
     * Takes an uncaught error or an unhandled rejection of the window, unless `report` has shown it already.
     *
     * @param error - The thrown value.
     */
    uncaught(error: unknown): void {
      if (isObject(error) && reported.has(error)) return;
      const described = describe(error);
      if (!isObject(error) && shown.has(described.message)) return;
      add(described);
    },
    /** Empties the list. */
    clear(): void {
      kept = [];
      changed();
    },
    /**
     * The list.
     *
     * @returns The entries, newest first.
     */
    entries: (): ErrorEntry[] => kept.map(({ entry }) => ({ ...entry })),
  };
};
