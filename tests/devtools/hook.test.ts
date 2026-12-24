import { beforeEach, describe, expect, it, vi } from 'vitest';
// The signals module first: the mocked flag and it import each other, and entered through the flag it would be given the
// production one.
import { computed, signal } from '@em/signals/signals';
import { ownComputed, ownSignal } from '@em/devtools/flag';
import { readHook } from '@em/devtools/hook';

const tap = vi.hoisted(() => ({ signal: vi.fn() }));

// The development copy, with a recording tap in the place of the one the hook would find.
vi.mock('@em/devtools/flag', () => vi.importActual('@em/devtools/flagOn'));
vi.mock('@em/devtools/hook', async (importOriginal) => ({ ...(await importOriginal()), tap }));

beforeEach(() => tap.signal.mockClear());

describe('the hook', () => {
  it('finds no tool yet', () => {
    expect(readHook()).toBeUndefined();
  });

  it('is told about the signals that the public factories make', () => {
    const count = signal(1);
    const double = computed(() => count.value * 2);
    expect(tap.signal.mock.calls).toEqual([
      [count, { kind: 'signal' }],
      [double, { kind: 'computed' }],
    ]);
  });

  it('is told nothing about the own pair of the library', () => {
    const count = ownSignal(1);
    const double = ownComputed(() => count.value * 2);
    expect(double.value).toBe(2);
    expect(tap.signal).not.toHaveBeenCalled();
  });
});
