import { combine } from '@dev/agent/combine';
import { createCopies } from '@dev/agent/copies';
import { createErrors } from '@dev/agent/errors';
import { createGuard, type Guard } from '@dev/agent/guard';
import { createMarks, isObject, type Mark } from '@dev/agent/marks';
import type { Owner } from '@dev/agent/registry';
import { createResources } from '@dev/agent/resources';
import { createRouters } from '@dev/agent/routers';
import { createStores } from '@dev/agent/stores';
import type { AgentMessage, Overlay } from '@dev/shared/messages';
import type { DevtoolsCopy, DevtoolsHook, DevtoolsTap } from '@em/types/devtools';

/** The object on the global, as far as the agent reads and writes it. */
interface Hook {
  /** The protocol of the tool that made the object. */
  protocol: number;
  /** Called by each copy of the library. */
  attach: DevtoolsHook['attach'];
  /** Called by the marked code of the project (G07). */
  mark?: (...args: unknown[]) => void;
  /** The connection of the interface of this overlay. */
  ecmactOverlay?: Overlay;
}

/** The global object of the page. */
export type Scope = EventTarget & {
  /** The hook of the dev tools. */
  __ECMACT_DEVTOOLS__?: unknown;
};

/** What the agent answers about the page. */
export interface Agent {
  /** The store, router or resource a source belongs to. */
  ownerOf(source: object): Owner | undefined;
  /** The name and place the transform gave an object. */
  markOf(value: object): Mark | undefined;
  /** The file of a mark as the editor of the dev server takes it: with the root of the project (D240). */
  editorFile(file: string): string;
}

/**
 * Builds the agent and puts it on the global.
 *
 * @param scope - The global object.
 * @param script - The tag of the agent, which says where its files and the project are.
 * @param guard - Takes the errors of the tools.
 * @returns The agent, or nothing when it stays off.
 */
const build = (scope: Scope, script: HTMLScriptElement | null, guard: Guard): Agent | undefined => {
  const found = scope.__ECMACT_DEVTOOLS__ as Hook | undefined;
  // rule 2: anything that is not a hook of this protocol is left alone
  if (found !== undefined && !(found?.protocol === 1 && typeof found.attach === 'function')) return;
  // the plugin listed twice: the first script did the work
  if (found?.ecmactOverlay) return;

  const own = script?.src ? script.src.slice(0, script.src.lastIndexOf('/') + 1) : undefined;
  const root = script?.dataset.root;
  const listeners = new Set<(message: AgentMessage) => void>();
  const dirty = new Set<AgentMessage['type']>();

  /**
   * Tells the listeners of a change, later: inside a call of a tap nothing of the page may change.
   *
   * @param type - What changed.
   */
  const changed = (type: AgentMessage['type']): void => {
    if (listeners.size === 0) return;
    if (dirty.size === 0) {
      queueMicrotask(() => {
        const kinds = [...dirty];
        dirty.clear();
        for (const kind of kinds) {
          guard(() => {
            const message: AgentMessage =
              kind === 'copies'
                ? { type: kind, versions: copies.versions() }
                : { type: kind, entries: errors.entries() };
            for (const listener of listeners) guard(() => listener(message));
          });
        }
      });
    }
    dirty.add(type);
  };

  const marks = createMarks();
  const errors = createErrors(() => changed('errors'), own);
  const stores = createStores();
  const routers = createRouters();
  const resources = createResources();
  const copies = createCopies({ marks, errors, stores, routers, resources }, guard, () =>
    changed('copies'),
  );

  const earlierAttach = found?.attach;
  /**
   * Takes a copy: for the tool that was there first, then for the agent.
   *
   * @param copy - The copy.
   * @returns One tap for both.
   */
  const attach = (copy: DevtoolsCopy): DevtoolsTap | undefined => {
    let earlier: unknown;
    let tap: DevtoolsTap | undefined;
    guard(() => (earlier = earlierAttach?.call(found as unknown as DevtoolsHook, copy)));
    guard(() => (tap = copies.attach(copy)));
    if (!isObject(earlier)) return tap;
    if (!tap) return earlier as DevtoolsTap;
    // whatever the earlier tap is, the agent keeps its own
    const own = tap;
    const theirs = earlier;
    guard(() => (tap = combine(theirs, own, guard)));
    return tap;
  };

  const earlierMark = found?.mark;
  /**
   * Keeps the name and place of an object. It never throws: it stands in the code of the application.
   *
   * @param args - The value, the name, the file, the line and the column.
   */
  const mark = (...args: unknown[]): void => {
    if (earlierMark) guard(() => earlierMark.apply(found, args));
    guard(() => {
      const [value, name, file, line, column] = args as [
        unknown,
        ...[string, string, number, number],
      ];
      marks.set(value, { name, file, line, column });
    });
  };

  const ecmactOverlay: Overlay = {
    /**
     * Connects a listener of the interface.
     *
     * @param receive - Gets the messages.
     * @returns The connection.
     */
    connect(receive) {
      listeners.add(receive);
      changed('copies');
      changed('errors');
      return {
        /**
         * Empties the list of errors, the one thing to ask for so far.
         *
         * @returns Nothing.
         */
        send: () => guard(() => errors.clear()),
        /**
         * Stops the messages.
         *
         * @returns Nothing.
         */
        close: () => void listeners.delete(receive),
      };
    },
  };

  if (found) Object.assign(found, { attach, mark, ecmactOverlay });
  else scope.__ECMACT_DEVTOOLS__ = { protocol: 1, attach, mark, ecmactOverlay } satisfies Hook;

  // the window is only watched: no event is cancelled, so the console and the page see what they saw before
  scope.addEventListener('error', (event) => {
    guard(() => {
      const { error, message, filename } = event as ErrorEvent;
      if (!('error' in event) || (own !== undefined && filename?.startsWith(own))) return;
      // `throw null` and a script of another origin give no value, only the text of the browser
      errors.uncaught(
        (error === null || error === undefined) && message
          ? message.replace(/^(Uncaught |uncaught exception: )/, '')
          : error,
      );
    });
  });
  scope.addEventListener('unhandledrejection', (event) => {
    guard(() => errors.uncaught((event as PromiseRejectionEvent).reason));
  });

  return {
    /**
     * The owner of a source.
     *
     * @param source - A source.
     * @returns The store, router or resource that handed it out.
     */
    ownerOf(source) {
      /**
       * The name the transform gave an owner.
       *
       * @param owner - The owner.
       * @returns The name, if it has one.
       */
      const nameOf = (owner: object): string | undefined => marks.get(owner)?.name;
      return (
        stores.ownerOf(source, nameOf) ??
        routers.ownerOf(source, nameOf) ??
        resources.ownerOf(source, nameOf)
      );
    },
    markOf: marks.get,
    /**
     * The path the editor takes: `/__open-in-editor` resolves a relative one against the working folder.
     *
     * @param file - A file from the root of the project.
     * @returns The path with the root.
     */
    editorFile: (file) => (root ? `${root}/${file}` : file),
  };
};

/**
 * Installs the agent on the global object, or wraps the tool that is there (7.1). It never throws.
 *
 * @param scope - The global object.
 * @param script - The tag of the agent.
 * @returns The agent, or nothing when it stays off.
 */
export const install = (
  scope: Scope,
  script?: HTMLOrSVGScriptElement | null,
): Agent | undefined => {
  const guard = createGuard();
  let agent: Agent | undefined;
  guard(() => {
    agent = build(scope, (script ?? null) as HTMLScriptElement | null, guard);
  });
  return agent;
};
