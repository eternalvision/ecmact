import { afterEach, describe, expect, it } from 'vitest';
import { disposeRouters, makeRouter } from '@tests/helpers';
import { brand } from '@site/lib/brand';
import { lockup, Logo } from '@site/ui/logo';

afterEach(() => {
  disposeRouters();
  document.body.replaceChildren();
});

describe('lockup', () => {
  it('draws the signal fan (bars, nodes, ring) and the wordmark from the shared geometry', () => {
    const svg = lockup();
    expect(svg.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${brand.lockupWidth} ${brand.height}`);
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    const mark = svg.querySelector('g.logo-mark');
    expect(mark?.getAttribute('transform')).toBe(`translate(${-brand.markLeft} 0)`);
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
    const paths = [...svg.querySelectorAll('path')];
    expect(paths.map((path) => path.getAttribute('d'))).toEqual([brand.wordFill, brand.wordStroke]);
    expect(paths[1]?.getAttribute('stroke')).toBe('currentColor');
    expect(svg.querySelector('g:not(.logo-mark)')?.getAttribute('transform')).toBe(
      `translate(${brand.wordOffset} 0)`,
    );
  });

  it('numbers the nodes in the order they pulse: the ring, the bottom node, the top node', () => {
    const nodes = [...lockup().querySelectorAll('.logo-node')];
    expect(nodes.map((node) => node.getAttribute('data-pulse'))).toEqual(['2', '1', '0']);
  });
});

describe('Logo', () => {
  it('is a link to the home page named by its label, with the lockup inside', () => {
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
