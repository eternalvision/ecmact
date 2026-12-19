import { describe, expect, it } from 'vitest';
import { icon } from '@site/widgets/icon';

describe('icon', () => {
  it('draws one stroked path in an svg that assistive technology skips', () => {
    const svg = icon(20, 'M0 0L1 1', 2);
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('width')).toBe('20');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    const path = svg.querySelector('path')!;
    expect(path.getAttribute('d')).toBe('M0 0L1 1');
    expect(path.getAttribute('stroke-width')).toBe('2');
    expect(path.getAttribute('stroke')).toBe('currentColor');
  });

  it('takes the box that the path is drawn in', () => {
    expect(icon(92, 'M0 0', 1.4, 120).getAttribute('viewBox')).toBe('0 0 120 120');
  });
});
