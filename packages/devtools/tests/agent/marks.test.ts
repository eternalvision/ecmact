import { expect, it } from 'vitest';
import { createMarks, isObject } from '@dev/agent/marks';

const mark = { name: 'a', file: 'src/a.ts', line: 1, column: 1 };

it('knows an object and a function', () => {
  expect([{}, () => undefined, null, 1, 'a', undefined].map(isObject)).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
  ]);
});

it('keeps the first mark of what was told, and of an element', () => {
  const marks = createMarks();
  const [told, stranger, element] = [{}, {}, { nodeType: 1 }];
  marks.tell(told);
  for (const value of [told, stranger, element, 1, null]) marks.set(value, mark);
  marks.set(told, { ...mark, name: 'b' });
  expect(marks.get(told)).toEqual(mark);
  expect(marks.get(element)).toEqual(mark);
  expect(marks.get(stranger)).toBeUndefined();
});
