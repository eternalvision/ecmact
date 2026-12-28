import { afterEach, describe, expect, it } from 'vitest';
import { disposeRouters, makeRouter } from '@tests/helpers';
import { brand } from '@site/lib/brand';
import { Logo, markArt } from '@site/ui/logo';

afterEach(() => {
  disposeRouters();
  document.body.replaceChildren();
});

describe('markArt', () => {
  it('draws the signal fan (bars, nodes, ring) alone from the shared geometry', () => {
    const svg = markArt();
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('viewBox')).toBe(`${brand.markLeft} 0 44 ${brand.height}`);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    const mark = svg.querySelector('g.logo-mark');
    const rects = [...(mark?.querySelectorAll('rect') ?? [])];
    expect(rects.map((rect) => rect.getAttribute('transform'))).toEqual([
      null,
      'rotate(-12 14 14)',
      null,
      'rotate(12 14 50)',
    ]);
    expect(rects.map((rect) => rect.getAttribute('width'))).toEqual(['12', '32', '26', '32']);
    const circles = [...(mark?.querySelectorAll('circle') ?? [])];
    expect(circles.map((circle) => [circle.getAttribute('cx'), circle.getAttribute('cy')])).toEqual(
      [
        ['46', '8'],
        ['46', '56'],
        ['44', '32'],
      ],
    );
    expect(circles[2]?.getAttribute('fill')).toBe('none');
    expect(circles[2]?.getAttribute('stroke-width')).toBe(String(brand.ringStroke.header));
    expect(svg.querySelectorAll('path')).toHaveLength(0);
  });

  it('numbers the nodes in the order they pulse: the ring, the bottom node, the top node', () => {
    const nodes = [...markArt().querySelectorAll('.logo-node')];
    expect(nodes.map((node) => node.getAttribute('data-pulse'))).toEqual(['2', '1', '0']);
  });
});

describe('Logo', () => {
  it('is a link to the home page named by its label, with the mark inside', () => {
    const router = makeRouter('/docs');
    const anchor = Logo(router);
    document.body.append(anchor);
    expect(anchor.localName).toBe('a');
    expect(anchor.getAttribute('aria-label')).toBe('ECMact, home');
    expect(anchor.className).toBe('logo');
    expect(anchor.querySelector('svg.logo-art')).not.toBeNull();
    expect(anchor.querySelector('img')).toBeNull();
    anchor.click();
    expect(router.location.value.path).toBe('/');
  });
});
