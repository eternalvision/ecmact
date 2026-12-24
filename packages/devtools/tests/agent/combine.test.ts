import { expect, it, vi } from 'vitest';
import { combine } from '@dev/agent/combine';
import { createGuard } from '@dev/agent/guard';

it('calls both taps, the earlier one first, and keeps no member that is no function', () => {
  const order: string[] = [];
  const earlier = { name: 'x', signal: () => order.push('earlier') };
  const tap = combine(earlier, { signal: () => order.push('own') }, createGuard());
  tap.signal?.({}, { kind: 'signal' });
  expect(order).toEqual(['earlier', 'own']);
  expect(Object.keys(tap)).toEqual(['signal']);
});

it('takes a member that cannot be read', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const earlier = Object.defineProperty({}, 'signal', {
    enumerable: true,
    get: () => {
      throw new Error('member');
    },
  });
  const own = vi.fn();
  const tap = combine(earlier, { signal: own }, createGuard());
  tap.signal?.({}, { kind: 'signal' });
  expect(own).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});
