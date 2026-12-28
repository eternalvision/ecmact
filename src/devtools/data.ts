import { tap } from '@em/devtools/hook';
import { HttpError, type HttpErrorCode } from '@em/http/error';
import { handOut, type ReadonlySignal } from '@em/signals/signals';

// What a development copy tells a tool about stores, resources and requests (K08, K15). Every call of this module stands
// behind `dev`, so a production build drops it.

/** The stores a tool was told of, the only ones whose changes it is told of. */
const stores = new WeakSet<object>();

/**
 * Tells of a store that exists, once its state has been read back where that happens at once.
 *
 * @param store - The store.
 * @param name - The `devtools.name` of its options, if there is one.
 * @param state - Its state signal.
 */
export const tellStore = (
  store: object,
  name: string | undefined,
  state: ReadonlySignal<unknown>,
) => {
  if (!tap) return;
  stores.add(store);
  handOut(state);
  tap.store?.(store, { name, signals: { state } });
};

/**
 * Tells of a change of the state of a store, only of a store a tool was told of (K15).
 *
 * @param store - The store.
 * @param state - The state after the change.
 * @param previous - The state before it.
 */
export const tellStoreChange = (store: object, state: unknown, previous: unknown) => {
  if (stores.has(store)) tap?.storeChange?.(store, { state, previous });
};

/**
 * Tells of a resource that was created.
 *
 * @param resource - The resource.
 * @param data - Its data signal.
 * @param error - Its error signal.
 * @param loading - Its loading signal.
 */
export const tellResource = (
  resource: object,
  data: ReadonlySignal<unknown>,
  error: ReadonlySignal<unknown>,
  loading: ReadonlySignal<boolean>,
) => {
  if (!tap) return;
  handOut(data, error, loading);
  tap.resource?.(resource, { signals: { data, error, loading } });
};

/** What a request is told with, both times. */
interface Sent {
  /** The number of the attempt in this copy. */
  id: number;
  /** The method, in capitals, as it is sent. */
  method: string;
  /** The URL with the base and the query string. */
  url: string;
  /** When it was sent. */
  started: number;
}

/** The request of each attempt that is in flight, by its abort signal. */
const sent = new WeakMap<AbortSignal, Sent>();
let requests = 0;

/**
 * Tells of a request that is being sent. Only these fields leave the library, never the config (K08). `url` is as it is
 * sent, with its query and a user in it: masking it is the tool's job.
 *
 * @param attempt - The abort signal of the attempt, one signal per attempt.
 * @param method - The method.
 * @param url - The URL.
 */
export const tellRequest = (attempt: AbortSignal, method: string, url: string) => {
  if (!tap) return;
  const request = { id: ++requests, method: method.toUpperCase(), url, started: performance.now() };
  sent.set(attempt, request);
  tap.request?.({ id: request.id, phase: 'start', method: request.method, url });
};

/**
 * Tells of the end of a request.
 *
 * @param attempt - The abort signal of the attempt, one signal per attempt.
 * @param status - The HTTP status, when the server answered.
 * @param code - The error code, when it failed.
 */
export const tellResponse = (attempt: AbortSignal, status?: number, code?: HttpErrorCode) => {
  const request = sent.get(attempt);
  if (!request) return;
  sent.delete(attempt);
  const { id, method, url, started } = request;
  tap?.request?.({
    id,
    phase: 'end',
    method,
    url,
    status,
    code,
    duration: performance.now() - started,
  });
};

/**
 * Tells of a request that failed, with the code of the error that the request rejects with.
 *
 * @param attempt - The abort signal of the attempt, one signal per attempt.
 * @param error - What was caught.
 * @param timedOut - Whether the timeout of the request aborted it.
 * @param clarify - The `clarifyTimeoutError` of the request.
 */
export const tellFailure = (
  attempt: AbortSignal,
  error: unknown,
  timedOut: boolean,
  clarify: boolean | undefined,
) => {
  if (error instanceof HttpError) tellResponse(attempt, error.status, error.code);
  else if (timedOut) {
    tellResponse(attempt, undefined, clarify ? 'ETIMEDOUT' : 'ECONNABORTED');
  } else {
    tellResponse(attempt, undefined, attempt.aborted ? 'ERR_CANCELED' : 'ERR_NETWORK');
  }
};
