import { afterEach, expect, it, vi } from 'vitest';
import { createGuard } from '@dev/agent/guard';

afterEach(() => vi.restoreAllMocks());

it('runs the work and warns once for all that it throws (E07)', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const guard = createGuard();
  const work = vi.fn();
  guard(work);
  const bad = () => {
    throw new Error('own');
  };
  guard(bad);
  guard(bad);
  expect(work).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledOnce();
});

it('takes a console that throws', () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {
    throw new Error('console');
  });
  expect(() =>
    createGuard()(() => {
      throw new Error('own');
    }),
  ).not.toThrow();
});
