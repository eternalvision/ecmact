import type { Guard } from '@dev/agent/guard';
import type { DevtoolsTap } from '@em/types/devtools';

/**
 * The names a tap has, also on its prototypes: a tap may be an instance of a class.
 *
 * @param tap - The tap.
 * @returns The names.
 */
const names = (tap: object): string[] => {
  const all: string[] = [];
  for (let at: object | null = tap; at && at !== Object.prototype; at = Object.getPrototypeOf(at)) {
    all.push(...Object.getOwnPropertyNames(at).filter((name) => name !== 'constructor'));
  }
  return all;
};

/**
 * One tap out of those of two tools (rule 2 of 7.1). It has every member either of the two has, also one the agent does
 * not know, and calls the earlier one first, each on its own tap.
 *
 * @param earlier - The tap of the tool that was there first.
 * @param own - The tap of the agent.
 * @param guard - Takes what a member throws.
 * @returns The combined tap.
 */
export const combine = (earlier: object, own: DevtoolsTap, guard: Guard): DevtoolsTap => {
  const combined: Record<string, unknown> = {};
  for (const name of new Set([...names(earlier), ...names(own)])) {
    guard(() => {
      const taps = [earlier, own].map((tap) => ({
        tap,
        member: (tap as Record<string, unknown>)[name],
      }));
      if (!taps.some(({ member }) => typeof member === 'function')) return;
      /**
       * Calls the member of each tap that has it.
       *
       * @param args - The record.
       */
      combined[name] = (...args: unknown[]): void => {
        for (const { tap, member } of taps) {
          if (typeof member === 'function') guard(() => member.apply(tap, args));
        }
      };
    });
  }
  return combined as DevtoolsTap;
};
