import type { ErrorInfo } from '@em/core/config';
import type { HttpErrorCode } from '@em/http/error';
import type { RouterLocation } from '@em/router/router';
import type { ReadonlySignal } from '@em/signals/signals';

/** What a tool puts on the global object before the library is evaluated, so that a development copy tells it what happens. */
export interface DevtoolsHook {
  /** The protocol the tool speaks. */
  readonly protocol: 1;
  /** Called once by each development copy of the library. Returns the tap, or nothing to stay silent. */
  attach(copy: DevtoolsCopy): DevtoolsTap | undefined;
}

/** What a copy of the library tells a tool about itself. */
export interface DevtoolsCopy {
  /** The protocol the copy speaks. */
  readonly protocol: 1;
  /** The version of the library, as in its package.json. */
  readonly version: string;
  /** Questions a tool can ask without side effects. */
  readonly inspect: DevtoolsInspect;
}

/** The questions a tool can ask a copy. None of them subscribes, computes, calls a function of the user or writes. */
export interface DevtoolsInspect {
  /**
   * The value of a source, read without subscribing and without computing.
   * `fresh`: the value is current; a plain signal is always fresh.
   * `stale`: a computed value whose source changed; `value` is its last one.
   * `never`: a computed value that has not run yet; `value` is `undefined`.
   */
  read(source: object): { value: unknown; state: 'fresh' | 'stale' | 'never' };
  /** Who reads a source now: the nodes of the bindings, the computed values, the effects of no node. */
  readers(source: object): { nodes: Node[]; sources: object[]; effects: number };
  /** What the bindings of one node read now. */
  sources(node: Node): object[];
}

/** What a copy calls when something happens. Every member is optional; a source is a signal or a computed value. */
export interface DevtoolsTap {
  /** The application created a signal or a computed value; never called for the signals of the library itself. */
  signal?(source: object, info: { kind: 'signal' | 'computed' }): void;
  /** The readers of a source are told: a write, or a computed value that became stale. */
  change?(source: object): void;
  /** Once per element, before its first `connected`. */
  component?(
    element: Element,
    info: { kind: 'component' | 'widget'; props?: object; attributes?: readonly string[] },
  ): void;
  /** The element is in a document and has its content. */
  connected?(element: Element): void;
  /** A component left the document, or a widget dropped its content. */
  disconnected?(element: Element): void;
  /** `mount()` returned. */
  mount?(container: Element, info: { target: string | Element }): void;
  /** An error reached the report of the library, before the handler or the rethrow. */
  error?(error: unknown, info: ErrorInfo & { handled: boolean }): void;
  /** A store exists, before any `storeChange` of it. */
  store?(store: object, info: { name?: string; signals: { state: ReadonlySignal<unknown> } }): void;
  /**
   * The state of a store changed, also when a reader throws. Called before the readers are told: `state` and `previous`
   * are in the info, the state signal still holds the previous one.
   */
  storeChange?(store: object, info: { state: unknown; previous: unknown }): void;
  /** A router was created, before its first `navigation`. */
  router?(
    router: object,
    info: { signals: { location: ReadonlySignal<RouterLocation>; match: ReadonlySignal<unknown> } },
  ): void;
  /**
   * The router committed a location, the first one included, also when a reader throws. It is sent before the `location`
   * signal is written, so read the location from the record.
   */
  navigation?(
    router: object,
    info: {
      kind: 'load' | 'push' | 'replace' | 'pop';
      location: RouterLocation;
      match?: { pattern: string; params: Record<string, string> };
    },
  ): void;
  /** A router was disposed. */
  routerDisposed?(router: object): void;
  /** A resource was created. */
  resource?(
    resource: object,
    info: {
      signals: {
        data: ReadonlySignal<unknown>;
        error: ReadonlySignal<unknown>;
        loading: ReadonlySignal<boolean>;
      };
    },
  ): void;
  /**
   * A request was sent, and again when it settled; each attempt of a retry is its own pair. `url` is as it is sent,
   * with its query and a user in it: masking it is the tool's job.
   */
  request?(info: {
    id: number;
    phase: 'start' | 'end';
    method: string;
    url: string;
    status?: number;
    code?: HttpErrorCode;
    duration?: number;
  }): void;
}
