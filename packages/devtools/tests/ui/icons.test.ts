// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { arrow, mark, triangle } from '@dev/ui/icons';

it('draws the mark, the triangle and the arrow as SVG that screen readers skip', () => {
  for (const [drawing, size] of [
    [mark(), '22'],
    [triangle(), '9'],
    [arrow(), '11'],
  ] as const) {
    expect(drawing.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(drawing.getAttribute('aria-hidden')).toBe('true');
    expect(drawing.getAttribute('width')).toBe(size);
  }
  expect(mark().querySelectorAll('rect')).toHaveLength(4);
  expect(mark().querySelectorAll('circle')).toHaveLength(3);
  expect(arrow().getAttribute('class')).toBe('spin');
});
