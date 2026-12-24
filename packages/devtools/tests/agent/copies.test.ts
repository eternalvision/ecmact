import { expect, it, vi } from 'vitest';
import { createCopies, type Records } from '@dev/agent/copies';
import { createGuard } from '@dev/agent/guard';
import { createMarks } from '@dev/agent/marks';

it('gives each copy a tap of its own and tells that it attached', () => {
  const changed = vi.fn();
  const marks = createMarks();
  const records = { marks } as unknown as Records;
  const copies = createCopies(records, createGuard(), changed);
  const copy = { version: '3.3.0' } as never;
  const [first, second] = [copies.attach(copy), copies.attach(copy)];
  expect(first).not.toBe(second);
  expect(changed).toHaveBeenCalledTimes(2);
  expect(copies.versions()).toEqual(['3.3.0', '3.3.0']);
  const source = {};
  first.signal?.(source, { kind: 'signal' });
  marks.set(source, { name: 'a', file: 'f', line: 1, column: 1 });
  expect(marks.get(source)?.name).toBe('a');
});
