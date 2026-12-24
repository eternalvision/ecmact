import type { Guard } from '@dev/agent/guard';
import type { DevtoolsTap } from '@em/types/devtools';

/**
 * The names a tap has, also on its prototypes: a tap may be an instance of a class.
 *
 * @param tap - The tap.
 * @param guard - Takes what a tap that cannot be asked throws.
 * @returns The names.
 */
const names = (tap: object, guard: Guard): string[] => {
  const all: string[] = [];
  guard(() => {
    for (
      let at: object | null = tap;
      at && at !== Object.prototype;
      at = Object.getPrototypeOf(at)
    ) {
      all.push(...Object.getOwnPropertyNames(at).filter((name) => name !== 'constructor'));
    }
  });
  return all;
};

/**
 * Reads one member of one tap, in its own guard: a member that cannot be read is missing, and the other tap has its own.
 *
 * @param tap - The tap.
 * @param name - The member.
 * @param guard - Takes what a getter throws.
 * @returns The function, when the member is one.
 */
const memberOf = (tap: object, name: string, guard: Guard) => {
  let member: unknown;
  guard(() => (member = (tap as Record<string, unknown>)[name]));
  return typeof member === 'function' ? member : undefined;
};

/**
 * One tap out of those of two tools (rule 2 of 7.1). It has every member either of the two has, also one the agent does
 * not know, and calls the earlier one first, each on its own tap. A member is read at the call; one a tool adds to its
 * tap later is not seen.
 *
 * @param earlier - The tap of the tool that was there first.
 * @param own - The tap of the agent.
 * @param guard - Takes what a member throws.
 * @returns The combined tap.
 */
export const combine = (earlier: object, own: DevtoolsTap, guard: Guard): DevtoolsTap => {
  const combined: Record<string, unknown> = {};
  const taps = [earlier, own];
  for (const name of new Set(taps.flatMap((tap) => names(tap, guard)))) {
    if (!taps.some((tap) => memberOf(tap, name, guard))) continue;
    /**
     * Calls the member of each tap that has it.
     *
     * @param args - The record.
     */
    combined[name] = (...args: unknown[]): void => {
      for (const tap of taps) {
        guard(() => memberOf(tap, name, guard)?.apply(tap, args));
      }
    };
  }
  return combined as DevtoolsTap;
};
