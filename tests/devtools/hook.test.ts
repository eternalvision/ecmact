import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readHook } from '@em/devtools/hook';
import { computed, signal, silentComputed, silentSignal } from '@em/signals/signals';

const tap = vi.hoisted(() => ({ signal: vi.fn() }));

// The development copy, with a recording tap in the place of the one the hook would find. The factory imports nothing:
// the flag and the signals module import each other, and a browser never settles a mock that waits for its own importer.
vi.mock('@em/devtools/flag', () => ({ dev: true }));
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

  // `flagOn` hands this pair out as `ownSignal` and `ownComputed` (checked in `flagOn.test.ts`)
  it('is told nothing about the silent pair of the library', () => {
    const count = silentSignal(1);
    const double = silentComputed(() => count.value * 2);
    expect(double.value).toBe(2);
    expect(tap.signal).not.toHaveBeenCalled();
  });
});
