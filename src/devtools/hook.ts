import type { DevtoolsTap } from '@em/types/devtools';

/**
 * Looks for a tool on the global object. It finds nothing yet: the attach comes with the signal records.
 *
 * @returns The tap of the tool, or nothing when no tool is there.
 */
export const readHook = (): DevtoolsTap | undefined => undefined;

/**
 * The tap the copy reports to. This module never reads `dev` while it is evaluated: the flag, the signals module and the
 * hook import each other in a circle, and a graph entered through the flag would read it too early. Every use stands
 * behind `if (dev)`, so a production build drops them.
 */
export const tap = /* @__PURE__ */ readHook();
