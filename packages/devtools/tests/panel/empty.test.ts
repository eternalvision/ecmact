// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { Empty, needsCopy, NeedsCopy } from '@dev/panel/empty';

it('shows a title, a text and a line of code, or the sentence of a tab without a copy', () => {
  const empty = Empty('None', 'How.', 'do()');
  expect([...empty.children].map((child) => [child.localName, child.textContent])).toEqual([
    ['p', 'None'],
    ['p', 'How.'],
    ['code', 'do()'],
  ]);
  expect(NeedsCopy().textContent).toBe(needsCopy);
  expect(needsCopy).toBe('This tab needs the development build of ECMact 3.3 or newer.');
});
