import { dev, ownWarn, version } from '@em/devtools/flag';
import { readersOf, readSource, sourcesOf, untracked } from '@em/signals/signals';
import type { DevtoolsCopy, DevtoolsHook, DevtoolsInspect, DevtoolsTap } from '@em/types/devtools';

/** The members of a tap that a copy calls. */
const members = [
  'signal',
  'change',
  'component',
  'connected',
  'disconnected',
  'mount',
  'error',
  'store',
  'storeChange',
  'router',
  'navigation',
  'routerDisposed',
  'resource',
  'request',
] as const;

/**
 * The questions a tool can ask. Each one asks the signals module when it is called, not before: the two stand in a circle.
 * So they answer only after `attach` returned; a call inside it throws, and the copy stays unobserved.
 */
const inspect: DevtoolsInspect = {
  /**
   * The value of a source, read without subscribing and without computing.
   *
   * @param source - A signal or a computed value.
   * @returns The value and whether it is current.
   */
  read: (source) => readSource(source),
  /**
   * Who reads a source now.
   *
   * @param source - A signal or a computed value.
   * @returns The nodes, the computed values and the number of effects of no node.
   */
  readers: (source) => readersOf(source),
  /**
   * What the bindings of one node read now.
   *
   * @param node - A node.
   * @returns The sources.
   */
  sources: (node) => sourcesOf(node),
};

/** This copy, as it is told to a tool. */
const copy: DevtoolsCopy = {
  protocol: 1,
  /**
   * The version of the library. A getter, because this module may be evaluated before the version is: they stand in one
   * import circle.
   *
   * @returns The version.
   */
  get version() {
    return version;
  },
  inspect,
};

/**
 * Wraps the tap of a tool once: each member is called on the tap itself, untracked, so that what it reads subscribes
 * nothing, and what it throws stays away from the application.
 *
 * @param tap - What the tool returned from `attach`.
 * @returns A tap with the members that the tool's tap has.
 */
const wrap = (tap: DevtoolsTap): DevtoolsTap =>
  Object.fromEntries(
    members
      .filter((name) => typeof tap[name] === 'function')
      .map((name) => [
        name,
        (...args: unknown[]) =>
          untracked(() => {
            try {
              (tap[name] as (...values: unknown[]) => void).apply(tap, args);
            } catch {
              ownWarn(`the dev tool threw in "${name}", so what it shows may be incomplete`);
            }
          }),
      ]),
  );

/**
 * Looks for a tool on the global object and attaches this copy to it.
 *
 * @returns The wrapped tap of the tool, or nothing when no tool of protocol 1 takes this copy.
 */
export const readHook = (): DevtoolsTap | undefined => {
  try {
    const hook = (globalThis as { __ECMACT_DEVTOOLS__?: Partial<DevtoolsHook> })
      .__ECMACT_DEVTOOLS__;
    if (typeof hook !== 'object' || hook?.protocol !== 1 || typeof hook.attach !== 'function') {
      return undefined;
    }
    const tap = hook.attach(copy);
    return tap && wrap(tap);
  } catch {
    ownWarn('the dev tool threw in "attach", so this copy stays unobserved');
    return undefined;
  }
};

/**
 * The tap the copy reports to, of a development copy only (K02): a production copy that is loaded from the source, with
 * no bundler to drop this line, attaches to nothing. The flag, the signals module and the hook import each other in a
 * circle, so `dev` comes from a module outside it. Every use of the tap stands behind `if (dev)`.
 */
export const tap = dev ? readHook() : undefined;
